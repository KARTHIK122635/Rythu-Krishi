"""Farmer & field profile registry for Kisan Mitra.

Provides a default clearly-marked DEMO profile (Ramaiah, Chandragiri) plus
file-backed registration/updates in data/farmers.json so Farmer Onboarding and
Technician-Assisted Registration persist across sessions.
"""
from __future__ import annotations

import json
import os
import re
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field

from .crops import CROPS, STAGES
from .weather import LOCATIONS

ROOT = Path(__file__).resolve().parents[2]
FARMERS_FILE = ROOT / "data" / "farmers.json"

IRRIGATION_METHODS = ("flood", "drip", "sprinkler", "canal")

router = APIRouter()


def compute_stage(crop: str, sowing_date: Optional[str]) -> Tuple[int, str]:
    """Compute (day_of_season, stage_key) from sowing_date using CROPS[crop]['season_days']."""
    season = CROPS[crop]["season_days"]
    if not sowing_date:
        day = min(40, season)
    else:
        try:
            sd = date.fromisoformat(sowing_date[:10])
            day = max(1, min(season, (date.today() - sd).days))
        except ValueError:
            day = min(40, season)
    frac = day / season
    if frac < 0.17:
        stage = STAGES[0]
    elif frac < 0.45:
        stage = STAGES[1]
    elif frac < 0.75:
        stage = STAGES[2]
    else:
        stage = STAGES[3]
    return day, stage


def _default_sowing_date(days_ago: int = 40) -> str:
    return (date.today() - timedelta(days=days_ago)).isoformat()


def default_farmers() -> List[Dict[str, Any]]:
    """Seeded clearly-labeled DEMO profile so first-time evaluators see realistic data."""
    return [
        {
            "id": "demo-ramaiah",
            "name": "Ramaiah",
            "name_te": "రామయ్య",
            "village": "Chandragiri",
            "village_te": "చంద్రగిరి",
            "location": "tirupati",
            "language": "te",
            "field_name": "Main Paddy Plot (Demo)",
            "field_name_te": "వరి పొలం (నమూనా)",
            "crop": "paddy",
            "area_acres": 0.5,
            "sowing_date": _default_sowing_date(40),
            "irrigation_method": "flood",
            "pump_lpm": 540.0,
            "node_id": "KM-01",
            "sensor_mode": "simulated",
            "is_demo": True,
            "assisted_by_technician": False,
            "created_at": "2026-10-26T10:00:00",
        }
    ]


def _enrich(farmer: Dict[str, Any]) -> Dict[str, Any]:
    crop = farmer.get("crop", "paddy")
    if crop not in CROPS:
        crop = "paddy"
    day, stage = compute_stage(crop, farmer.get("sowing_date"))
    return {**farmer, "day_of_season": day, "stage": stage}


def load_farmers() -> List[Dict[str, Any]]:
    if not FARMERS_FILE.exists():
        return [_enrich(f) for f in default_farmers()]
    try:
        rows = json.loads(FARMERS_FILE.read_text(encoding="utf-8"))
        if not isinstance(rows, list) or not rows:
            rows = default_farmers()
    except (ValueError, OSError):
        rows = default_farmers()
    return [_enrich(f) for f in rows]


def save_farmers(rows: List[Dict[str, Any]]) -> None:
    FARMERS_FILE.parent.mkdir(parents=True, exist_ok=True)
    clean = [{k: v for k, v in r.items() if k not in ("day_of_season", "stage")} for r in rows]
    FARMERS_FILE.write_text(json.dumps(clean, indent=2, ensure_ascii=False), encoding="utf-8")


def admin_passcode() -> str:
    return os.environ.get("KM_ADMIN_PASSCODE", "krisnay-admin")


def require_admin(x_km_admin_passcode: Optional[str]) -> None:
    if x_km_admin_passcode != admin_passcode():
        raise HTTPException(403, "Administrator authorisation required (invalid or missing X-KM-Admin-Passcode)")


class FarmerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    name_te: Optional[str] = Field(default=None, max_length=80)
    village: str = Field(min_length=1, max_length=80)
    village_te: Optional[str] = Field(default=None, max_length=80)
    location: str = Field(default="tirupati")
    language: str = Field(default="te", pattern="^(te|en)$")
    field_name: str = Field(min_length=1, max_length=100)
    field_name_te: Optional[str] = Field(default=None, max_length=100)
    crop: str = Field(default="paddy")
    area_acres: float = Field(default=1.0, gt=0, le=500)
    sowing_date: Optional[str] = Field(default=None, max_length=20)
    irrigation_method: str = Field(default="flood")
    pump_lpm: float = Field(default=540.0, gt=0, le=5000)
    node_id: Optional[str] = Field(default=None, max_length=24)
    sensor_mode: str = Field(default="real", pattern="^(real|simulated|none)$")
    assisted_by_technician: bool = False


class FarmerUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    name_te: Optional[str] = Field(default=None, max_length=80)
    village: Optional[str] = Field(default=None, min_length=1, max_length=80)
    village_te: Optional[str] = Field(default=None, max_length=80)
    location: Optional[str] = None
    language: Optional[str] = Field(default=None, pattern="^(te|en)$")
    field_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    field_name_te: Optional[str] = Field(default=None, max_length=100)
    crop: Optional[str] = None
    area_acres: Optional[float] = Field(default=None, gt=0, le=500)
    sowing_date: Optional[str] = Field(default=None, max_length=20)
    irrigation_method: Optional[str] = None
    pump_lpm: Optional[float] = Field(default=None, gt=0, le=5000)
    node_id: Optional[str] = Field(default=None, max_length=24)
    sensor_mode: Optional[str] = Field(default=None, pattern="^(real|simulated|none)$")
    assisted_by_technician: Optional[bool] = None


def _validate_farmer_fields(location: Optional[str], crop: Optional[str], irrigation_method: Optional[str], sowing_date: Optional[str]) -> None:
    if location is not None and location not in LOCATIONS:
        raise HTTPException(422, f"location must be one of {list(LOCATIONS)}")
    if crop is not None and crop not in CROPS:
        raise HTTPException(422, f"crop must be one of {list(CROPS)}")
    if irrigation_method is not None and irrigation_method not in IRRIGATION_METHODS:
        raise HTTPException(422, f"irrigation_method must be one of {list(IRRIGATION_METHODS)}")
    if sowing_date is not None and sowing_date != "":
        try:
            date.fromisoformat(sowing_date[:10])
        except ValueError as e:
            raise HTTPException(422, f"invalid sowing_date: {e}") from e


def _slug(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:28] or "farmer"


@router.get("/api/farmers")
def list_farmers():
    return {"farmers": load_farmers()}


@router.post("/api/farmers")
def create_farmer(req: FarmerCreate):
    _validate_farmer_fields(req.location, req.crop, req.irrigation_method, req.sowing_date)
    rows = load_farmers()
    existing_ids = {r["id"] for r in rows}
    base_id = f"farmer-{_slug(req.name)}"
    fid = base_id
    i = 2
    while fid in existing_ids:
        fid = f"{base_id}-{i}"
        i += 1

    # New real farmer profiles must not default to simulated readings as real farm advice
    sensor_mode = req.sensor_mode
    if not req.node_id and sensor_mode == "real":
        sensor_mode = "none"

    record = {
        "id": fid,
        "name": req.name.strip(),
        "name_te": (req.name_te or req.name).strip(),
        "village": req.village.strip(),
        "village_te": (req.village_te or req.village).strip(),
        "location": req.location,
        "language": req.language,
        "field_name": req.field_name.strip(),
        "field_name_te": (req.field_name_te or req.field_name).strip(),
        "crop": req.crop,
        "area_acres": req.area_acres,
        "sowing_date": req.sowing_date or date.today().isoformat(),
        "irrigation_method": req.irrigation_method,
        "pump_lpm": req.pump_lpm,
        "node_id": req.node_id.strip() if req.node_id else None,
        "sensor_mode": sensor_mode,
        "is_demo": sensor_mode == "simulated",
        "assisted_by_technician": req.assisted_by_technician,
        "created_at": datetime.now().isoformat(timespec="seconds"),
    }
    rows.append(_enrich(record))
    save_farmers(rows)
    return {"saved": True, "farmer": rows[-1]}


@router.put("/api/farmers/{farmer_id}")
def update_farmer(farmer_id: str, req: FarmerUpdate):
    _validate_farmer_fields(req.location, req.crop, req.irrigation_method, req.sowing_date)
    rows = load_farmers()
    idx = next((i for i, r in enumerate(rows) if r["id"] == farmer_id), None)
    if idx is None:
        raise HTTPException(404, "farmer not found")
    patch = {k: v for k, v in req.model_dump().items() if v is not None}
    updated = {**rows[idx], **patch}
    if "sensor_mode" in patch:
        updated["is_demo"] = patch["sensor_mode"] == "simulated"
    if not updated.get("node_id") and updated.get("sensor_mode") == "real":
        updated["sensor_mode"] = "none"
    rows[idx] = _enrich(updated)
    save_farmers(rows)
    return {"saved": True, "farmer": rows[idx]}


@router.delete("/api/farmers/{farmer_id}")
def delete_farmer(farmer_id: str, x_km_admin_passcode: Optional[str] = Header(default=None)):
    require_admin(x_km_admin_passcode)
    if farmer_id == "demo-ramaiah":
        raise HTTPException(400, "cannot delete the built-in demo profile")
    rows = load_farmers()
    kept = [r for r in rows if r["id"] != farmer_id]
    if len(kept) == len(rows):
        raise HTTPException(404, "farmer not found")
    save_farmers(kept)
    return {"deleted": True, "id": farmer_id}
