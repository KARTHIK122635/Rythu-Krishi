"""LoRaWAN bridge: the network server (ChirpStack or The Things Stack) forwards each uplink here.

Field nodes send a compact 21-byte binary payload (see hardware/firmware_lora/include/km_payload.h) because a
LoRaWAN frame is small. This module decodes it into the same packet the 4G nodes post to /api/ingest, adds the
gateway signal figures, and stores it in the same readings file.

Set the network server's HTTP integration / webhook to POST here and add the header  X-KM-Token  (the value of
KM_INGEST_TOKEN). The two body formats are told apart by their keys, so no setting is needed to choose one.
"""
from __future__ import annotations

import base64
import binascii
import re
import struct
from typing import Any, Dict, Optional, Tuple

from fastapi import APIRouter, Body, Header, HTTPException, Query

from .ingest import NEXT_SLEEP_S, NodePacket, check_token, store_packet

router = APIRouter()

PAYLOAD_VERSION = 1
PAYLOAD_LEN = 21
SENSOR_FPORT = 10          # the firmware sends sensor readings on this LoRaWAN port
FLAG_NPK_CALIBRATED = 0x01
NODE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{3,24}$")


def decode_payload(raw: bytes) -> Dict[str, Any]:
    """21-byte payload -> dict with the same keys as NodePacket (before validation). Raises ValueError."""
    if len(raw) != PAYLOAD_LEN:
        raise ValueError(f"payload must be {PAYLOAD_LEN} bytes, got {len(raw)}")
    if raw[0] != PAYLOAD_VERSION:
        raise ValueError(f"unknown payload version {raw[0]}")
    seq, m1, m2, m3, n, p, k, temp, rh, bat = struct.unpack(">HHHHHHHhBH", raw[1:20])
    flags = raw[20]

    def u(v: int, scale: float) -> Optional[float]:
        return None if v == 0xFFFF else round(v / scale, 3)

    out: Dict[str, Any] = {
        "seq": seq,
        "m": [u(v, 100.0) for v in (m1, m2, m3)],
        "ta": None if temp == 0x7FFF else round(temp / 10.0, 1),
        "rh": None if rh == 0xFF else float(rh),
        "bat": u(bat, 1000.0),
    }
    npk = [None if v == 0xFFFF else float(v) for v in (n, p, k)]
    if flags & FLAG_NPK_CALIBRATED:
        out.update(n=npk[0], p=npk[1], k=npk[2])           # kg/ha, usable by the engine
    else:
        out.update(nr=npk[0], pr=npk[1], kr=npk[2])        # raw mg/kg: stored, not used for advice
    return out


def parse_uplink(body: Dict[str, Any]) -> Tuple[str, int, bytes, Optional[int], Optional[float], Optional[str]]:
    """Return (node_id, fport, payload, rssi, snr, gateway) from a ChirpStack v4 or Things Stack uplink body."""
    if "uplink_message" in body:                                    # The Things Stack webhook
        ids = body.get("end_device_ids") or {}
        up = body["uplink_message"] or {}
        name, eui = ids.get("device_id"), ids.get("dev_eui")
        fport, data = up.get("f_port"), up.get("frm_payload")
        rx = [(r.get("rssi"), r.get("snr"), (r.get("gateway_ids") or {}).get("gateway_id")) for r in up.get("rx_metadata") or []]
    elif "deviceInfo" in body:                                      # ChirpStack v4 HTTP integration
        info = body["deviceInfo"] or {}
        name, eui = info.get("deviceName"), info.get("devEui")
        fport, data = body.get("fPort"), body.get("data")
        rx = [(r.get("rssi"), r.get("snr"), r.get("gatewayId")) for r in body.get("rxInfo") or []]
    else:
        raise ValueError("not a ChirpStack or Things Stack uplink")
    if fport is None or data is None:
        raise ValueError("uplink has no port or payload")
    try:
        raw = base64.b64decode(data, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError("payload is not valid base64")
    node = name if name and NODE_ID_RE.match(name) else (f"LW-{eui}"[:24] if eui else None)
    if not node or not NODE_ID_RE.match(node):
        raise ValueError("uplink has no usable device name or DevEUI")
    best = max((r for r in rx if r[0] is not None), key=lambda r: r[0], default=(None, None, None))
    return node, int(fport), raw, (int(best[0]) if best[0] is not None else None), best[1], best[2]


@router.post("/api/lorawan/uplink")
def lorawan_uplink(body: Dict[str, Any] = Body(...), event: Optional[str] = Query(default=None),
                   x_km_token: Optional[str] = Header(default=None)):
    """Receive one uplink from the network server, decode it and store it."""
    check_token(x_km_token)
    if event is not None and event != "up":             # ChirpStack posts join, status and ack events to the same URL
        return {"saved": False, "ignored": f"event {event}"}
    try:
        node, fport, raw, rssi, snr, gw = parse_uplink(body)
    except ValueError as e:
        raise HTTPException(422, str(e))
    if fport != SENSOR_FPORT:
        return {"saved": False, "ignored": f"port {fport}"}
    try:
        fields = decode_payload(raw)
    except ValueError as e:
        raise HTTPException(422, str(e))
    packet = NodePacket(node=node, rssi=rssi, **fields)
    store_packet(packet, {"transport": "lorawan", "snr": snr, "gw": gw})
    return {"saved": True, "next_sleep_s": NEXT_SLEEP_S}
