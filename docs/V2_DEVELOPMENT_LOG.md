# V2 Development Log

## 2026-12-14 — Phase 1: Premium product redesign

### Features implemented

- Added a responsive V2 application shell with collapsible desktop sidebar, mobile navigation and compact top bar.
- Added Overview, Goal Planner, Forecast Analytics, Scenario Comparison and Methodology navigation with active-section tracking.
- Added persistent light, dark and system theme preference using local storage and OS preference detection.
- Reframed the existing calculation components into a dashboard workspace without changing financial formulas, API contracts or fallback behavior.
- Added premium bento-style hierarchy, restrained emerald accents, warm off-white/dark surfaces, responsive grids and reduced-motion-compatible transitions.
- Added clear methodology, provenance, uncertainty and planning-assumption disclosures.

### Files changed

- `frontend/src/App.jsx`
- `frontend/src/components/AppShell.jsx`
- `frontend/src/utils/theme.js`
- `frontend/src/v2.css`
- `frontend/src/index.css`
- `frontend/test/theme.test.js`
- `docs/V2_DEVELOPMENT_LOG.md`

### Verification

- Frontend tests: 68 passed.
- Production build: passed with Vite; dashboard bundle emitted at approximately 299.84 kB before gzip and chart chunks remained split.
- Backend, Python service, financial formulas, forecasting algorithms and historical datasets were not modified.

### Design decisions

- Existing financial result components remain the source of truth; V2 changes composition and presentation.
- Navigation uses scroll sections rather than a router to avoid introducing a dependency or changing existing URL/API behavior.
- Theme preference is validated and persisted under a namespaced local-storage key.
- Unverified historical-data warnings and deterministic offline behavior remain visible.

### Remaining limitations

- Real-browser visual verification and breakpoint screenshots require an available browser session.
- Saved Plans and AI Assistant are intentionally not presented as functional in Phase 1.

### Browser verification

No browser tabs were available through the automation surface during this run. Static responsive rules cover desktop, tablet and mobile layouts; real-browser interaction, visual polish and breakpoint checks remain manual review items.

### Suggested commit message

`feat(frontend): add V2 premium planning workspace shell`

## 2026-12-14 — Phase 2 & 3: Data intelligence and advanced forecasting

### Features implemented

- Added non-mutating raw snapshot quality reports covering schema errors, duplicate periods, invalid index values and missing quarters.
- Extended reproducible ingestion output with quality reports while keeping API requests read-only.
- Added Naive Last Observation, Drift-backed baseline behavior and Damped Holt Trend alongside CAGR, average-growth and Holt models.
- Added leakage-safe expanding-window evaluation at feasible 1-, 4-, 8-, 12- and 20-quarter horizons. Horizons with fewer than two folds are omitted.
- Added sMAPE, MASE and forecast bias metrics, per-horizon fold counts, candidate model lists and explicit excluded-model reasons.
- Added dataset version, geographic scope and city-forecast availability metadata. No unsupported city forecasts are exposed.
- Added multi-horizon validation disclosure to the premium Forecast Analytics card.
- Investigated official RBI HPI, NHB RESIDEX, DPIIT/OEA WPI, MoSPI CPI and RBI key-rate references. No new observations were acquired or marked verified.

### Actual inherited-snapshot results

| Asset | Primary selection | Rate | Primary folds × horizon | CAGR RMSE | Average RMSE | Holt RMSE | Damped Holt RMSE |
|---|---|---:|---:|---:|---:|---:|---:|
| Flat | Holt's Linear Trend Smoothing | 6.08% | 7 × 4 quarters | 7.43 | 7.97 | 3.75 | 4.50 |
| Car | Historical CAGR Baseline | 5.47% | 6 × 4 quarters | 2.73 | 2.69 | 3.03 | 3.23 |

Feasible horizon fold counts are flat: 1q/28, 4q/7, 8q/3, 12q/2; car: 1q/26, 4q/6, 8q/3, 12q/2. A 20-quarter result is not reported because fewer than two folds are available.

### Files changed

- `ml-service/services/evaluation.py`
- `ml-service/services/preprocessing.py`
- `ml-service/services/provenance.py`
- `ml-service/services/data_loader.py`
- `ml-service/services/forecasting.py`
- `ml-service/scripts/ingest_data.py`
- `ml-service/main.py`
- `ml-service/tests/test_forecast.py`
- `frontend/src/components/ForecastInsightsCard.jsx`
- `frontend/src/v2.css`
- `docs/DATA_AUTHENTICATION.md`
- `docs/ML_METHODOLOGY.md`
- `docs/API_REFERENCE.md`
- `ml-service/README.md`

### Verification

- Python: 20 passed, 1 existing dependency deprecation warning.
- Frontend: 68 passed.
- Frontend production build: passed.
- Backend dependency-injected/socket-free subset: financial and non-socket integration cases passed; four socket cases remain blocked by `listen EPERM` in the sandbox. Owner macOS backend baseline remains 40/40.

### Design decisions and limitations

- ARIMA/SARIMA, SARIMAX and boosting remain excluded because no appropriate dependency/external regressor history is available and the series are too short for responsible claims.
- Uncertainty remains an empirical planning range with a documented square-root extrapolation, not a calibrated prediction interval.
- The inherited datasets remain unverified; model metrics do not authenticate their observations.
- City-specific forecasting is architecture-only until authenticated city data with adequate coverage exists.

### Suggested commit message

`feat(ml): add leakage-safe multi-horizon forecasting evaluation`

