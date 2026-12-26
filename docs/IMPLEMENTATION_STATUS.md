# Future Cost Planner 2.0 Implementation Status

This document tracks the 2.0 upgrade on the existing `v2-development` branch. It is intentionally evidence-based: a phase is only marked complete when implementation and verification both exist.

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
- Final verification also passed: `scripts/test-all.sh` returned 0, ML 41 passed, backend 47 passed, frontend 72 passed, shared 4 passed, frontend build passed, and Playwright visual smoke tests passed 2/2.

## Phase 2 — Authentic data pipeline

Status: **Partially implemented; authoritative extract access remains blocked**

The repository's RBI HPI and DPIIT/OEA WPI snapshots remain explicitly unverified. No dataset will be marked verified without observation-level reconciliation against an authoritative extract.

Added deterministic data freshness reporting based on latest observation date. Current snapshots are reported stale/unknown as appropriate; no authenticity claim was added.

On 2026-12-26, the official RBI release was rechecked. RBI now documents a 2022-23-base HPI covering 18 cities through Q4:2025-26 and directs users to the DBIE portal for time series. The portal is reachable, and its session endpoint returns a token, but the data-query endpoint rejects a direct request with `Current session is unauthorized` because the portal performs an additional encrypted RSA/AES handshake. The repository therefore still lacks a reproducible official extract and observation-level reconciliation; verified forecasting remains correctly disabled. The OEA download page also did not return an accessible extract during this run.

## Phase 3 — Advanced ML forecasting

Status: **Partially implemented; evaluation expansion pending**

Existing leakage-safe evaluation and provenance controls are retained. ARIMA/SARIMA and Ridge will only be added if the available verified data supports meaningful validation.

## Phase 4 — Database and authentication

Status: **Partially implemented; production account workflow still incomplete**

Mongoose 9.13.6 is now included with a clean npm audit. Mongo-backed User, Session, FinancialProfile, Goal, SavedAnalysis, Contribution, and Conversation models are defined with ownership indexes and TTL session expiry. Account/workspace routes select Mongo persistence when the database is connected; test mode retains the existing isolated in-memory store. `npm run migrate` creates declared indexes. Email verification, password recovery delivery, Mongo integration tests, and restart verification remain outstanding, so this phase is not complete.

## Phase 5 — Financial digital twin

Status: **Partially implemented**

Existing deterministic stress, sensitivity, and Monte Carlo code is retained. Release-gated behavior and reproducible seeds require broader API and UI verification.

## Phase 6 — Expanded planning

Status: **Partially implemented**

Existing rent-vs-buy, loan, stress, sensitivity, and affordability operations are retained. Coverage and complete user-journey verification remain outstanding.

## Phase 7 — AI financial intelligence

Status: **Partially implemented**

The existing deterministic tool orchestration, lexical retrieval, provider abstraction, and feature gates are retained. Semantic retrieval and citation enforcement remain incomplete.

## Phase 8 — Premium frontend

Status: **Partially implemented**

The existing dashboard, themes, responsive layout, charts, loading states, and feature gates are retained. Playwright light/dark desktop/mobile smoke tests now pass; broader accessibility and journey coverage remain outstanding.

## Phase 9 — MLOps

Status: **Not complete**

MLflow, DVC, model registry, and drift monitoring are not yet implemented. No superficial placeholders will be treated as completion.

## Phase 10 — Security and production engineering

Status: **Partially implemented; core controls improved**

Existing security headers, CORS, request IDs, body limits, CSRF origin checks, feature gates, and privacy-safe logs are retained. Process-local rate limiting, CSP, forecast readiness, and Mongo-backed session controls are implemented. Distributed rate limiting, observability, backups, and Python vulnerability scanning remain outstanding.

Implemented in this increment: process-local API rate limiting, CSP on the static frontend, forecast-readiness reporting, and zero-result npm audits after upgrading Vite and applying the non-breaking audit fix. Distributed rate limiting, metrics/tracing, and backup automation are still required for production.

## Phase 11 — Complete verification

Status: **Partially complete**

Automated unit/integration suites pass, Playwright visual tests pass for light/dark desktop/mobile, and npm audits for backend/frontend report zero vulnerabilities. The Python audit command reports no known vulnerabilities for `ml-service/requirements.txt`. Docker is not installed on this host, so Compose build/network verification remains outstanding; live Mongo integration and full production-like deployment checks also remain outstanding.

## Phase 12 — Cloud deployment preparation

Status: **Not complete**

No billable AWS resources will be provisioned without explicit approval.

## Release gate

Current release posture: **Local demonstration ready; public production release not yet ready.**

The live stack was verified on 2026-12-26: ML health HTTP 200, backend health HTTP 200, frontend served successfully, and plan calculation HTTP 200. The live readiness response explicitly reported `verifiedHousingForecast:false`, `freshness:stale`, and deterministic fallback active.

