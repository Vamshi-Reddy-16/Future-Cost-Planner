# Production readiness

## Public-beta defaults

Housing planning and user-defined appreciation scenarios are enabled. Verified-data public forecasting is required. Automobile planning, AI, Monte Carlo, account persistence and experimental forecasting are disabled unless explicitly enabled by server flags.

## Status

- Anonymous deterministic planner: implemented and regression-tested.
- Feature gates: implemented in Express and FastAPI.
- Forecasting: main enables source-reconciled housing forecasts; publisher-side checksums unavailable and the short series limits model evidence.
- Database persistence: isolated real-Mongo integration verified; production deployment remains required.
- CI workflow: configured for Mongo, Playwright, audits and Docker; final RC3 main CI passed all seven jobs.
- Docker files: Compose runtime and real Redis integration verified in GitHub-hosted CI.
- Browser automation: connected Playwright journeys and visual snapshots pass locally; independent accessibility review remains open.

## Release blockers

| Category | Blocker | Required action |
|---|---|---|
| Critical | None identified in reviewed anonymous release scope. | Re-run independent security review before public launch. |
| High | Current HPI has only two four-quarter validation folds, and source-side checksums are unavailable. | Monitor official revisions, update snapshots and validate longer series as available. |
| High | Production SMTP, deployment secrets and backed-up database infrastructure are not configured. | Configure and exercise only in an approved production environment. |
| High | Hosted MLflow/DVC/observability are not configured. | Provision only after explicit approval and operational review. |
| Medium | Independent security and accessibility review remains outstanding. | Complete review before stable public launch. |
