# Security audit

## Historical audit and updated evidence

The original entries below document the early audit, not the current completion status. RC4 final CI passed Mongo, Redis, browser, Docker and dependency checks. The current incremental HTTP hardening tests and remaining independent review scope are documented in [QUALITY_EVIDENCE.md](QUALITY_EVIDENCE.md).

## Scope

Reviewed React API usage, Express middleware/routes, FastAPI release gates, optional authentication/storage, feature flags, logging and dependency configuration. This is an engineering audit, not a penetration test or legal certification.

## Findings and remediation

| Severity | Finding | Location | Status |
|---|---|---|---|
| High | Disabled AI, Monte Carlo, account and automobile routes were reachable directly through Express despite hidden UI controls. | `backend/routes/financial-intelligence.js`, `backend/routes/auth.js`, `backend/routes/workspace.js`, `backend/routes/plan.js` | Fixed with server-side feature gates; Python gates remain in place. |
| Medium | Session login did not revoke an earlier session for the same user. | `backend/services/auth-store.js` | Fixed with session rotation/revocation. |
| Medium | State-changing cookie requests did not have an explicit origin check. | `backend/app.js` | Added same-host/allowlisted-origin CSRF guard; cookies remain HttpOnly/SameSite=Strict. |
| Medium | Workspace payloads accepted Mongo-style operator/dotted keys. | `backend/routes/workspace.js` | Added recursive key validation. |
| Low | Operational logs had no correlation identifier. | `backend/app.js` | Added `X-Request-ID`; request bodies remain excluded. |
| External | Mongoose/database-backed persistence has not been installed or integration-tested. | `backend/db/connection.js`, `backend/db/models.js` | Persistence remains disabled by default and unverified. |

No evidence was found of browser `localStorage` token storage, hardcoded credentials, user-controlled SSRF targets, raw financial payload logging or unrestricted shell/filesystem tools. This does not establish absolute security.

Dependency audit commands were attempted but npm registry DNS blocked both npm audits; `pip_audit` is not installed. No vulnerability result is claimed.

Direct production-flag FastAPI checks returned `403` for automobile forecasting, AI chat and Monte Carlo, and `503` for unverified housing forecasting. Express has matching route gates; socket-bound HTTP execution was unavailable in the sandbox.

## Remaining risks

The in-memory authentication store is not suitable for multi-process production use. MongoDB repository methods still need to be wired and tested before persistence can be enabled. Rate limits are process-local. Production deployment should use HTTPS, a reverse proxy, secret management, backups and external monitoring.
