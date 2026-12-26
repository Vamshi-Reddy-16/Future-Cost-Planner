#!/usr/bin/env python3
"""Validate a manually downloaded official quarterly housing extract.

The command never claims verification automatically. It requires the owner to
provide the actual retrieval date, source URL and dataset identifier, preserves
source values, and emits a candidate snapshot plus a provenance record marked
``pending_reconciliation`` until observation-level comparison is completed.

Expected CSV columns: period,index. Optional: year,quarter. Period may be
calendar ``2024-Q2`` or RBI fiscal ``Q1:2024-25``. Fiscal Q1 maps to calendar
Q2 of the starting year; Q4 maps to calendar Q1 of the following year. The
mapping is recorded in output metadata.
"""
import argparse
import csv
import hashlib
import json
import re
from datetime import date
from pathlib import Path


def parse_period(value):
    text = str(value).strip()
    match = re.fullmatch(r"(\d{4})-Q([1-4])", text)
    if match:
        return int(match.group(1)), int(match.group(2)), text, "calendar_quarter"
    match = re.fullmatch(r"Q([1-4])[: ](\d{4})-(\d{2,4})", text)
    if match:
        fiscal_quarter, start_year = int(match.group(1)), int(match.group(2))
        calendar_quarter = fiscal_quarter + 1
        calendar_year = start_year
        if calendar_quarter == 5:
            calendar_quarter, calendar_year = 1, start_year + 1
        return calendar_year, calendar_quarter, f"{calendar_year}-Q{calendar_quarter}", "rbi_fiscal_to_calendar_quarter"
    raise ValueError(f"Unsupported period label: {text}")


def import_csv(source: Path):
    rows = []
    with source.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        required = {"period", "index"}
        if not required.issubset(set(reader.fieldnames or [])):
            raise ValueError("CSV must contain period,index columns")
        for line, row in enumerate(reader, start=2):
            year, quarter, period, convention = parse_period(row["period"])
            value = float(row["index"])
            if value <= 0:
                raise ValueError(f"index must be positive on line {line}")
            rows.append({"period": period, "year": year, "quarter": quarter, "index": value, "source_period": row["period"], "period_convention": convention})
    if not rows:
        raise ValueError("source file contains no observations")
    if len({row["period"] for row in rows}) != len(rows):
        raise ValueError("duplicate period in source file")
    rows.sort(key=lambda row: (row["year"], row["quarter"]))
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_csv", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--source-url", required=True)
    parser.add_argument("--dataset-identifier", required=True)
    parser.add_argument("--retrieval-date", required=True, help="Actual download date YYYY-MM-DD; not the publication date")
    parser.add_argument("--base-year", required=True)
    parser.add_argument("--geographic-coverage", required=True)
    args = parser.parse_args()
    date.fromisoformat(args.retrieval_date)
    observations = import_csv(args.source_csv)
    digest = hashlib.sha256(args.source_csv.read_bytes()).hexdigest()
    payload = {"series_id": args.dataset_identifier, "name": args.dataset_identifier, "source": args.source_url, "base_year": args.base_year, "frequency": "Quarterly", "coverage": args.geographic_coverage, "source_file": args.source_csv.name, "source_file_sha256": digest, "retrieval_date": args.retrieval_date, "period_mapping": "Fiscal RBI labels are mapped to calendar quarter labels and original labels are retained per observation.", "verification_status": "pending_reconciliation", "is_sample_mode": False, "observations": observations, "verification_note": "Candidate import only. Reconcile all observation values against the official extract and review licensing before marking verified."}
    args.output.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(args.output), "observation_count": len(observations), "source_file_sha256": digest, "verification_status": payload["verification_status"]}, indent=2))


if __name__ == "__main__":
    main()
