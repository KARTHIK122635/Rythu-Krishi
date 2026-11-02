"""Bench simulator: sends packets shaped exactly like the ESP32 firmware's, so the server side can be tested
before any hardware exists.

    python hardware/tools/simulate_node.py --url http://localhost:8000 --count 3
    python hardware/tools/simulate_node.py --fail-probe 1        # probe 2 reports null, as a broken probe would
    python hardware/tools/simulate_node.py --uncalibrated        # raw mg/kg only, as a node does before NPK calibration
Set --token (or KM_INGEST_TOKEN) when the server requires one.
"""
from __future__ import annotations

import argparse
import json
import os
import random
import urllib.error
import urllib.request


def make_packet(node: str, seq: int, fail_probe: int | None, uncalibrated: bool) -> dict:
    m = [round(random.gauss(33.0, 0.6), 1) for _ in range(3)]
    if fail_probe:
        m[fail_probe - 1] = None
    pkt = {"node": node, "fw": "sim", "seq": seq, "m": m,
           "ta": round(random.gauss(31, 1.5), 1), "rh": round(random.gauss(55, 4)),
           "bat": round(random.gauss(3.9, 0.03), 2), "rssi": random.randint(-105, -85)}
    n, p, k = 150, 12, 90                       # raw mg/kg, roughly what a cheap probe might show
    if uncalibrated:
        pkt.update({"n": None, "p": None, "k": None, "nr": n, "pr": p, "kr": k})
    else:
        pkt.update({"n": n * 2, "p": p * 2, "k": k * 2})
    return pkt


def post(url: str, pkt: dict, token: str | None) -> tuple[int, str]:
    req = urllib.request.Request(url.rstrip("/") + "/api/ingest", data=json.dumps(pkt).encode(),
                                 headers={"Content-Type": "application/json", **({"X-KM-Token": token} if token else {})})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default="http://localhost:8000")
    ap.add_argument("--node", default="KM-SIM")
    ap.add_argument("--count", type=int, default=1)
    ap.add_argument("--fail-probe", type=int, choices=[1, 2, 3])
    ap.add_argument("--uncalibrated", action="store_true")
    ap.add_argument("--token", default=os.environ.get("KM_INGEST_TOKEN"))
    a = ap.parse_args()
    for i in range(1, a.count + 1):
        pkt = make_packet(a.node, i, a.fail_probe, a.uncalibrated)
        status, body = post(a.url, pkt, a.token)
        print(status, body, json.dumps(pkt))
