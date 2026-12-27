# Final quality evidence (non-deployment)

## Statistical protocol and measured results
CAGR uses elapsed quarterly intervals, not count of observations. The prior RC4 metrics remain historical evidence, not the corrected results. All observed data remains unchanged.

Run from `ml-service`: `python scripts/benchmark_forecasting.py --output reports/nested_benchmark.json`. Every outer target is strictly later than training, model selection uses only the prefix, and disjoint outer windows avoid repeatedly scoring the same quarter. Metrics are for the **endpoint**, not the existing production model's all-quarter error. Current and archived RBI base years are never concatenated; the archive evaluates a different geographic/base-year definition. WPI measures wholesale prices.

Local execution on the three source-reconciled snapshots produced:

| Series | Horizon | Outer folds | Selector RMSE | Naive RMSE | CAGR RMSE | Selector MAPE |
|---|---:|---:|---:|---:|---:|---:|
| HPI current (18) | 1 quarter | 6 | 0.7033 | 1.6872 | 0.7033 | 0.5557% |
| HPI current (18) | 4 quarters | 1 | 0.1965 | 5.0265 | 0.1965 | 0.1692% |
| HPI archive (60) | 1 quarter | 30 | 3.2110 | 4.1354 | 6.2154 | 0.8635% |
| HPI archive (60) | 4 quarters | 7 | 6.6355 | 10.6509 | 22.8359 | 2.0826% |
| HPI archive (60) | 8 quarters | 3 | 15.5693 | 19.8142 | 53.0944 | 5.1986% |
| HPI archive (60) | 12 quarters | 2 | 30.4559 | 28.1917 | 88.3703 | 10.0145% |
| Auto WPI (56) | 1 quarter | 28 | 0.8321 | 0.9680 | 0.7611 | 0.5783% |
| Auto WPI (56) | 4 quarters | 7 | 2.4917 | 3.0634 | 1.9494 | 1.8677% |
| Auto WPI (56) | 8 quarters | 3 | 5.8007 | 6.1181 | 2.7937 | 4.4790% |
| Auto WPI (56) | 12 quarters | 2 | 9.4342 | 9.3823 | 5.2294 | 6.8093% |

RMSE is in index points. Current housing has **no eligible 8- or 12-quarter outer fold**. The selector does not consistently beat baselines: CAGR wins WPI in this replay and naive wins the archived 12-quarter horizon. No retrospective model-selection change is justified solely from these same data.

Experimental 80% interval replay uses only earlier disjoint outer endpoint errors. One-quarter empirical coverage: current housing 2/2, archived housing 22/26, WPI 24/24. Four-quarter coverage: current housing unavailable, archived housing and auto each 3/3. Too few errors means no reported interval; temporal dependence and limited samples prevent a future-coverage guarantee. Production intervals remain explicitly heuristic, not calibrated.

## HTTP evidence
Run `node scripts/benchmark-http.mjs` only after the isolated Docker Compose stack is healthy. One warm-up, 48 synthetic plan requests in groups of four, p50/p95/max client latency, throughput, success and actual rate-source counts. Validity and a generous p95 smoke budget are gated; this is not a capacity or production SLA claim. CI uploads `http-benchmark`, `forecast-benchmark` and `browser-evidence` artifacts, including recorded connected journeys and desktop/mobile screenshots.

## Reliability, accessibility and security
- Render only the current successful response, not an outdated result or an implicit calculation after policy denial. Explicit retry and labelled true offline fallback.
- Keyboard mobile-navigation dismissal, stronger focus indicator, muted text contrast improvement, narrow viewport and named-form coverage. These are engineering checks, not WCAG certification.
- Oversized JSON returns 413; request IDs and security headers survive parser errors. Metrics and logs use route templates, not attacker-controlled paths; 404 responses do not echo arbitrary URLs.
- Existing integration, dependency checks, ownership checks and Docker/Redis checks remain required. Independent review, real deployment/SMTP and hosted infrastructure are excluded.
- See the associated CI run for results; adding a test alone is not evidence of passing it.


## Final acceptance protocol

The final acceptance branch corrects the separate scenario engine's growth-rate units, zero-year buy timing and undefined income ratios. The scenario laboratory binds each result and export to the exact submitted payload, displays its assumption explicitly, and honors optional tool/account flags. Direct amortization requests are bounded to 40 years and finite, limited amounts/rates. The browser tests execute all ten enabled tools, keyboard tab navigation and change-input invalidation.

CI now executes connected Chromium, Firefox and WebKit journeys; scans four light/dark desktop/mobile states with pinned axe-core and fails on serious/critical WCAG A/AA violations; and generates Lighthouse JSON against the local Compose application. The HTTP benchmark includes a browser Origin header and verifies that a foreign Origin is rejected. Docker CI tests a disposable MongoDB restore with record and index assertions. These checks do not substitute for an independent professional audit.

The initial acceptance run [52060920376](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/actions/runs/52060920376) identified an undefined income-ratio serialization issue, light-theme contrast failures, a loopback browser-origin rejection and unused external font requests; fixes are included in the follow-up commits. Its isolated restore check succeeded, HTTP p95 was 89.42 ms (before the Origin regression was added), and Lighthouse recorded performance 89, accessibility 96, best practices 89. Those numbers are **pre-fix diagnostic measurements**, not final acceptance results. See the latest associated CI artifacts for final measurements.

No production services were deployed. The housing series remains short, and uncertainty calibration is not established; keep the release-candidate designation for a financial planning prototype until the outstanding production and independent review gates are met.


### Verified follow-up results (2026-12-27)

[Acceptance run 52061386437](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/actions/runs/52061386437) passed all seven jobs. PR #7 merged at `639868ab02805819a8584f6de65e83ea3d26e800`.

| Check | Result |
|---|---|
| Python tests | 60 passed, one existing warning |
| Backend tests | 56 passed, 1 skipped; dedicated Mongo integration 4/4 and Redis integration passed |
| Frontend unit tests | 78 passed, production build passed |
| Browser tests | Chromium 13, Firefox 4, WebKit 4, all passed |
| axe WCAG A/AA | No automated violations in four tested desktop/mobile light/dark states; not full conformance certification |
| Lighthouse | Performance 88, accessibility 100, best practices 100, single CI run |
| Local HTTP benchmark | 48 synthetic requests, all valid, p95 145.14 ms; foreign origin rejected |
| Mongo recovery | Disposable restored record and secondary index verified |
| Dependency audit and MLOps | CI passed |

[Browser evidence](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/actions/runs/52061386437/artifacts/17955619273) contains screenshots and recorded connected tests; [HTTP and Lighthouse evidence](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/actions/runs/52061386437/artifacts/17957060563) and [nested forecast evidence](https://github.com/Vamshi-Reddy-16/Future-Cost-Planner/actions/runs/52061386437/artifacts/17956960659) are reproducible CI artifacts subject to GitHub retention. These measurements are confined to the tested environment and snapshots.
