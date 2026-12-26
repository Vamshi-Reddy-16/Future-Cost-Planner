#!/usr/bin/env python3
"""Extract source-faithful candidates from RBI HPI and OEA WPI workbooks.

Writes candidates only; never edits the production manifest or activates forecasts.
Requires pandas, openpyxl and xlrd.
"""
import argparse
import hashlib
import json
import math
import re
from collections import defaultdict
from pathlib import Path

import pandas as pd


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def positive(value):
    value = float(value)
    if not math.isfinite(value) or value <= 0:
        raise ValueError("invalid index value")
    return value


def quarter(year, q):
    return f"{year}-Q{q}"


def fiscal_period(label):
    match = re.fullmatch(r"Q([1-4])\.(\d{4})-(\d{2})(\(P\)\*\*)?", label.strip())
    if not match:
        raise ValueError(f"unsupported RBI label: {label}")
    q, year, end, provisional = match.groups()
    q, year = int(q), int(year)
    if (year + 1) % 100 != int(end):
        raise ValueError(f"invalid fiscal year: {label}")
    return (year + (q == 4), q % 4 + 1, bool(provisional))


def finish(rows):
    rows.sort(key=lambda row: row["period"])
    lookup = {}
    previous = None
    for row in rows:
        year, q = row["year"], row["quarter"]
        ordinal = year * 4 + q
        if previous is not None and ordinal != previous + 1:
            raise ValueError("missing or duplicate quarter")
        previous = ordinal
        row["yoy_growth"] = None
        if (year - 1, q) in lookup:
            row["yoy_growth"] = (row["index"] / lookup[year - 1, q] - 1) * 100
        lookup[year, q] = row["index"]
    if not rows:
        raise ValueError("no observations")
    return rows


def housing(path):
    table = pd.read_excel(path, header=None, engine="openpyxl")
    extracted = {}
    base, all_india = None, None
    for row in table.itertuples(index=False, name=None):
        label = str(row[1]).strip()
        if "Base Year" in label:
            match = re.search(r"(\d{4}-\d{2})", label)
            base = match.group(1) if match else None
            all_india = None
            continue
        if base not in ("2010-11", "2022-23"):
            continue
        if "All India" in row:
            all_india = row.index("All India")
            extracted.setdefault(base, [])
            continue
        if all_india is not None and re.match(r"Q[1-4]\.", label):
            y, q, provisional = fiscal_period(label)
            extracted[base].append(dict(period=quarter(y,q), year=y, quarter=q,
                index=positive(row[all_india]), source_period=label, provisional=provisional))
    if set(extracted) != {"2010-11", "2022-23"}:
        raise ValueError("both RBI base-year sections required")
    return {base: finish(rows) for base, rows in extracted.items()}


def automobile(path):
    table = pd.read_excel(path, header=0, engine="xlrd", sheet_name="MONTHLY_INDEX")
    rows = table[table["COMM_CODE"].astype(str).str.strip() == "1319000000"]
    if len(rows) != 1:
        raise ValueError("expected one motor vehicle commodity row")
    row = rows.iloc[0]
    if "MANUFACTURE OF MOTOR VEHICLES, TRAILERS AND SEMI-TRAILERS" not in str(row["COMM_NAME"]):
        raise ValueError("unexpected commodity label")
    monthly = {}
    for column in table.columns:
        match = re.fullmatch(r"INDX(\d{2})(\d{4})", str(column))
        if match:
            month, year = map(int, match.groups())
            if not 1 <= month <= 12 or (year, month) in monthly:
                raise ValueError("invalid or duplicate monthly period")
            monthly[year, month] = positive(row[column])
    months = sorted(monthly)
    if not months or any(y2*12+m2 != y1*12+m1+1 for (y1,m1),(y2,m2) in zip(months, months[1:])):
        raise ValueError("missing months")
    groups = defaultdict(list)
    for year, month in months:
        groups[year, (month-1)//3+1].append((year, month, monthly[year,month]))
    quarterly = []
    for (year, q), values in sorted(groups.items()):
        if len(values) == 3:
            quarterly.append(dict(period=quarter(year,q),year=year,quarter=q,
                index=math.fsum(v[2] for v in values)/3,
                source_months=[f"{y}-{m:02d}" for y,m,_ in values],
                provisional_possible=any((y,m) in months[-2:] for y,m,_ in values)))
    return finish(quarterly), months


def candidate(rows, *, source_path, source_url, series, base, acquisition_date, metadata):
    return dict(series_id=series, base_year=base+" = 100", frequency="Quarterly",
        date_range=f"{rows[0]['period']} to {rows[-1]['period']}", is_sample_mode=False,
        verification_status="pending_manual_approval", source_url=source_url,
        source_file=source_path.name, source_sha256=digest(source_path),
        source_acquisition_date=acquisition_date, metadata=metadata, observations=rows)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--hpi", type=Path, required=True)
    p.add_argument("--wpi", type=Path, required=True)
    p.add_argument("--acquisition-date", required=True)
    p.add_argument("--output-dir", type=Path, required=True)
    args = p.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for base, rows in housing(args.hpi).items():
        data = candidate(rows, source_path=args.hpi, source_url="https://data.rbi.org.in/DBIE/#/dbie/home",
            series="RBI_ALL_INDIA_HPI", base=base, acquisition_date=args.acquisition_date,
            metadata={"coverage": "10 cities" if base=="2010-11" else "18 cities",
                      "quarter_convention": "RBI fiscal Q1=calendar Q2; no base-year concatenation"})
        (args.output_dir / f"rbi_hpi_{base}_candidate.json").write_text(json.dumps(data,indent=2)+"\n")
    rows, months = automobile(args.wpi)
    data = candidate(rows, source_path=args.wpi, source_url="https://eaindustry.nic.in/download_data_1112.asp",
        series="DPIIT_WPI_MOTOR_VEHICLES", base="2011-12", acquisition_date=args.acquisition_date,
        metadata={"commodity_code":"1319000000","aggregation":"arithmetic mean of three complete calendar months",
                  "monthly_observations":len(months),"latest_month":f"{months[-1][0]}-{months[-1][1]:02d}",
                  "price_concept":"wholesale motor vehicles, trailers and semi-trailers; not retail/on-road prices"})
    (args.output_dir/"auto_wpi_candidate.json").write_text(json.dumps(data,indent=2)+"\n")


if __name__ == "__main__":
    main()
