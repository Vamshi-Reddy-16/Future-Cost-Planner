"""
Forecasting orchestration service combining data loading, preprocessing,
rolling-origin validation, and uncertainty fan projection.
"""

import math
from typing import Any, Dict

from services.data_loader import load_asset_series, normalize_asset_key
from services.evaluation import evaluate_time_series_models
from services.preprocessing import freshness_report, preprocess_observations


def build_data_source_info(
    normalized_asset: str, source_meta: Dict[str, Any], is_sample: bool, processed: Dict[str, Any]
) -> Dict[str, Any]:
    """Builds transparent source attribution & CPI distinction notice."""
    limitations_note = (
        "DPIIT WPI captures ex-factory wholesale motor vehicle prices rather than final retail on-road car prices "
        "(no official Indian government retail car price index exists)."
        if normalized_asset == "car"
        else "RBI All-India HPI tracks registered residential property transactions in the geographic coverage documented for the selected base-year series; "
             "micro-market prices may diverge."
    )

    provenance = source_meta.get("provenance", {})
    is_verified_official = bool(provenance.get("is_verified_official", False))
    freshness = freshness_report(processed.get("records", []))
    return {
        "agency": source_meta.get("source", "Reserve Bank of India / DPIIT"),
        "series_name": source_meta.get("name", "Asset Price Index"),
        "base_year": source_meta.get("base_year", "2010-11 = 100"),
        "frequency": source_meta.get("frequency", "Quarterly"),
        "date_range": source_meta.get("date_range", processed.get("date_range", "2011 to 2024")),
        "latest_observation_date": (processed.get("records") or [{}])[-1].get("date"),
        "latest_observation_period": (processed.get("records") or [{}])[-1].get("period"),
        "data_freshness_status": freshness["status"],
        "freshness": freshness,
        "units": source_meta.get("units", "Index points / YoY %"),
        "is_sample_mode": is_sample,
        "is_verified_official": is_verified_official,
        "is_real_data_backed": bool(not is_sample),
        "provenance": provenance,
        "dataset_version": provenance.get("manifest_version") or source_meta.get("dataset_version") or "inherited-snapshot",
        "geographic_scope": source_meta.get("coverage") or "National benchmark; geographic scope not independently authenticated",
        "city_forecast_support": {
            "available": False,
            "supported_cities": [],
            "fallback": "National benchmark only; no city-specific forecast is silently substituted.",
        },
        "asset_index_note": limitations_note,
        "cpi_distinction_notice": (
            "Methodology notice: General MoSPI CPI was NOT used as a direct price index. "
            "General CPI Housing only captures tenant rental equivalence, whereas capital asset planning requires "
            "the RBI All-India House Price Index or DPIIT Automotive Wholesale Price Index."
        ),
    }


def get_historical_series_payload(asset: str, data_dir: str) -> Dict[str, Any]:
    """Returns normalized historical trend series and data governance metadata."""
    normalized = normalize_asset_key(asset)
    raw_obs, source_meta, is_sample = load_asset_series(normalized, data_dir)
    processed = preprocess_observations(raw_obs, fill_missing=False)
    data_source = build_data_source_info(normalized, source_meta, is_sample, processed)
    limitations = [data_source["asset_index_note"]]
    if any(r.get("provisional") or r.get("provisional_possible") for r in raw_obs):
        limitations.append("Recent source observations may be provisional and are subject to revision.")
    if not data_source["is_verified_official"] and not is_sample:
        limitations.insert(
            0,
            "UNVERIFIED SOURCE SNAPSHOT: The local observations have not been fully reconciled against an authoritative source extract and must not be presented as verified official history.",
        )
    if is_sample:
        limitations.insert(
            0,
            "SAMPLE FALLBACK MODE: Local official data files were unavailable. Series shown is synthetic sample data, NOT genuine historical observations.",
        )

    return {
        "asset": normalized,
        "observation_count": len(processed["records"]),
        "frequency_consistent": processed["frequency_consistent"],
        "missing_values_handled": processed["missing_values_handled"],
        "is_sample_mode": is_sample,
        "is_verified_official": bool(data_source.get("is_verified_official", False)),
        "is_real_data_backed": bool(data_source.get("is_real_data_backed", False)),
        "data_source": data_source,
        "observations": processed["records"],
        "limitations": limitations,
    }


