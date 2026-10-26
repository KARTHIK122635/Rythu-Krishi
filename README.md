# Kisan Mitra - AI-Powered Soil & Water Intelligence for Small Farmers

Team **KriSNaY** (Kavya Chevuru, Nidiginthi Yeshwanth, Jasthi Naveen, Karthik, Jayanth) - Apollo University, Chittoor / Tirupati, Andhra Pradesh.
SDGs 2, 6, 12, 13, 15 (plus 7, 1/10).

An advisor that **reads** field and weather data, **decides** what to do about water and fertiliser, and **tells** the farmer one clear action in Telugu (voice, SMS or app), always with the reason and Done/Skip feedback.

> **Status: working prototype.** Sensor and weather inputs in the demo are simulated. The engine is rule-based. No trained ML models, no real SMS/voice integration, and no field data yet.

## Run the demo

Requires Python 3.9+.

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
cd backend
../.venv/bin/uvicorn app.main:app --port 8000
```

Open http://localhost:8000 - the **Field Console**: field inputs (sliders, simulated probes) -> AI engine (72 h forecast, nutrient advisor, sensor health) -> what the farmer gets (Telugu/English phone view and SMS). The simulated clock advances 1 hour every 2 s; pick one of the 7 scenarios, drag any slider, switch English / తెలుగు, press Listen (browser speech), Done / Skip (logged to `data/feedback.jsonl`). Every slider change is sent to `POST /api/advice`, so the browser holds no decision logic.
API docs: http://localhost:8000/docs

Tests:

```bash
cd backend && ../.venv/bin/python -m pytest -q
```

## What is implemented

| Component | Where | How it works |
|---|---|---|
| Irrigation forecaster | `backend/app/engine.py` | FAO-56 bucket model, hourly. Hargreaves ET0 x crop coefficient + seepage loss, 80% rain efficiency. Irrigate only if moisture crosses the refill point within 24 h **and** < 8 mm rain is due in 24 h. Outputs litres, pump minutes, evening start. |
| Nutrient advisor | `engine.py` | Compares N/P/K (kg/ha, Soil Health Card style) with the crop-stage band. Urea / DAP / MOP dose, capped per application. Holds fertiliser if >= 15 mm rain due within 48 h. |
| Sensor health monitor | `engine.py` | Range, stuck-reading and cross-probe outlier checks. Faulty probe excluded; farmer gets a "check sensor" alert. If no probe is trustworthy, no advice is issued. |
| Telugu / English messages | `backend/app/messages.py` | Action + reason, SMS text with segment count (Telugu = 70 chars/SMS). |
| Weather | `backend/app/weather.py` | Optional live 72 h forecast from Open-Meteo (no key). |
| Field Console UI | `frontend/index.html` | Three-column console: inputs, AI engine, farmer phone/SMS; impact tracker and simulated LoRa data feed. |

Scenarios: Normal, Dry spell, Rain coming, Low N, Low N + heavy rain, Faulty sensor, Critical dry.

API: `GET /api/crops`, `GET /api/scenarios` and `/api/scenarios/{id}` (fixtures used by the tests), `POST /api/advice`, `GET /api/weather/live`, `POST /api/feedback`, `GET /api/impact`.

## Honest limitations (read before presenting)

- **Crop and nutrient parameters are illustrative** (`backend/app/crops.py`): Kc, refill points, root depth, nutrient bands and split caps are placeholders that must be validated against FAO-56, ANGRAU / ICAR guidance and the Soil Health Card before any field use.
- **Telugu text has not been reviewed by a native speaker.** Review `messages.py` before the pilot.
- Crops: paddy, groundnut, tomato, maize (all parameters illustrative).
- **Paddy** is modelled with a soil-moisture refill point (alternate wetting and drying style), a simplification of flooded-field practice.
- **Impact figures** (water ~14.6 lakh L, urea ~25 kg, ~300 kWh, ~0.3 t CO2e per acre per season) come from the project brief and are **unvalidated estimates**.
- Sensor ingestion from ESP32/LoRa nodes, SMS gateway (DLT), Bhashini voice, database, authentication and the LSTM / XGBoost models are **planned, not built**.
- The name "Kisan e-Mitra" is an existing government chatbot - check trademark/name clash before launch.
- Verify scheme and regulatory details (PMKSY, PM-KUSUM, Soil Health Card, DPDP Act 2023) on official sites.

## Roadmap

1. Pilot of 10-20 farms near Tirupati (one season, control plots) to collect real data.
2. Sensor ingestion API and TimescaleDB storage; LSTM moisture forecaster trained on pilot data.
3. SMS (DLT-registered) and Bhashini Telugu voice; React PWA.
4. 1,000 farms in Chittoor via FPOs and Rythu Seva / Rythu Bharosa Kendras, then Andhra Pradesh.
