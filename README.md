# Future Cost Planner — India Edition

> A financial planning application for estimating future flat and car purchase costs, loan EMIs and savings requirements.

![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white) ![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)

**Highlights:** Time-series forecasting · affordability scenarios · tested financial calculations · graceful service fallbacks.

**Scope:** Planning prototype; active historical index snapshots are reconciled to supplied agency workbooks and forecasts are illustrative, not financial advice.

---

The intended public beta is an anonymous, housing-focused planner. User-defined appreciation scenarios remain available; unverified historical forecasts, automobile planning, AI, Monte Carlo and account persistence are disabled by default through server-side feature flags. See `docs/SECURITY_AUDIT.md`, `docs/PRODUCTION_READINESS.md` and `docs/PRIVACY_AND_SECURITY.md`.

An India-focused financial planning web application engineered to estimate the future cost of major asset purchases (Residential Flats and Automobiles), taking into account asset-specific compounding, down payment targets, loan EMIs, illustrative affordability references, disciplined monthly savings, and **time-series forecasting** based on reconciled RBI and DPIIT/OEA index snapshots.

---

## Release status

> **Current Phase:** Part 4A provenance safeguards, Part 4B forecasting evaluation/uncertainty improvements, and Part 4C integration hardening are implemented. The active RBI 2022–23-base housing series (18 quarters) and DPIIT/OEA 2011–12-base WPI series (56 complete quarters) were reconciled to the maintainer-supplied agency workbooks on 2026-12-26. The earlier mismatching series are superseded; publisher-side checksums are unavailable. Forecasts are illustrative and provisional source observations may be revised.
> - **FastAPI ML Service (`ml-service/main.py`):** Runs on port `8000`. Exposes `GET /health`, `GET /forecast?asset=flat&years=10`, and `GET /historical?asset=flat`.
> - **RBI House Price Index Snapshot:** `ml-service/data/rbi_hpi_data.json` — 18 current-base observations, 2022-Q2–2026-Q3, 2022-23=100; source-reconciled.
> - **DPIIT/OEA Automobile WPI Snapshot:** `ml-service/data/auto_wpi_data.json` — 56 quarterly means, 2012-Q2–2026-Q1; source-reconciled, wholesale price proxy.
> - **CPI Governance Notice:** General MoSPI Consumer Price Index is **NOT** used as a direct house price or car price index. The General CPI Housing sub-index captures only tenant rental equivalence — not capital asset acquisition prices. RBI HPI and DPIIT/OEA WPI are the intended official instruments, and are reconciled against the supplied source exports.
> - **Model Selection:** Naive, Historical CAGR, Historical Average Growth, Holt and Damped Holt candidates are compared using leakage-safe expanding-window rolling-origin validation across feasible 1-, 4-, 8-, 12- and 20-quarter horizons. RMSE is primary, with a documented simplicity tie-break. Full series is refitted for projection.
> - **Express Integration (`backend/services/forecasting.js`):** Express queries Python at startup of each request. Configurable via `ML_SERVICE_URL` and `ML_SERVICE_TIMEOUT_MS` environment variables.
> - **Request-time write isolation:** API requests only read and preprocess in memory. Processed snapshots are written only by the explicit `ml-service/scripts/ingest_data.py --write-processed` command.
> - **Part 4B/V2 Evaluation:** Expanding-window rolling-origin validation compares eligible lightweight models on identical horizons. RMSE is primary, with a documented simplicity tie-break. Raw and constrained planning rates, multi-horizon metrics and empirical uncertainty metadata are exposed.
> - **Fallback Preservation:** All three services (Python, Express, React) independently degrade gracefully. If Python is offline, Express uses deterministic CAGR. If Express is offline, React uses local JS engine.
> - **Part 4C:** Strict nested ML response validation, dependency-injected integration tests, deterministic fallback coverage, frontend API hardening, and request-time write isolation are implemented.
> - **Finalization:** Parts 5A and 5B implementation and local Part 5C deployment preparation are documented in `docs/`. No public deployment has been performed.

