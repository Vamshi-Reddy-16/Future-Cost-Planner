# Data and forecasting validation audit

## Priority 1 — release safety

- `ml-service/data/provenance_manifest.json` marks both inherited snapshots `unverified`; the recorded hashes prove repository integrity, not official observation authenticity. Retrieval dates are null and the RBI fiscal-to-calendar transformation is not reproducible.
- Before this sprint, `ml-service/main.py` always exposed `/forecast` even when `is_verified_official` was false. This sprint adds public-mode rejection for unverified housing forecasts and a server-side automobile gate.
- `ml-service/services/data_loader.py` correctly labels missing files as synthetic fallback, but the fallback remains available for research/test use and is not eligible for public data-driven forecasting.

## Priority 2 — reproducibility and freshness

- `ml-service/scripts/ingest_data.py` validates and optionally writes processed snapshots only through an explicit command; normal API calls remain non-mutating.
- The new `scripts/import_official_housing.py` requires the actual source URL, dataset identifier, retrieval date, base year and geographic coverage. It accepts `period,index`, preserves source labels, maps RBI fiscal quarters explicitly and emits `pending_reconciliation` rather than claiming verification.
- Forecast metadata now includes latest observation date/period and a freshness status. The inherited snapshots end in 2024-Q4 and are stale relative to the current sprint date.

## Priority 3 — statistical validity

- `ml-service/services/evaluation.py` evaluates Naive, CAGR, average growth, Holt and damped Holt on identical expanding chronological origins for feasible 1/4/8/12/20-quarter horizons. Horizons with fewer than two folds are omitted.
- Training slices precede target slices; no random shuffle or future observations are used. Holt tuning is nested within each training slice.
- The retained legacy 80/20 holdout is comparison metadata, not primary selection. Long-horizon accuracy is not established; an untouched final period remains future work once authenticated history is sufficient.

## Geographic and conceptual limitations

The residential series is an aggregate benchmark, not an individual apartment valuation. City forecasting is disabled because no authenticated city series is available. Automobile WPI is a wholesale/ex-factory proxy and not a retail/on-road price index. Fixed scenarios, empirical planning ranges and Monte Carlo ranges are separate and must not be presented as confidence intervals or real-world probabilities.
