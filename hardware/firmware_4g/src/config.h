// Kisan Mitra field node: every setting you must check or calibrate is in this file.
#pragma once

// ---- identity and server ---------------------------------------------------------------
#define NODE_ID       "KM-01"
#define FW_VERSION    "0.1"
#define SERVER_HOST   "your-server.example.com"   // the machine running the Kisan Mitra backend
#define SERVER_PORT   80                          // 443 when USE_TLS is 1
#define SERVER_PATH   "/api/ingest"
#define INGEST_TOKEN  "change-me"                 // same value as KM_INGEST_TOKEN on the server
#define USE_TLS       0                           // set to 1 for field use: with 0 the token travels unencrypted
#define APN           "internet"                  // your SIM's access point name (check with the operator)

// ---- modem (4G Cat-1 module, e.g. SIMCom SIM7600 or A76xx family) -----------------------
// TinyGSM needs the module family defined before it is included. Pick the one that matches your module.
#define TINY_GSM_MODEM_SIM7600
#define MODEM_RX_PIN  16      // ESP32 pin that receives from the modem TX
#define MODEM_TX_PIN  17
#define MODEM_PWR_PIN 5       // load switch / MOSFET that powers the modem (HIGH = on)
#define MODEM_BAUD    115200

// ---- timing ----------------------------------------------------------------------------
#define DEFAULT_SLEEP_S   1800    // 30 minutes between readings; the server can change it
#define LOW_BATT_SLEEP_S  7200
#define MAX_AWAKE_MS      180000UL  // give up and sleep if one wake cycle takes longer than this
#define NETWORK_WAIT_MS   60000UL

// ---- pins (ESP32 DevKit). Moisture and battery use ADC1 pins, which still work with the radio on. ----
const int MOISTURE_PINS[3]   = {34, 35, 32};
#define NUM_PROBES      3
#define PIN_BATTERY     36    // through a 100k / 100k divider (battery volts = pin volts x 2)
#define DIVIDER_RATIO   2.0f
#define PIN_DHT         13
#define PIN_SENSOR_PWR  23    // switches 3.3 V to the moisture probes and the DHT22
#define PIN_NPK_PWR     22    // enables the NPK sensor's supply rail
#define PIN_RS485_RX    25
#define PIN_RS485_TX    26
#define PIN_RS485_DE_RE 27    // driver / receiver enable of the RS485 transceiver (HIGH = transmit)

// ---- battery protection (volts) ----------------------------------------------------------
#define BATT_MIN_SEND_V 3.45f   // below this the node does not power the modem. Set for your cell chemistry.

// ---- moisture probe calibration ----------------------------------------------------------
// Raw ADC value with the probe dry in air and with it in water. MEASURE THESE FOR EVERY PROBE.
// Then check against soil samples (see hardware/BUILD_GUIDE.md, section on calibration).
const int MOISTURE_RAW_DRY[3] = {2900, 2900, 2900};   // placeholder values
const int MOISTURE_RAW_WET[3] = {1300, 1300, 1300};   // placeholder values

// ---- NPK sensor (RS485 / Modbus RTU) -----------------------------------------------------
// Baud rate and register addresses differ between vendors: copy them from YOUR sensor's datasheet.
#define NPK_BAUD          4800
#define NPK_SLAVE_ADDR    0x01
#define NPK_REG_N         0x001E   // placeholders: must match the datasheet
#define NPK_REG_P         0x001F
#define NPK_REG_K         0x0020
#define NPK_WARMUP_MS     3000
// 0 until you have checked the registers. While 0 the node does not read the NPK sensor at all.
#define NPK_REGISTERS_CONFIRMED 0

// Sensors report mg/kg, but the engine works in kg/ha (Soil Health Card units).
// Fit these two numbers per nutrient against lab results before trusting them (kg/ha = scale x mg/kg + offset).
// While NPK_CALIBRATED is 0 the node sends only the raw mg/kg values (fields nr, pr, kr) and the server ignores them for advice.
#define NPK_CALIBRATED 0
const float NPK_SCALE[3]  = {2.0f, 2.0f, 2.0f};   // placeholder: about 2 for a 15 cm layer of typical soil
const float NPK_OFFSET[3] = {0.0f, 0.0f, 0.0f};