---

## Verified development status

See [quality evidence](docs/QUALITY_EVIDENCE.md) for nested forecast benchmarks, HTTP performance, cross-browser and accessibility acceptance, screenshot artifacts and limitations. See [database architecture and recovery](docs/DATABASE_ARCHITECTURE.md) for the isolated Mongo restore drill.

The published [2.0.0-rc.3](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/releases/tag/2.0.0-rc.3) passed all seven [final main CI jobs](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/actions/runs/51964833130). [RC4](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/releases/tag/2.0.0-rc.4) is published and passed all seven [post-merge CI jobs](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/actions/runs/51967596411). Historical local verification on 2026-12-26:

- `./scripts/test-all.sh` passed: shared engine 4/4, ML 45 passed, backend 51 passed plus Mongo integration 4/4, frontend 72 passed, Vite production build passed, and Playwright visual/journey suites passed 2/2 each.
- The shared engine retains 1,000 seeded financial scenarios and deterministic random-seed checks.
- The connected scenario laboratory exercises digital twin planning, rent-vs-buy, loan amortization/prepayment inputs, stress/sensitivity tools, Monte Carlo, and JSON report download. Loan requests map principal and annual rate explicitly.
- MLflow was executed locally with a SQLite tracking store. Historical pre-reconciliation flat and car evaluation runs completed with run IDs `2cfee8214f964c8d93764ba619edc65e` and `3a9ae920b6d0461fa68ec4d98671e783` respectively. This is local experiment evidence, not a hosted registry.
- `dvc repro --no-run-cache` completed both evaluation stages and produced `ml-service/dvc.lock`. No remote DVC storage is configured.
- Controlled drift tests pass. Hybrid semantic retrieval is indexed locally with the pinned `all-MiniLM-L6-v2` revision: Recall@1 0.98, Recall@3 1.00, MRR 0.99 and citation accuracy 1.00 across 50 fixed queries. Unrelated questions abstain and missing model/index conditions retain explicit lexical fallback.
- PDF and CSV report exports are implemented and tested. Anonymous reports are generated locally; saved-analysis exports use an authenticated owner-scoped backend route.
- A local MLflow server registered forecast artifacts and loaded the selected model for a serving prediction. This historical registry run is not evidence for serving the new source-reconciled models. DVC remains reproducible locally without a configured remote.
- `npm audit --audit-level=high` is clean for backend and frontend, and `pip-audit -r ml-service/requirements.txt` reports no known vulnerabilities.

Outstanding stable-release scope: production SMTP, hosted infrastructure and observability, production backup/restore, and independent security/accessibility review. RBI/OEA source-cell reconciliation, Docker runtime, Redis and CI verification are complete for RC3. Publisher-signed source checksums remain unavailable. See [production readiness](docs/PRODUCTION_READINESS.md), [release checklist](docs/RELEASE_CHECKLIST.md) and [source-workbook reconciliation](docs/SOURCE_WORKBOOK_RECONCILIATION.md).

### Architecture

```mermaid
flowchart LR
  UI[React/Vite dashboard] -->|REST + credentials| API[Express API]
  UI -->|fallback only when API unavailable| JS[Shared JS financial engine]
  API -->|validated planning requests| ENG[Backend financial engine]
  API -->|forecast/intelligence calls| ML[FastAPI ML service]
  API --> DB[(MongoDB / test store)]
  ML --> DATA[Versioned raw data + provenance]
  ML --> EVAL[Rolling-origin evaluation]
  EVAL --> TRACK[Optional MLflow / DVC]
```

### Quick start

```bash
# ML service
cd ml-service && python -m venv venv && ./venv/bin/pip install -r requirements.txt
./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000

# API, in a second terminal
cd backend && npm ci && npm run migrate && npm run dev

# Frontend, in a third terminal
cd frontend && npm ci && npm run dev
```

