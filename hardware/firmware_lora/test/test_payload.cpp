// Host test for km_payload.h:  c++ -std=c++17 -I include test/test_payload.cpp -o /tmp/km_test && /tmp/km_test
// The expected bytes are the same test vectors used by backend/tests/test_lorawan.py.
#include <cstdio>
#include <cstring>
#include "km_payload.h"

static int failures = 0;
static void check(const char* name, const KmReading& r, uint16_t seq, const char* expectedHex) {
  uint8_t b[KM_PAYLOAD_LEN];
  size_t n = km_encode(r, seq, b);
  char hex[2 * KM_PAYLOAD_LEN + 1];
  for (size_t i = 0; i < n; i++) snprintf(hex + 2 * i, 3, "%02x", b[i]);
  bool ok = n == KM_PAYLOAD_LEN && strcmp(hex, expectedHex) == 0;
  printf("%s %s %s\n", ok ? "PASS" : "FAIL", name, hex);
  if (!ok) { printf("     expected %s\n", expectedHex); failures++; }
}

int main() {
  KmReading good = {{33.6f, 32.9f, 33.0f}, 305, 23, 160, 31.2f, 55, 3.92f, true};
  check("all sensors ok, calibrated NPK", good, 7, "0100070d200cda0ce40131001700a00138370f5001");
  KmReading raw = {{33.6f, NAN, 33.0f}, 150, 12, 90, 28.5f, 61, 3.60f, false};
  check("probe 2 failed, raw NPK", raw, 65535, "01ffff0d20ffff0ce40096000c005a011d3d0e1000");
  KmReading none = {{NAN, NAN, NAN}, NAN, NAN, NAN, NAN, NAN, NAN, false};
  check("everything failed", none, 0, "010000ffffffffffffffffffffffff7fffffffff00");
  KmReading wild = {{140.0f, -1.0f, 33.0f}, 305, 23, 160, 31.2f, 55, 3.92f, true};   // out-of-range values must become 'failed', not be clipped
  uint8_t b[KM_PAYLOAD_LEN]; km_encode(wild, 1, b);
  bool ok = b[3] == 0xFF && b[4] == 0xFF && b[5] == 0xFF && b[6] == 0xFF;
  printf("%s out-of-range moisture is reported as failed\n", ok ? "PASS" : "FAIL");
  if (!ok) failures++;
  return failures;
}
