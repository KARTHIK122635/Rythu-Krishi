// Kisan Mitra field node KM-01: wake, read the sensors, send one packet, sleep.
//
// STATUS: first version, not yet tested on real hardware. Bench-test each stage with the serial monitor
// (see hardware/BUILD_GUIDE.md) before putting it in a field.
#include <Arduino.h>
#include <DHT.h>
#include <esp_sleep.h>
#include "config.h"
#include <TinyGsmClient.h>
#include <ArduinoHttpClient.h>

// ---------------------------------------------------------------------------------------------
// State kept in RTC memory across deep sleep: a counter and packets that could not be sent yet.
// ---------------------------------------------------------------------------------------------
#define PKT_MAX      300
#define PENDING_MAX  4
RTC_DATA_ATTR uint32_t g_seq = 0;
RTC_DATA_ATTR uint8_t  g_pendingCount = 0;
RTC_DATA_ATTR char     g_pending[PENDING_MAX][PKT_MAX];

static uint32_t g_wakeStart = 0;
static uint32_t g_sleepSeconds = DEFAULT_SLEEP_S;

struct Reading {
  float moisture[NUM_PROBES];   // percent, NAN when a probe is out of range or unplugged
  float n, p, k;                // kg/ha after calibration, NAN when not available
  float nRaw, pRaw, kRaw;       // mg/kg straight from the sensor
  float airTemp, humidity;
  float battery;
  int   rssi;                   // dBm, 0 = unknown
};

HardwareSerial SerialAT(2);
TinyGsm modem(SerialAT);
#if USE_TLS
TinyGsmClientSecure netClient(modem);
#else
TinyGsmClient netClient(modem);
#endif
DHT dht(PIN_DHT, DHT22);

static bool timedOut() { return millis() - g_wakeStart > MAX_AWAKE_MS; }

// ---------------------------------------------------------------------------------------------
// Sleep. Everything is switched off first so the node draws as little as possible.
// ---------------------------------------------------------------------------------------------
[[noreturn]] static void goToSleep(uint32_t seconds) {
  digitalWrite(PIN_SENSOR_PWR, LOW);
  digitalWrite(PIN_NPK_PWR, LOW);
  digitalWrite(MODEM_PWR_PIN, LOW);
  Serial.printf("Sleeping for %u s\n", (unsigned)seconds);
  Serial.flush();
  esp_sleep_enable_timer_wakeup((uint64_t)seconds * 1000000ULL);
  esp_deep_sleep_start();
  while (true) {}
}

// ---------------------------------------------------------------------------------------------
// Sensors
// ---------------------------------------------------------------------------------------------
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

static void readNpk(Reading& r) {
  r.n = r.p = r.k = r.nRaw = r.pRaw = r.kRaw = NAN;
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
  r.nRaw = v[0]; r.pRaw = v[1]; r.kRaw = v[2];
#if NPK_CALIBRATED
  r.n = NPK_SCALE[0] * v[0] + NPK_OFFSET[0];
  r.p = NPK_SCALE[1] * v[1] + NPK_OFFSET[1];
  r.k = NPK_SCALE[2] * v[2] + NPK_OFFSET[2];
#endif
#else
  Serial.println("NPK: skipped, registers not confirmed in config.h");
#endif
}

static void readAll(Reading& r) {
  digitalWrite(PIN_SENSOR_PWR, HIGH);
  delay(2500);                                   // probes settle and the DHT22 needs about 2 s after power-up
  for (int i = 0; i < NUM_PROBES; i++) r.moisture[i] = readMoisturePercent(i);
  r.airTemp = dht.readTemperature();
  r.humidity = dht.readHumidity();
  r.battery = readBattery();
  readNpk(r);
  digitalWrite(PIN_SENSOR_PWR, LOW);
  r.rssi = 0;
}

// ---------------------------------------------------------------------------------------------
// Packet. JSON keys match backend/app/ingest.py. A failed reading is sent as null, never as 0.
// ---------------------------------------------------------------------------------------------
static int addNum(char* b, int pos, const char* key, float v, int decimals) {
  if (pos >= PKT_MAX - 2) return pos;
  int n = isnan(v) ? snprintf(b + pos, PKT_MAX - pos, "\"%s\":null,", key)
                   : snprintf(b + pos, PKT_MAX - pos, "\"%s\":%.*f,", key, decimals, v);
  return pos + (n > 0 ? n : 0);
}

