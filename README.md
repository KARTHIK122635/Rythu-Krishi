# Kisan Mitra - AI-Powered Soil & Water Intelligence for Small Farmers

Team **KriSNaY** (Kavya Chevuru, Nidiginti Yeswanth, Anandha Lakshmi, Naveen Babu Jasti, R. Sriroop Reddy) - Apollo University, Chittoor / Tirupati, Andhra Pradesh.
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

**AccuWeather (optional).** accuweather.com web pages cannot be scraped (their terms forbid it), so the console uses their official API. Get a key at https://developer.accuweather.com, then start the server with it:

```bash
export ACCUWEATHER_API_KEY="your-key"
cd backend && ../.venv/bin/uvicorn app.main:app --port 8000
```

In Live mode every water and fertiliser message cites the forecast it used (source, location, sync time, rain in 24/48 h, high temperature), in English and Telugu, and the AI engine panels show the same inputs with a link to the source. Choose *Provider: AccuWeather* in the Weather Forecast card. The AccuWeather code path follows the published API docs and is unit-tested against sample payloads, but has **not been run against a live key**. The free tier gives 12 hourly + 5 daily forecasts, so hours after +12 h are estimated from daily rain totals (the console says so). Without a key, or if AccuWeather fails, it falls back to Open-Meteo and shows a warning. Check current API terms and quotas on their site.

**Single-file version (no server needed):** `dist/kisan-mitra-console.html` is the whole console plus an in-browser JavaScript port of the engine. Double-click it, or send it to anyone; only the optional Live forecast needs internet (AccuWeather needs the Python server and a key, so the file falls back to Open-Meteo). Rebuild it after any change to the engine or UI:

```bash
.venv/bin/python tools/build_standalone.py
```

The JS port (`frontend/km-local.js`) must match the Python engine, which stays the source of truth. Check with the parity test (randomised requests through both engines, outputs compared exactly):

```bash
.venv/bin/python tools/gen_parity_cases.py /tmp/cases.json && node tools/parity_test.mjs /tmp/cases.json
```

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
| Weather forecast | `backend/app/weather.py` | Live 96 h hourly forecast + daily summary for Tirupati / Chittoor / Madanapalle. **Open-Meteo** by default (free, no key); **AccuWeather** official API when `ACCUWEATHER_API_KEY` is set. Console has a Simulated / Live switch, a temperature + rain graph, and re-syncs every 15 min. |
| Field Console UI | `frontend/index.html` | Three-column console: inputs, AI engine, farmer phone/SMS; impact tracker and simulated LoRa data feed. |

Scenarios: Normal, Dry spell, Rain coming, Low N, Low N + heavy rain, Faulty sensor, Critical dry.

API: `GET /api/crops`, `GET /api/scenarios` and `/api/scenarios/{id}` (fixtures used by the tests), `POST /api/advice`, `GET /api/weather/live` and `/api/weather/locations`, `POST /api/feedback`, `GET /api/impact`.

## India Meteorological Department (IMD) data

IMD is the official source, but its APIs (https://api.imd.gov.in) are not open: IMD's own API note says organisations must follow IMD's terms and contact its nodal officer, and access uses JWT credentials and IP whitelisting. Without credentials the endpoints return 401, so **no automatic IMD feed is wired in**, and the web pages are not scraped. What the console does today:

- **IMD tab** in the Weather Forecast card: type in the district forecast from https://mausam.imd.gov.in (Forecast -> District-wise) or the KVK / District Agromet Unit advisory (issued Tuesdays and Fridays): max/min temperature and IMD's rain category for up to 4 days. The whole engine then runs on it and cites "official IMD forecast ... bulletin of <date>".
- **IMD rainfall categories** (very light 0.1-2.4 mm, light 2.5-15.5, moderate 15.6-64.4, heavy 64.5-115.5, very heavy 115.6-204.4, extremely heavy above that, per 24 h) label the rain in the engine panel. Verify the thresholds on the IMD site.
- Because IMD gives a category, not mm, irrigation uses the category's **lower** bound (never skip watering on rain that may not come) and the fertiliser-wash-off hold uses the **upper** bound (never fertilise ahead of possibly heavy rain). Rain is spread evenly over each day.
- API: `POST /api/weather/imd`, `GET /api/imd/rain-classes`.

**To automate it:** email IMD's nodal officer for API access (contact in the IMD API note: https://mausam.imd.gov.in/Forecast/marquee_data/API_doc.pdf), then add an IMD provider in `backend/app/weather.py` using the field names in https://api.imd.gov.in/public/api_reference.html. The rest of the console needs no change.

## Honest limitations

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

## Sources and validation

Every figure in the presentation is tied to a source or labelled as our estimate. The register (what each source supports, what we checked, and its status) is `presentation/sources.json`; it is shown in the deck (key **S**) and written to `docs/SOURCES.md` when the presentation is built. Impact factors currently used: grid 0.675 kg CO2/kWh (CEA CO2 Baseline Database v22.0, FY 2025-26) and urea 4.16 kg CO2e/kg (our derivation from Fertilizers Europe / IFS Proceedings 805 and IPCC 2006 Vol. 4 Ch. 11; about 2.7 for continuously flooded paddy).

## Hardware (field node)

`hardware/` holds the first design of the solar-powered LoRaWAN field node and the village gateway: `BUILD_GUIDE.md`, `GATEWAY_GUIDE.md`, `bom.csv`, `gateway_bom.csv`, wiring pictures (`diagrams/*.png` in a Fritzing-like style, `breadboard_wiring.png`, `esp32_pinout.png`, `board_connections.png`, `wiring.svg`), ESP32 firmware (`firmware_lora/`, PlatformIO) and helper scripts (fake node, NPK calibration fit, LoRa airtime). A node sends a 21-byte message; the network server (ChirpStack or The Things Stack) forwards it to `POST /api/lorawan/uplink`, which decodes it and stores it in `data/readings.jsonl` (`GET /api/nodes/{node}/latest` reads it back). Set `KM_INGEST_TOKEN` to require a token. `POST /api/ingest` accepts JSON packets from the older 4G design (`hardware/firmware_4g/`). **Status: designed, not yet built or tested on real hardware, and the firmware has not been compiled.** The payload codec (C++ and Python), the server bridge (79 backend tests) and the airtime calculator are tested. The deck's kit price (about 9,100 rupees) leaves out the charge controller, enclosure, mounting, wiring and the gateway.

## Pilot server (ChirpStack)

`deploy/` holds a Docker Compose kit for a self-hosted ChirpStack LoRaWAN network server (IN865), the Kisan Mitra backend and Caddy for HTTPS, with a runbook (`deploy/README.md`), a backup script and hardening notes. **Status: written from ChirpStack's official example and documentation, not yet run** (Docker was not available where it was written); try it on a test server first.
