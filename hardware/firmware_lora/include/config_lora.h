// Kisan Mitra LoRaWAN field node: pins, timing and calibration. Everything you must check is in this file.
#pragma once

#define NODE_FW_VERSION  "0.1-lora"
#define SENSOR_FPORT     10        // LoRaWAN port for sensor readings (the server only reads this port)

// ---- timing ----------------------------------------------------------------------------
#define DEFAULT_SLEEP_S   1800     // 30 minutes between readings
#define LOW_BATT_SLEEP_S  7200
#define MAX_AWAKE_MS      60000UL  // give up and sleep if one wake cycle takes longer than this

// ---- LoRa radio (SX1276 / RFM95 module for the 865-867 MHz band) -------------------------------
#define LORA_SCK   18
#define LORA_MISO  19
#define LORA_MOSI  23
#define LORA_NSS    5
#define LORA_DIO0   4
#define LORA_DIO1  16        // RX2 pin: free on the 30-pin DevKit
#define LORA_RST   17        // TX2 pin: free on the 30-pin DevKit

// ---- sensors (ESP32 DevKit). Moisture and battery use ADC1 pins. ----------------------------------
const int MOISTURE_PINS[3]   = {34, 35, 32};
#define NUM_PROBES      3
#define PIN_BATTERY     36    // through a 100k / 100k divider (battery volts = pin volts x 2)
#define DIVIDER_RATIO   2.0f
#define PIN_DHT         13
#define PIN_SENSOR_PWR  14    // switches 3.3 V to the moisture probes and the DHT22
#define PIN_NPK_PWR     33    // enables the NPK sensor's supply rail
#define PIN_RS485_RX    25
#define PIN_RS485_TX    26
#define PIN_RS485_DE_RE 27    // driver / receiver enable of the RS485 transceiver (HIGH = transmit)

#define BATT_MIN_SEND_V 3.45f   // below this the node does not transmit. Set for your cell chemistry.

// ---- moisture probe calibration: MEASURE THESE FOR EVERY PROBE (see hardware/BUILD_GUIDE.md) --------
const int MOISTURE_RAW_DRY[3] = {2900, 2900, 2900};   // placeholders
const int MOISTURE_RAW_WET[3] = {1300, 1300, 1300};   // placeholders

// ---- NPK sensor (RS485 / Modbus RTU): copy baud rate and registers from YOUR sensor's datasheet ------
#define NPK_BAUD          4800
#define NPK_SLAVE_ADDR    0x01
#define NPK_REG_N         0x001E   // placeholders: must match the datasheet
#define NPK_REG_P         0x001F
#define NPK_REG_K         0x0020
#define NPK_WARMUP_MS     3000
#define NPK_REGISTERS_CONFIRMED 0  // 0 = the node does not read the NPK sensor at all

// Sensors report mg/kg; the engine works in kg/ha. Fit the numbers with hardware/tools/fit_npk_calibration.py.
// While NPK_CALIBRATED is 0 the node sends raw mg/kg and the server keeps them out of the advice.
#define NPK_CALIBRATED 0
const float NPK_SCALE[3]  = {2.0f, 2.0f, 2.0f};
const float NPK_OFFSET[3] = {0.0f, 0.0f, 0.0f};