def generate_asset_forecast(asset: str, years: int, data_dir: str) -> Dict[str, Any]:
    """Generates full forecast, rolling-origin metrics, and expanding uncertainty bounds."""
    normalized = normalize_asset_key(asset)
    n_years = max(1, min(25, int(years)))

    raw_obs, source_meta, is_sample = load_asset_series(normalized, data_dir)
    processed = preprocess_observations(raw_obs, fill_missing=False)
    records = processed["records"]
    eval_results = evaluate_time_series_models(records)

    base_annual_rate = eval_results["annual_forecast_rate"]
    raw_annual_rate = eval_results.get("raw_annual_forecast_rate", base_annual_rate)
    residual_std = eval_results.get("residual_std", 1.5)
    validation_rate_rmse = float(eval_results.get("validation_rate_error_rmse", residual_std / 10.0))
    validation_horizon_years = max(float(eval_results.get("validation_horizon_years", 1.0)), 1.0)

    trajectory = []
    cumulative_factor = 1.0
    decimal_rate = base_annual_rate / 100.0

    for t in range(1, n_years + 1):
        cumulative_factor *= 1.0 + decimal_rate
        # Empirical validation error is used as the short-horizon scale. Beyond
        # the validated horizon, sqrt(time) is an explicit extrapolation rule,
        # not a calibrated confidence interval.
        uncertainty_spread = validation_rate_rmse * math.sqrt(t / validation_horizon_years)
        raw_lower_rate = round(raw_annual_rate - uncertainty_spread, 2)
        raw_upper_rate = round(raw_annual_rate + uncertainty_spread, 2)
        lower_rate = max(1.5, raw_lower_rate)
        upper_rate = max(lower_rate, min(16.0, raw_upper_rate))

        trajectory.append(
            {
                "year": t,
                "projected_annual_inflation": round(base_annual_rate, 2),
                "raw_projected_annual_inflation": round(raw_annual_rate, 2),
                "cumulative_compounding_multiplier": round(cumulative_factor, 4),
                "raw_uncertainty_lower_bound_percent": raw_lower_rate,
                "raw_uncertainty_upper_bound_percent": raw_upper_rate,
                "uncertainty_lower_bound_percent": lower_rate,
                "uncertainty_upper_bound_percent": upper_rate,
            }
        )

    data_source_info = build_data_source_info(normalized, source_meta, is_sample, processed)

    limitations = [
        f"Long-Horizon Uncertainty Fan / empirical validation error scale: validation RMSE is {validation_rate_rmse:.2f} annualized percentage points across {eval_results.get('validation_rate_error_samples', 0)} endpoint samples; the sqrt-time extension beyond the validated horizon is heuristic and is not a statistical confidence interval.",
        "Policy & Monetary Regimes: Time-series models extrapolate historical trends and cannot predict unexpected RBI repo rate cycles, GST rate changes, or urban master plan revisions.",
        "City-Level Divergence: The benchmark index tracks major metro aggregates; localized micro-market appreciation (e.g. IT corridor infra vs. established inner city) will vary from aggregate projections.",
        data_source_info["asset_index_note"],
    ]

    if len(records) < 24:
        limitations.append(f"Short history: {len(records)} quarters and {eval_results.get('validation_folds', 0)} primary validation folds; long-range accuracy is not established.")
    if any(r.get("provisional") or r.get("provisional_possible") for r in raw_obs):
        limitations.append("Recent source observations may be provisional and are subject to revision.")
    if is_sample:
        limitations.insert(
            0,
            "SAMPLE FALLBACK MODE: Local official data files were unavailable. Output is generated using deterministic sample fallback benchmarks.",
        )
    elif not data_source_info["is_verified_official"]:
        limitations.insert(
            0,
            "UNVERIFIED SOURCE SNAPSHOT: Forecast output uses the checked-in snapshot for continuity, but the historical observations have not been fully reconciled against an authoritative source extract.",
        )

    return {
        "asset": normalized,
        "horizon_years": n_years,
        "mode": "sample_fallback" if is_sample else ("verified_data_backed" if data_source_info["is_verified_official"] else "unverified_data_backed"),
        "historical_observation_count": len(records),
        "is_verified_official": bool(data_source_info["is_verified_official"]),
        "is_real_data_backed": bool(data_source_info["is_real_data_backed"]),
        "forecast": {
            "projected_annual_inflation_rate": base_annual_rate,
            "raw_projected_annual_inflation_rate": round(float(raw_annual_rate), 2),
            "planning_annual_inflation_rate": base_annual_rate,
            "planning_rate_constraints": {
                "minimum_percent": eval_results.get("planning_rate_min", 3.0),
                "maximum_percent": eval_results.get("planning_rate_max", 12.0),
                "applied": bool(eval_results.get("rate_constraint_applied", False)),
                "reason": "Planning compounding is bounded to avoid silently extreme financial outputs; raw model output is exposed separately.",
            },
            "cumulative_compounding_factor": round(cumulative_factor, 4),
            "trajectory": trajectory,
        },
        "selected_model": eval_results["selected_model"],
        "baseline_model": eval_results["baseline_model"],
        "all_models_evaluated": eval_results.get("all_models", []),
        "evaluation": {
            "validation_method": eval_results.get("validation_method", "expanding_window_rolling_origin"),
            "historical_observation_count": len(records),
            "training_window": eval_results.get("training_window", "Insufficient observations"),
            "holdout_window": eval_results.get("holdout_window", "None"),
            "test_mae": eval_results["selected_model"]["mae"],
            "test_rmse": eval_results["selected_model"]["rmse"],
            "test_mape": eval_results["selected_model"].get("mape"),
            "test_smape": eval_results["selected_model"].get("smape"),
            "test_mase": eval_results["selected_model"].get("mase"),
            "forecast_bias": eval_results["selected_model"].get("bias"),
            "validation_folds": eval_results.get("validation_folds", 0),
            "validation_horizon_quarters": eval_results.get("validation_horizon_quarters", 0),
            "validation_horizon_years": eval_results.get("validation_horizon_years", 0),
            "validation_origins": eval_results.get("validation_origins", []),
            "evaluation_units": eval_results.get("evaluation_units", {}),
            "primary_metric": eval_results.get("model_selection_metric", "rolling_origin_rmse"),
            "model_selection_explanation": eval_results.get("model_selection_explanation"),
            "candidate_models": [model["name"] for model in eval_results.get("all_models", [])],
            "multi_horizon": eval_results.get("multi_horizon_evaluation", []),
            "excluded_models": eval_results.get("excluded_models", []),
            "legacy_holdout": eval_results.get("legacy_holdout"),
            "note": "Primary evaluation uses identical expanding chronological forecast origins and horizons with no future data leakage. Validation supports model comparison, not reliable long-term accuracy claims.",
        },
        "uncertainty": {
            "method": "empirical_validation_rate_error_with_sqrt_time_extension",
            "calibration_status": "not_calibrated_as_a_prediction_interval",
            "validation_rate_error_rmse": validation_rate_rmse,
            "validation_rate_error_mae": eval_results.get("validation_rate_error_mae"),
            "validated_horizon_years": validation_horizon_years,
            "is_calibrated_confidence_interval": False,
            "interpretation": "Planning uncertainty range, not a statistical confidence or prediction interval; long-horizon extension is heuristic.",
        },
        "data_source": data_source_info,
        "limitations": limitations,
    }