For the complete local verification matrix use `./scripts/test-all.sh`. Optional MLflow/DVC dependencies are listed in `ml-service/requirements-mlops.txt`; configure a SQLite `MLFLOW_TRACKING_URI` for a local tracking run. Do not enable verified forecasting until an authoritative extract has been imported and reconciled according to `docs/OFFICIAL_DATA_INGESTION.md`.

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Python ML Service** | Python 3.13 + FastAPI + Uvicorn + NumPy + pytest |
| **Backend Framework** | Node.js (v24+) + Express 4 (ES Modules) |
| **Frontend Framework** | React 19 + Vite 6 |
| **Calculation Engines** | Python forecasting (primary) + JS deterministic (fallback) |
| **Test Runners** | pytest (18 ML tests) + Node.js `node --test` (106 JS tests) |
| **Data Visualization** | Recharts 3 |
| **Iconography** | Lucide React |
| **Styling** | Modular Pure CSS with CSS Custom Properties (fintech design system) |

## Engineering documentation

- [Architecture](docs/ARCHITECTURE.md)
- [ML methodology and provenance](docs/ML_METHODOLOGY.md)
- [API reference](docs/API_REFERENCE.md)
- [Testing and QA](docs/TESTING.md)
- [Deployment preparation](docs/DEPLOYMENT.md)
- [Portfolio presentation](docs/PORTFOLIO.md)
- [Finalization progress](docs/FINALIZATION_PROGRESS.md)
- [Historical data authentication record](docs/DATA_AUTHENTICATION.md)
- [Financial methodology](docs/FINANCIAL_METHODOLOGY.md)
- [Risk simulation methodology](docs/RISK_SIMULATION.md)
- [Model cards](docs/MODEL_CARDS.md)
- [Release checklist](docs/RELEASE_CHECKLIST.md)
- [Security policy](SECURITY.md)

---

## 📂 File Organization & Architecture

