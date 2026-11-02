// Copy this file to secrets.h (which git ignores) and fill it in. Never commit real keys.
// Generate the DevEUI, AppKey and NwkKey in your network server (ChirpStack or The Things Stack) when you
// register the device, then copy them here exactly. RadioLib's own starter notes recommend registering the device as
// LoRaWAN 1.1.0 with an all-zero JoinEUI.
#pragma once
#include <stdint.h>

#define RADIOLIB_LORAWAN_JOIN_EUI  0x0000000000000000ULL
#define RADIOLIB_LORAWAN_DEV_EUI   0x0000000000000000ULL
#define RADIOLIB_LORAWAN_APP_KEY   0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
#define RADIOLIB_LORAWAN_NWK_KEY   0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
