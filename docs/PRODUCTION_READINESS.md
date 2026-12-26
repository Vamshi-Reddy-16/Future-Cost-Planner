# Production readiness

## Public-beta defaults

Housing planning and user-defined appreciation scenarios are enabled. Verified-data public forecasting is required. Automobile planning, AI, Monte Carlo, account persistence and experimental forecasting are disabled unless explicitly enabled by server flags.

## Status

- Anonymous deterministic planner: implemented and regression-tested.
- Feature gates: implemented in Express and FastAPI.
- Forecasting: candidate branch enables source-reconciled housing forecasts; public release still requires full verification.
- Database persistence: isolated real-Mongo integration verified; production deployment remains required.
- CI workflow: configured for Mongo, Playwright, audits and Docker; GitHub-hosted execution remains to be observed.
- Docker files: present, but full container execution is not verified here.
- Browser automation: connected Playwright journeys and visual snapshots pass locally; independent accessibility review remains open.

## Release blockers

| Category | Blocker | Required action |
|---|---|---|
| Critical | None identified in reviewed anonymous release scope. | Re-run independent security review before public launch. |
| High | Official housing observations remain unauthenticated. | Download, hash and reconcile RBI DBIE data. |
| High | Docker and real Redis are unavailable on this host. | Run Compose and distributed-rate-limit checks in Docker-capable CI. |
| High | Hosted MLflow/DVC/observability are not configured. | Provision only after explicit approval and operational review. |
| Medium | Independent security and accessibility review remains outstanding. | Complete review before stable public launch. |