```
Future-Cost-Planner/
├── README.md                           # Comprehensive documentation & run guide
├── .gitignore                          # Git ignore patterns
│
├── ml-service/                         # Part 4: Python FastAPI Inflation Forecasting
│   ├── main.py                         # FastAPI app — GET /health, GET /forecast, GET /historical
│   ├── README.md                       # ML service setup, governance, and architecture notes
│   ├── requirements.txt                # fastapi, uvicorn, pydantic, numpy, pytest, httpx
│   ├── pytest.ini                      # pythonpath = . for module resolution
│   ├── venv/                           # Python 3.13 virtual environment (gitignored)
│   ├── models/
│   │   └── forecaster.py               # AssetInflationForecaster facade
│   ├── services/
│   │   ├── data_loader.py              # Provenance-aware snapshot loading & labeled sample fallback
│   │   ├── preprocessing.py            # Date normalization, missing-value handling, QoQ/YoY %, 80/20 split
│   │   ├── evaluation.py               # Rolling-origin MAE/RMSE (CAGR, Avg Growth, Holt's LTS)
│   │   └── forecasting.py              # Forecast trajectory, uncertainty fan & historical payload
│   ├── data/
│   │   ├── raw/                        # Raw snapshots of official JSON series & metadata
│   │   ├── processed/                  # Normalized processed series written by preprocessing
│   │   ├── rbi_hpi_data.json           # 56 qtly RBI All-India HPI observations (2011–2024)
│   │   ├── auto_wpi_data.json          # 52 qtly DPIIT WPI Motor Vehicles observations (2012–2024)
│   │   └── sources_metadata.json       # Source docs: agency, units, freq, date range, limitations
│   │   └── provenance_manifest.json    # Audit/retrieval metadata, status, URLs and SHA-256 checksums
│   ├── scripts/
│   │   └── ingest_data.py              # Explicit, non-fabricating snapshot validation/preprocessing CLI
│   └── tests/
│       └── test_forecast.py            # Python tests: health, forecast, historical, fallback, validation and preprocessing
│
├── backend/                            # Part 3: Node.js & Express Backend
│   ├── package.json                    # Express & CORS dependencies, test scripts
│   ├── app.js                          # Express app bootstrap, CORS, privacy logging, 404/500 handlers
│   ├── routes/
│   │   ├── health.js                   # GET /api/health (queries Python ML health)
│   │   └── plan.js                     # POST /api/plan/calculate (integrates ML or fallback + salaryGrowthRate)
│   ├── services/
│   │   ├── finance.js                  # Authoritative tested financial calculation engine
│   │   └── forecasting.js              # Python ML service client (configurable URL + timeout + validation)
│   ├── utils/
│   │   ├── validation.js               # Constants, rate normalizers & field-level input validation
│   │   └── responses.js                # Structured JSON success/error response helpers
│   └── test/
│       ├── api.test.js                 # 15 API endpoint tests (incl. salaryGrowthRate, validation, malformed JSON)
│       ├── finance.test.js             # 15 unit tests for backend finance & salary progression service
│       └── forecasting.test.js         # 4 Express <-> ML integration tests (online, offline, timeout, invalid)
│
└── frontend/                           # React 19 Client Application
    ├── index.html                      # HTML5 entry with fonts & metadata
    ├── package.json                    # Frontend dependencies and test script
    ├── vite.config.js                  # Vite bundler with /api proxy to port 5001
    ├── test/
    │   ├── finance.test.js             # 47 unit tests for frontend financial calculation engine
    │   └── calculations.test.js        # 15 unit tests for calculations.js, Indian words & salary growth
    └── src/
        ├── main.jsx                    # React root mount
        ├── App.jsx                     # Core coordinator, form state & API synchronization
        ├── App.css                     # Fintech styling (cards, tables, status indicators, ML banners)
        ├── index.css                   # Base CSS reset and design tokens
        ├── components/
        │   ├── Header.jsx              # Branding with live API / ML status pill
        │   ├── Hero.jsx                # Explanatory hero on Indian inflation compounding
        │   ├── PlanningForm.jsx        # Asset selector, INR input, sliders, preset chips
        │   ├── ResultsSection.jsx      # 6 metric cards, ML online/offline banner, formula drawer
        │   ├── AffordabilityCard.jsx   # 40% FOIR planning reference & income gap analyzer
        │   ├── ScenarioComparison.jsx  # Low, Base, and Aggressive scenario comparisons
        │   ├── ForecastInsightsCard.jsx # Historical observed index & ML uncertainty fan charts
        │   ├── GrowthChart.jsx         # Recharts multi-series trajectory graph
        │   └── EmptyState.jsx          # Validation fallback with 1-click sample loaders
        ├── services/
        │   └── api.js                  # API client with health checks & offline fallback
        └── utils/
            ├── finance.js              # Pure JavaScript calculation engine (Part 2)
            ├── calculations.js         # Compatibility re-export bridge
            ├── constants.js            # Default benchmarks, preset prices, tenure limits
            └── formatters.js           # Indian Rupee (₹), Lakhs/Crores, verbal helpers
```

---

## 🐍 Python FastAPI ML Service Architecture

### ml-service/models/forecaster.py — `AssetInflationForecaster`

The core forecasting class implements:

1. **Data Loading** from `ml-service/data/`. Falls back to clearly labeled sample mode if data files are unavailable.
2. **Expanding-Window Rolling-Origin Validation** — strictly time-ordered. No random shuffling or future leakage. Candidate models use identical forecast origins and horizons; the legacy 80/20 result remains available only as a comparison artifact.
3. **Baseline Model** — Historical CAGR: annualized compound growth from first to last observed index value.
4. **Holt's Linear Trend Smoothing** — exponential smoothing with trend component (α, β hyperparameters optimized via grid search on training data).
5. **Model Selection** — primary selection uses rolling-origin RMSE; models within 2% RMSE use a simpler-model tie-break. The selected model is refitted on the full available series.
6. **Uncertainty Fan** — uses empirical validation rate-error RMSE for the validated horizon and a documented `√t` extension beyond it. It is not a calibrated confidence interval.

