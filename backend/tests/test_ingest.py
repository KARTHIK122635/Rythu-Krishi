import json

import pytest
from fastapi.testclient import TestClient

from app import ingest, main

client = TestClient(main.app)

GOOD = {"node": "KM-01", "fw": "0.1", "seq": 7, "m": [33.6, 32.9, 33.0], "n": 305, "p": 23, "k": 160,
        "ta": 31.2, "rh": 55, "bat": 3.92, "rssi": -97}


@pytest.fixture(autouse=True)
def tmp_store(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest, "READINGS_FILE", tmp_path / "readings.jsonl")
    monkeypatch.delenv("KM_INGEST_TOKEN", raising=False)


def test_ingest_saves_and_tells_node_when_to_wake():
    r = client.post("/api/ingest", json=GOOD)
    assert r.status_code == 200
    assert r.json() == {"saved": True, "next_sleep_s": 1800}
    row = json.loads(ingest.READINGS_FILE.read_text().splitlines()[0])
    assert row["node"] == "KM-01" and row["m"] == [33.6, 32.9, 33.0] and "received_at" in row


def test_failed_probe_is_stored_as_null_not_zero():
    r = client.post("/api/ingest", json={**GOOD, "m": [33.6, None, 33.0], "n": None})
    assert r.status_code == 200
    row = json.loads(ingest.READINGS_FILE.read_text().splitlines()[0])
    assert row["m"][1] is None and row["n"] is None


@pytest.mark.parametrize("bad", [
    {"m": []},                    # no probes
    {"m": [140.0]},               # impossible moisture
    {"node": "bad node!"},        # unsafe id
    {"n": -5},                    # negative nutrient
    {"bat": 99},                  # impossible battery voltage
])
def test_rejects_bad_packets(bad):
    r = client.post("/api/ingest", json={**GOOD, **bad})
    assert r.status_code == 422
    assert not ingest.READINGS_FILE.exists()


def test_token_is_enforced_when_configured(monkeypatch):
    monkeypatch.setenv("KM_INGEST_TOKEN", "secret")
    assert client.post("/api/ingest", json=GOOD).status_code == 401
    assert client.post("/api/ingest", json=GOOD, headers={"X-KM-Token": "wrong"}).status_code == 401
    assert client.post("/api/ingest", json=GOOD, headers={"X-KM-Token": "secret"}).status_code == 200


def test_latest_returns_newest_first_for_one_node_only():
    for seq in (1, 2, 3):
        client.post("/api/ingest", json={**GOOD, "seq": seq})
    client.post("/api/ingest", json={**GOOD, "node": "KM-02", "seq": 99})
    got = client.get("/api/nodes/KM-01/latest?limit=2").json()["readings"]
    assert [r["seq"] for r in got] == [3, 2]
    assert client.get("/api/nodes/KM-09/latest").json()["readings"] == []


def test_uncalibrated_node_sends_raw_nutrients_and_null_calibrated_values():
    r = client.post("/api/ingest", json={**GOOD, "n": None, "p": None, "k": None, "nr": 120, "pr": 15, "kr": 90})
    assert r.status_code == 200
    row = json.loads(ingest.READINGS_FILE.read_text().splitlines()[0])
    assert row["n"] is None and row["nr"] == 120
