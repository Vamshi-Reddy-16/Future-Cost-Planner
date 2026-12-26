"""
Time-series preprocessing service:
- Date normalization (period -> ISO quarter start YYYY-MM-DD)
- Missing-value handling (drops non-finite rows by default; forward-fill is explicit opt-in)
- Frequency consistency validation (Quarterly Q1-Q4 ordering)
- QoQ and YoY percentage change computation
- Chronological train/test split (zero random shuffling)
"""

import json
import math
import os
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Tuple


QUARTER_START_MONTH = {1: "01", 2: "04", 3: "07", 4: "10"}


def freshness_report(records: List[Dict[str, Any]], max_age_days: int = 730, now: Optional[date] = None) -> Dict[str, Any]:
    """Reports freshness from the latest observed period without changing data."""
    latest = (records or [])[-1].get("date") if records else None
    if not latest:
        return {"status": "unknown", "latest_observation_date": None, "age_days": None, "max_age_days": max_age_days}
    try:
        latest_date = datetime.fromisoformat(str(latest)).date()
    except ValueError:
        return {"status": "unknown", "latest_observation_date": latest, "age_days": None, "max_age_days": max_age_days}
    reference = now or datetime.now(timezone.utc).date()
    age_days = max(0, (reference - latest_date).days)
    return {
        "status": "stale" if age_days > max_age_days else "fresh",
        "latest_observation_date": latest,
        "age_days": age_days,
        "max_age_days": max_age_days,
    }


