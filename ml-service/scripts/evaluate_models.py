#!/usr/bin/env python3
"""Run reproducible forecasting evaluation and optionally record it in MLflow."""
import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services.data_loader import load_asset_series
from services.evaluation import evaluate_time_series_models
from services.preprocessing import preprocess_observations
from services.mlops import record_evaluation


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--asset", choices=("flat", "car"), required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--data-dir", default="data")
    parser.add_argument("--mlflow", action="store_true")
    args = parser.parse_args()
    observations, metadata, sample = load_asset_series(args.asset, args.data_dir)
    report = evaluate_time_series_models(preprocess_observations(observations, fill_missing=False)["records"])
    report["asset"] = args.asset
    report["source_sha256"] = metadata.get("provenance", {}).get("integrity_sha256")
    report["is_sample_mode"] = sample
    report["generated_at"] = datetime.now(timezone.utc).isoformat()
    report["mlflow"] = record_evaluation(report, args.asset) if args.mlflow else {"status": "not_requested"}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2, default=lambda value: value.tolist() if hasattr(value, "tolist") else value) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(args.output), "asset": args.asset, "selected_model": report["selected_model"].get("name"), "mlflow": report["mlflow"]}, indent=2))


if __name__ == "__main__":
    main()
