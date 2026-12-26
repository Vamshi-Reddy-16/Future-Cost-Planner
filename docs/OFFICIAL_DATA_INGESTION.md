# Official data ingestion runbook

The project never treats a local snapshot as authoritative merely because its labels resemble an agency series. Every imported dataset must retain the exact source URL, dataset identifier, retrieval date, raw-file SHA-256, base year, frequency, geographic coverage and observation-level reconciliation report.

## RBI HPI

RBI’s current release says the HPI time series are available in the [DBIE portal](https://data.rbi.org.in/DBIE/#/dbie/home) under `Statistics > Real Sector > Prices & Wages`. The current release uses base year 2022–23 and covers 18 cities. Older RBI HPI series use a different base year and coverage. Do not concatenate or rescale the 2010–11-base and 2022–23-base series without an explicit, documented RBI methodology.

The DBIE portal uses a session token and an encrypted client-side handshake for data-query calls. If an automated download is not possible, use the portal UI to export the exact all-India or city series, then preserve the downloaded file unchanged:

```bash
python scripts/fetch_official_source.py \
  --url '<exact DBIE export URL or authenticated download URL>' \
  --dataset-identifier 'RBI HPI 2022-23 all-India quarterly' \
  --output data/raw/official/rbi_hpi_2022_23_raw.bin \
  --retrieval-date YYYY-MM-DD
```

For a manually converted CSV with `period,index` columns:

```bash
python scripts/import_official_housing.py \
  data/raw/official/rbi_hpi_2022_23.csv \
  --output data/raw/official/rbi_hpi_2022_23_candidate.json \
  --source-url '<exact source/export URL>' \
  --dataset-identifier 'RBI HPI 2022-23 all-India quarterly' \
  --retrieval-date YYYY-MM-DD \
  --base-year '2022-23=100' \
  --geographic-coverage 'All India'
```

## DPIIT/OEA WPI

Use the Office of the Economic Adviser’s [download page](https://www.eaindustry.nic.in/download_data_1112.asp) or its current replacement page, select the exact WPI series and preserve the original monthly extract. The application’s car planning series must record the WPI sub-series code and the monthly-to-quarterly aggregation rule; it must not be presented as retail/on-road vehicle prices.

After conversion to the required `period,index` CSV shape, compare every observation:

```bash
python scripts/reconcile_series.py \
  --candidate data/raw/official/rbi_hpi_2022_23_candidate.json \
  --official-csv data/raw/official/rbi_hpi_2022_23.csv \
  --output data/raw/official/rbi_hpi_2022_23_reconciliation.json
```

`reconcile_series.py` never edits the candidate or provenance manifest. A zero-mismatch report is still `pending_manual_approval`; only a maintainer with the source extract and licensing review may change the manifest to verified. Failed downloads, login pages, and stale extracts remain unverified fallback inputs.
