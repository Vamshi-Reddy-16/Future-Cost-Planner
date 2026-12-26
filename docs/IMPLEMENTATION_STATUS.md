# Future Cost Planner 2.0 Implementation Status

This document tracks the 2.0 upgrade from `v2-development` through merged and published RC3. It is intentionally evidence-based: a phase is only marked complete when implementation and verification both exist.

## Phase 0 — Preservation and baseline

Status: **Complete**

- Existing modified and untracked files were inventoried before implementation.
- No pre-existing work was discarded or overwritten.
- Baseline captured on 2026-12-26:
  - ML: 39 passed, 1 existing Starlette/httpx deprecation warning.
  - Backend: 47 passed.
  - Frontend: 72 passed.
  - Frontend production build: passed.
- Baseline branch: `v2-development`.
- Baseline worktree was already dirty; those changes are preserved.

## Phase 1 — Shared financial engine

Status: **Complete for the core engine scope**

Planned evidence:

- Shared package used by backend and frontend.
- Explicit percentage/rate unit contracts and currency rounding policy.
- Regression tests, including at least 1,000 seeded scenarios.
- Verification: shared package 4/4 tests passed; existing backend 47/47 and frontend 72/72 suites remained green; frontend build passed.
- Final verification also passed: `scripts/test-all.sh` returned 0, ML 43 passed, backend 51 passed, frontend 72 passed, shared 4 passed, frontend build passed, and Playwright visual smoke tests passed 2/2 with backend and frontend web servers running.

## Phase 2 — Authentic data pipeline

Status: **Source-workbook reconciliation complete for current snapshots; automated direct retrieval and publisher-side checksums unavailable**

The active RBI 2022–23-base housing series (18 quarters) and DPIIT/OEA 2011–12-base WPI series (56 complete quarters) were reconciled to the maintainer-supplied agency workbooks on 2026-12-26. The earlier mismatching series are superseded; publisher-side checksums are unavailable. Forecasts are illustrative and provisional source observations may be revised.

Added deterministic data freshness reporting based on latest observation date. Freshness reporting is independent of source verification.

On 2026-12-26, the official RBI release was rechecked. RBI now documents a 2022-23-base HPI covering 18 cities through Q4:2025-26 and directs users to the DBIE portal for time series. The portal is reachable, and its session endpoint returns a token, but the data-query endpoint rejects a direct request with `Current session is unauthorized` because the portal performs an additional encrypted RSA/AES handshake. That direct-download attempt failed, but the maintainer subsequently supplied both original workbooks. Reconciliation and model activation were verified in PR #3.

Added `fetch_official_source.py`, `reconcile_series.py`, and `docs/OFFICIAL_DATA_INGESTION.md`. The importer keeps each HPI base-year series separate and never changes verification status automatically. Candidate imports remain `pending_reconciliation`.

## Phase 3 — Advanced ML forecasting

Status: **Source-reconciled baseline forecasting active; advanced models subject to evidence**

Existing leakage-safe evaluation and provenance controls are retained. `evaluate_models.py` now produces reproducible reports and can record metrics to MLflow when explicitly configured. Current selected models are CAGR for both assets; see MODEL_CARDS.md. Housing has two four-quarter folds and the automobile series has seven. ARIMA/SARIMA and Ridge will only be added if the available data supports meaningful validation.

## Phase 4 — Database and authentication

Status: **Complete for Mongo-backed account and session scope; email delivery requires configured SMTP**

Mongoose 9.13.6 is now included with a clean npm audit. Mongo-backed User, Session, FinancialProfile, Goal, SavedAnalysis, Contribution, and Conversation models are defined with ownership indexes and TTL session expiry. Account/workspace routes select Mongo persistence when the database is connected; test mode retains the existing isolated in-memory store. `npm run migrate` creates declared indexes. Production SMTP delivery remains unverified; local token journeys, integration and restart persistence are verified.

The isolated real-Mongo suite now passes 4/4: registration plus verification, authentication after server restart, saved-plan ownership isolation, single-use password recovery, session expiry, and TTL index verification. Local test email transport is implemented; production SMTP is configurable through environment variables. Paid cloud resources were not used.

## Phase 5 — Financial digital twin

Status: **Partially implemented; optional tracking dependencies remain environment-dependent**

Existing deterministic stress, sensitivity, and Monte Carlo code is retained. Release-gated behavior and reproducible seeds require broader API and UI verification.

