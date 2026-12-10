# Rythu Krishi (Kisan Mitra Prototype)

**Rythu Krishi** is an AI-powered agricultural intelligence platform designed to help farmers make smarter farming decisions through soil health monitoring, intelligent irrigation recommendations, nutrient management, weather forecasting, and Telugu voice-assisted guidance. Features separate, user-friendly **Farmer** and **Admin / Technician** dashboards built atop Team KriSNaY's Kisan Mitra engine.

> **Current Prototype Status:** Sensor inputs and demo scenarios are simulated by default, crop and nutrient parameters are illustrative (awaiting ANGRAU / KVK agronomist validation), and decisions come from a deterministic rule-based Python engine (FAO-56 water balance + ICAR-style split-capped nutrient rules). No trained ML models, live SMS gateway, or Bhashini speech server are active yet.

---

## 1. Problem Statement

Small and marginal farmers (under 2 hectares) make up roughly 86–89% of agricultural holdings in India and face recurring water and nutrient stress:

- Flood irrigation and calendar-based watering often waste scarce groundwater even when rain is imminent or soil moisture is adequate.
- Blanket fertiliser application increases input cost and causes nutrient runoff when applied ahead of heavy rain.
- Existing agricultural telemetry consoles are built for engineers—requiring farmers with limited literacy or English proficiency to interpret percentages, NPK numbers, and technical charts.

---

## 2. Project Objectives

- Deliver **one clear, actionable recommendation** (water, fertiliser, or sensor check) in **spoken-style Telugu and English** with a plain-language reason.
- Provide **two genuinely distinct interfaces**: a mobile-first, voice-assisted **Farmer Mode** and a data-rich **Admin / Technician Mode**.
- Enforce **strict data provenance and agricultural safety**: label simulated data as `DEMO`, withhold unsupported precise doses when sensor readings are missing/stale/faulty, and never automate physical pump switching.
- Keep the **Python decision engine as the single source of truth**, paired with a parity-tested JavaScript standalone port for offline/static previews.

---

## 3. Main Features

- **Soil Health Monitoring:** Multi-probe volumetric soil moisture tracking with cross-probe anomaly detection (missing, out-of-range, stuck, and median-outlier checks).
- **Intelligent Irrigation Recommendations:** Hourly FAO-56 bucket water balance using Hargreaves $ET_0$, crop coefficients ($K_c$), seepage loss, 80% rain efficiency, and 24-hour lookahead (with evening 18:00 scheduling where safe).
- **Nutrient Management:** Soil Health Card–style N/P/K comparisons (kg/ha) against crop-stage target bands, calculating Urea / DAP / MOP doses per acre with split-application caps and 48-hour heavy-rain hold logic ($\ge 15\text{ mm}$).
- **Weather Forecasting:** Live 72–96 hour forecasts via **Open-Meteo** (free, no key required) or optional **AccuWeather** API, manual **India Meteorological Department (IMD)** district category entry (conservative lower-bound rain for irrigation, upper-bound rain for fertiliser hold), plus simulated sliders for testing.
- **Sensor Health Monitoring:** Automatic exclusion of faulty probes and suppression of advice (`no_data`) when no reliable probe remains or real node readings are stale.
- **Telugu Farmer Assistance & Voice Interaction:** Telugu-first mobile cards, agricultural SVG illustrations, Web Speech API microphone input (`మాట్లాడండి`) and text-to-speech (`వినండి`) where supported by the browser, plus preset tap chips, typed question fallback, and honest capability/permission warnings.
- **Farmer Dashboard & Onboarding:** Welcome role selection, 4-tab mobile navigation (`హోమ్`, `నా పొలం`, `సలహాలు`, `చరిత్ర`), 8-step visual field registration (plus technician-assisted registration), and basic-phone SMS formatting with UCS-2 / GSM-7 segment counts.
- **Admin / Technician Dashboard:** KPI cards, 7 simulated demo scenarios, 72-hour soil moisture and weather SVG charts, NPK target-band bars, real `/api/ingest` & LoRaWAN node table, feedback monitoring, system capability matrix, operational logs, and passcode-protected configuration.

---

## 4. Dual Interfaces

### Farmer Mode
- **Target user:** Rural farmer in Andhra Pradesh using a budget Android phone on variable connectivity.
- **Experience:** Opens in Telugu by default with large typography (`Noto Sans Telugu`), natural green (`#246B39`) on cream (`#F4F6F1`) contrast, clear status badge (`బాగుంది` / `జాగ్రత్త` / `అత్యవసరం`), large touch buttons (`వినండి`, `చేశాను`, `తర్వాత చేస్తాను`, `సహాయం కావాలి`), and zero NPK sliders or raw diagnostic graphs.
- **Offline caching:** Caches active farmer profile, last successful advice, and live weather in `localStorage` with prominent cached timestamps and a `Retry` control on API failure.

