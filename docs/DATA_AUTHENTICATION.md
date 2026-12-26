# Historical audit (superseded for active snapshots)

The active RBI 2022–23-base housing series (18 quarters) and DPIIT/OEA 2011–12-base WPI series (56 complete quarters) were reconciled to the maintainer-supplied agency workbooks on 2026-12-26. The earlier mismatching series are superseded; publisher-side checksums are unavailable. Forecasts are illustrative and provisional source observations may be revised.

# Historical Data Authentication Record

Audit date: 2026-12-14

## Result

The inherited flat and automobile snapshots remain **unverified**. No observations were changed. The repository does not contain the complete official extracts, exact source-side series identifiers, original download dates or source-file hashes needed to reconcile every stored value.

This is an evidence limitation, not a claim that the series names are invalid.

## Official references inspected

| Asset | Official source | Dataset details established | Authentication result |
|---|---|---|---|
| Flat | [RBI HPI release for Q1 2024-25](https://www.rbi.org.in/scripts/bs_pressreleasedisplay.aspx/BS_PressReleaseDisplay.aspx?prid=58605); [RBI HPI methodology bulletin](https://www.rbi.org.in/Scripts/BS_ViewBulletin.aspx?Id=15182); [RBI DBIE](https://cimsdbie.rbi.org.in/DBIE/#/dbie/home) | Quarterly HPI, base 2010-11=100; all-India measure derived from ten cities in the historical methodology. RBI fiscal labels use forms such as Q1:2024-25. | Partial official publication evidence only. A complete reproducible DBIE extract covering the 56 inherited observations was not obtained, so the snapshot cannot be marked verified. |
| Car | [OEA WPI 2011-12 index files](https://www.eaindustry.nic.in/download_data_1112.asp); [OEA price-data links](https://eaindustry.nic.in/price_data_links.asp); [OEA WPI base-revision release](https://eaindustry.nic.in/pdf_files/Press_Release.pdf) | Monthly WPI series, base 2011-12=100, available from April 2012 in the 2011-12 series. The relevant concept is Manufacture of Motor Vehicles, Trailers and Semi-Trailers; it is wholesale, not retail or on-road vehicle pricing. | Official landing pages and methodology were located, but a complete reproducible monthly extract and exact series-file version were not obtained. The 52-observation quarterly snapshot remains unverified. |

## Stored snapshots and hashes

| File | Period in file | Frequency | SHA-256 |
|---|---:|---|---|
| `ml-service/data/raw/rbi_hpi_data.json` | 2011-Q1 to 2024-Q4 | Quarterly | `75bf61fdb3c6a1eaec10fedaa559b5a9cc234c7d0bbc8d5fbf798b56317deb26` |
| `ml-service/data/raw/auto_wpi_data.json` | 2012-Q1 to 2024-Q4 | Quarterly | `bea5621f83c81613b77e9bffdf29113ecbbbe01e3c896ec01a0dfe57e4aee788` |

The inherited source download dates were not recorded and therefore remain `null` in the provenance manifest. The audit date above records this review, not the historical file retrieval date.

## Quarter reconciliation requirements

- RBI HPI quarters are fiscal-year quarters: Q1:YYYY-YY means April–June of the first calendar year, Q2 means July–September, Q3 means October–December, and Q4 means January–March of the following calendar year. The inherited calendar-style labels have not been proven to be an exact mapping and are not silently relabeled.
- OEA WPI observations are monthly. A reproducible quarterly series must preserve the source month values and explicitly document whether each calendar quarter is the arithmetic mean of January–March, April–June, July–September and October–December. The inherited snapshot does not include those monthly inputs or its aggregation rule, so it is not silently reconstructed.

## Reproducible verification procedure

1. Download the complete RBI DBIE all-India HPI series and the complete OEA WPI 2011-12 index file for the motor-vehicle sub-series using the official links above.
2. Preserve the untouched files under an owner-controlled source snapshot directory and record retrieval timestamp, URL, file name, file size and SHA-256.
3. Record the exact DBIE table/series identifier and the OEA row/series code from the downloaded files.
4. Normalize fiscal labels without changing values; aggregate OEA monthly data only with the documented arithmetic rule.
5. Compare every observation against the inherited snapshots. Do not fill gaps, interpolate, estimate or replace mismatches silently.
6. Only after complete reconciliation should `verification_status` change from `unverified`.

Until this procedure is completed, the application continues to show provenance warnings and uses the inherited snapshots only as explicitly unverified planning/demo data.

## Phase 2 acquisition audit

The following authoritative catalogues were located for future ingestion work, but no auxiliary observations were downloaded into the repository during this phase:

| Dataset | Official reference | Intended use | Status |
|---|---|---|---|
| NHB RESIDEX | [NHB RESIDEX methodology](https://www.nhb.org.in/wp-content/uploads/2023/12/WHITE-PAPER-NHB-RESIDEX-METHODOLOGY.pdf) | City-level residential price index; methodology states quarterly city coverage and a 2007 base. | Methodology located; complete city time-series extract and redistribution terms not obtained. Not used. |
| MoSPI CPI | [MoSPI CPI warehouse/catalogue](https://esankhyiki.mospi.gov.in/catalogue-main/catalogue?page=1&product=CPI) | General retail-inflation context only, never a direct house-price or car-price proxy. | Official catalogue located; not used as an asset-price series. |
| RBI policy rates | [RBI DBIE key-rate path](https://data.rbi.org.in) | Potential external financing-regime context. | Official access path located; no series ingested because future values and origin-available history were not packaged. |
| Steel/cement, FX and other macro indicators | Official agency portals require series-specific extracts and release/licensing checks. | Candidate external regressors only. | Not ingested; no authenticated, origin-aligned extract available. |

No city-specific forecast is exposed. Hyderabad, Bengaluru, Mumbai, Delhi, Pune and Chennai are architectural targets only; a city becomes selectable only after a complete, sufficiently long and provenance-authenticated city series is added. The current API explicitly reports national benchmark scope and national fallback rather than substituting a national value as a city forecast.
## Sprint audit status

The inherited residential and automobile snapshots remain unverified. The SHA-256 values in `ml-service/data/provenance_manifest.json` verify repository file integrity only; they do not authenticate the observation values against RBI or DPIIT/OEA source files. The manifest also records missing retrieval dates and unreproducible quarter transformations.

The new `ml-service/scripts/import_official_housing.py` accepts an owner-downloaded CSV, validates `period,index`, preserves original fiscal labels and emits a SHA-256 plus `pending_reconciliation` status. No official source file was acquired in the restricted environment, so no dataset was promoted to verified.

The authorized source check located current RBI releases using a 2022-23 base and current OEA material describing a 2022-23 WPI revision/linking caution. These newer series are not compatible with the inherited base-year snapshots without an explicit bridge; no bridge was introduced.
