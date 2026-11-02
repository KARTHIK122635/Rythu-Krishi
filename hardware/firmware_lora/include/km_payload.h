// Kisan Mitra LoRaWAN uplink payload, version 1. 21 bytes, big-endian.
//
//   byte  0      version (1)
//   bytes 1-2    seq              uint16, wraps
//   bytes 3-8    moisture 1..3    uint16 each, percent x 100 (0..10000)           0xFFFF = failed
//   bytes 9-14   N, P, K          uint16 each, see flags bit 0                    0xFFFF = not available
//   bytes 15-16  air temperature  int16, tenths of a degree C                     0x7FFF = failed
//   byte  17     air humidity     uint8, percent                                  0xFF   = failed
//   bytes 18-19  battery          uint16, millivolts                              0xFFFF = failed
//   byte  20     flags            bit 0: 1 = N, P, K are calibrated kg/ha, 0 = raw mg/kg
//
// Pure C++ with no Arduino includes, so it can be tested on a laptop. The server-side decoder is
// backend/app/lorawan.py; both are checked against the same test vectors.
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <math.h>

#define KM_PAYLOAD_VERSION 1
#define KM_PAYLOAD_LEN 21
#define KM_NUM_PROBES 3
#define KM_FLAG_NPK_CALIBRATED 0x01

struct KmReading {
  float moisture[KM_NUM_PROBES];  // percent, NAN = failed
  float n, p, k;                  // NAN = not available
  float airTemp;                  // deg C, NAN = failed
  float humidity;                 // percent, NAN = failed
  float batteryV;                 // volts, NAN = failed
  bool npkCalibrated;
};

static inline void km_put16(uint8_t* b, uint16_t v) { b[0] = (uint8_t)(v >> 8); b[1] = (uint8_t)(v & 0xFF); }

static inline uint16_t km_scaled_u16(float v, float scale, float maxValue) {
  if (isnan(v) || v < 0.0f || v > maxValue) return 0xFFFF;   // out of range counts as failed, never clipped into a valid number
  return (uint16_t)lroundf(v * scale);
}

// Writes KM_PAYLOAD_LEN bytes into out and returns the length.
static inline size_t km_encode(const KmReading& r, uint16_t seq, uint8_t* out) {
  out[0] = KM_PAYLOAD_VERSION;
  km_put16(out + 1, seq);
  for (int i = 0; i < KM_NUM_PROBES; i++) km_put16(out + 3 + 2 * i, km_scaled_u16(r.moisture[i], 100.0f, 100.0f));
  km_put16(out + 9,  km_scaled_u16(r.n, 1.0f, 60000.0f));
  km_put16(out + 11, km_scaled_u16(r.p, 1.0f, 60000.0f));
  km_put16(out + 13, km_scaled_u16(r.k, 1.0f, 60000.0f));
  int16_t t = (isnan(r.airTemp) || r.airTemp < -50.0f || r.airTemp > 100.0f) ? 0x7FFF : (int16_t)lroundf(r.airTemp * 10.0f);
  km_put16(out + 15, (uint16_t)t);
  out[17] = (isnan(r.humidity) || r.humidity < 0.0f || r.humidity > 100.0f) ? 0xFF : (uint8_t)lroundf(r.humidity);
  km_put16(out + 18, km_scaled_u16(r.batteryV, 1000.0f, 65.0f));
  out[20] = r.npkCalibrated ? KM_FLAG_NPK_CALIBRATED : 0;
  return KM_PAYLOAD_LEN;
}
