"""Provenance-aware farmer advice, system diagnostics, node summaries,
recommendation history, operational logs, and protected admin configuration.
"""
from __future__ import annotations

import json
import os
import sys
from collections import deque
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from . import ingest
from .crops import CROPS, STAGES
from .engine import check_sensor_health, decide, weather_reference
from .messages import build_advice
from .profiles import admin_passcode, load_farmers, require_admin
from .weather import LOCATIONS, accuweather_configured

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT / "data"
FEEDBACK_FILE = DATA_DIR / "feedback.jsonl"
HISTORY_FILE = DATA_DIR / "history.jsonl"
CONFIG_FILE = DATA_DIR / "admin_config.json"

DEFAULT_CONFIG: Dict[str, Any] = {
    "default_location": "tirupati",
    "stale_threshold_minutes": 120,
    "allow_demo_in_farmer_mode": True,
    "require_expert_banner": True,
}

# In-memory operational log ring buffer (no secrets stored).
_OP_LOGS: deque[Dict[str, Any]] = deque(maxlen=200)

router = APIRouter()


def log_event(level: str, component: str, message: str) -> None:
    _OP_LOGS.append({
        "ts": datetime.now().isoformat(timespec="seconds"),
        "level": level,
        "component": component,
        "message": message,
    })


def load_config() -> Dict[str, Any]:
    if not CONFIG_FILE.exists():
        return dict(DEFAULT_CONFIG)
    try:
        data = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
        return {**DEFAULT_CONFIG, **{k: v for k, v in data.items() if k in DEFAULT_CONFIG}}
    except (ValueError, OSError):
        return dict(DEFAULT_CONFIG)


