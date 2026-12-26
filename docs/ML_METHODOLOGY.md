# Forecasting Methodology and Data Governance

## Historical series

- Flats use the checked-in RBI All-India House Price Index snapshot, 56 quarterly observations, claimed base year 2010-11 = 100.
- Cars use the checked-in DPIIT/OEA WPI Manufacture of Motor Vehicles snapshot, 52 quarterly observations, claimed base year 2011-12 = 100.
- Both snapshots remain **unverified**. The manifest records the claimed source, identifiers, hashes and missing verification evidence.
- The residential index is a property price index, not general CPI inflation. The automobile series is a wholesale index, not a retail or on-road vehicle price index.

## Models and validation

The service compares Naive Last Observation, Historical CAGR, Historical Average Growth, Holt's Linear Trend and Damped Holt Trend. Expanding-window rolling-origin validation uses identical chronological origins and horizons for all candidates. Future observations never enter a training window. RMSE is the primary selection metric; models within 2% RMSE are treated as comparable and the simpler model wins within that tolerance. This explains why CAGR can be selected even when another candidate has a slightly lower RMSE.

Feasible horizons are evaluated independently at 1, 4, 8, 12 and 20 quarters. A horizon is omitted when fewer than two chronological folds are available. ARIMA/SARIMA, SARIMAX and boosted regression remain explicitly excluded because the project has no fitted external regressors, no additional dependency, and too few verified observations to justify those models. The API reports excluded candidates rather than implying they were tested.

The selected model is refit on the full available series before projection. Short series fail gracefully to deterministic handling rather than being padded with fabricated observations.

Observed inherited-snapshot results:

| Asset | Primary folds × horizon | CAGR RMSE | Average RMSE | Holt RMSE | Damped Holt RMSE | Selected |
|---|---:|---:|---:|---:|---:|---|
| Flat | 7 × 4 quarters | 7.43 | 7.97 | 3.75 | 4.50 | Holt |
| Car | 6 × 4 quarters | 2.73 | 2.69 | 3.03 | 3.23 | CAGR |

Metrics are index-point errors for the historical validation targets; MAPE and sMAPE are percentage errors, MASE is relative to the in-sample naive change, and bias is signed index-point error. These small-sample results do not establish reliable long-term accuracy. The inherited data is unverified, so these are model diagnostics, not evidence of official-data authenticity.

## Uncertainty and planning constraints

Uncertainty uses empirical validation rate errors and a square-root-of-time extension beyond the validated horizon. It is explicitly a planning range, not a calibrated confidence or prediction interval. Raw model rates and constrained planning rates are both exposed. The planning rate is bounded to 3–12% only to avoid extreme financial outputs; the raw result is retained in metadata.

## Provenance modes

- `verified_data_backed`: reserved for a source that has passed the repository's verification controls.
- `unverified_data_backed`: inherited snapshot available but not fully reconciled to authoritative extracts.
- `sample_fallback`: synthetic sample observations used only when local official snapshots are unavailable.
- offline fallback: deterministic financial baseline with no historical authenticity claim.
## Reliability controls

Evaluation uses identical expanding-window chronological origins for Naive, CAGR, average-growth, Holt and damped Holt candidates. Requested horizons are 1, 4, 8, 12 and 20 quarters; an evaluation is omitted when fewer than two folds are feasible. Metrics include MAE, RMSE, MAPE, sMAPE, MASE, bias and annualized endpoint growth-rate error. The current inherited series are short and unverified; validation does not establish long-horizon accuracy.

The legacy 80/20 result is retained as comparison metadata only. It is not the primary selection method. Future work should add an untouched final evaluation period when authenticated history is long enough.

Uncertainty is an empirical planning range based on validation errors with a documented heuristic extension beyond the validated horizon. It is not a calibrated confidence interval. Fixed sensitivity scenarios and assumption-based Monte Carlo ranges are separate concepts.
