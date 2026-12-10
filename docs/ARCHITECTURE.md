# Kisan Mitra Architecture

**Organisation:** KriSNaY, The Apollo University

**Decision Source of Truth:** Python FastAPI backend (`backend/app/engine.py`, `backend/app/messages.py`, `backend/app/crops.py`, `backend/app/imd.py`)

---

## 1. High-Level System Design

Kisan Mitra separates the **authoritative Python agricultural decision engine**, **file-backed telemetry/profile storage**, and **dual-mode browser interfaces** (Farmer Mode and Admin / Technician Mode):

```text
+-------------------------------------------------------------------+
|                   Frontend (frontend/index.html + src/)           |
|                                                                   |
|  WelcomeGate  --->  Farmer Mode (Telugu-first, mobile-first)      |
|               --->  Admin / Technician Mode (Desktop/tablet)      |
|                                                                   |
|  Context & Services: LanguageContext, UserModeContext,            |
|  api.js, farmer.js, weather.js, voice.js (Web Speech + localStorage)|
+---------------------------------+---------------------------------+
                                  | JSON over HTTP (/api/*)
                                  v
+-------------------------------------------------------------------+
|                  FastAPI Backend (backend/app/)                   |
|                                                                   |
|  Core Engine (Source of Truth)                                    |
|   - engine.py      : FAO-56 Hargreaves ET0, bucket balance, NPK   |
|                      gap & split caps, cross-probe sensor health  |
|   - messages.py    : Telugu & English advice + SMS segment builder|
|   - crops.py       : Illustrative crop/NPK tables                 |
|   - imd.py         : IMD 24h rain class lower/upper bounds        |
|   - weather.py     : Open-Meteo + AccuWeather normaliser          |
|                                                                   |
|  Dual-Interface & Telemetry Routers                               |
|   - profiles.py    : /api/farmers CRUD + sowing-date stage calc   |
|   - assistant.py   : /api/farmer/ask rule-based bilingual Q&A     |
|   - system.py      : /api/farmer/advice provenance wrapper,       |
|                      /api/nodes, /api/feedback, /api/history,     |
|                      /api/system/status, /api/admin/*             |
|   - ingest.py      : /api/ingest & /api/nodes/{node}/latest       |
|   - lorawan.py     : /api/lorawan/uplink (21-byte decoder)        |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                  Runtime Data Files (data/)                       |
|   - farmers.json   - feedback.jsonl   - history.jsonl             |
|   - readings.jsonl - admin_config.json                            |
+-------------------------------------------------------------------+
```

---

## 2. Backend Endpoints

### Existing Preserved Endpoints
- `GET /api/health` — Backend liveness and version.
- `GET /api/crops` — Illustrative crop parameters and NPK target bands.
- `GET /api/scenarios`, `GET /api/scenarios/{scenario_id}` — Seven deterministic synthetic demo fixtures.
- `POST /api/advice` — Authoritative decision + bilingual advice + SMS calculation.
- `GET /api/weather/live`, `GET /api/weather/locations` — Open-Meteo (default) or AccuWeather (when `ACCUWEATHER_API_KEY` is configured).
- `GET /api/imd/rain-classes`, `POST /api/weather/imd` — Official IMD 24-hour category definitions and manual bulletin conversion.
- `POST /api/feedback` — Logs farmer action responses (`done`, `skip`, `later`, `help`) to `data/feedback.jsonl` with `self_reported: true, verified_outcome: false`.
- `GET /api/impact` — Season baseline savings estimates from the project brief (marked unvalidated).
- `POST /api/ingest`, `GET /api/nodes/{node}/latest`, `POST /api/lorawan/uplink` — Hardware uplink ingestion.

