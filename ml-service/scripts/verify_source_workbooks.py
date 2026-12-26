#!/usr/bin/env python3
"""Verify the selected snapshots independently against the two preserved source files."""
import argparse
import hashlib
import json
import math
from pathlib import Path

from openpyxl import load_workbook
import xlrd


def check(condition, description):
    if not condition:
        raise ValueError(description)


def verify(hpi_path, wpi_path, data_dir):
    manifest = json.loads((data_dir / "provenance_manifest.json").read_text())
    hpi = load_workbook(hpi_path, read_only=True, data_only=True).active
    wpi = xlrd.open_workbook(str(wpi_path)).sheet_by_name("MONTHLY_INDEX")
    report = {}
    for name, relpath, row_start, col, expected in [
        ("flat_archive", "archive/rbi_hpi_2010-11.json", 29, 13, 60),
        ("flat", "rbi_hpi_data.json", 94, 21, 18),
        ("car", "auto_wpi_data.json", None, None, 56),
    ]:
        path = data_dir / relpath
        source = hpi_path if name != "car" else wpi_path
        record = manifest["archived_housing_series"] if name == "flat_archive" else manifest["datasets"][name]
        snap = json.loads(path.read_text())
        check(hashlib.sha256(path.read_bytes()).hexdigest() == record["snapshot_sha256"], f"{name}: normalized hash mismatch")
        check(hashlib.sha256(source.read_bytes()).hexdigest() == snap["source_sha256"] == record["source_workbook_sha256"], f"{name}: workbook hash mismatch")
        rows = snap["observations"]
        check(len(rows) == expected, f"{name}: row count mismatch")
        if name != "flat_archive":
            check(path.read_bytes() == (data_dir / "raw" / path.name).read_bytes(), f"{name}: raw and active snapshot differ")
        if name != "car":
            check(hpi.cell(row_start - 1, col).value == "All India", "RBI source header mismatch")
            for offset, obs in enumerate(rows):
                check(hpi.cell(row_start + offset, 2).value == obs["source_period"], "RBI source period mismatch")
                check(math.isclose(float(hpi.cell(row_start + offset, col).value), obs["index"], rel_tol=0, abs_tol=1e-12), "RBI value mismatch")
        else:
            check(str(wpi.cell_value(798, 1)) == "1319000000", "WPI commodity mismatch")
            header = {wpi.cell_value(0, i): i for i in range(3, wpi.ncols)}
            for obs in rows:
                values = [wpi.cell_value(798, header["INDX" + month[5:7] + month[:4]]) for month in obs["source_months"]]
                check(len(values) == 3 and math.isclose(math.fsum(values) / 3, obs["index"], rel_tol=0, abs_tol=1e-12), "WPI quarter mismatch")
        report[name] = {"observations": len(rows), "mismatches": 0}
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hpi", type=Path, required=True)
    parser.add_argument("--wpi", type=Path, required=True)
    parser.add_argument("--data-dir", type=Path, default=Path("data"))
    args = parser.parse_args()
    print(json.dumps(verify(args.hpi, args.wpi, args.data_dir), indent=2))
