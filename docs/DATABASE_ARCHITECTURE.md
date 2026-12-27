# Database architecture

Mongoose persists users, sessions, financial profiles, goals, saved analyses, contributions and optional conversations. The configured `MONGODB_URI` supports local MongoDB or Atlas; the application maintains its anonymous planning scope when accounts are disabled. Session expiry and owner-scoped queries are tested against isolated real MongoDB instances.

```mermaid
flowchart LR
  Client[React planner] --> API[Express API]
  API --> Guard[Authentication and ownership checks]
  Guard --> Mongo[(MongoDB)]
  API --> Redis[(Redis rate limiter)]
  API --> ML[FastAPI forecasting and simulation]
```

## Local recovery verification

The Docker CI workflow creates a disposable fixture database, dumps it to a compressed archive, restores under a **different** database name, and verifies the planning record and secondary index. It never touches a hosted or personal database. The isolated Compose stack is removed after the CI job. This is recovery-mechanism evidence, not a proof of production RPO/RTO, encrypted storage or full account recovery.

Hosted MongoDB, retention, encrypted off-site backups, recovery objectives and credential rotation remain deployment tasks. Do not run destructive restore operations against the primary database without an approved recovery plan.
