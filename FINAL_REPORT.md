# Final Product Engineering Report

## 1. Executive summary

Future Cost Planner is a three-service React, Express and FastAPI financial planning application for residential flats and automobiles in India. Parts 1–4C were preserved. Parts 5A and 5B were completed locally, and Part 5C deployment configuration was prepared without public deployment.

The product retains its core financial calculations, forecasting methodology, provenance controls, unverified-data labels and deterministic fallback behavior. The frontend now lazy-loads chart-heavy sections, reducing the initial JavaScript bundle from approximately 698 kB to approximately 293 kB in the measured Vite build output.

## 2. Completed phases

| Area | Status |
|---|---|
| Baseline audit and recovery safety | Completed and verified locally |
| Three-service integration hardening | Implemented; socket-based final verification awaits macOS rerun |
| Fintech UI/UX refinement | Implemented locally; browser visual review awaits manual execution |
| Responsive/accessibility hardening | Implemented statically; visual breakpoint checks await browser execution |
| Financial correctness and trust | Existing formulas preserved; automated tests passing |
| ML/provenance integrity | Preserved; snapshots remain unverified |
| Performance optimization | Implemented and measured through Vite build output |
| Security/reliability | Headers, body limits, CORS controls and graceful shutdown added |
| Local deployment preparation | Dockerfiles, Compose and environment examples prepared; Docker not available here |
| Public deployment | Not performed |

## 3. Files created

- `docs/FINALIZATION_PROGRESS.md`
- `docs/ARCHITECTURE.md`
- `docs/ML_METHODOLOGY.md`
- `docs/API_REFERENCE.md`
- `docs/DEPLOYMENT.md`
- `docs/TESTING.md`
- `docs/PORTFOLIO.md`
- `docs/DATA_AUTHENTICATION.md`
- `FINAL_REPORT.md`
- `backend/.env.example`
- `frontend/.env.example`
- `ml-service/.env.example`
- `.dockerignore`
- `backend/Dockerfile`
- `frontend/Dockerfile`
- `frontend/nginx.conf`
- `ml-service/Dockerfile`
- `docker-compose.yml`
- `scripts/start-local.sh`
- `scripts/test-all.sh`
- `scripts/check-services.sh`

## 4. Files modified

- `backend/app.js` — security headers, powered-by removal and graceful SIGTERM/SIGINT shutdown.
- `backend/test/forecasting.test.js` — shared verified fixtures and socket-free regression coverage.
- `frontend/src/App.jsx` — lazy-loaded chart and forecast insight sections.
- `frontend/src/index.css` — visible focus styles and reduced-motion support.
- `frontend/src/App.css` — chart loading state.
- `frontend/src/components/Header.jsx` — product-oriented status label.
- `ml-service/data/sources_metadata.json` and `ml-service/data/raw/sources_metadata.json` — corrected governance wording so unverified snapshots are not described as verified.
- `.gitignore` — coverage, Vite and local deployment artifacts.
- `README.md` — finalization status and documentation links.
- `docs/DATA_AUTHENTICATION.md` — official-source authentication record and reproducible manual procedure.

## 5. Major design decisions

- Kept the existing three-service architecture and financial formulas.
- Used code splitting instead of adding a new frontend dependency.
- Kept strict ML response validation and corrected fixtures to match FastAPI.
- Kept unverified historical snapshots unverified.
- Used explicit environment examples and Compose service names for local deployment.
- Added API security headers without adding a dependency or changing the API contract.

## 6. UI/UX improvements

The existing fintech visual system, input form, result hierarchy, scenario cards and forecast explainability card were preserved. Copy was corrected to avoid development-stage labels, mandatory-FOIR claims, unsupported market-rate claims and ambiguous holdout terminology. Chart and forecast sections now load lazily with an accessible loading status. Keyboard focus indicators and reduced-motion behavior were added. Existing form labels, radio semantics, `aria-invalid` fields and alert messages were retained.

Responsive CSS covers mobile, tablet and desktop layouts. A real-browser visual pass at 320, 375, 430, 768, 1024, 1280 and 1440 pixels remains a manual task; no visual browser result is claimed from static inspection.

## 7. Financial correctness and trust

