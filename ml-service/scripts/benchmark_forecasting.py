#!/usr/bin/env python3
"""Nested, prequential benchmark; never joins housing base years or tunes on outer targets."""
import argparse
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from services.evaluation import _forecast_model, _rolling_evaluation

SERIES = {
    "housing_current": "data/rbi_hpi_data.json",
    "housing_archived": "data/archive/rbi_hpi_2010-11.json",
    "automobile_wholesale": "data/auto_wpi_data.json",
}
NAIVE = "Naive Last Observation"
CAGR = "Historical CAGR Baseline"


def benchmark(observations, horizon):
    """Select on training prefix only; score disjoint future blocks."""
    values = np.asarray([r["index"] for r in observations], dtype=float)
    periods = [int(r["year"]) * 4 + int(r["quarter"]) for r in observations]
    if not np.all(np.isfinite(values)) or np.any(values <= 0) or any(b-a != 1 for a,b in zip(periods, periods[1:])):
        raise ValueError("Benchmark requires positive, contiguous quarterly data")
    scores = {name: [] for name in ("selector", "naive", "cagr")}
    past_errors, folds = [], []
    for origin in range(max(12, len(values)//2), len(values)-horizon+1, horizon):
        prefix = observations[:origin]
        inner = _rolling_evaluation(prefix, horizon) or _rolling_evaluation(prefix, 1)
        chosen = inner["selected_name"] if inner else CAGR
        target = float(values[origin+horizon-1])
        predictions = {}
        for key, model in (("selector", chosen), ("naive", NAIVE), ("cagr", CAGR)):
            prediction = float(_forecast_model(model, values[:origin], horizon)[0][-1])
            predictions[key] = prediction
            scores[key].append((target, prediction))
        # Empirical interval uses earlier nonoverlapping outer errors only.
        # Time-series dependence prevents an exchangeability/coverage guarantee.
        rank = math.ceil((len(past_errors)+1)*0.8)
        radius = sorted(past_errors)[rank-1] if rank <= len(past_errors) else None
        error = abs(target-predictions["selector"])
        folds.append({
            "training_end": observations[origin-1]["period"], "target": observations[origin+horizon-1]["period"],
            "selected_model": chosen, "actual": target, "predictions": predictions,
            "prior_error_count": len(past_errors), "interval_radius_index_points": radius,
            "interval_hit": error <= radius if radius is not None else None,
        })
        past_errors.append(error)
    def metrics(pairs):
        if not pairs:
            return None
        actual, pred = np.array(pairs).T
        e = pred-actual
        return {"mae": round(float(np.mean(abs(e))), 4), "rmse": round(float(np.sqrt(np.mean(e**2))), 4),
                "mape_percent": round(float(np.mean(abs(e)/actual)*100), 4)}
    hits = [f["interval_hit"] for f in folds if f["interval_hit"] is not None]
    return {"horizon_quarters": horizon, "fold_count": len(folds), "models": {k: metrics(v) for k,v in scores.items()},
            "interval_nominal_level": 0.8, "interval_scored_count": len(hits),
            "interval_empirical_coverage": sum(hits)/len(hits) if hits else None, "folds": folds}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    report = {"protocol": "nested chronological model-selection replay; disjoint outer targets; endpoint metrics; experimental empirical uncertainty, not guaranteed calibration",
              "series": {}}
    for key, relative_path in SERIES.items():
        source = ROOT / relative_path
        data = json.loads(source.read_text())
        observations = data["observations"]
        report["series"][key] = {"base_year": data["base_year"], "observation_count": len(observations),
            "snapshot_sha256": hashlib.sha256(source.read_bytes()).hexdigest(), "archived_only": key == "housing_archived",
            "horizons": [benchmark(observations,h) for h in (1,4,8,12)]}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
    for key, data in report["series"].items():
        print(key, [(row["horizon_quarters"],row["fold_count"],row["models"]["selector"],row["interval_empirical_coverage"]) for row in data["horizons"]])


if __name__ == "__main__":
    main()
