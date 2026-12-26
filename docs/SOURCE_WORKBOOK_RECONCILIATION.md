# Source-workbook reconciliation — 2026-12-26

Two source exports were supplied by the repository owner after navigating the agency websites. The original files are not committed. Their SHA-256 digests identify the received bytes, not a publisher-signed checksum.

| Export | SHA-256 |
|---|---|
| House Price Index Publication.xlsx | `96ae7c6b7a1e9dd6ae658ece6130ac982075a73b762015e9d4b4bec56d177485` |
| monthly_index_202606.xls | `3265d404b82f5911660797d270a4f813e33b3aa48184dae234478b044bc91d59` |

## Findings

- RBI 2010–11 base: 60 consecutive calendar quarters, 2010-Q2–2025-Q1; legacy snapshot has 56 overlapping periods and none match at full precision (or the recorded one-decimal precision). Example: 2011-Q1 was 100.0, source 106.632289576334.
- RBI 2022–23 base: 18 consecutive calendar quarters, 2022-Q2–2026-Q3. Latest observation 120.496002245653 is provisional. This series covers 18 cities, rather than the prior 10; do not splice the bases.
- DPIIT/OEA WPI 2011–12 base: source commodity code `1319000000`, not the legacy manifest's `1314000000`. 169 months from April 2012 through April 2026 despite the file name. 56 complete calendar quarters from 2012-Q2 to 2026-Q1. 51 overlapping legacy observations, none match. Example: 2012-Q2 was 102.3, source three-month average 99.13333333333333. Wholesale index is not retail/on-road prices. Recent observations may be provisional.

## Reproduce locally

Keep original files unchanged. Install the workbook reader dependencies in the existing ML environment:

```bash
python -m pip install openpyxl xlrd
cd ml-service
python scripts/extract_official_workbooks.py \
  --hpi "/path/to/House Price Index Publication.xlsx" \
  --wpi "/path/to/monthly_index_202606.xls" \
  --acquisition-date 2026-12-26 \
  --output-dir /tmp/fcp-source-candidates
```

The extractor was run on both supplied workbooks and generated the three candidates with the counts and date ranges above. It records source hashes, identifiers, original fiscal labels, provisional markers and monthly aggregation. File acquisition date is the date supplied to this workspace; source-side publication/version metadata should be independently recorded when available.

## Gate

The existing snapshots are not verified. The generated files are candidates, not activated replacements. Before activation, review data reuse terms and evidence, reconcile candidate observations against the preserved exports, choose a housing base without concatenating series, update data and manifest consistently, rerun rolling-origin model evaluation and integration tests, and review the shorter series' forecast limitations. No raw workbook or numeric series is published by this change.