### Admin / Technician Mode
- **Target user:** Agricultural technicians, researchers, and system operators.
- **Experience:** Responsive sidebar layout with 4 sections:
  1. **Overview & AI Engine:** System KPIs, 72-h FAO-56 forecast trajectory, NPK target bands, farmer output/SMS preview, and unvalidated brief impact estimates.
  2. **Sensor Monitoring:** Interactive moisture/NPK sliders, probe fault simulation, missing/stale safety testing, live packet stream, and real `/api/nodes` packet inspection.
  3. **Weather Monitoring:** Simulated, Live (Open-Meteo / AccuWeather), and IMD manual bulletin entry with 72-h temperature/rain chart.
  4. **System & Admin Tools:** Farmer/field registry, technician-assisted onboarding, self-reported feedback table, active-vs-planned capability status, operational logs, and passcode-protected configuration (`X-KM-Admin-Passcode`).

---

## 5. System Architecture

```text
Browser (Welcome Gate -> Farmer Mode / Admin Mode)
  frontend/index.html + ES modules in frontend/src/
          │  JSON / HTTP (/api/*)
          ▼
FastAPI Application (backend/app/main.py)
  ├── Engine (Source of Truth): engine.py, crops.py, messages.py, imd.py, weather.py
  ├── Dual-Mode & Safety:       profiles.py, system.py, assistant.py
  └── Hardware Intake:          ingest.py, lorawan.py
          │
          ▼
Local File Storage (data/, gitignored runtime files)
  farmers.json · feedback.jsonl · history.jsonl · readings.jsonl · admin_config.json
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full endpoint schemas, data-provenance rules, and frontend module layout, and [docs/SOURCES.md](docs/SOURCES.md) for cited agricultural and emission sources.

---

## 6. Technology Stack

Detected directly in the repository:

- **Backend:** Python 3.9+ (tested on Python 3.14), FastAPI (`>=0.110`), Pydantic, Uvicorn (`>=0.29`), Python standard library (`urllib`, `math`, `statistics`, `json`, `struct`).
- **Frontend:** Vanilla HTML5, CSS3 (custom design tokens + `Noto Sans Telugu` / `IBM Plex Sans` / `Bricolage Grotesque`), native browser ES modules (`frontend/src/`), inline SVG charts & illustrations, Web Speech API (`SpeechRecognition` / `speechSynthesis`), `localStorage`.
- **Standalone & Parity Tooling:** Python build scripts (`tools/build_standalone.py`, `tools/build_presentation.py`), JavaScript engine port (`frontend/km-local.js`), Node.js (`v24+`) parity verifier (`tools/parity_test.mjs`).
- **Testing:** `pytest` + `httpx` / FastAPI `TestClient`.
- **Deployment Configs (reference / unexecuted):** Docker (`deploy/Dockerfile`), Docker Compose (`deploy/docker-compose.yml`), Caddy (`deploy/Caddyfile`), ChirpStack v4, Mosquitto, PostgreSQL 14, Redis 7.
- **Hardware Firmware (reference / uncompiled):** PlatformIO C++ for ESP32 (`hardware/firmware_lora/`, `hardware/firmware_4g/`).

---

## 7. Installation & Setup

### Requirements
- Python 3.9 or higher
- Optional: Node.js (to run JS–Python parity verification)

### Backend Setup

**macOS / Linux:**
```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
```

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\pip install -r backend\requirements.txt
```

### Frontend Setup
No separate `npm install` or bundler step is required. FastAPI serves `frontend/index.html` at `/` and native ES modules from `/static/src/...`.

---

## 8. Environment Configuration

Copy variables from [.env.example](.env.example) (or [deploy/.env.example](deploy/.env.example) for Docker deployment) into your environment—never commit `.env` or real keys:

| Variable | Purpose | Required |
|---|---|---|
| `ACCUWEATHER_API_KEY` | Enables official AccuWeather API in `Live` weather mode (falls back to Open-Meteo if unset) | Optional |
| `KM_INGEST_TOKEN` | Enforces `X-KM-Token` header auth on `/api/ingest`, `/api/nodes/{node}/latest`, and `/api/lorawan/uplink` | Optional |
| `KM_ADMIN_PASSCODE` | Passcode for `X-KM-Admin-Passcode` on `/api/admin/config` and `DELETE /api/farmers/{id}` (defaults to demo passcode `krisnay-admin` if unset) | Optional |

---

## 9. How to Run the Application

**macOS / Linux:**
```bash
cd backend
../.venv/bin/uvicorn app.main:app --port 8000
```

**Windows (PowerShell):**
```powershell
cd backend
..\.venv\Scripts\uvicorn app.main:app --port 8000
```

Open `http://localhost:8000` (interactive API docs at `http://localhost:8000/docs`).

