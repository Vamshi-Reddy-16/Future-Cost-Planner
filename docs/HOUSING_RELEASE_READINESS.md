# Housing-focused release readiness

## Current status

The active RBI 2022–23-base housing series (18 quarters) and DPIIT/OEA 2011–12-base WPI series (56 complete quarters) were reconciled to the maintainer-supplied agency workbooks on 2026-12-26. The earlier mismatching series are superseded; publisher-side checksums are unavailable. Forecasts are illustrative and provisional source observations may be revised. The current short series should not be described as reliable long-horizon evidence.

The authorized source check located current RBI releases using a 2022-23 base and current OEA material describing a 2022-23 WPI revision/linking caution. Those newer series cannot be silently mixed with the inherited 2010-11/2011-12-base snapshots.

The public-beta server defaults are now housing-focused and conservative:

- automobile forecasting disabled;
- verified housing data required for public data-driven forecasts;
- AI, Monte Carlo, account persistence and experimental forecasting disabled unless explicitly enabled by server environment flags.

When verified housing data is unavailable, the anonymous planner remains functional through user-defined appreciation assumptions and deterministic financial calculations. This is not a historical data forecast.

## Owner-side acquisition workflow

1. Download the complete RBI DBIE House Price Index table from the RBI DBIE portal: <https://cimsdbie.rbi.org.in/DBIE/#/dbie/home>. Capture the exact table/series identifier and the original downloaded file without editing it.
2. Use the RBI HPI release and methodology references to confirm the exact current base year, coverage and fiscal-quarter convention: <https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=63436> and <https://www.rbi.org.in/Scripts/BS_ViewBulletin.aspx?Id=15182>.
3. Export a CSV with at least `period,index`. Preserve RBI fiscal labels such as `Q1:2024-25`; do not manually relabel them.
4. Run the importer:

```bash
cd ml-service
venv/bin/python scripts/import_official_housing.py \
  /path/to/rbi_hpi_export.csv \
  --output data/raw/rbi_hpi_candidate.json \
  --source-url 'EXACT_RBI_DOWNLOAD_OR_TABLE_URL' \
  --dataset-identifier 'EXACT_RBI_SERIES_OR_TABLE_ID' \
  --retrieval-date YYYY-MM-DD \
  --base-year 'AS_STATED_BY_RBI' \
  --geographic-coverage 'AS_STATED_BY_RBI'
```

5. Review the emitted SHA-256, original filename, latest period, fiscal-to-calendar mapping and licensing status. Compare every observation to the source export. Only after that review may the manifest be changed to `verified`; the importer intentionally emits `pending_reconciliation`.
6. Run `scripts/ingest_data.py --asset flat --write-processed` and all Python tests. Do not replace the inherited snapshot until reconciliation is complete.

NHB RESIDEX is a separate methodology/city-index family and must not be concatenated with RBI HPI without a documented base-year, coverage and methodology bridge. City selection remains unavailable until a complete authenticated city series has sufficient observations.

For automobile context, retain the OEA 2011-12 archive at <https://www.eaindustry.nic.in/download_data_1112.asp> and its WPI metadata/linking-factor material with any future extract.
