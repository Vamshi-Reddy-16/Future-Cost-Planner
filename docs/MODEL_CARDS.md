# Model cards

## Forecasting candidates

Naive, Historical CAGR, Historical Average Growth, Holt and Damped Holt candidates are evaluated with expanding-window rolling-origin validation. RMSE is primary, with a documented simplicity tie-break within 2%.

Inherited RBI HPI and OEA WPI snapshots are explicitly unverified. Forecast outputs must remain planning/fallback outputs until observation-level reconciliation against official extracts is complete.

## Semantic retrieval model

- Model: `sentence-transformers/all-MiniLM-L6-v2`
- Revision: `1110a243fdf4706b3f48f1d95db1a4f5529b4d41`
- Dimension: 384
- Provenance: `ml-service/data/embedding_model_provenance.json`
- Evaluation: 50 fixed queries; hybrid Recall@1 0.98, Recall@3 1.00, MRR 0.99, citation accuracy 1.00.
- Limitations: small project-controlled corpus and lexical fallback when the model/index is unavailable.
