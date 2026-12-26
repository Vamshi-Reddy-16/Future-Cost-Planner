#!/usr/bin/env python3
"""Compare a candidate normalized series with an authoritative CSV extract."""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path

from import_official_housing import parse_period


def read_csv(path):
    rows = {}
    with path.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        if not {"period", "index"}.issubset(set(reader.fieldnames or [])):
            raise ValueError("official CSV must contain period,index columns")
        for line, row in enumerate(reader, start=2):
            _, _, period, _ = parse_period(row["period"])
            value = float(row["index"])
            if not math.isfinite(value) or value <= 0:
                raise ValueError(f"invalid index on line {line}")
            if period in rows:
                raise ValueError(f"duplicate period {period}")
            rows[period] = value
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--official-csv", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--tolerance", type=float, default=1e-9)
    args = parser.parse_args()
    candidate = json.loads(args.candidate.read_text(encoding="utf-8"))
    official = read_csv(args.official_csv)
    candidate_rows = {row["period"]: float(row["index"]) for row in candidate.get("observations", [])}
    periods = sorted(set(candidate_rows) | set(official))
    mismatches = []
    for period in periods:
        expected, actual = official.get(period), candidate_rows.get(period)
        if expected is None or actual is None or not math.isclose(expected, actual, rel_tol=args.tolerance, abs_tol=args.tolerance):
            mismatches.append({"period": period, "candidate": actual, "official": expected})
    report = {
        "candidate": str(args.candidate),
        "candidate_series_id": candidate.get("series_id"),
        "candidate_base_year": candidate.get("base_year"),
        "official_csv": str(args.official_csv),
        "official_csv_sha256": hashlib.sha256(args.official_csv.read_bytes()).hexdigest(),
        "candidate_observations": len(candidate_rows),
        "official_observations": len(official),
        "mismatch_count": len(mismatches),
        "mismatches": mismatches[:100],
        "reconciliation_status": "reconciled" if not mismatches else "mismatch",
        "verification_status": "pending_manual_approval" if not mismatches else "unverified",
    }
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0 if not mismatches else 2


if __name__ == "__main__":
    raise SystemExit(main())
