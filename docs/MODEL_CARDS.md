# Model cards

## Forecasting candidates

Naive, Historical CAGR, Historical Average Growth, Holt and Damped Holt candidates are evaluated with expanding-window rolling-origin validation. RMSE is primary, with a documented simplicity tie-break within 2%.

The active RBI 2022–23-base housing series (18 quarters) and DPIIT/OEA 2011–12-base WPI series (56 complete quarters) were reconciled to the maintainer-supplied agency workbooks on 2026-12-26. The earlier mismatching series are superseded; publisher-side checksums are unavailable. Forecasts are illustrative and provisional source observations may be revised.

Both select Historical CAGR Baseline at the primary four-quarter horizon. After the elapsed-quarter CAGR correction: housing MAE 1.20, RMSE 1.45, MAPE 1.06%, 2 folds. Automobile MAE 1.02, RMSE 1.30, MAPE 0.81%, 7 folds. Housing raw/planning rate 4.99%; vehicle raw 2.03%, constrained planning 3.00%. See [nested replay evidence](QUALITY_EVIDENCE.md) for a separate, stricter model-selection assessment. These are historical model diagnostics, not calibrated long-term forecasts.

## Semantic retrieval model

- Model: `sentence-transformers/all-MiniLM-L6-v2`
- Revision: `1110a243fdf4706b3f48f1d95db1a4f5529b4d41`
- Dimension: 384
- Provenance: `ml-service/data/embedding_model_provenance.json`
- Evaluation: 50 fixed queries; hybrid Recall@1 0.98, Recall@3 1.00, MRR 0.99, citation accuracy 1.00.
- Limitations: small project-controlled corpus and lexical fallback when the model/index is unavailable.