def validate_observations(observations: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Return a non-mutating quality report for a raw quarterly snapshot."""
    issues: List[Dict[str, Any]] = []
    seen = set()
    valid_periods = []
    for position, raw in enumerate(observations or []):
        try:
            raw_quarter = raw.get("quarter")
            if raw_quarter is not None and int(raw_quarter) not in (1, 2, 3, 4):
                issues.append({"type": "invalid_schema", "position": position, "reason": "quarter must be 1..4"})
                continue
            year, quarter, period, _ = normalize_period_date(raw)
            key = (year, quarter)
            if key in seen:
                issues.append({"type": "duplicate_period", "position": position, "period": period})
            seen.add(key)
            valid_periods.append(key)
            value = float(raw.get("index"))
            if not math.isfinite(value) or value <= 0:
                issues.append({"type": "invalid_index", "position": position, "period": period})
        except (TypeError, ValueError, KeyError):
            issues.append({"type": "invalid_schema", "position": position})
    ordered = sorted(set(valid_periods))
    gaps = []
    for previous, current in zip(ordered, ordered[1:]):
        previous_number = previous[0] * 4 + previous[1]
        current_number = current[0] * 4 + current[1]
        if current_number - previous_number > 1:
            gaps.extend(range(previous_number + 1, current_number))
    return {
        "input_observations": len(observations or []),
        "valid_periods": len(valid_periods),
        "duplicate_periods": sum(issue["type"] == "duplicate_period" for issue in issues),
        "invalid_index_values": sum(issue["type"] == "invalid_index" for issue in issues),
        "invalid_schema_rows": sum(issue["type"] == "invalid_schema" for issue in issues),
        "missing_quarters": len(gaps),
        "frequency": "quarterly",
        "issues": issues,
        "is_valid": not issues and not gaps,
    }


def normalize_period_date(obs: Dict[str, Any]) -> Tuple[int, int, str, str]:
    """Extracts (year, quarter, period_label, iso_date) from an observation."""
    period = str(obs.get("period", "")).strip()
    year = obs.get("year")
    quarter = obs.get("quarter")

    if (year is None or quarter is None) and "-Q" in period:
        parts = period.split("-Q")
        year = int(parts[0])
        quarter = int(parts[1])

    year_int = int(year)
    quarter_int = max(1, min(4, int(quarter)))
    period_label = period or f"{year_int}-Q{quarter_int}"
    iso_date = f"{year_int}-{QUARTER_START_MONTH[quarter_int]}-01"
    return year_int, quarter_int, period_label, iso_date


def preprocess_observations(observations: List[Dict[str, Any]], fill_missing: bool = False) -> Dict[str, Any]:
    """
    Cleans, chronologically sorts, validates quarterly consistency,
    handles missing index values, and computes QoQ / YoY growth rates.
    """
    if not observations:
        return {
            "records": [],
            "missing_values_handled": 0,
            "frequency_consistent": False,
            "date_range": "N/A",
            "quality_report": validate_observations(observations),
        }

    parsed: List[Dict[str, Any]] = []
    for raw in observations:
        try:
            y, q, period_label, iso_date = normalize_period_date(raw)
        except Exception:
            continue

        raw_index = raw.get("index")
        try:
            idx_val: Optional[float] = float(raw_index) if raw_index is not None else None
            if idx_val is not None and not math.isfinite(idx_val):
                idx_val = None
        except (TypeError, ValueError):
            idx_val = None

        parsed.append(
            {
                "period": period_label,
                "date": iso_date,
                "year": y,
                "quarter": q,
                "index": idx_val,
                "raw_yoy_growth": raw.get("yoy_growth"),
                "provisional": bool(raw.get("provisional") or raw.get("provisional_possible")),
            }
        )

    # Strictly chronological sort (never shuffle time series)
    parsed.sort(key=lambda r: (r["year"], r["quarter"]))

    # Missing-value handling: never fabricate observations unless explicitly requested.
    cleaned: List[Dict[str, Any]] = []
    missing_handled = 0
    last_valid: Optional[float] = None

    for row in parsed:
        val = row["index"]
        if val is None or val <= 0:
            missing_handled += 1
            if not fill_missing or last_valid is None:
                continue
            val = last_valid
        else:
            last_valid = val

        cleaned.append({**row, "index": round(val, 2)})

    # Frequency consistency check (consecutive quarters)
    frequency_consistent = True
    for i in range(1, len(cleaned)):
        prev_q_num = cleaned[i - 1]["year"] * 4 + cleaned[i - 1]["quarter"]
        curr_q_num = cleaned[i]["year"] * 4 + cleaned[i]["quarter"]
        if curr_q_num - prev_q_num != 1:
            frequency_consistent = False
            break

    # Compute QoQ and YoY percentage changes deterministically from index values
    enriched: List[Dict[str, Any]] = []
    for i, row in enumerate(cleaned):
        qoq_change: Optional[float] = None
        if i >= 1 and cleaned[i - 1]["index"] > 0:
            qoq_change = round(((row["index"] / cleaned[i - 1]["index"]) - 1.0) * 100.0, 2)

        yoy_growth = row["raw_yoy_growth"]
        if yoy_growth is None and i >= 4 and cleaned[i - 4]["index"] > 0:
            yoy_growth = round(((row["index"] / cleaned[i - 4]["index"]) - 1.0) * 100.0, 2)

        enriched.append(
            {
                "period": row["period"],
                "date": row["date"],
                "year": row["year"],
                "quarter": row["quarter"],
                "index": row["index"],
                "qoq_change": qoq_change,
                "yoy_growth": yoy_growth,
                "provisional": row["provisional"],
            }
        )

    date_range = f"{enriched[0]['period']} to {enriched[-1]['period']}" if enriched else "N/A"
    return {
        "records": enriched,
        "missing_values_handled": missing_handled,
        "frequency_consistent": frequency_consistent,
        "date_range": date_range,
        "quality_report": validate_observations(observations),
    }


def chronological_train_test_split(
    records: List[Dict[str, Any]], train_ratio: float = 0.80
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Time-ordered split preserving chronological ordering (no random shuffling)."""
    split_idx = max(1, int(len(records) * train_ratio))
    return records[:split_idx], records[split_idx:]


def save_processed_series(
    asset: str, processed: Dict[str, Any], source_meta: Dict[str, Any], data_dir: str
) -> Optional[str]:
    """Persists normalized processed series to data/processed/ when writable."""
    if source_meta.get("is_sample_mode"):
        return None
    processed_dir = os.path.join(data_dir, "processed")
    try:
        os.makedirs(processed_dir, exist_ok=True)
        out_path = os.path.join(processed_dir, f"{asset}_processed.json")
        payload = {
            "asset": asset,
            "series_id": source_meta.get("series_id"),
            "source": source_meta.get("source"),
            "frequency": source_meta.get("frequency", "Quarterly"),
            "date_range": processed["date_range"],
            "frequency_consistent": processed["frequency_consistent"],
            "missing_values_handled": processed["missing_values_handled"],
            "observations": processed["records"],
        }
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2)
        return out_path
    except Exception:
        return None
