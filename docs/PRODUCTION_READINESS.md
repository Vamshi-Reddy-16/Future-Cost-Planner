# Production readiness

## Public-beta defaults

Housing planning and user-defined appreciation scenarios are enabled. Verified-data public forecasting is required. Automobile planning, AI, Monte Carlo, account persistence and experimental forecasting are disabled unless explicitly enabled by server flags.

## Status

- Anonymous deterministic planner: implemented and regression-tested.
- Feature gates: implemented in Express and FastAPI.
- Forecasting: blocked for public data-driven use while inherited data is unverified.
- Database persistence: architecture present, not verified.
- CI workflow: prepared, not executed by GitHub in this environment.
- Docker files: present, but full container execution is not verified here.
- Browser automation: unavailable in this environment; manual checklist remains open.

## Release blockers

| Category | Blocker | Required action |
|---|---|---|
| Critical | None identified in reviewed anonymous release scope. | Re-run independent security review before public launch. |
| High | Official housing observations remain unauthenticated. | Download, hash and reconcile RBI DBIE data. |
| High | MongoDB adapter is not installed/integration-tested. | Install Mongoose, regenerate lockfile and run isolated DB tests. |
| Medium | Socket-bound tests are blocked in the sandbox. | Run backend live tests on macOS/CI. |
| Deferred | Password reset, email verification, PDF reports and persistence. | Implement only after configured providers and DB verification. |
