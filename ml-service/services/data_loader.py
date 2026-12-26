"""
Data loading service for provenance-labeled Indian asset price-index snapshots.
Never fabricates historical observations; activates a clearly labeled
sample fallback mode only when official data files are missing.
"""

import json
import os
from typing import Any, Dict, List, Tuple

from services.provenance import get_dataset_provenance


def normalize_asset_key(asset: str) -> str:
    """Normalizes asset aliases to 'flat' or 'car'."""
    key = str(asset or "flat").lower().strip()
    if key in ("flat", "apartment", "real_estate", "property"):
        return "flat"
    return "car"


def load_sources_metadata(data_dir: str) -> Dict[str, Any]:
    """Loads source documentation metadata from data/ or data/raw/."""
    for candidate in (
        os.path.join(data_dir, "sources_metadata.json"),
        os.path.join(data_dir, "raw", "sources_metadata.json"),
    ):
        if os.path.exists(candidate):
            with open(candidate, "r", encoding="utf-8") as f:
                return json.load(f)

    return {
        "sources": {
            "residential_real_estate": {"primary_source": "Reserve Bank of India (RBI)"},
            "automobiles": {"primary_source": "DPIIT, Ministry of Commerce and Industry"},
        }
    }


def build_sample_fallback_series(asset: str) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """Generates explicitly labeled synthetic fallback observations when data files are absent."""
    is_flat = asset == "flat"
    base_rate = 0.065 if is_flat else 0.050
    index_val = 100.0
    observations: List[Dict[str, Any]] = []

    for y in range(2011, 2025):
        for q in range(1, 5):
            index_val *= 1 + base_rate / 4
            observations.append(
                {
                    "period": f"{y}-Q{q}",
                    "year": y,
                    "quarter": q,
                    "index": round(index_val, 2),
                    "yoy_growth": round(base_rate * 100, 2),
                }
            )

    meta = {
        "series_id": f"SAMPLE_FALLBACK_{asset.upper()}",
        "name": f"Sample Fallback Benchmark ({'RBI HPI Proxy' if is_flat else 'DPIIT WPI Proxy'})",
        "source": "Synthetic Benchmark (Local data files unavailable; fallback mode active)",
        "base_year": "2010-11 = 100" if is_flat else "2011-12 = 100",
        "frequency": "Quarterly",
        "date_range": "2011-Q1 to 2024-Q4",
        "units": "Index points",
        "is_sample_mode": True,
    }
    return observations, meta


def load_asset_series(asset: str, data_dir: str) -> Tuple[List[Dict[str, Any]], Dict[str, Any], bool]:
    """
    Loads local historical observations from data_dir (or data_dir/raw/).
    Returns (observations, source_metadata, is_sample_mode).
    """
    normalized = normalize_asset_key(asset)
    filename = "rbi_hpi_data.json" if normalized == "flat" else "auto_wpi_data.json"

    for candidate in (
        os.path.join(data_dir, filename),
        os.path.join(data_dir, "raw", filename),
    ):
        if os.path.exists(candidate):
            try:
                with open(candidate, "r", encoding="utf-8") as f:
                    content = json.load(f)
                observations = content.get("observations", [])
                if observations:
                    metadata = dict(content)
                    catalog = load_sources_metadata(data_dir).get("sources", {})
                    catalog_key = "residential_real_estate" if normalized == "flat" else "automobiles"
                    metadata["catalog_metadata"] = catalog.get(catalog_key, {})
                    metadata.setdefault("coverage", metadata["catalog_metadata"].get("coverage"))
                    metadata["provenance"] = get_dataset_provenance(normalized, data_dir, candidate)
                    return observations, metadata, bool(content.get("is_sample_mode", False))
            except Exception:
                pass

    sample_obs, sample_meta = build_sample_fallback_series(normalized)
    sample_meta["provenance"] = {
        "verification_status": "synthetic_sample",
        "is_verified_official": False,
        "verification_note": "Synthetic fallback observations are never official historical data.",
    }
    return sample_obs, sample_meta, True
