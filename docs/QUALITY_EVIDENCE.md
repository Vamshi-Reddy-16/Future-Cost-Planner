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
