# API Reference

## `GET /api/health`

Returns Express status and whether FastAPI is reachable. `pythonForecasting` is `online` or `fallback_active`.

## `POST /api/plan/calculate`

Example request:

```json
{
  "assetType": "Flat",
  "todayPrice": 8500000,
  "years": 5,
  "downPaymentPercent": 20,
  "interestRate": 8.5,
  "tenureYears": 20,
  "currentMonthlyIncome": 150000,
  "salaryGrowthRate": 11
}
```

Successful responses preserve the existing `{ success: true, data: { plan, scenarios, chartData } }` contract. `plan.pythonForecasting` contains status, fallback state, selected model, raw and planning rates, evaluation metrics, uncertainty, provenance, geographic scope and limitations. Evaluation metadata now includes candidate models, excluded models, sMAPE, MASE, bias and feasible multi-horizon fold counts. Invalid finance inputs return HTTP 400 with field-level errors. Invalid FastAPI payloads never propagate to the client; Express activates the deterministic asset-specific fallback.

## FastAPI endpoints

- `GET /health`
- `GET /forecast?asset=flat&years=5`
- `GET /historical?asset=flat`

FastAPI responses include `data_source`, provenance status, observation counts, model metadata, validation metrics, multi-horizon comparisons, interval methodology and limitations. Unverified and synthetic modes are explicit. City-specific forecasts are not exposed until authenticated city-level series are available; national benchmark fallback is disclosed rather than silently substituted.

## Financial intelligence endpoints

The following additive endpoints accept JSON profiles and return `{ success: true, data }`. They preserve the existing calculation endpoints:

- `POST /api/financial/plan` — extended profile plan and feasibility.
- `POST /api/financial/affordability` — reverse affordability by binary search.
- `POST /api/financial/optimize` — year-by-year alternatives and earliest feasible year.
- `POST /api/financial/rent-vs-buy` — common-horizon terminal wealth comparison.
- `POST /api/financial/buy-now-vs-later` — consistent-horizon comparison.
- `POST /api/financial/loan` — amortization schedule and optional one-time prepayment.
- `POST /api/financial/simulate` — seeded, bounded Monte Carlo percentiles.
- `POST /api/financial/sensitivity` — deterministic one-at-a-time sensitivity ranges.

Monte Carlo requests must use 100–20,000 simulations. Responses disclose the seed, assumptions and non-calibrated interpretation. Express forwards these requests to FastAPI with a bounded timeout and returns a safe 502/504 error on unavailable analysis.
## Authentication and workspace endpoints

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/password`, `DELETE /api/auth/account`.
- Authenticated resource endpoints: `GET/POST /api/workspace/:type`, `GET/PUT/DELETE /api/workspace/:type/:id`, where type is `profile`, `goal`, `analysis`, `contribution`, or `conversation`.
- Conversation writes require `{ persist: true }` as explicit consent.
- `GET /api/persistence/health` reports whether an optional MongoDB connection is available.

## AI endpoints

- `GET /api/ai/health` — provider configuration status; does not claim a live provider.
- `GET /api/ai/tools` — allowlisted deterministic financial tools.
- `POST /api/ai/retrieve` — offline lexical knowledge retrieval with source metadata.
- `POST /api/ai/chat` — bounded grounded assistant orchestration. Numerical outputs are returned from deterministic tools; provider and historical-data limitations are included.

The FastAPI equivalents are `/ai/health`, `/ai/tools`, `/ai/retrieve` and `/ai/chat`. Configure optional providers only on the server; see `docs/AI_SETUP.md`.
