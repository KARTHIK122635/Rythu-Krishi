from datetime import datetime, timedelta
import json

import pytest
from fastapi.testclient import TestClient

from app import ingest, main, profiles, system

client = TestClient(main.app)


@pytest.fixture(autouse=True)
def isolated_storage(tmp_path, monkeypatch):
    data_dir = tmp_path / "data"
    data_dir.mkdir()
    monkeypatch.setattr(profiles, "FARMERS_FILE", data_dir / "farmers.json")
    monkeypatch.setattr(ingest, "READINGS_FILE", data_dir / "readings.jsonl")
    monkeypatch.setattr(main, "FEEDBACK_FILE", data_dir / "feedback.jsonl")
    monkeypatch.setattr(system, "DATA_DIR", data_dir)
    monkeypatch.setattr(system, "FEEDBACK_FILE", data_dir / "feedback.jsonl")
    monkeypatch.setattr(system, "HISTORY_FILE", data_dir / "history.jsonl")
    monkeypatch.setattr(system, "CONFIG_FILE", data_dir / "admin_config.json")
    monkeypatch.delenv("KM_ADMIN_PASSCODE", raising=False)
    monkeypatch.delenv("KM_INGEST_TOKEN", raising=False)


def _weather(rain_24=0.0):
    rain = [0.0] * 72
    if rain_24:
        rain[6] = rain_24
    return {
        "start": datetime.now().replace(hour=7, minute=0, second=0, microsecond=0).isoformat(),
        "tmax": [34.0, 34.0, 34.0],
        "tmin": [25.0, 25.0, 25.0],
        "rain_mm_hourly": rain,
    }


def test_farmer_profiles_crud_and_admin_guard():
    # Default demo farmer exists initially
    r = client.get("/api/farmers")
    assert r.status_code == 200
    farmers = r.json()["farmers"]
    assert farmers[0]["id"] == "demo-ramaiah" and farmers[0]["is_demo"] is True

    # New farmer registration without node defaults safely to sensor_mode='none' (no fake readings)
    create = client.post("/api/farmers", json={
        "name": "Lakshmi",
        "village": "Renigunta",
        "location": "tirupati",
        "language": "te",
        "field_name": "East Groundnut Plot",
        "crop": "groundnut",
        "area_acres": 1.5,
        "sowing_date": (datetime.now().date() - timedelta(days=30)).isoformat(),
        "irrigation_method": "drip",
        "pump_lpm": 360,
        "assisted_by_technician": True,
    })
    assert create.status_code == 200
    created = create.json()["farmer"]
    assert created["sensor_mode"] == "none"
    assert created["is_demo"] is False
    assert created["stage"] == "development"

    # Update profile
    upd = client.put(f"/api/farmers/{created['id']}", json={"area_acres": 2.0})
    assert upd.status_code == 200 and upd.json()["farmer"]["area_acres"] == 2.0

    # Delete requires admin passcode
    assert client.delete(f"/api/farmers/{created['id']}").status_code == 403
    assert client.delete(f"/api/farmers/{created['id']}", headers={"X-KM-Admin-Passcode": "wrong"}).status_code == 403
    assert client.delete(f"/api/farmers/{created['id']}", headers={"X-KM-Admin-Passcode": "krisnay-admin"}).status_code == 200