**Standalone Single-File Build (No Python Server):**
Open `dist/kisan-mitra-console.html` directly in a browser (runs the parity-tested JS engine port in `frontend/km-local.js`; only optional live Open-Meteo weather requires internet). Rebuild standalone and presentation bundles after UI/engine updates:

```bash
python tools/build_standalone.py && python tools/build_presentation.py
```

---

## 10. API Integration Overview

- **Core Decision & Scenarios:** `GET /api/health`, `GET /api/crops`, `GET /api/scenarios`, `GET /api/scenarios/{scenario_id}`, `POST /api/advice`, `GET /api/impact`
- **Farmer Mode & Provenance:** `GET/POST /api/farmers`, `PUT/DELETE /api/farmers/{farmer_id}`, `POST /api/farmer/advice`, `POST /api/farmer/ask`, `GET/POST /api/feedback`, `GET /api/history`
- **Weather:** `GET /api/weather/live`, `GET /api/weather/locations`, `GET /api/imd/rain-classes`, `POST /api/weather/imd`
- **Hardware & Admin Operations:** `POST /api/ingest`, `GET /api/nodes`, `GET /api/nodes/{node}/latest`, `POST /api/lorawan/uplink`, `GET /api/system/status`, `GET /api/admin/logs`, `POST /api/admin/verify`, `GET/POST /api/admin/config`

---

## 11. Hardware Integration Overview

`hardware/` contains a reference design for a solar-powered ESP32 field node (`KM-01`) and village gateway:
- `hardware/firmware_lora/`: Compact 21-byte binary LoRaWAN payload (IN865), decoded in `backend/app/lorawan.py` from ChirpStack v4 or The Things Stack webhooks (`/api/lorawan/uplink`).
- `hardware/firmware_4g/`: Alternative JSON-over-HTTP node design posting to `/api/ingest`.
- `hardware/BUILD_GUIDE.md` & `hardware/GATEWAY_GUIDE.md`: Wiring diagrams (`diagrams/`, `print/`), BOM CSVs, and calibration helpers (`hardware/tools/`).

> **Hardware Status:** Designed as a reference architecture; **not yet built, compiled, or field-tested on physical hardware.** The 21-byte payload decoder and ingestion APIs are tested via unit tests.

---

## 12. Testing Instructions

**Backend unit & API tests:**
```bash
cd backend
pytest -q
```

**JS–Python engine parity verification:**
```bash
python tools/gen_parity_cases.py cases.json
node tools/parity_test.mjs cases.json
```

---

## 13. Current Implementation Status

| Category | Status | Details |
|---|---|---|
| FAO-56 irrigation & nutrient rules | **Working** | Deterministic Python implementation (`engine.py`) + exact JS port (`km-local.js`) |
| Cross-probe sensor health monitor | **Working** | Detects missing, out-of-range, stuck, and median-outlier probes |
| Dual-mode Farmer & Admin UI | **Working** | Bilingual Telugu/English responsive UI backed by FastAPI + `localStorage` fallback cache |
| Weather integrations | **Working / Partial** | Open-Meteo live sync & IMD manual entry verified; AccuWeather tested on fixtures (no live key run) |
| Node intake & LoRaWAN decoder | **Working (API)** | `/api/ingest` and `/api/lorawan/uplink` unit-tested; no live field hardware connected |
| Browser speech (STT / TTS) | **Browser-dependent** | Uses Web Speech API with explicit fallback chips/text input and honest unsupported/permission warnings |
| Sensor readings & crop bands | **Simulated / Illustrative** | Scenario simulator (`KM-01`) and illustrative `crops.py` / `IMPACT_PER_ACRE` values awaiting pilot validation |
| ML models, Bhashini, SMS, TimescaleDB | **Planned (Not Built)** | LSTM, XGBoost, Isolation Forest, Bhashini speech server, DLT SMS gateway, and DB storage are roadmap items |

---

## 14. Future Enhancements

1. Field pilot across 10–20 farms in Tirupati / Chittoor to calibrate crop parameters and collect real sensor and yield data.
2. Native-speaker review of all Telugu advisories with local KVK / RBK agronomists.
3. Integration of Bhashini server-side Telugu ASR/TTS and DLT-registered SMS alerts.
4. PostgreSQL + TimescaleDB telemetry storage and trained ML models (LSTM moisture forecasting, XGBoost nutrient advisor) once pilot data exists.

---

## 15. Contributors

- **Team KriSNaY** (The Apollo University, Chittoor / Tirupati, Andhra Pradesh): Kavya Chevuru, Nidiginti Yeswanth, Anandha Lakshmi, Naveen Babu Jasti, R. Sriroop Reddy
- **Rythu Krishi Redesign & Repository Maintainer:** [KARTHIK122635](https://github.com/KARTHIK122635)
