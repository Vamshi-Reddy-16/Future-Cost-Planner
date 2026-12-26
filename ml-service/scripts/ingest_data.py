#!/usr/bin/env python3
"""Reproducibly validate and preprocess a checked-in source snapshot.

This command never downloads, fabricates, fills, or interpolates observations.
It preserves the source values and only normalizes labels and derived fields.
API requests do not invoke this command.
"""

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services.data_loader import load_asset_series
from services.preprocessing import preprocess_observations, save_processed_series, validate_observations
from services.provenance import get_dataset_provenance


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--asset", choices=("flat", "car"), required=True)
    parser.add_argument("--data-dir", default=os.path.join(os.path.dirname(os.path.dirname(__file__)), "data"))
    parser.add_argument("--output", help="Optional canonical JSON output path")
    parser.add_argument("--write-processed", action="store_true", help="Write data/processed/<asset>_processed.json")
    args = parser.parse_args()

    observations, metadata, is_sample = load_asset_series(args.asset, args.data_dir)
    processed = preprocess_observations(observations, fill_missing=False)
    quality_report = validate_observations(observations)
    provenance = metadata.get("provenance", {})
    payload = {
        "asset": args.asset,
        "source_metadata": metadata,
        "provenance": provenance,
        "is_sample_mode": is_sample,
        "is_verified_official": bool(provenance.get("is_verified_official", False)),
        "preprocessing": {
            "date_range": processed["date_range"],
            "frequency_consistent": processed["frequency_consistent"],
            "missing_values_handled": processed["missing_values_handled"],
            "quality_report": quality_report,
        },
        "observations": processed["records"],
    }

    if args.output:
        with open(args.output, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, indent=2)
            handle.write("\n")
    if args.write_processed and not is_sample:
        save_processed_series(args.asset, processed, metadata, args.data_dir)

    print(json.dumps({
        "asset": args.asset,
        "observation_count": len(processed["records"]),
        "is_sample_mode": is_sample,
        "is_verified_official": bool(provenance.get("is_verified_official", False)),
        "source_sha256": provenance.get("integrity_sha256"),
        "quality_report": quality_report,
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
