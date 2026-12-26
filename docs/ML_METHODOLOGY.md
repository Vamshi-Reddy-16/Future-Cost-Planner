# Forecasting Methodology and Data Governance

## Historical series

- Flats use the current RBI 2022–23 base, 18 consecutive quarterly observations.
- Cars use DPIIT/OEA commodity 1319000000, 56 complete quarterly means.
- Both active snapshots were reconciled against the original source workbooks.
- The residential index is a property price index, not general CPI inflation. The automobile series is a wholesale index, not a retail or on-road vehicle price index.

## Models and validation

The service compares Naive Last Observation, Historical CAGR, Historical Average Growth, Holt's Linear Trend and Damped Holt Trend. Expanding-window rolling-origin validation uses identical chronological origins and horizons for all candidates. Future observations never enter a training window. RMSE is the primary selection metric; models within 2% RMSE are treated as comparable and the simpler model wins within that tolerance. This explains why CAGR can be selected even when another candidate has a slightly lower RMSE.

Feasible horizons are evaluated independently at 1, 4, 8, 12 and 20 quarters. A horizon is omitted when fewer than two chronological folds are available. ARIMA/SARIMA, SARIMAX and boosted regression remain explicitly excluded because the project has no fitted external regressors, no additional dependency, and too few verified observations to justify those models. The API reports excluded candidates rather than implying they were tested.

The selected model is refit on the full available series before projection. Short series fail gracefully to deterministic handling rather than being padded with fabricated observations.

Current source-reconciled results (four-quarter horizon):

| Asset | Folds | Selected | MAE | RMSE | MAPE |
|---|---:|---|---:|---:|---:|
| Flat | 2 | CAGR | 0.84 | 1.08 | 0.75% |
| Car | 7 | CAGR | 1.01 | 1.30 | 0.81% |

Housing has only two primary folds and no evidence for multi-year accuracy. Model selection uses the same preprocessing as the API. Vehicle wholesale growth is not retail vehicle inflation. The raw vehicle rate (1.99%) is raised to the existing 3% planning floor; this is an assumption, not a model estimate.

## Uncertainty and planning constraints

Uncertainty uses empirical validation rate errors and a square-root-of-time extension beyond the validated horizon. It is explicitly a planning range, not a calibrated confidence or prediction interval. Raw model rates and constrained planning rates are both exposed. The planning rate is bounded to 3–12% only to avoid extreme financial outputs; the raw result is retained in metadata.

## Provenance modes

- `verified_data_backed`: reserved for a source that has passed the repository's verification controls.
- `unverified_data_backed`: inherited snapshot available but not fully reconciled to authoritative extracts.
- `sample_fallback`: synthetic sample observations used only when local official snapshots are unavailable.
- offline fallback: deterministic financial baseline with no historical authenticity claim.
## Reliability controls

Evaluation uses identical expanding-window chronological origins for Naive, CAGR, average-growth, Holt and damped Holt candidates. Requested horizons are 1, 4, 8, 12 and 20 quarters; an evaluation is omitted when fewer than two folds are feasible. Metrics include MAE, RMSE, MAPE, sMAPE, MASE, bias and annualized endpoint growth-rate error. The current source-reconciled housing series is short; validation does not establish long-horizon accuracy.

The legacy 80/20 result is retained as comparison metadata only. It is not the primary selection method. Future work should add an untouched final evaluation period when authenticated history is long enough.

Uncertainty is an empirical planning range based on validation errors with a documented heuristic extension beyond the validated horizon. It is not a calibrated confidence interval. Fixed sensitivity scenarios and assumption-based Monte Carlo ranges are separate concepts.
