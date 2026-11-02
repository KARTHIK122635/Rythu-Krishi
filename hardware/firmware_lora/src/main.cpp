// Kisan Mitra LoRaWAN field node: wake, read the sensors, send one 21-byte uplink, sleep.
//
// STATUS: first version, not yet tested on real hardware. Bench-test each stage with the serial monitor
// (see hardware/BUILD_GUIDE.md) before putting it in a field.
#include <Arduino.h>
#include <DHT.h>
#include <Preferences.h>
#include <RadioLib.h>
#include <esp_sleep.h>
#include "config_lora.h"
#include "km_payload.h"
#include "secrets.h"

// ---- kept across deep sleep ------------------------------------------------------------------
RTC_DATA_ATTR uint16_t g_seq = 0;
RTC_DATA_ATTR uint8_t  g_session[RADIOLIB_LORAWAN_SESSION_BUF_SIZE];   // LoRaWAN session: frame counters, channels

static uint32_t g_wakeStart = 0;
static uint64_t g_joinEui = RADIOLIB_LORAWAN_JOIN_EUI;
static uint64_t g_devEui = RADIOLIB_LORAWAN_DEV_EUI;
static uint8_t  g_appKey[16] = {RADIOLIB_LORAWAN_APP_KEY};
static uint8_t  g_nwkKey[16] = {RADIOLIB_LORAWAN_NWK_KEY};

SX1276 radio = new Module(LORA_NSS, LORA_DIO0, LORA_RST, LORA_DIO1);
LoRaWANNode node(&radio, &IN865);
DHT dht(PIN_DHT, DHT22);

// The join nonces must survive power loss (flash); the session may live in RTC memory.
static void storeNonces(uint8_t* buf, size_t len) { Preferences p; p.begin("km", false); p.putBytes("nonces", buf, len); p.end(); }
static void restoreNonces(uint8_t* buf, size_t len) { Preferences p; p.begin("km", true); if (p.getBytes("nonces", buf, len) != len) memset(buf, 0, len); p.end(); }
static void storeSession(uint8_t* buf, size_t len) { memcpy(g_session, buf, len); }
static void restoreSession(uint8_t* buf, size_t len) { memcpy(buf, g_session, len); }

[[noreturn]] static void goToSleep(uint32_t seconds) {
  digitalWrite(PIN_SENSOR_PWR, LOW);
  digitalWrite(PIN_NPK_PWR, LOW);
  radio.sleep();
  Serial.printf("Sleeping for %u s\n", (unsigned)seconds);
  Serial.flush();
  esp_sleep_enable_timer_wakeup((uint64_t)seconds * 1000000ULL);
  esp_deep_sleep_start();
  while (true) {}
}

// ---- sensors ---------------------------------------------------------------------------------
static float readBattery() {
  uint32_t mv = 0;
  for (int i = 0; i < 16; i++) { mv += analogReadMilliVolts(PIN_BATTERY); delay(2); }
  return (mv / 16.0f) / 1000.0f * DIVIDER_RATIO;
}

static float readMoisturePercent(int probe) {
  uint32_t sum = 0;
  for (int i = 0; i < 32; i++) { sum += analogRead(MOISTURE_PINS[probe]); delay(2); }
  float raw = sum / 32.0f;
  if (raw < 150 || raw > 4000) return NAN;                 // shorted or unplugged probe: report a failure, never a number
  float dry = MOISTURE_RAW_DRY[probe], wet = MOISTURE_RAW_WET[probe];
  float pct = (dry - raw) / (dry - wet) * 100.0f;
  if (pct < -5.0f || pct > 105.0f) return NAN;              // far outside the calibrated span
  return constrain(pct, 0.0f, 100.0f);
}

static uint16_t crc16(const uint8_t* d, size_t n) {
  uint16_t crc = 0xFFFF;
  for (size_t i = 0; i < n; i++) {
    crc ^= d[i];
    for (int b = 0; b < 8; b++) crc = (crc & 1) ? (crc >> 1) ^ 0xA001 : crc >> 1;
  }
  return crc;
}

// Modbus RTU "read holding registers" (function 3) for one register.
static bool modbusReadRegister(uint8_t addr, uint16_t reg, uint16_t* out) {
  uint8_t req[8] = {addr, 0x03, (uint8_t)(reg >> 8), (uint8_t)reg, 0x00, 0x01, 0, 0};
  uint16_t c = crc16(req, 6);
  req[6] = c & 0xFF; req[7] = c >> 8;
  while (Serial1.available()) Serial1.read();
  digitalWrite(PIN_RS485_DE_RE, HIGH);
  Serial1.write(req, sizeof(req));
  Serial1.flush();
  digitalWrite(PIN_RS485_DE_RE, LOW);
  uint8_t resp[7];
  size_t got = 0;
  uint32_t t0 = millis();
  while (got < sizeof(resp) && millis() - t0 < 600) {
    if (Serial1.available()) resp[got++] = Serial1.read();
  }
  if (got != sizeof(resp) || resp[0] != addr || resp[1] != 0x03 || resp[2] != 2) return false;
  uint16_t rc = crc16(resp, 5);
  if (resp[5] != (rc & 0xFF) || resp[6] != (rc >> 8)) return false;
  *out = ((uint16_t)resp[3] << 8) | resp[4];
  return true;
}

