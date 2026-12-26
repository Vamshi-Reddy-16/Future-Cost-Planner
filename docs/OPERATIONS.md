# Operations

## Health and startup

- Express: `GET /api/health` reports API and ML availability; `GET /api/persistence/health` reports optional database status.
- FastAPI: `GET /health` reports model/data capabilities.
- Start locally with the documented three-service commands in `docs/DEPLOYMENT.md`.

## Incident response

1. Preserve the `X-Request-ID`, timestamp, endpoint and status code without collecting request bodies.
2. Check API and ML health endpoints, then verify feature flags and recent data freshness metadata.
3. Disable optional features through environment flags if an upstream dependency is unsafe.
4. Roll back the application image/configuration to the last tested artifact; do not edit historical data in place.

## Data and persistence operations

Before future persistence enablement, configure MongoDB backups, restore drills, retention and account-deletion verification. Reconcile authenticated housing data before changing provenance status. Dependency updates require lockfile review, tests, audit output and a rollback plan.