def test_farmer_advice_simulated_vs_missing_vs_stale_and_real_node():
    field = {"crop": "paddy", "stage": "development", "area_acres": 1.0, "pump_lpm": 540.0}

    # Simulated demo path sets explicit is_demo=True and reuses Python engine
    sim = client.post("/api/farmer/advice", json={
        "farmer_id": "demo-ramaiah",
        "field": field,
        "sensor_source": "simulated",
        "probes": [{"id": "P1", "readings": [34.5, 34.4, 34.3, 34.2, 34.1, 34.0]}],
        "npk": {"N": 300, "P": 22, "K": 180},
        "weather": _weather(),
        "record_history": True,
    })
    assert sim.status_code == 200
    sb = sim.json()
    assert sb["provenance"]["is_demo"] is True
    assert sb["provenance"]["sensor_source"] == "simulated"
    assert sb["provenance"]["automated_pump_control"] is False
    assert sb["decision"]["primary"] in ("irrigate_evening", "irrigate_now", "wait")

    # Missing sensor data MUST withhold irrigation/fertiliser quantities
    miss = client.post("/api/farmer/advice", json={
        "field": field,
        "sensor_source": "missing",
        "weather": _weather(rain_24=12.0),
    })
    assert miss.status_code == 200
    mb = miss.json()
    assert mb["decision"]["primary"] == "no_data"
    assert mb["provenance"]["sensor_source"] == "missing"
    assert mb["farmer_summary"]["status_level"] == "unavailable"
    assert mb["decision"]["weather_ref"]["rain_24h_mm"] == 12.0

    # Real node with stale packet is flagged stale and withholds exact doses
    old_row = {"received_at": (datetime.now() - timedelta(hours=5)).isoformat(timespec="seconds"),
               "node": "KM-REAL-1", "m": [33.5, 33.4, 33.6], "n": 250, "p": 20, "k": 150, "bat": 3.9, "rssi": -92}
    ingest.READINGS_FILE.write_text(json.dumps(old_row) + "\n", encoding="utf-8")
    stale = client.post("/api/farmer/advice", json={
        "field": field,
        "sensor_source": "real",
        "node_id": "KM-REAL-1",
        "weather": _weather(),
    }).json()
    assert stale["provenance"]["sensor_stale"] is True
    assert stale["provenance"]["sensor_source"] == "stale"
    assert stale["decision"]["primary"] == "no_data"

    # Fresh real node packets produce live non-demo recommendation
    fresh_row = {"received_at": datetime.now().isoformat(timespec="seconds"),
                 "node": "KM-REAL-2", "m": [33.9, 34.0, 34.1], "n": 310, "p": 24, "k": 170, "bat": 4.0, "rssi": -88}
    ingest.READINGS_FILE.write_text(json.dumps(fresh_row) + "\n", encoding="utf-8")
    real = client.post("/api/farmer/advice", json={
        "field": field,
        "sensor_source": "real",
        "node_id": "KM-REAL-2",
        "weather": _weather(),
    }).json()
    assert real["provenance"]["sensor_source"] == "real"
    assert real["provenance"]["sensor_stale"] is False
    assert real["provenance"]["weather_source"] == "simulated"
    assert real["decision"]["sensor_health"]["moisture_now"] == 34.0


def test_voice_assistant_answers_in_telugu_and_respects_missing_sensors():
    sc = client.get("/api/scenarios/low_n").json()
    r1 = client.post("/api/farmer/ask", json={
        "question": "ఎరువు ఎప్పుడు వేయాలి?",
        "lang": "te",
        "crop": "paddy",
        "decision": sc["decision"],
        "advice": sc["advice"],
        "provenance": {"sensor_source": "simulated", "is_demo": True},
    })
    assert r1.status_code == 200
    body1 = r1.json()
    assert body1["intent"] == "fertilizer"
    assert "యూరియా" in body1["answer_te"]
    assert "DEMO" in body1["provenance_note"]["te"]

    r2 = client.post("/api/farmer/ask", json={
        "question": "నా పొలానికి నీరు పెట్టాలా?",
        "lang": "te",
        "crop": "paddy",
        "decision": None,
        "advice": None,
        "provenance": {"sensor_source": "missing"},
    })
    assert r2.status_code == 200
    assert r2.json()["intent"] == "irrigation"
    assert "సెన్సార్" in r2.json()["answer_te"]


def test_feedback_history_nodes_system_and_admin_config():
    # Feedback supports done, skip, later, help and marks self_reported=True, verified_outcome=False
    assert client.post("/api/feedback", json={
        "scenario_id": "dry_spell", "advice_code": "irrigate_evening", "response": "later",
        "farmer_id": "demo-ramaiah", "domain": "water", "is_demo": True,
    }).status_code == 200
    fb = client.get("/api/feedback").json()
    assert fb["counts"]["later"] == 1
    assert fb["items"][0]["self_reported"] is True and fb["items"][0]["verified_outcome"] is False

    # Nodes endpoint summarizes real ingested packets
    client.post("/api/ingest", json={"node": "KM-TEST-9", "m": [35.0, 34.8, 35.1], "n": 290, "p": 21, "k": 165, "bat": 3.95, "rssi": -91})
    nodes = client.get("/api/nodes").json()["nodes"]
    assert len(nodes) == 1 and nodes[0]["node"] == "KM-TEST-9" and nodes[0]["npk_calibrated"] is True

    # System status honestly reports active vs planned modules
    st = client.get("/api/system/status").json()
    assert st["ok"] is True
    assert st["capabilities"]["fao56_irrigation_engine"] == "active_rule_based"
    assert st["capabilities"]["lstm_moisture_model"] == "planned_not_built"

    # Admin config mutation requires passcode
    assert client.post("/api/admin/config", json={"stale_threshold_minutes": 90}).status_code == 403
    assert client.post("/api/admin/verify", json={"passcode": "wrong"}).status_code == 403
    assert client.post("/api/admin/verify", json={"passcode": "krisnay-admin"}).status_code == 200
    ok = client.post("/api/admin/config", json={"stale_threshold_minutes": 90}, headers={"X-KM-Admin-Passcode": "krisnay-admin"})
    assert ok.status_code == 200 and ok.json()["config"]["stale_threshold_minutes"] == 90
