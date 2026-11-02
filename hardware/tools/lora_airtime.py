"""LoRa time-on-air for our 21-byte payload, from the Semtech formula (application note AN1200.13).

    python hardware/tools/lora_airtime.py [payload_bytes] [uplinks_per_day]

Shows how long each transmission occupies the channel at each spreading factor (125 kHz, coding rate 4/5, 8-symbol
preamble, explicit header, CRC on) and the daily total. Public networks such as The Things Network set a fair-use
limit on daily airtime per device, so check the limit of the network you use. LoRaWAN adds 13 bytes of framing
(header, device address, counters, port and integrity code).
"""
from __future__ import annotations

import math
import sys

LORAWAN_OVERHEAD = 13


def airtime_s(phy_payload_bytes: int, sf: int, bw_hz: int = 125_000, cr: int = 1, preamble: int = 8) -> float:
    t_sym = (2 ** sf) / bw_hz
    de = 1 if t_sym > 0.016 else 0                      # low data-rate optimisation for SF11 and SF12 at 125 kHz
    ceil_arg = (8 * phy_payload_bytes - 4 * sf + 28 + 16 - 0) / (4 * (sf - 2 * de))   # CRC on, explicit header
    n_payload = 8 + max(math.ceil(ceil_arg) * (cr + 4), 0)
    return (preamble + 4.25) * t_sym + n_payload * t_sym


if __name__ == "__main__":
    payload = int(sys.argv[1]) if len(sys.argv) > 1 else 21
    per_day = int(sys.argv[2]) if len(sys.argv) > 2 else 48
    print(f"{payload}-byte application payload + {LORAWAN_OVERHEAD} bytes LoRaWAN framing, {per_day} uplinks a day")
    print("SF    airtime per uplink    total per day")
    for sf in range(7, 13):
        t = airtime_s(payload + LORAWAN_OVERHEAD, sf)
        print(f"SF{sf:<3} {t * 1000:>8.0f} ms          {t * per_day:>7.1f} s")
