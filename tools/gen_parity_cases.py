"""Generate randomised requests + the Python engine's answers for tools/parity_test.mjs."""
from __future__ import annotations

import json
import random
import sys
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from fastapi.testclient import TestClient   # noqa: E402

from app import scenarios                    # noqa: E402
from app.crops import CROPS, STAGES          # noqa: E402
from app.imd import RAIN_CLASSES, forecast_from_imd   # noqa: E402
from app.main import app                     # noqa: E402

client = TestClient(app)
rng = random.Random(20261026)


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S")


def rain_pattern():
    r = [0.0] * 72
    for _ in range(rng.choice([0, 0, 1, 2, 3])):
        at, dur, mm = rng.randrange(0, 60), rng.randint(1, 8), rng.choice([2, 5, 8, 12, 20, 40, 0.25, 0.1])
        for h in range(at, min(72, at + dur)):
            r[h] += round(mm / dur, rng.choice([1, 2, 3]))
    return r


def probes(m):
    hist = [round(m + 0.12 * (5 - i) + rng.uniform(-0.3, 0.3), 2) for i in range(6)]
    ps = [{"id": f"P{i + 1}", "readings": [round(v + off, 2) for v in hist]} for i, off in enumerate((0.6, -0.4, -0.2))]
    kind = rng.choice(["ok"] * 6 + ["flat", "outlier", "range", "all_bad", "two"])
    if kind == "flat":
        ps[1]["readings"] = [2.1] * 6
    elif kind == "outlier":
        ps[2]["readings"] = [round(v + rng.choice([-14, 15]), 2) for v in hist]
    elif kind == "range":
        ps[0]["readings"][-1] = 75.0
    elif kind == "all_bad":
        for p in ps:
            p["readings"] = [0.0] * 6
    elif kind == "two":
        ps = ps[:2]
        ps[1]["readings"] = [round(v + 11, 2) for v in hist]
    return ps


def case_random():
    crop = rng.choice(list(CROPS))
    c = CROPS[crop]
    start = datetime(2026, rng.randint(1, 12), rng.randint(1, 28), rng.randint(0, 23), 0)
    tmax = round(rng.uniform(26, 41), 1)
    npk = None if rng.random() < 0.05 else {k: round(rng.uniform(lo * 0.5, hi * 1.3), 1)
                                           for k, (lo, hi) in c["npk_band"]["mid"].items()}
    rain = rain_pattern()
    w = {"start": iso(start), "tmax": [tmax, round(tmax + rng.uniform(-3, 3), 1), round(tmax + rng.uniform(-3, 3), 1)],
         "tmin": [round(tmax - rng.uniform(6, 11), 1)] * 3, "rain_mm_hourly": rain}
    if rng.random() < 0.4:
        w["source"] = {"name": rng.choice(["Open-Meteo", "AccuWeather", "IMD district forecast (entered manually)"]),
                       "location": rng.choice(["Tirupati", "Chittoor"]),
                       "fetched_at": rng.choice([None, iso(start + timedelta(minutes=53))])}
    if rng.random() < 0.25:
        w["rain_upper_mm_hourly"] = [round(x * rng.choice([1, 2, 6]), 2) for x in rain]
    m = rng.uniform(c["wilting_point"] - 3, c["field_capacity"] + 3)
    return {"field": {"crop": crop, "stage": rng.choice(STAGES), "area_acres": rng.choice([0.5, 1, 2, 3.3]),
                      "pump_lpm": rng.choice([180, 360, 540, 600]), "latitude": rng.choice([13.63, 13.63, 17.4]),
                      "irrigation_efficiency": rng.choice([0.75, 0.75, 0.6, 0.9])},
            "probes": probes(m), "npk": npk, "weather": w}


def scenario_cases():
    out = []
    for s in scenarios.ORDER:
        sc = scenarios.build(s)
        out.append({"field": {k: sc["field"][k] for k in ("crop", "stage", "area_acres", "pump_lpm")},
                    "probes": sc["probes"], "npk": sc["npk"], "weather": sc["weather"]})
    return out


def main(n=300):
    advice = []
    for body in scenario_cases() + [case_random() for _ in range(n)]:
        r = client.post("/api/advice", json=body)
        assert r.status_code == 200, (r.status_code, r.text, body)
        advice.append({"request": body, "expected": r.json()})

    imd = []
    ids = [c["id"] for c in RAIN_CLASSES]
    for _ in range(40):
        days = [{"tmax": round(rng.uniform(28, 40), 1), "tmin": round(rng.uniform(18, 27), 1), "rain_category": rng.choice(ids)}
                for _ in range(rng.randint(1, 5))]
        start = datetime(2026, rng.randint(1, 12), rng.randint(1, 28), rng.randint(0, 23), 0)
        exp = forecast_from_imd(rng.choice(["tirupati", "chittoor"]), days, start, "2026-10-26")
        imd.append({"location": exp["location"].lower(), "days": days, "start": iso(start), "expected": exp})
    Path(sys.argv[1]).write_text(json.dumps({"advice": advice, "imd": imd, "classes": [
        {"mm": mm, "label": __import__("app.imd", fromlist=["x"]).classify_rain(mm)["label"]}
        for mm in (0, 0.05, 0.1, 2.4, 2.45, 2.5, 15.5, 15.55, 15.6, 64.4, 64.5, 115.5, 115.6, 204.4, 204.5, 400)]}))
    print(f"wrote {len(advice)} advice cases, {len(imd)} IMD cases")


if __name__ == "__main__":
    main()