### Data Sources and Verification Status

| Asset | Index | Agency | Frequency | Period |
|---|---|---|---|---|
| Flat | All-India House Price Index (HPI) | Reserve Bank of India (DBIE) | Quarterly | 2022-Q2 to 2026-Q3 | **Source-reconciled** |
| Car | WPI Manufacture of Motor Vehicles | DPIIT/OEA, Ministry of Commerce | Monthly official source, locally aggregated quarterly | 2012-Q2 to 2026-Q1 | **Source-reconciled** |

The authoritative source references are recorded in `ml-service/data/provenance_manifest.json`. RBI publishes HPI using fiscal-year quarter labels such as `Q1:2024-25`, while the checked-in snapshot uses calendar-style labels such as `2024-Q1`; fiscal Q1 maps to calendar Q2, as recorded in the reconciled source metadata. Automobile WPI quarterly observations are arithmetic means of three complete calendar months; incomplete quarters are excluded.

The active local files are source-workbook reconciled; publisher-signed checksums are unavailable. Newly imported files remain unverified until their complete observation values are reconciled against an authoritative source extract. A matching agency name, base year, or date range is not sufficient verification.

Run the reproducible local pipeline explicitly:

```bash
cd ml-service
./venv/bin/python scripts/ingest_data.py --asset flat
./venv/bin/python scripts/ingest_data.py --asset car
```

Add `--write-processed` only when intentionally generating processed snapshots. Normal API requests never write repository files.

> **⚠️ CPI Governance Notice:** The General MoSPI Consumer Price Index and its Housing sub-index are **NOT** used as direct proxies for capital asset acquisition prices. The CPI Housing sub-index captures only tenant rental-equivalence and imputed rents — it does not track property purchase prices or vehicle ex-factory costs. Capital asset planning requires the RBI All-India HPI (from property registration transaction data) and DPIIT WPI Motor Vehicles respectively.

---

## 📡 API Reference

### 1. Python FastAPI — GET /health

```bash
curl -s http://localhost:8000/health | python3 -m json.tool
```

**Example Response (HTTP 200 OK):**
```json
{
  "status": "ok",
  "service": "future-cost-planner-ml-service",
  "version": "0.1.0",
  "models_available": ["Historical CAGR Baseline", "Holt's Linear Trend Smoothing"],
  "data_sources": [
    "Reserve Bank of India (RBI All-India House Price Index)",
    "DPIIT (WPI Manufacture of Motor Vehicles)"
  ],
  "cpi_disclaimer": "General MoSPI CPI is not used as a direct proxy for capital asset acquisition prices."
}
```

---

### 2. Python FastAPI — GET /forecast

```bash
# Residential Flat, 10-year horizon
curl -s "http://localhost:8000/forecast?asset=flat&years=10" | python3 -m json.tool

# Automobile / Car, 5-year horizon
curl -s "http://localhost:8000/forecast?asset=car&years=5" | python3 -m json.tool
```

**Query Parameters:**

| Parameter | Type | Required | Values | Notes |
|---|---|---|---|---|
| `asset` | string | Yes | `flat` or `car` | Case-insensitive |
| `years` | integer | Yes | 1–25 | Clamped to valid range |