### Added Dual-Mode Endpoints
- `GET /api/farmers`, `POST /api/farmers`, `PUT /api/farmers/{farmer_id}`, `DELETE /api/farmers/{farmer_id}` — Farmer & field profile registry (`DELETE` requires `X-KM-Admin-Passcode`).
- `POST /api/farmer/advice` — Runs `engine.decide()` + `messages.build_advice()` with explicit provenance tracking (`simulated`, `real`, `missing`, `stale`) and safety withholding when live soil readings are missing or stale.
- `POST /api/farmer/ask` — Rule-based Telugu & English agricultural Q&A grounded strictly in the current decision, crop parameters, and weather forecast (no external LLM dependency).
- `GET /api/feedback`, `GET /api/history` — Read logged self-reported responses and saved recommendation snapshots.
- `GET /api/nodes` — Summarizes real ingested hardware nodes from `data/readings.jsonl` with freshness and cross-probe health status.
- `GET /api/system/status`, `GET /api/admin/logs` — System storage metrics, integration configuration booleans, honest active-vs-planned capability matrix, and operational ring-buffer logs.
- `POST /api/admin/verify`, `GET /api/admin/config`, `POST /api/admin/config` — Role verification and protected configuration management (`KM_ADMIN_PASSCODE`, default `krisnay-admin` for prototype evaluation).

---

## 3. Frontend Architecture (`frontend/`)

Implemented using native browser ES modules with zero runtime build dependencies:

- `frontend/index.html` — Entry shell loading styles and `src/app.js`.
- `frontend/src/styles/` — `tokens.css` (design tokens, Welcome Gate), `farmer.css` (mobile-first Telugu UI), `admin.css` (desktop/tablet monitoring UI).
- `frontend/src/context/` — `LanguageContext.js`, `UserModeContext.js`.
- `frontend/src/services/` — `api.js` (HTTP + `localStorage` cache helpers), `farmer.js`, `weather.js`, `voice.js` (Web Speech STT/TTS capability detection & explicit error states).
- `frontend/src/utils/` — `format.js`, `illustrations.js`, `provenance.js`, `simulation.js`, `charts.js`.
- `frontend/src/components/` — `common/` (`WelcomeGate.js`, `StatusBadge.js`), `farmer/` (`FarmerShell.js`, `ActionButtons.js`, `VoiceAssistant.js`, `FarmerCards.js`, `FarmerOnboarding.js`), `admin/` (`AdminShell.js`, `DecisionEngineView.js`, `SensorMonitoring.js`, `WeatherMonitoring.js`, `AdminTools.js`).
- `frontend/src/pages/` — `FarmerHome.js`, `FarmerField.js`, `FarmerAdvice.js`, `FarmerHistory.js`, `AdminDashboard.js`, `SensorMonitoringPage.js`, `WeatherMonitoringPage.js`, `SystemHealthPage.js`.

---

## 4. Standalone & Presentation Build Pipeline

- `frontend/km-local.js` — Parity-tested JavaScript port of `engine.py`, `messages.py`, `imd.py`, and `weather.py` plus a `/api/*` `fetch()` shim backed by `localStorage` for offline/no-server static operation.
- `tools/build_standalone.py` — Bundles `frontend/src/styles/*.css`, `frontend/km-local.js`, and all ES modules in `frontend/src/` into `dist/kisan-mitra-console.html` (keeping `km-local.js` as the first `<script>` tag for parity testing).
- `tools/build_presentation.py` — Embeds `km-local.js` and `dist/kisan-mitra-console.html` into `dist/kisan-mitra-presentation.html`.
- `tools/gen_parity_cases.py` + `tools/parity_test.mjs` — Compares 307 advice requests, 40 IMD conversions, and 16 rainfall-class boundaries between Python and `dist/kisan-mitra-console.html`.

---

## 5. Data Provenance, Safety & Honest Capability Status

- **Active & Functional:** FAO-56 rule-based irrigation balance, ICAR-style split-capped nutrient gaps, cross-probe moisture anomaly detection, Open-Meteo live forecasts, manual IMD bulletin parsing, LoRaWAN/4G uplink ingestion, bilingual UI/SMS generation, browser `localStorage` caching for last advice & profiles.
- **Simulated / Illustrative:** Demo scenario soil probes (`KM-01`), crop tables (`crops.py`), brief-level season impact baselines (`IMPACT_PER_ACRE`), and unreviewed Telugu templates.
- **Planned (Not Built):** Trained LSTM / XGBoost / Isolation Forest models, Bhashini Telugu ASR/TTS server integration, DLT SMS gateway, PostgreSQL/TimescaleDB storage, and Service Worker full-offline asset caching.
