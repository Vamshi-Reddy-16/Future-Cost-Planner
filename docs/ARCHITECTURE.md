# Architecture

Future Cost Planner is a three-service local application:

```mermaid
flowchart LR
  UI[React + Vite] -->|/api/plan/calculate| API[Express API]
  API -->|/forecast and /historical| ML[FastAPI forecasting service]
  ML --> DATA[(Checked-in snapshots + provenance manifest)]
  API --> CALC[Authoritative financial calculation engine]
  CALC --> UI
  ML -. unavailable .-> FALLBACK[Deterministic Express fallback]
  API -. unavailable .-> CLIENT[Deterministic browser fallback]
```

The browser owns user interaction and a deterministic calculation fallback. Express validates inputs, calls FastAPI with a bounded timeout, validates the complete nested response, and combines the forecast with the financial engine. FastAPI loads historical snapshots, preprocesses them in memory for requests, evaluates lightweight statistical models, and returns provenance and limitations.

Repository writes are isolated to the explicit ingestion CLI. Normal forecast and historical requests do not write processed data or source files.

## Service boundaries

- Frontend: port 5173; Vite proxies `/api` to Express during development.
- Express: port 5001; `POST /api/plan/calculate` and `GET /api/health`.
- FastAPI: port 8000; `GET /health`, `GET /forecast`, and `GET /historical`.

The application has no accounts, database, authentication or public deployment dependency.