def save_config(cfg: Dict[str, Any]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    CONFIG_FILE.write_text(json.dumps(cfg, indent=2), encoding="utf-8")


def _read_jsonl(path: Path, limit: int = 200) -> List[Dict[str, Any]]:
    if not path.exists():
        return []
    rows = []
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except ValueError:
                continue
    return rows[-limit:][::-1]


def _append_jsonl(path: Path, row: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def _read_node_readings(node: str, limit: int = 12) -> List[Dict[str, Any]]:
    if not ingest.READINGS_FILE.exists():
        return []
    rows = []
    with ingest.READINGS_FILE.open("r", encoding="utf-8") as f:
        for line in f:
            try:
                r = json.loads(line)
            except ValueError:
                continue
            if r.get("node") == node:
                rows.append(r)
    return rows[-limit:]


def _moisture_label(moisture_now: Optional[float], crop: str) -> str:
    if moisture_now is None:
        return "unknown"
    c = CROPS[crop]
    if moisture_now <= c["refill_point"]:
        return "low"
    if moisture_now >= c["field_capacity"] - 1.5:
        return "high"
    return "normal"


def _farmer_status_level(decision: Optional[Dict[str, Any]], sensor_state: str) -> str:
    if sensor_state in ("missing", "stale") or not decision:
        return "unavailable"
    code = decision["primary"]
    if code in ("irrigate_now", "no_data"):
        return "urgent"
    if code in ("irrigate_evening", "fert_apply", "check_sensor", "fert_hold", "wait_rain"):
        return "attention"
    return "good"


class FarmerAdviceRequest(BaseModel):
    farmer_id: Optional[str] = None
    field: Dict[str, Any]
    sensor_source: str = Field(default="simulated", pattern="^(simulated|real|missing|stale)$")
    node_id: Optional[str] = None
    probes: Optional[List[Dict[str, Any]]] = None
    npk: Optional[Dict[str, float]] = None
    weather: Dict[str, Any]
    record_history: bool = False


@router.post("/api/farmer/advice")
def farmer_advice(req: FarmerAdviceRequest):
    """Run the authoritative Python engine with explicit data provenance and safety guards."""
    f = req.field
    crop = f.get("crop", "paddy")
    stage = f.get("stage", "development")
    if crop not in CROPS:
        raise HTTPException(422, f"crop must be one of {list(CROPS)}")
    if stage not in STAGES:
        raise HTTPException(422, f"stage must be one of {list(STAGES)}")

    cfg = load_config()
    stale_mins = int(cfg.get("stale_threshold_minutes", 120))
    w_in = req.weather
    try:
        start_dt = datetime.fromisoformat(str(w_in["start"]))
    except (KeyError, ValueError) as e:
        raise HTTPException(422, f"invalid weather.start: {e}") from e

    weather_norm = {
        "source": w_in.get("source"),
        "start": start_dt,
        "tmax": w_in["tmax"],
        "tmin": w_in["tmin"],
        "rain_mm_hourly": w_in["rain_mm_hourly"],
        "rain_upper_mm_hourly": w_in.get("rain_upper_mm_hourly"),
    }
    w_src_obj = w_in.get("source") or {}
    if w_src_obj:
        weather_kind = "imd" if "IMD" in str(w_src_obj.get("name", "")) else "live"
        weather_label = str(w_src_obj.get("name", "Live"))
    else:
        weather_kind = "simulated"
        weather_label = "Simulated"

    now_iso = datetime.now().isoformat(timespec="seconds")
    probes = req.probes or []
    npk = req.npk
    sensor_source = req.sensor_source
    sensor_updated_at = now_iso
    sensor_stale = False
    safety_reason = None

    if sensor_source == "real":
        if not req.node_id:
            sensor_source = "missing"
            safety_reason = "no_node_assigned"
        else:
            rows = _read_node_readings(req.node_id, limit=6)
            if not rows:
                sensor_source = "missing"
                sensor_updated_at = None
                safety_reason = "no_packets_received"
            else:
                latest_ts = rows[-1].get("received_at")
                sensor_updated_at = latest_ts
                try:
                    age_min = (datetime.now() - datetime.fromisoformat(latest_ts)).total_seconds() / 60.0
                except (TypeError, ValueError):
                    age_min = 99999.0
                if age_min > stale_mins:
                    sensor_source = "stale"
                    sensor_stale = True
                    safety_reason = f"last_packet_{int(age_min)}_min_ago"
                else:
                    max_m = max(len(r.get("m") or []) for r in rows)
                    probes = [
                        {"id": f"P{i + 1}", "readings": [r["m"][i] if i < len(r.get("m") or []) else None for r in rows]}
                        for i in range(max_m)
                    ]
                    lr = rows[-1]
                    if lr.get("n") is not None and lr.get("p") is not None and lr.get("k") is not None:
                        npk = {"N": float(lr["n"]), "P": float(lr["p"]), "K": float(lr["k"])}
                    else:
                        npk = None

    if sensor_source in ("missing", "stale"):
        if sensor_source == "stale" and not safety_reason:
            sensor_stale = True
            safety_reason = "stale_reading_simulated_test"
        elif sensor_source == "missing" and not safety_reason:
            sensor_updated_at = None
            safety_reason = "missing_sensor_data"

        # Weather reference only — DO NOT fabricate soil moisture or NPK doses.
        wref = weather_reference(weather_norm, float(f.get("latitude", 13.63)))
        is_stale = sensor_source == "stale"
        title_te = "సెన్సార్ సమాచారం పాతది" if is_stale else "సెన్సార్ సమాచారం లేదు"
        title_en = "Sensor data is outdated" if is_stale else "No field sensor connected"
        text_te = (
            "చివరి సెన్సార్ రీడింగ్ పాతది అయినందున నీరు మరియు ఎరువు ఖచ్చితమైన మోతాదు చెప్పలేము. దయచేసి సెన్సార్ స్థితి చూడండి."
            if is_stale
            else "ఈ పొలానికి లైవ్ సెన్సార్ రీడింగ్‌లు అందడం లేదు. తప్పుడు అంచనాలు ఇవ్వకుండా ఉండటానికి నీరు, ఎరువు మోతాదులు ఆపాము."
        )
        text_en = (
            "The latest sensor reading is outdated, so exact irrigation and fertiliser quantities are withheld. Please check the field sensor."
            if is_stale
            else "No live sensor readings are available for this field. Irrigation and fertiliser quantities are withheld to avoid unsafe guesses."
        )
        provenance = {
            "sensor_source": sensor_source,
            "sensor_updated_at": sensor_updated_at,
            "sensor_stale": is_stale,
            "safety_reason": safety_reason,
            "weather_source": weather_kind,
            "weather_provider": weather_label,
            "is_demo": weather_kind == "simulated",
            "agronomic_validation_required": True,
            "automated_pump_control": False,
        }
        return {
            "decision": {
                "primary": "no_data",
                "irrigation": {"action": "no_data", "trajectory": [], "trajectory_with_irrigation": None},
                "nutrients": {"action": "no_data", "doses": [], "rain_next_48h_mm": wref["rain_48h_mm"]},
                "sensor_health": {"status": "insufficient", "healthy_ids": [], "faulty": [], "moisture_now": None},
                "weather_ref": wref,
            },
            "advice": {
                "code": "no_data",
                "en": {"title": title_en, "text": text_en, "why": "Reliable current soil readings are required before giving exact pump or fertiliser quantities."},
                "te": {"title": title_te, "text": text_te, "why": "ఖచ్చితమైన నీరు, ఎరువు సలహా ఇవ్వడానికి తాజా నేల సెన్సార్ రీడింగ్ అవసరం."},
                "messages": [],
                "sms": {"en": {"text": f"Kisan Mitra: {text_en}", "chars": 0, "segments": 1}, "te": {"text": f"కిసాన్ మిత్ర: {text_te}", "chars": 0, "segments": 1}},
                "buttons": {"en": {"done": "Done", "skip": "Skip"}, "te": {"done": "అయింది", "skip": "వద్దు"}},
            },
            "field": f,
            "provenance": provenance,
            "farmer_summary": {
                "status_level": "unavailable",
                "moisture_level": "unknown",
                "moisture_now": None,
                "weather_condition": "rain" if wref["rain_24h_mm"] >= 8.0 else ("cloudy" if wref["rain_24h_mm"] > 0 else "sunny"),
            },
        }

    decision = decide(f, probes, npk, weather_norm)
    advice = build_advice(decision, f)
    wref = decision["weather_ref"]
    provenance = {
        "sensor_source": sensor_source,
        "sensor_updated_at": sensor_updated_at,
        "sensor_stale": False,
        "safety_reason": None,
        "weather_source": weather_kind,
        "weather_provider": weather_label,
        "is_demo": sensor_source == "simulated" or weather_kind == "simulated",
        "agronomic_validation_required": True,
        "automated_pump_control": False,
    }
    moisture_now = decision["sensor_health"]["moisture_now"]
    summary = {
        "status_level": _farmer_status_level(decision, sensor_source),
        "moisture_level": _moisture_label(moisture_now, crop),
        "moisture_now": moisture_now,
        "weather_condition": "rain" if wref["rain_24h_mm"] >= 8.0 else ("cloudy" if wref["rain_24h_mm"] > 0 else "sunny"),
    }

    if req.record_history:
        _append_jsonl(HISTORY_FILE, {
            "ts": now_iso,
            "farmer_id": req.farmer_id or "demo-ramaiah",
            "crop": crop,
            "stage": stage,
            "code": advice["code"],
            "title_en": advice["en"]["title"],
            "title_te": advice["te"]["title"],
            "text_en": advice["en"]["text"],
            "text_te": advice["te"]["text"],
            "is_demo": provenance["is_demo"],
            "sensor_source": sensor_source,
            "weather_source": weather_kind,
        })

    return {
        "decision": decision,
        "advice": advice,
        "field": f,
        "provenance": provenance,
        "farmer_summary": summary,
    }


@router.get("/api/feedback")
def list_feedback(limit: int = 100):
    rows = _read_jsonl(FEEDBACK_FILE, limit=max(1, min(limit, 500)))
    counts = {"total": len(rows), "done": 0, "skip": 0, "later": 0, "help": 0}
    enriched = []
    for r in rows:
        resp = r.get("response", "done")
        if resp in counts:
            counts[resp] += 1
        enriched.append({**r, "self_reported": True, "verified_outcome": False})
    return {"items": enriched, "counts": counts}


@router.get("/api/history")
def list_history(farmer_id: Optional[str] = None, limit: int = 100):
    n = max(1, min(limit, 300))
    hist = _read_jsonl(HISTORY_FILE, limit=n)
    fb = _read_jsonl(FEEDBACK_FILE, limit=n)
    if farmer_id:
        hist = [h for h in hist if h.get("farmer_id") == farmer_id]
        fb = [x for x in fb if not x.get("farmer_id") or x.get("farmer_id") == farmer_id]
    return {"recommendations": hist, "feedback": [{**x, "self_reported": True, "verified_outcome": False} for x in fb]}


@router.get("/api/nodes")
def list_nodes():
    """Summarize real ingested hardware nodes alongside the simulated demo node."""
    cfg = load_config()
    stale_mins = int(cfg.get("stale_threshold_minutes", 120))
    by_node: Dict[str, List[Dict[str, Any]]] = {}
    if ingest.READINGS_FILE.exists():
        with ingest.READINGS_FILE.open("r", encoding="utf-8") as f:
            for line in f:
                try:
                    r = json.loads(line)
                except ValueError:
                    continue
                nid = r.get("node")
                if nid:
                    by_node.setdefault(nid, []).append(r)

    real_nodes = []
    for nid, rows in sorted(by_node.items()):
        recent = rows[-6:]
        latest = recent[-1]
        max_m = max(len(r.get("m") or []) for r in recent)
        probes = [
            {"id": f"P{i + 1}", "readings": [r["m"][i] if i < len(r.get("m") or []) else None for r in recent]}
            for i in range(max_m)
        ]
        health = check_sensor_health(probes)
        last_ts = latest.get("received_at")
        try:
            age_min = round((datetime.now() - datetime.fromisoformat(last_ts)).total_seconds() / 60.0, 1)
        except (TypeError, ValueError):
            age_min = None
        real_nodes.append({
            "node": nid,
            "is_demo": False,
            "packets_count": len(rows),
            "last_seen": last_ts,
            "age_minutes": age_min,
            "stale": age_min is None or age_min > stale_mins,
            "transport": latest.get("transport", "4g/http"),
            "rssi": latest.get("rssi"),
            "snr": latest.get("snr"),
            "bat": latest.get("bat"),
            "ts_soil": latest.get("ts_soil"),
            "ta": latest.get("ta"),
            "rh": latest.get("rh"),
            "npk_calibrated": latest.get("n") is not None,
            "npk": {"N": latest.get("n"), "P": latest.get("p"), "K": latest.get("k")},
            "npk_raw": {"nr": latest.get("nr"), "pr": latest.get("pr"), "kr": latest.get("kr")},
            "sensor_health": health,
        })

    return {"nodes": real_nodes, "stale_threshold_minutes": stale_mins}


@router.get("/api/system/status")
def system_status():
    farmers = load_farmers()
    feedback = _read_jsonl(FEEDBACK_FILE, limit=1000)
    history = _read_jsonl(HISTORY_FILE, limit=1000)
    readings_count = 0
    if ingest.READINGS_FILE.exists():
        with ingest.READINGS_FILE.open("r", encoding="utf-8") as f:
            readings_count = sum(1 for l in f if l.strip())
    return {
        "ok": True,
        "timestamp": datetime.now().isoformat(timespec="seconds"),
        "python_version": sys.version.split()[0],
        "locations": list(LOCATIONS),
        "storage": {
            "farmers_count": len(farmers),
            "feedback_count": len(feedback),
            "history_count": len(history),
            "readings_count": readings_count,
        },
        "integrations": {
            "accuweather_key_configured": accuweather_configured(),
            "ingest_token_configured": bool(os.environ.get("KM_INGEST_TOKEN")),
            "open_meteo_provider": "available_external",
            "imd_provider": "manual_bulletin_entry",
        },
        "capabilities": {
            "fao56_irrigation_engine": "active_rule_based",
            "nutrient_advisor": "active_rule_based_illustrative_bands",
            "sensor_health_monitor": "active_rule_based",
            "lstm_moisture_model": "planned_not_built",
            "xgboost_nutrient_model": "planned_not_built",
            "isolation_forest_anomaly": "planned_not_built",
            "bhashini_voice_api": "planned_not_built",
            "sms_gateway": "planned_not_built",
            "timescaledb_storage": "planned_not_built",
        },
        "config": load_config(),
    }


@router.get("/api/admin/logs")
def admin_logs():
    return {"logs": list(_OP_LOGS)[::-1]}


@router.get("/api/admin/config")
def get_admin_config():
    return {"config": load_config()}


class AdminVerifyIn(BaseModel):
    passcode: str


@router.post("/api/admin/verify")
def verify_admin(req: AdminVerifyIn):
    ok = req.passcode == admin_passcode()
    if not ok:
        log_event("warn", "admin_auth", "Failed administrator passcode verification attempt")
        raise HTTPException(403, "Invalid administrator passcode")
    log_event("info", "admin_auth", "Administrator session authorised")
    return {"authorised": True}


class AdminConfigUpdate(BaseModel):
    default_location: Optional[str] = None
    stale_threshold_minutes: Optional[int] = Field(default=None, ge=5, le=10080)
    allow_demo_in_farmer_mode: Optional[bool] = None
    require_expert_banner: Optional[bool] = None


@router.post("/api/admin/config")
def update_admin_config(req: AdminConfigUpdate, x_km_admin_passcode: Optional[str] = Header(default=None)):
    require_admin(x_km_admin_passcode)
    cfg = load_config()
    patch = {k: v for k, v in req.model_dump().items() if v is not None}
    if "default_location" in patch and patch["default_location"] not in LOCATIONS:
        raise HTTPException(422, f"default_location must be one of {list(LOCATIONS)}")
    cfg.update(patch)
    save_config(cfg)
    log_event("info", "admin_config", f"Updated system configuration: {sorted(patch.keys())}")
    return {"saved": True, "config": cfg}