## 2026-12-14 — Phases 4 & 5: Financial intelligence and Monte Carlo risk

### Features implemented

- Added isolated Python financial-intelligence services for extended profiles, acquisition costs, deterministic planning, reverse affordability, horizon optimization, rent-versus-buy, buy-now-versus-later, amortization/prepayment and sensitivity analysis.
- Added seeded NumPy Monte Carlo simulation with bounded normal shocks, correlation validation, simulation limits, percentile outputs, simulated achievement/affordability frequencies and explicit assumption disclosures.
- Added additive FastAPI `/financial/*` endpoints and Express `/api/financial/*` proxy routes with request validation, timeouts and safe unavailable-service errors.
- Added a functional V2 Financial Intelligence panel with Smart Planner, Affordability, Rent vs Buy, Loan Intelligence and Risk Simulator tools.
- Added financial and risk methodology documentation.

### Files changed

- `ml-service/services/financial_intelligence.py`
- `ml-service/main.py`
- `ml-service/tests/test_financial_intelligence.py`
- `backend/services/financial-intelligence.js`
- `backend/routes/financial-intelligence.js`
- `backend/app.js`
- `frontend/src/services/api.js`
- `frontend/src/components/FinancialIntelligencePanel.jsx`
- `frontend/src/components/AppShell.jsx`
- `frontend/src/App.jsx`
- `frontend/src/v2.css`
- `docs/FINANCIAL_METHODOLOGY.md`
- `docs/RISK_SIMULATION.md`
- `docs/API_REFERENCE.md`
- `docs/ARCHITECTURE.md`
- `README.md`

### Verification

- Python: 26 passed, 1 existing Starlette/httpx deprecation warning.
- Frontend: 68 passed.
- Frontend production build: passed.
- Backend socket-free financial/integration cases passed; socket-bound cases remain restricted by the sandbox's `listen EPERM`.

### Limitations

- Acquisition-cost rates are user-configured; no state-specific taxes or official retail-price data are inferred.
- Monte Carlo distributions and correlations are assumption-based, not empirically calibrated probabilities.
- City-specific forecasting, authenticated historical replacements, lender-specific rules, taxes and public deployment remain incomplete.

### Suggested commit message

`feat(finance): add deterministic planning and seeded risk simulation`

## Phase 6

- Added acquisition-cost controls to the financial-intelligence UI and preserved them through deterministic and Monte Carlo calculations.
- Added bounded required-salary-growth and probability-free configurable stress tools.
- Added offline lexical retrieval with provenance metadata, a checked-in knowledge manifest, and an explicit validation command.
- Added server-side OpenAI-compatible/Ollama adapter, bounded deterministic tool registry, grounded assistant orchestration, FastAPI/Express AI routes and an assistant panel.
- Verification: Python 30 passed with one existing Starlette/httpx warning; frontend 68 passed; production build passed; backend socket-free suite 21 passed and four socket-bound cases remain blocked by sandbox `listen EPERM`.
- No live LLM provider was configured or verified. Inherited historical datasets remain unverified.

## Phase 7

- Added optional Mongoose schema/connection architecture for users, profiles, goals, saved analyses, contributions and conversations.
- Added HTTP-only `SameSite=Strict` session authentication, scrypt password hashing, generic auth errors, login throttling, password change and account deletion.
- Added owner-scoped workspace resources for profiles, goals, analyses, contributions and consent-gated conversations, plus duplicate contribution protection.
- Added account UI and authenticated API helpers while preserving anonymous calculator use.
- Verification: backend auth/ownership and finance tests passed; frontend 68 passed; production build passed.
- MongoDB/Mongoose integration is not verified in this environment: MongoDB is unavailable and registry DNS prevented dependency/lockfile installation. PDF report generation, email verification and password reset remain pending rather than simulated.

## Data authentication and forecasting validation sprint

- Audited inherited provenance, loader, preprocessing, evaluation and forecast API paths. Both inherited datasets remain unverified; hashes are integrity checks only, retrieval dates are absent, and the car quarterly aggregation is not reproducible from the snapshot.
- Added `docs/DATA_VALIDATION_AUDIT.md` and `docs/HOUSING_RELEASE_READINESS.md` with exact RBI DBIE/RBI HPI owner-side acquisition and reconciliation workflow.
- Added strict CSV importer with required columns, fiscal-quarter mapping, SHA-256, retrieval metadata and `pending_reconciliation` status.
- Added server-side housing-first release flags. Public data-driven forecasts reject unverified housing data; automobile forecasting, AI, Monte Carlo, persistence and experimental forecasting default off outside tests.
- Added freshness metadata and regression tests for public rejection, feature flags and fiscal mapping.
- Verification: Python 39 passed with one existing warning; targeted backend auth/finance tests 18 passed; frontend 70 passed; production build passed. MongoDB and official source acquisition remain blocked by environment/network constraints.

## Security, reliability and production readiness sprint

- Closed direct-route feature-flag bypasses for automobile planning, AI, Monte Carlo and account persistence in Express; FastAPI release gates remain enforced for forecast, AI chat and simulation routes.
- Added session rotation/revocation, CSRF origin checks for cookie state changes, request IDs, recursive NoSQL operator-key rejection and release-default health metadata.
- Added CI workflow, security audit, production readiness, regulatory checklist, manual testing checklist, operations runbook and draft privacy notice.
- Verification: targeted backend security/auth/finance/integration tests 24 passed; Python 39 passed; frontend 70 passed; production build passed. npm audits were blocked by registry DNS, pip-audit is unavailable, Docker is not installed, and browser automation was unavailable.
