#!/usr/bin/env python3
"""Compute PSI between reference and current numeric index series."""
import argparse
import json
from pathlib import Path

import numpy as np


def psi(reference, current, bins=10):
    reference, current = np.asarray(reference, dtype=float), np.asarray(current, dtype=float)
    edges = np.unique(np.quantile(reference, np.linspace(0, 1, bins + 1)))
    if len(edges) < 3:
        return 0.0
    edges[0], edges[-1] = -np.inf, np.inf
    ref = np.bincount(np.digitize(reference, edges[1:-1]), minlength=len(edges) - 1).astype(float)
    cur = np.bincount(np.digitize(current, edges[1:-1]), minlength=len(edges) - 1).astype(float)
    ref = np.maximum(ref / max(1, len(reference)), 1e-6)
    cur = np.maximum(cur / max(1, len(current)), 1e-6)
    return float(np.sum((cur - ref) * np.log(cur / ref)))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--reference", type=Path, required=True)
    parser.add_argument("--current", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    reference = json.loads(args.reference.read_text(encoding="utf-8"))
    current = json.loads(args.current.read_text(encoding="utf-8"))
    ref_values = [row["index"] for row in reference.get("observations", reference)]
    current_values = [row["index"] for row in current.get("observations", current)]
    score = psi(ref_values, current_values)
    result = {"psi": round(score, 6), "threshold": 0.2, "status": "drift_detected" if score >= 0.2 else "within_threshold", "reference_count": len(ref_values), "current_count": len(current_values)}
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 1 if result["status"] == "drift_detected" else 0


if __name__ == "__main__":
    raise SystemExit(main())
