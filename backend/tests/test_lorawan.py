import base64
import json

import pytest
from fastapi.testclient import TestClient

from app import ingest, main
from app.lorawan import decode_payload

client = TestClient(main.app)

# Test vectors shared with hardware/firmware_lora/test/test_payload.cpp (produced by the C++ encoder).
GOOD = "0100070d200cda0ce40131001700a00138370f5001"      # seq 7, 3 probes, calibrated NPK
RAW = "01ffff0d20ffff0ce40096000c005a011d3d0e1000"       # seq 65535, probe 2 failed, raw NPK
NONE = "010000ffffffffffffffffffffffff7fffffffff00"      # everything failed


@pytest.fixture(autouse=True)
def tmp_store(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest, "READINGS_FILE", tmp_path / "readings.jsonl")
    monkeypatch.delenv("KM_INGEST_TOKEN", raising=False)


def b64(hexstr):
    return base64.b64encode(bytes.fromhex(hexstr)).decode()


def chirpstack(hexstr, fport=10, name="KM-LW1"):
    return {"deviceInfo": {"deviceName": name, "devEui": "0102030405060708"}, "fPort": fport, "data": b64(hexstr),
            "rxInfo": [{"gatewayId": "gw-weak", "rssi": -118, "snr": -9.0}, {"gatewayId": "gw-near", "rssi": -97, "snr": 6.5}]}


def ttn(hexstr, fport=10, device_id="km-lw2"):
    return {"end_device_ids": {"device_id": device_id, "dev_eui": "0102030405060708"},
            "uplink_message": {"f_port": fport, "f_cnt": 12, "frm_payload": b64(hexstr),
                               "rx_metadata": [{"gateway_ids": {"gateway_id": "gw1"}, "rssi": -101, "snr": 4.0}]}}


def stored():
    return [json.loads(l) for l in ingest.READINGS_FILE.read_text().splitlines()]


def test_decode_calibrated_vector():
    d = decode_payload(bytes.fromhex(GOOD))
    assert d["seq"] == 7 and d["m"] == [33.6, 32.9, 33.0]
    assert (d["n"], d["p"], d["k"]) == (305.0, 23.0, 160.0)
    assert d["ta"] == 31.2 and d["rh"] == 55.0 and d["bat"] == 3.92
    assert "nr" not in d


def test_decode_raw_vector_keeps_nutrients_out_of_the_calibrated_fields():
    d = decode_payload(bytes.fromhex(RAW))
    assert d["seq"] == 65535 and d["m"] == [33.6, None, 33.0]
    assert (d["nr"], d["pr"], d["kr"]) == (150.0, 12.0, 90.0)
    assert "n" not in d and "k" not in d


def test_decode_failed_readings_are_null_not_zero():
    d = decode_payload(bytes.fromhex(NONE))
    assert d["m"] == [None, None, None] and d["ta"] is None and d["rh"] is None and d["bat"] is None
    assert d["nr"] is None and d["pr"] is None and d["kr"] is None


@pytest.mark.parametrize("bad", ["", "01" + "00" * 19, "02" + "00" * 20, GOOD + "00"])
def test_decode_rejects_wrong_length_or_version(bad):
    with pytest.raises(ValueError):
        decode_payload(bytes.fromhex(bad))


def test_chirpstack_uplink_is_stored_with_best_gateway_signal():
    r = client.post("/api/lorawan/uplink?event=up", json=chirpstack(GOOD))
    assert r.status_code == 200 and r.json()["saved"] is True
    row = stored()[0]
    assert row["node"] == "KM-LW1" and row["m"] == [33.6, 32.9, 33.0] and row["n"] == 305
    assert row["rssi"] == -97 and row["snr"] == 6.5 and row["gw"] == "gw-near" and row["transport"] == "lorawan"


def test_things_stack_uplink_is_stored():
    r = client.post("/api/lorawan/uplink", json=ttn(RAW))
    assert r.status_code == 200
    row = stored()[0]
    assert row["node"] == "km-lw2" and row["m"][1] is None and row["nr"] == 150 and row["n"] is None and row["rssi"] == -101


def test_non_uplink_events_and_other_ports_are_ignored():
    assert client.post("/api/lorawan/uplink?event=join", json=chirpstack(GOOD)).json()["saved"] is False
    assert client.post("/api/lorawan/uplink?event=up", json=chirpstack(GOOD, fport=1)).json()["saved"] is False
    assert not ingest.READINGS_FILE.exists()


def test_bad_inputs_are_rejected_without_storing():
    assert client.post("/api/lorawan/uplink", json={"hello": "world"}).status_code == 422
    bad = chirpstack(GOOD); bad["data"] = "!!!not base64!!!"
    assert client.post("/api/lorawan/uplink", json=bad).status_code == 422
    assert client.post("/api/lorawan/uplink", json=chirpstack("0100")).status_code == 422
    assert not ingest.READINGS_FILE.exists()


def test_unusable_device_name_falls_back_to_deveui():
    client.post("/api/lorawan/uplink", json=chirpstack(GOOD, name="bad name!"))
    assert stored()[0]["node"] == "LW-0102030405060708"


def test_token_is_enforced(monkeypatch):
    monkeypatch.setenv("KM_INGEST_TOKEN", "secret")
    assert client.post("/api/lorawan/uplink", json=chirpstack(GOOD)).status_code == 401
    assert client.post("/api/lorawan/uplink", json=chirpstack(GOOD), headers={"X-KM-Token": "secret"}).status_code == 200


def test_lorawan_readings_can_be_read_back_like_any_other():
    client.post("/api/lorawan/uplink", json=chirpstack(GOOD))
    got = client.get("/api/nodes/KM-LW1/latest").json()["readings"]
    assert got[0]["seq"] == 7