Existing coverage verifies compound future prices, down payment, loan principal, reducing-balance EMI, zero-interest EMI, SIP, zero-return SIP, salary growth, required income, affordability, scenarios and invalid inputs. The 40% FOIR value is presented as an illustrative planning reference, not a mandatory Indian lending rule or loan-eligibility decision. SIP returns are assumptions, not guarantees or claims about a specific fund category. Taxes, registration, insurance, maintenance and changing interest rates are excluded unless explicitly modeled. Forecasts are estimates and the application is not a licensed financial advisory service.

## 8. ML and provenance findings

The inherited flat snapshot contains 56 observations and the automobile snapshot contains 52. Both remain explicitly unverified. The flat model comparison selected Holt on the inherited snapshot; the car comparison selected CAGR under the documented 2% RMSE simplicity tolerance. Validation uses expanding-window rolling-origin evaluation with no future leakage. Planning uncertainty is empirical and heuristic, not a calibrated confidence interval. Fixed sensitivity scenarios are separate from ML forecasts. The automobile series is wholesale/ex-factory WPI and is not equivalent to retail or on-road prices.

## 9. Performance

Measured Vite build output before code splitting had an approximately 697.60 kB main JavaScript asset. After lazy-loading `GrowthChart` and `ForecastInsightsCard`, the main asset is approximately 293.18 kB, with chart-related chunks emitted separately. This is a build-size comparison, not a browser performance benchmark.

## 10. Security and dependency findings

Express already had a 100 kB JSON body limit, explicit CORS allowlists, sanitized request logging and input validation. Added headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`; disabled `X-Powered-By`; added graceful shutdown handlers.

`npm audit` could not reach the npm registry in this environment. `pip-audit` was not installed. No forced dependency upgrade was performed. No credentials or private keys were found in source files after excluding dependency and virtual-environment directories.

## 11. Test and build results

| Suite | Result |
|---|---:|
| Python | 18 passed, 1 existing deprecation warning |
| Frontend | 66 passed |
| Frontend production build | Passed |
| Backend socket-free integration subset | 8 passed |
| Backend full suite in sandbox | 21 passed; 4 socket tests blocked and 15 cancelled by `listen EPERM` |
| Backend full suite on owner macOS | 40/40 previously verified before finalization changes |

The new verified-fixture regression test passed through the production validator and integration logic without sockets. The existing owner-confirmed 40/40 result predates the final security/UI/configuration changes; a final macOS `NODE_ENV=test npm test` rerun is required for post-finalization confirmation.

## 12. Actual verification and blockers

- FastAPI TestClient endpoint schema inspection: completed.
- Socket-free verified, unverified, synthetic and fallback integration coverage: completed.
- Live three-service network verification: **completed manually on macOS for both flat and car planning**. Expected Holt 6.08% and CAGR 5.47% forecasts reached the frontend. An elevated permission request was attempted in this sandbox and rejected by the execution policy; no bypass was used.
- Full backend network suite: **completed manually on macOS, 40/40 passed**.
- Browser visual/accessibility verification: requires a real browser session.
- Docker execution: Docker unavailable in this environment.
- Docker Compose YAML: parsed successfully with Ruby's YAML parser; image build/run remains unverified.
- Backend JavaScript syntax checks: passed; frontend JSX syntax was validated by the successful Vite production build.
- Browser smoke test: no browser tab provider was available and local services could not bind in the sandbox, so no browser success is claimed.
- npm security audit: registry DNS/network unavailable (`ENOTFOUND registry.npmjs.org`).
- Python dependency audit: `pip-audit` is not installed.
- Official historical-data authentication: unresolved; datasets remain unverified.

## 13. Manual verification checklist

```bash
cd /path/to/Future-Cost-Planner/backend
NODE_ENV=test npm test

cd /path/to/Future-Cost-Planner
./scripts/start-local.sh
```

Run FastAPI on 8000, Express on 5001 and Vite on 5173. Test flat and car plans, 0% and 1% salary growth, invalid inputs, service shutdown/recovery, unverified warnings, uncertainty metadata and the absence of historical charts for unverified/synthetic data. Resize the browser through the documented breakpoints and check keyboard navigation and visible focus.

## 14. Exact local startup commands

```bash
cd /path/to/Future-Cost-Planner/ml-service
./venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000

cd /path/to/Future-Cost-Planner/backend
PORT=5001 ML_SERVICE_URL=http://127.0.0.1:8000 node app.js