static void readNpk(KmReading& r) {
  r.n = r.p = r.k = NAN;
  r.npkCalibrated = false;
#if NPK_REGISTERS_CONFIRMED
  digitalWrite(PIN_NPK_PWR, HIGH);
  delay(NPK_WARMUP_MS);
  Serial1.begin(NPK_BAUD, SERIAL_8N1, PIN_RS485_RX, PIN_RS485_TX);
  uint16_t v[3];
  const uint16_t regs[3] = {NPK_REG_N, NPK_REG_P, NPK_REG_K};
  bool ok = true;
  for (int i = 0; i < 3 && ok; i++) { ok = modbusReadRegister(NPK_SLAVE_ADDR, regs[i], &v[i]); delay(80); }
  Serial1.end();
  digitalWrite(PIN_NPK_PWR, LOW);
  if (!ok) { Serial.println("NPK: no valid reply (check wiring, baud rate and registers)"); return; }
#if NPK_CALIBRATED
  r.n = NPK_SCALE[0] * v[0] + NPK_OFFSET[0];
  r.p = NPK_SCALE[1] * v[1] + NPK_OFFSET[1];
  r.k = NPK_SCALE[2] * v[2] + NPK_OFFSET[2];
  r.npkCalibrated = true;
#else
  r.n = v[0]; r.p = v[1]; r.k = v[2];                       // raw mg/kg; the flag tells the server
#endif
#else
  Serial.println("NPK: skipped, registers not confirmed in config_lora.h");
#endif
}

static void readAll(KmReading& r) {
  digitalWrite(PIN_SENSOR_PWR, HIGH);
  delay(2500);                                   // probes settle and the DHT22 needs about 2 s after power-up
  for (int i = 0; i < NUM_PROBES; i++) r.moisture[i] = readMoisturePercent(i);
  r.airTemp = dht.readTemperature();
  r.humidity = dht.readHumidity();
  r.batteryV = readBattery();
  readNpk(r);
  digitalWrite(PIN_SENSOR_PWR, LOW);
}

// ---- main ------------------------------------------------------------------------------------
void setup() {
  g_wakeStart = millis();
  Serial.begin(115200);
  pinMode(PIN_SENSOR_PWR, OUTPUT);  digitalWrite(PIN_SENSOR_PWR, LOW);
  pinMode(PIN_NPK_PWR, OUTPUT);     digitalWrite(PIN_NPK_PWR, LOW);
  pinMode(PIN_RS485_DE_RE, OUTPUT); digitalWrite(PIN_RS485_DE_RE, LOW);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);
  dht.begin();

  KmReading r = {};
  readAll(r);
  g_seq++;
  Serial.printf("Reading #%u: moisture=[%.1f %.1f %.1f] battery=%.2f V\n", g_seq, r.moisture[0], r.moisture[1], r.moisture[2], r.batteryV);

  if (r.batteryV < BATT_MIN_SEND_V) {            // too low to transmit: save the battery
    Serial.println("Battery low: not transmitting");
    goToSleep(LOW_BATT_SLEEP_S);
  }

  SPI.begin(LORA_SCK, LORA_MISO, LORA_MOSI, LORA_NSS);
  int16_t state = radio.begin();
  if (state != RADIOLIB_ERR_NONE) { Serial.printf("Radio init failed: %d (check wiring and the 3.3 V supply)\n", state); goToSleep(DEFAULT_SLEEP_S); }

  node.setCallbackStorePersistence(storeNonces);
  node.setCallbackRestorePersistence(restoreNonces);
  node.setCallbackStoreSession(storeSession);
  node.setCallbackRestoreSession(restoreSession);
  state = node.beginOTAA(g_joinEui, g_devEui, g_nwkKey, g_appKey);
  if (state != RADIOLIB_ERR_NONE) { Serial.printf("Node setup failed: %d\n", state); goToSleep(DEFAULT_SLEEP_S); }
  node.loadBuffers();                            // restores the saved session after a deep sleep; fails harmlessly on first boot

  state = node.activateOTAA();                   // restores the session, or joins the network if there is none
  if (state != RADIOLIB_LORAWAN_SESSION_RESTORED && state != RADIOLIB_LORAWAN_NEW_SESSION) {
    Serial.printf("Join failed: %d (is a gateway in range, and are the keys right?)\n", state);
    goToSleep(DEFAULT_SLEEP_S);
  }

  uint8_t payload[KM_PAYLOAD_LEN];
  size_t len = km_encode(r, g_seq, payload);
  state = node.sendReceive(payload, len, SENSOR_FPORT);
  Serial.printf("Uplink result: %d (0 = sent, 1 or 2 = sent and a downlink arrived)\n", state);
  goToSleep(DEFAULT_SLEEP_S);
}

void loop() {}
