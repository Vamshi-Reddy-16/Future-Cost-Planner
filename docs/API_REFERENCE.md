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

Successful responses preserve the existing `{ success: true, data: { plan, scenarios, chartData } }` contract. `plan.pythonForecasting` contains status, fallback state, selected model, raw and planning rates, evaluation metrics, uncertainty, provenance and limitations. Invalid finance inputs return HTTP 400 with field-level errors. Invalid FastAPI payloads never propagate to the client; Express activates the deterministic asset-specific fallback.

## FastAPI endpoints

- `GET /health`
- `GET /forecast?asset=flat&years=5`
- `GET /historical?asset=flat`

FastAPI responses include `data_source`, provenance status, observation counts, model metadata, validation metrics and limitations. Unverified and synthetic modes are explicit.