cd /path/to/Future-Cost-Planner/frontend
npm run dev
```

## 15. Deployment recommendation

For a portfolio demonstration, use a static frontend plus internal Express and FastAPI services, or a single low-cost container host. Docker Compose is prepared for local integration. Public deployment, provider selection, pricing verification and account creation were intentionally not performed.

## 16. Final readiness classification

- Ready for local demonstration: **Yes, subject to the manual macOS test and browser smoke checklist.**
- Ready for public release: **No.** Official historical data is not authenticated, dependency audits were network-blocked, browser/Docker verification is pending, and no production observability or public deployment configuration has been validated.

## 17. Final content consistency cleanup

- Reframed 40% FOIR as an illustrative planning reference, not a mandatory lending rule.
- Replaced public holdout labels with rolling-origin validation terminology; legacy holdout metadata remains only for backward-compatible comparison.
- Made comfortable/moderate/stretched affordability language consistently reference planning thresholds rather than lender decisions.
- Clarified asset-specific limitations for residential index data and automobile wholesale data.
- Documented the 2% RMSE simplicity tolerance in model-selection explanations, including why CAGR can win when errors are comparable.
- Removed unsupported salary-hike, historical-appreciation and current-lending-rate claims from the public UI.
- Distinguished fixed sensitivity scenarios from ML forecasts.
- Clarified that SIP return assumptions are not guaranteed and are not tied to a specific fund category.
- Removed development-stage Part labels from the public-facing interface.

After this cleanup, Python tests remained `18/18`, frontend tests `66/66`, and the production build passed. The owner additionally verified both live flat and car flows on macOS and confirmed the full backend suite at `40/40`.

## 19. Part 6A release preparation

### Official historical-data authentication

Official RBI HPI and DPIIT/OEA WPI references were inspected on 2026-12-14. The RBI material establishes a quarterly 2010-11=100 HPI and its ten-city historical methodology; the OEA material establishes the monthly 2011-12=100 WPI index-file family. Neither inspection produced the complete source extracts and identifiers required to reconcile all 56 flat or 52 automobile observations in the repository. The inherited snapshots therefore remain unverified, with their original values and hashes preserved.

The exact URLs, source concepts, fiscal/calendar-quarter rules, hashes and manual reconciliation procedure are recorded in `docs/DATA_AUTHENTICATION.md`. No official observations were fabricated, estimated, interpolated or silently substituted.

### Dependency security audit

- `npm ls --depth=0` completed for backend and frontend with installed dependency trees intact.
- `npm audit --omit=dev --audit-level=high` was attempted for both packages but could not reach `registry.npmjs.org` (`getaddrinfo ENOTFOUND`). No `npm audit fix --force` was run.
- `ml-service/venv/bin/pip check` passed with no broken requirements.
- `pip-audit` is not installed in the available environment; no Python vulnerability claim is made.

### Git and presentation

No remote was configured. Personal absolute paths were removed from public setup documentation. Generated preprocessing output is ignored and can be regenerated from raw snapshots. Git initialization was attempted but the managed workspace denied creation of `.git` (`Operation not permitted`), so no files were staged and no commit was created. The owner can initialize Git from a normal writable checkout after reviewing the working tree.

### Deployment preparation

The existing three Dockerfiles, `docker-compose.yml`, `.env.example` files and local startup/health scripts were retained. Compose YAML parsed successfully, but Docker build/run remains unverified because Docker is unavailable in this environment. A practical portfolio deployment remains a static frontend plus private/internal Express and FastAPI services, or one low-cost container host; no provider, price, account or public deployment is claimed.

### Part 6A status

- Completed and verified: source inventory, hash confirmation, official reference inspection, provenance preservation, documentation hygiene, dependency-tree checks and existing automated test/build execution.
- Implemented but awaiting manual verification: online npm audit, `pip-audit`, Docker build/run and browser visual checks.
- Blocked: complete official observation-level authentication without the original DBIE/OEA extracts; TCP binding, registry access and `.git` creation are restricted in this environment.
- Not performed: data replacement, public deployment, remote creation or publishing.

### Exact next steps for GitHub publishing (owner action)

From a normal writable checkout, review the generated working tree, then run:

```bash
git init
git add .
git diff --cached --stat
git diff --cached --name-only
git commit -m "Prepare Future Cost Planner release"
git branch -M main
git remote add origin <owner-created-repository-url>
git push -u origin main
```

Configure the owner's Git identity before committing if it is not already configured. Re-run the online dependency audits and complete the official-data reconciliation before describing the historical snapshots as verified.
