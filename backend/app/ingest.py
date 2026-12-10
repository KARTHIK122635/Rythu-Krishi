"""Field-node data intake: the endpoint an ESP32 node posts its readings to.

The packet keys match the simulated feed in the console (node, m, n, p, k, bat, rssi), plus a few
housekeeping fields. Readings are appended to data/readings.jsonl; the engine is not called here.
A failed sensor is sent as null, never as 0, so the sensor-health checks can see it.
"""
from __future__ import annotations

import json
import os
from datetime import datetime
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[2]
READINGS_FILE = ROOT / "data" / "readings.jsonl"
NEXT_SLEEP_S = 1800   # tell the node to report every 30 minutes (the console assumes one reading per 30 min)

router = APIRouter()


class NodePacket(BaseModel):
    node: str = Field(min_length=3, max_length=24, pattern=r"^[A-Za-z0-9_-]+$")
    fw: Optional[str] = Field(default=None, max_length=16)
    seq: Optional[int] = Field(default=None, ge=0)
    m: List[Optional[float]] = Field(min_length=1, max_length=4)   # soil moisture %, one per probe, null = probe failed
    n: Optional[float] = Field(default=None, ge=0, le=10000)       # nitrogen, kg/ha after calibration
    nr: Optional[float] = Field(default=None, ge=0, le=20000)      # raw sensor readings in mg/kg, sent when the node is not yet calibrated
    pr: Optional[float] = Field(default=None, ge=0, le=20000)
    kr: Optional[float] = Field(default=None, ge=0, le=20000)
    p: Optional[float] = Field(default=None, ge=0, le=10000)
    k: Optional[float] = Field(default=None, ge=0, le=10000)
    ts_soil: Optional[float] = Field(default=None, ge=-20, le=80)  # soil temperature, deg C
    ta: Optional[float] = Field(default=None, ge=-20, le=80)       # air temperature, deg C
    rh: Optional[float] = Field(default=None, ge=0, le=100)        # air humidity, %
    bat: Optional[float] = Field(default=None, ge=0, le=20)        # battery volts
    rssi: Optional[int] = Field(default=None, ge=-140, le=0)       # signal strength, dBm


def check_token(token: Optional[str]) -> None:
    expected = os.environ.get("KM_INGEST_TOKEN")
    if expected and token != expected:
        raise HTTPException(401, "bad or missing X-KM-Token")


_check_token = check_token


def store_packet(packet: NodePacket, extra: Optional[dict] = None) -> None:
    """Validate and append one reading to the readings file. Used by the 4G intake and the LoRaWAN bridge."""
    for v in packet.m:
        if v is not None and not 0.0 <= v <= 100.0:
            raise HTTPException(422, "moisture readings must be between 0 and 100 percent, or null for a failed probe")
    READINGS_FILE.parent.mkdir(exist_ok=True)
    row = {"received_at": datetime.now().isoformat(timespec="seconds"), **packet.model_dump(), **(extra or {})}
    with READINGS_FILE.open("a", encoding="utf-8") as f:
        f.write(json.dumps(row) + "\n")


@router.post("/api/ingest")
def ingest(packet: NodePacket, x_km_token: Optional[str] = Header(default=None)):
    """Store one reading from a field node. Set KM_INGEST_TOKEN to require a shared secret."""
    _check_token(x_km_token)
    store_packet(packet)
    return {"saved": True, "next_sleep_s": NEXT_SLEEP_S}


@router.get("/api/nodes/{node}/latest")
def latest(node: str, limit: int = 10, x_km_token: Optional[str] = Header(default=None)):
    """Most recent stored readings for one node, newest first."""
    _check_token(x_km_token)
    if not READINGS_FILE.exists():
        return {"node": node, "readings": []}
    rows = []
    with READINGS_FILE.open("r", encoding="utf-8") as f:
        for line in f:
            try:
                r = json.loads(line)
            except ValueError:
                continue
            if r.get("node") == node:
                rows.append(r)
    return {"node": node, "readings": rows[-max(1, min(limit, 200)):][::-1]}