**Example Response (HTTP 200 OK — flat, 5 years):**
```json
{
  "success": true,
  "data": {
    "asset": "flat",
    "horizon_years": 5,
    "forecast": {
      "projected_annual_inflation_rate": 9.14,
      "cumulative_compounding_factor": 1.5485,
      "trajectory": [
        {
          "year": 1,
          "projected_annual_inflation": 9.14,
          "cumulative_compounding_multiplier": 1.0914,
          "uncertainty_lower_bound_percent": 8.34,
          "uncertainty_upper_bound_percent": 9.94
        }
      ]
    },
    "selected_model": {
      "name": "Historical CAGR Baseline",
      "type": "baseline",
      "mae": 7.36,
      "rmse": 9.65
    },
    "evaluation": {
      "validation_method": "expanding_window_rolling_origin",
      "training_window": "2011-Q1 to 2021-Q4",
      "holdout_window": "Rolling origins; no single holdout used for primary selection",
      "test_mae": 7.36,
      "test_rmse": 9.65,
      "note": "Primary selection uses expanding-window rolling-origin validation. Models within 2% RMSE are treated as comparable and the simpler model is preferred."
    },
    "data_source": {
      "agency": "Reserve Bank of India (DBIE Database)",
      "series_name": "RBI All-India House Price Index (HPI)",
      "base_year": "2010-11 = 100",
      "frequency": "Quarterly",
      "date_range": "2011-Q1 to 2024-Q4",
      "is_sample_mode": false,
      "cpi_distinction_notice": "Verified: General MoSPI CPI was NOT used as a direct price index."
    },
    "limitations": [
      "Long-Horizon Uncertainty Fan: Over a 5-year horizon, forecast variance expands from ±0.8% in Year 1 to ±1.8% in Year 5 due to non-linear compounding.",
      "Policy & Monetary Regimes: Time-series models extrapolate historical trends and cannot predict unexpected RBI repo rate cycles, GST rate changes, or urban master plan revisions.",
      "City-Level Divergence: The benchmark index tracks major metro aggregates; localized micro-market appreciation will vary from aggregate projections."
    ]
  }
}
```

---

### 3. Express — GET /api/health

```bash
curl -s http://localhost:5001/api/health | python3 -m json.tool
```

**Example Response — Python ML Online:**
```json
{
  "status": "ok",
  "service": "future-cost-planner-api",
  "version": "0.1.0",
  "uptime": 9.43,
  "capabilities": {
    "deterministicCalculations": true,
    "scenariosEvaluation": true,
    "trajectoryModeling": true,
    "pythonForecasting": "online"
  },
  "mlService": {
    "isOnline": true,
    "url": "http://127.0.0.1:8000"
  }
}
```

**Example Response — Python ML Offline (Fallback Active):**
```json
{
  "capabilities": {
    "pythonForecasting": "fallback_active"
  },
  "mlService": {
    "isOnline": false
  }
}
```

---

### 4. Express — POST /api/plan/calculate

```bash
curl -s -X POST http://localhost:5001/api/plan/calculate \
  -H "Content-Type: application/json" \
  -d '{
    "assetType": "Flat",
    "todayPrice": 8500000,
    "years": 5,
    "downPaymentPercent": 20,
    "interestRate": 8.5,
    "tenureYears": 20,
    "currentMonthlyIncome": 175000,
    "salaryGrowthRate": 8.0
  }' | python3 -c "import sys, json; print(json.dumps(json.load(sys.stdin), indent=2))"
```

The `plan.pythonForecasting` object varies by ML service availability:

**When Python is online:**
```json
{
  "pythonForecasting": {
    "status": "online",
    "isFallbackActive": false,
    "forecastingModel": "Historical CAGR Baseline",
    "projectedInflationRate": 9.14,
    "evaluation": { "test_mae": 7.36, "test_rmse": 9.65 }
  }
}
```

**When Python is offline:**
```json
{
  "pythonForecasting": {
    "status": "offline_fallback_active",
    "isFallbackActive": true,
    "forecastingModel": "Deterministic Compounding Baseline (Fallback)",
    "message": "Python ML forecasting engine is offline. Authoritative deterministic CAGR fallback model is actively utilized.",
    "assumedInflationRate": 6.5
  }
}
```