static void buildPacket(const Reading& r, char* b) {
  int pos = snprintf(b, PKT_MAX, "{\"node\":\"%s\",\"fw\":\"%s\",\"seq\":%u,\"m\":[", NODE_ID, FW_VERSION, (unsigned)g_seq);
  for (int i = 0; i < NUM_PROBES && pos < PKT_MAX - 20; i++) {
    int n = isnan(r.moisture[i]) ? snprintf(b + pos, PKT_MAX - pos, "null%s", i < NUM_PROBES - 1 ? "," : "")
                                 : snprintf(b + pos, PKT_MAX - pos, "%.1f%s", r.moisture[i], i < NUM_PROBES - 1 ? "," : "");
    pos += (n > 0 ? n : 0);
  }
  pos += snprintf(b + pos, PKT_MAX - pos, "],");
  pos = addNum(b, pos, "n", r.n, 0);
  pos = addNum(b, pos, "p", r.p, 0);
  pos = addNum(b, pos, "k", r.k, 0);
  pos = addNum(b, pos, "nr", r.nRaw, 0);
  pos = addNum(b, pos, "pr", r.pRaw, 0);
  pos = addNum(b, pos, "kr", r.kRaw, 0);
  pos = addNum(b, pos, "ta", r.airTemp, 1);
  pos = addNum(b, pos, "rh", r.humidity, 0);
  pos = addNum(b, pos, "bat", r.battery, 2);
  if (r.rssi < 0) pos += snprintf(b + pos, PKT_MAX - pos, "\"rssi\":%d,", r.rssi);
  if (pos > 0 && pos < PKT_MAX && b[pos - 1] == ',') pos--;
  snprintf(b + pos, PKT_MAX - pos, "}");
}

// ---------------------------------------------------------------------------------------------
// Network: send every pending packet; keep whatever the server did not accept.
// ---------------------------------------------------------------------------------------------
static bool postOne(const char* body) {
  HttpClient http(netClient, SERVER_HOST, SERVER_PORT);
  http.beginRequest();
  http.post(SERVER_PATH);
  http.sendHeader("Content-Type", "application/json");
  http.sendHeader("Content-Length", strlen(body));
  http.sendHeader("X-KM-Token", INGEST_TOKEN);
  http.beginBody();
  http.print(body);
  http.endRequest();
  int status = http.responseStatusCode();
  String reply = http.responseBody();
  http.stop();
  Serial.printf("POST -> %d %s\n", status, reply.c_str());
  if (status != 200) return false;
  int at = reply.indexOf("\"next_sleep_s\":");
  if (at >= 0) {
    long s = reply.substring(at + 15).toInt();
    if (s >= 60 && s <= 86400) g_sleepSeconds = (uint32_t)s;
  }
  return true;
}

static bool connectModem(Reading& r) {
  digitalWrite(MODEM_PWR_PIN, HIGH);
  delay(3000);
  SerialAT.begin(MODEM_BAUD, SERIAL_8N1, MODEM_RX_PIN, MODEM_TX_PIN);
  if (!modem.init()) { Serial.println("Modem: no reply to AT commands"); return false; }
  if (!modem.waitForNetwork(NETWORK_WAIT_MS)) { Serial.println("Modem: no network"); return false; }
  if (!modem.gprsConnect(APN)) { Serial.println("Modem: data connection failed (check APN and SIM)"); return false; }
  int csq = modem.getSignalQuality();                 // 0..31, 99 = unknown
  r.rssi = (csq > 0 && csq < 32) ? -113 + 2 * csq : 0;
  return true;
}

static void enqueue(const char* packet) {
  if (g_pendingCount == PENDING_MAX) {                 // queue full: drop the oldest packet
    memmove(g_pending[0], g_pending[1], PKT_MAX * (PENDING_MAX - 1));
    g_pendingCount--;
  }
  strlcpy(g_pending[g_pendingCount++], packet, PKT_MAX);
}

// Send the queue in order. Anything the server does not accept stays queued for the next wake-up.
static void sendQueued() {
  uint8_t kept = 0;
  for (uint8_t i = 0; i < g_pendingCount; i++) {
    if (timedOut() || !postOne(g_pending[i])) {
      for (uint8_t j = i; j < g_pendingCount; j++) {
        if (j != kept) memcpy(g_pending[kept], g_pending[j], PKT_MAX);
        kept++;
      }
      break;
    }
  }
  g_pendingCount = kept;
  modem.gprsDisconnect();
}

// ---------------------------------------------------------------------------------------------
void setup() {
  g_wakeStart = millis();
  Serial.begin(115200);
  pinMode(PIN_SENSOR_PWR, OUTPUT);  digitalWrite(PIN_SENSOR_PWR, LOW);
  pinMode(PIN_NPK_PWR, OUTPUT);     digitalWrite(PIN_NPK_PWR, LOW);
  pinMode(MODEM_PWR_PIN, OUTPUT);   digitalWrite(MODEM_PWR_PIN, LOW);
  pinMode(PIN_RS485_DE_RE, OUTPUT); digitalWrite(PIN_RS485_DE_RE, LOW);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);
  dht.begin();

  Reading r = {};
  readAll(r);
  g_seq++;
  Serial.printf("Reading #%u: m=[%.1f %.1f %.1f] battery=%.2f V\n", (unsigned)g_seq, r.moisture[0], r.moisture[1], r.moisture[2], r.battery);

  char packet[PKT_MAX];
  if (r.battery < BATT_MIN_SEND_V) {                  // too low to run the modem: keep the reading and save the battery
    buildPacket(r, packet);
    enqueue(packet);
    goToSleep(LOW_BATT_SLEEP_S);
  }

  bool online = connectModem(r);                      // sets the signal strength, so the packet is built afterwards
  buildPacket(r, packet);
  enqueue(packet);
  if (online) sendQueued();
  goToSleep(g_sleepSeconds);
}

void loop() {}