Current evidence: the connected dashboard exposes ten financial-intelligence operations, including digital twin planning, seeded Monte Carlo, rent-vs-buy, loan amortization with prepayment inputs, stress testing, sensitivity, affordability, goal optimization, buy timing, and salary-target analysis. Playwright exercises rent-vs-buy, the loan schedule, Monte Carlo, and PDF/CSV report download against live ML and backend services. The 1,000-scenario shared-engine regression remains green. These features remain assumption-based planning tools, not lender or investment advice.

## Phase 6 — Expanded planning

Status: **Partially implemented**

Existing rent-vs-buy, loan, stress, sensitivity, and affordability operations are retained. Coverage and complete user-journey verification remain outstanding.

## Phase 7 — AI financial intelligence

Status: **Partially implemented**

The existing deterministic tool orchestration, provider abstraction, citations, and feature gates are retained. Retrieval now uses a persistent semantic index plus transparent lexical reranking built from the pinned `sentence-transformers/all-MiniLM-L6-v2` revision, with relevance abstention and explicit lexical fallback. A 50-query evaluation passed with hybrid Recall@1 0.98, Recall@3 1.00, MRR 0.99 and citation accuracy 1.00 on the current four-document corpus.

## Phase 8 — Premium frontend

Status: **Partially implemented**

The existing dashboard, themes, responsive layout, charts, loading states, and feature gates are retained. Playwright light/dark desktop/mobile smoke tests pass 2/2, and connected journeys pass 2/2 including rent-vs-buy, loan amortization, Monte Carlo, report download, and tablet overflow checks. PDF/CSV export and automated accessibility smoke checks passed. Full account/settings journey coverage and independent accessibility review remain outstanding.

## Phase 9 — MLOps

Status: **Partially implemented; local execution verified, production tracking not configured**

Added reproducible model-evaluation and PSI drift commands, DVC pipeline metadata, and an optional MLflow recorder that reports `not_configured` unless MLflow and a tracking URI are explicitly installed/configured. No model registry claim is made without a live tracking server.

Local evidence on 2026-12-26: MLflow SQLite evaluation completed for flat (`2cfee8214f964c8d93764ba619edc65e`) and car (`3a9ae920b6d0461fa68ec4d98671e783`); `dvc repro --force --no-run-cache` executed both stages and generated `ml-service/dvc.lock`; controlled shifted and unchanged-series drift tests passed. The pinned embedding model and persistent hybrid index are now available locally; lexical fallback remains tested for missing index/model conditions. A hosted registry, remote DVC and drift scheduling are still required for production MLOps.

Final sprint evidence: a local MLflow tracking server registered a flat forecast challenger and selected candidate, assigned model versions and aliases, and loaded the registered candidate for a deterministic serving prediction. Registry artifacts are local verification evidence only; no hosted registry is configured.

## Phase 10 — Security and production engineering

Status: **Partially implemented; core controls improved**

Existing security headers, CORS, request IDs, body limits, CSRF origin checks, feature gates, and privacy-safe logs are retained. Redis-backed distributed rate limiting is now enabled when `REDIS_URL` is configured, with explicit process-local fallback. Structured JSON request logs, Prometheus-style metrics, and guarded Mongo backup/restore scripts were added. Real Redis integration passed in CI; production backup execution and external observability remain outstanding.

Implemented in this increment: process-local/Redis API rate limiting, CSP on the static frontend, forecast-readiness reporting, structured logging, metrics, and guarded backup/restore procedures.

## Phase 11 — Complete verification

Status: **RC3 final main CI passed all seven jobs; independent review not claimed**

Historical automated unit/integration suite evidence: shared 4/4, ML 45, backend 51 plus Mongo integration 4/4, frontend 72, production build, and Playwright visual/journey suites 2/2 each. npm audits for backend/frontend report zero vulnerabilities and `pip-audit` reports no known vulnerabilities for `ml-service/requirements.txt`. Docker was unavailable on the original development host; GitHub-hosted Compose runtime and network verification passed in PR #2 and final RC3 CI. GitHub Actions includes Mongo integration, Playwright, Python audit, and Docker validation jobs; the Playwright job now creates the ML virtualenv at the repository-level path expected by its web-server configuration.

Final sprint additions: valid PDF/CSV generation, authenticated saved-analysis ownership tests, semantic RAG evaluation, retrieval abstention/fallback tests and report content tests.

## Phase 12 — Cloud deployment preparation

Status: **Not complete**

No billable AWS resources will be provisioned without explicit approval.

## Release gate

Current release posture: **Local demonstration ready; public production release not yet ready.**

The prior fallback-only live stack result was superseded by RC3 source reconciliation and public housing gate regression verification. Final merged RC3 CI: https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/actions/runs/51964833130 (7/7). The published release is `2.0.0-rc.3`; RC4 is unreleased quality hardening.