---

### 5. Input Validation & HTTP 400 Errors

When any input fails validation, the server returns `HTTP 400` with field-level diagnostic messages:

```bash
curl -s -X POST http://localhost:5001/api/plan/calculate \
  -H "Content-Type: application/json" \
  -d '{"assetType":"Flat","todayPrice":50000,"years":30,"downPaymentPercent":95,"interestRate":30,"tenureYears":40}'
```
```json
{
  "success": false,
  "error": "Validation Error",
  "errors": {
    "todayPrice": "Minimum planning price is ₹1,00,000 (1 Lakh).",
    "years": "Purchase horizon must be between 1 and 25 years.",
    "downPaymentPercent": "Down payment target must be between 5% and 90%.",
    "interestRate": "Loan interest rate must be between 2% and 25% p.a.",
    "tenureYears": "Tenure must be between 1 and 30 years for Flat."
  }
}
```

---

## 🔒 Privacy & CORS Governance

- **Privacy-Preserving Logs:** Request logging captures only `METHOD`, sanitized URL, status code, and latency. Payload data (monthly salaries, income values) is **never** logged to disk or console.
- **CORS Configuration:** CORS is restricted to trusted local frontend origins (`http://localhost:5173`, `http://127.0.0.1:5173`) and configurable via the `CORS_ORIGIN` environment variable.

---

## 🌡️ Long-Horizon Uncertainty

The Python service explicitly models and communicates forecast uncertainty that expands over time:

- **Mechanism:** The uncertainty fan uses empirical validation rate-error RMSE for the validated horizon and extends it using `√t` beyond that horizon.
- **Interpretation:** The returned bounds are planning uncertainty ranges, not calibrated confidence or prediction intervals. Raw and constrained bounds are both exposed.
- **Structural Limitations:** Time-series models extrapolate historical patterns. They cannot predict RBI monetary policy shifts, budget-driven demand shocks, sudden commodity price changes, or new urban policy interventions.
- **Guideline, not Guarantee:** The projected inflation rate is a *planning guideline estimate derived from historical index data*, not a precision forecast or an observed current market price.

---

## ⚙️ Environment Variables

| Variable | Service | Default | Description |
|---|---|---|---|
| `PORT` | Express | `5001` | HTTP port for Express server |
| `CORS_ORIGIN` | Express | `http://localhost:5173` | Allowed CORS origin |
| `ML_SERVICE_URL` | Express | `http://127.0.0.1:8000` | Python ML service base URL |
| `ML_SERVICE_TIMEOUT_MS` | Express | `2500` | Max wait for Python ML in ms |
| `NODE_ENV` | Express | `development` | Set `test` to skip `app.listen()` during automated tests |
| `VITE_API_URL` | Vite/React | Proxy to `:5001` | Override backend URL for production builds |

---

## 🚀 Exact macOS Run & Test Commands

### 1. Prerequisites

- **macOS** with:
  - Node.js v18.0.0+ (v24+ recommended)
  - Python 3.11+ (v3.13 recommended)
- **Ports Available:**
  - `8000` — Python FastAPI ML service
  - `5001` — Express backend (macOS AirPlay conflicts with port 5000)
  - `5173` — Vite frontend dev server

---

### 2. Install Dependencies

```bash
# Backend
cd /path/to/Future-Cost-Planner/backend
npm install

# Frontend
cd /path/to/Future-Cost-Planner/frontend
npm install

# Python ML Service (one-time venv setup)
cd /path/to/Future-Cost-Planner/ml-service
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
```

---

### 3. Run Automated Tests

```bash
# Python ML Service Tests (12 pytest tests)
cd /path/to/Future-Cost-Planner/ml-service
./venv/bin/python -m pytest tests/ -v

# Backend API, finance, and integration tests
# NOTE: socket-based tests require local TCP listen permission; dependency-injected tests do not.
cd /path/to/Future-Cost-Planner/backend
npm test

# Frontend calculation, API fallback, and finance tests
cd /path/to/Future-Cost-Planner/frontend
npm test

# Production build
npm run build
```

---

### 4. Start All Three Servers

Open three Terminal tabs:

```bash
# Terminal 1: Python FastAPI ML Service (Port 8000)
cd /path/to/Future-Cost-Planner/ml-service
./venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000
# Output: INFO: Uvicorn running on http://127.0.0.1:8000

# Terminal 2: Express Backend (Port 5001)
cd /path/to/Future-Cost-Planner/backend
PORT=5001 node app.js
# Output: [Future Cost Planner Backend] Listening on port 5001 (http://localhost:5001)

# Terminal 3: Frontend Dev Server (Port 5173)
cd /path/to/Future-Cost-Planner/frontend
npm run dev
# Output: VITE v6.x ready at http://localhost:5173/
```

Access the application at: 👉 **`http://localhost:5173/`**

> **Note:** Python must start **before** Express for the Express health endpoint to report `pythonForecasting: "online"` on the first request. If you start Express first, it simply reports `fallback_active` until Python is available.

---

### 5. Verify Live Endpoints

```bash
# Python ML: Health
curl -s http://localhost:8000/health | python3 -m json.tool

# Python ML: Flat forecast, 10 years
curl -s "http://localhost:8000/forecast?asset=flat&years=10" | python3 -m json.tool

# Python ML: Car forecast, 5 years
curl -s "http://localhost:8000/forecast?asset=car&years=5" | python3 -m json.tool

# Express: Health (should show pythonForecasting: "online" when ML is up)
curl -s http://localhost:5001/api/health | python3 -m json.tool

# Express: Full plan calculation
curl -s -X POST http://localhost:5001/api/plan/calculate \
  -H "Content-Type: application/json" \
  -d '{"assetType":"Flat","todayPrice":8500000,"years":5,"downPaymentPercent":20,"interestRate":8.5,"tenureYears":20}' \
  | python3 -c "
import sys, json
d = json.load(sys.stdin)
pf = d['data']['plan']['pythonForecasting']
print('ML Status:', pf['status'])
print('Inflation Rate Used:', d['data']['plan']['inflationRate'], '%')
print('Model:', pf.get('forecastingModel'))
"
```

---

### 6. Verify Production Build

```bash
cd /path/to/Future-Cost-Planner/frontend
npm run build
```

---

## 🚦 Status & Scope

| Part | Description | Status |
|---|---|---|
| **Part 1** | Frontend Foundation (React 19, Vite, CSS design system) | ✅ Complete |
| **Part 2** | Pure JavaScript Financial Calculation Engine | ✅ Complete |
| **Part 3** | Node.js & Express Backend with REST API | ✅ Complete |
| **Part 4A** | Historical provenance and reproducible processing safeguards | ✅ Implemented; source-reconciled |
| **Part 4B** | Forecasting methodology, evaluation, uncertainty and explainability | ✅ Implemented; methodology disclosed |
| **Part 4C** | End-to-end integration, API hardening and fallback testing | ✅ Complete; live socket checks require local execution |
| **Part 5A** | Product/UI/UX and trust improvements | ✅ Implemented locally |
| **Part 5B** | Performance, security and developer-experience hardening | ✅ Implemented locally; dependency audits await network |
| **Part 5C preparation** | Local deployment configuration | ✅ Docker/Compose prepared; container execution not verified |
| **Future** | Public deployment, accounts and database | Not started |
## Housing-first reliability mode

The public-beta configuration is intentionally conservative. Housing forecasting is enabled for the reconciled current-base series; automobile forecasting remains opt-in through release flags. Anonymous user-defined appreciation planning remains available. Server flags can explicitly enable automobile planning, AI, Monte Carlo, account persistence and experimental forecasting; see `docs/HOUSING_RELEASE_READINESS.md`.
