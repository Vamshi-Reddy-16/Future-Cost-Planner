"""Leakage-safe rolling-origin evaluation for lightweight time-series models."""

from typing import Any, Dict, List, Tuple

import numpy as np


MODEL_ORDER = {
    "Historical CAGR Baseline": 0,
    "Historical Average Growth Baseline": 1,
    "Holt's Linear Trend Smoothing": 2,
}


def _compute_error_metrics(actual: np.ndarray, predicted: np.ndarray) -> Dict[str, Any]:
    actual = np.asarray(actual, dtype=float)
    predicted = np.asarray(predicted, dtype=float)
    errors = actual - predicted
    non_zero = np.abs(actual) > 1e-12
    mape = None
    if np.any(non_zero):
        mape = round(float(np.mean(np.abs(errors[non_zero] / actual[non_zero])) * 100.0), 2)
    return {
        "mae": round(float(np.mean(np.abs(errors))), 2),
        "rmse": round(float(np.sqrt(np.mean(errors ** 2))), 2),
        "mape": mape,
    }


def _annualized_rate(first: float, last: float, quarters: int) -> float:
    if first <= 0 or last <= 0 or quarters <= 0:
        return 0.0
    return float(((last / first) ** (4.0 / quarters) - 1.0) * 100.0)


def _cagr_forecast(train: np.ndarray, horizon: int) -> np.ndarray:
    rate = _annualized_rate(float(train[0]), float(train[-1]), len(train))
    quarterly_factor = max(0.0, 1.0 + rate / 100.0) ** 0.25
    return np.array([train[-1] * (quarterly_factor ** step) for step in range(1, horizon + 1)])


def _average_growth_forecast(train: np.ndarray, horizon: int) -> np.ndarray:
    if len(train) < 2 or np.any(train[:-1] <= 0):
        return np.repeat(train[-1], horizon)
    ratios = train[1:] / train[:-1]
    factor = max(0.0, float(np.mean(ratios)))
    return np.array([train[-1] * (factor ** step) for step in range(1, horizon + 1)])


def _fit_holt(train: np.ndarray, alpha: float, beta: float) -> Tuple[float, float]:
    level = float(train[0])
    trend = float(train[1] - train[0]) if len(train) > 1 else 0.0
    for value in train[1:]:
        new_level = alpha * value + (1.0 - alpha) * (level + trend)
        new_trend = beta * (new_level - level) + (1.0 - beta) * trend
        level, trend = new_level, new_trend
    return level, trend


def _tune_holt(train: np.ndarray) -> Tuple[float, float]:
    """Tune Holt parameters using only expanding one-step predictions in train."""
    if len(train) < 4:
        return 0.3, 0.1
    best = (float("inf"), 0.3, 0.1)
    for alpha in (0.2, 0.4, 0.6, 0.8):
        for beta in (0.05, 0.1, 0.2):
            predictions = []
            actual = []
            for origin in range(3, len(train)):
                level, trend = _fit_holt(train[:origin], alpha, beta)
                predictions.append(level + trend)
                actual.append(train[origin])
            score = float(np.mean((np.asarray(actual) - np.asarray(predictions)) ** 2))
            if score < best[0]:
                best = (score, alpha, beta)
    return best[1], best[2]


def _holt_forecast(train: np.ndarray, horizon: int) -> Tuple[np.ndarray, float, float]:
    alpha, beta = _tune_holt(train)
    level, trend = _fit_holt(train, alpha, beta)
    return np.array([level + (step * trend) for step in range(1, horizon + 1)]), alpha, beta


def _forecast_model(name: str, train: np.ndarray, horizon: int) -> Tuple[np.ndarray, Dict[str, Any]]:
    if name == "Historical CAGR Baseline":
        return _cagr_forecast(train, horizon), {}
    if name == "Historical Average Growth Baseline":
        return _average_growth_forecast(train, horizon), {}
    forecast, alpha, beta = _holt_forecast(train, horizon)
    return forecast, {"alpha": alpha, "beta": beta}


def _model_descriptor(name: str, model_type: str, metrics: Dict[str, Any], folds: int, horizon: int, **extra: Any) -> Dict[str, Any]:
    result = {
        "name": name,
        "type": model_type,
        "mae": metrics["mae"],
        "rmse": metrics["rmse"],
        "mape": metrics["mape"],
        "validation_folds": folds,
        "evaluation_horizon_quarters": horizon,
    }
    result.update(extra)
    return result


def _rolling_evaluation(observations: List[Dict[str, Any]]) -> Dict[str, Any]:
    indices = np.array([obs["index"] for obs in observations], dtype=float)
    n = len(indices)
    horizon = min(4, max(1, n // 8))
    minimum_training = max(8, int(n * 0.50))
    if minimum_training >= n - horizon + 1:
        minimum_training = max(4, n - horizon)
    origins = list(range(minimum_training, n - horizon + 1, horizon))
    if len(origins) < 2 and n - horizon >= 8:
        origins = sorted(set(origins + [n - horizon]))

    names = list(MODEL_ORDER)
    collected = {name: {"actual": [], "predicted": [], "rate_errors": []} for name in names}
    for origin in origins:
        train = indices[:origin]
        actual = indices[origin:origin + horizon]
        for name in names:
            predicted, _ = _forecast_model(name, train, horizon)
            collected[name]["actual"].extend(actual.tolist())
            collected[name]["predicted"].extend(predicted.tolist())
            actual_rate = _annualized_rate(float(train[-1]), float(actual[-1]), horizon)
            predicted_rate = _annualized_rate(float(train[-1]), float(predicted[-1]), horizon)
            collected[name]["rate_errors"].append(actual_rate - predicted_rate)

    model_results = {}
    for name in names:
        actual = np.asarray(collected[name]["actual"], dtype=float)
        predicted = np.asarray(collected[name]["predicted"], dtype=float)
        metrics = _compute_error_metrics(actual, predicted)
        descriptor = _model_descriptor(
            name,
            "time_series" if name.startswith("Holt") else "baseline",
            metrics,
            len(origins),
            horizon,
        )
        model_results[name] = descriptor

    best_rmse = min(item["rmse"] for item in model_results.values())
    comparable = [name for name, item in model_results.items() if item["rmse"] <= best_rmse * 1.02 + 1e-12]
    selected_name = min(comparable, key=lambda name: MODEL_ORDER[name])
    selected_errors = np.asarray(collected[selected_name]["rate_errors"], dtype=float)
    return {
        "models": model_results,
        "selected_name": selected_name,
        "origins": origins,
        "horizon": horizon,
        "rate_error_mae": round(float(np.mean(np.abs(selected_errors))), 2) if selected_errors.size else 0.0,
        "rate_error_rmse": round(float(np.sqrt(np.mean(selected_errors ** 2))), 2) if selected_errors.size else 0.0,
        "rate_error_samples": int(selected_errors.size),
        "selected_actual": np.asarray(collected[selected_name]["actual"], dtype=float),
        "selected_predicted": np.asarray(collected[selected_name]["predicted"], dtype=float),
    }


def _legacy_holdout_evaluation(observations: List[Dict[str, Any]]) -> Dict[str, Any]:
    indices = np.array([obs["index"] for obs in observations], dtype=float)
    split_idx = int(len(indices) * 0.80)
    train = indices[:split_idx]
    test = indices[split_idx:]
    if len(test) == 0:
        return {"validation_method": "legacy_chronological_80_20_holdout", "available": False}
    results = []
    for name in MODEL_ORDER:
        predicted, params = _forecast_model(name, train, len(test))
        metrics = _compute_error_metrics(test, predicted)
        results.append(_model_descriptor(
            name,
            "time_series" if name.startswith("Holt") else "baseline",
            metrics,
            1,
            len(test),
            **params,
        ))
    selected = min(results, key=lambda item: (item["rmse"], MODEL_ORDER[item["name"]]))
    return {
        "validation_method": "legacy_chronological_80_20_holdout",
        "available": True,
        "training_window": f"{observations[0]['period']} to {observations[split_idx - 1]['period']}",
        "holdout_window": f"{observations[split_idx]['period']} to {observations[-1]['period']}",
        "models": results,
        "selected_model": selected,
    }


def evaluate_time_series_models(observations: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Evaluate models with expanding chronological folds and retain legacy holdout results."""
    if not observations:
        unavailable = {"name": "Unavailable", "type": "baseline", "mae": 0.0, "rmse": 0.0, "mape": None}
        return {
            "selected_model": unavailable,
            "baseline_model": unavailable,
            "all_models": [],
            "raw_annual_forecast_rate": 0.0,
            "annual_forecast_rate": 3.0,
            "residual_std": 1.5,
            "validation_folds": 0,
            "validation_horizon_quarters": 0,
        }

    indices = np.array([obs["index"] for obs in observations], dtype=float)
    n = len(indices)
    if n < 8:
        raw_rate = _annualized_rate(float(indices[0]), float(indices[-1]), max(1, n)) if n > 1 else 0.0
        fallback = _model_descriptor("Historical CAGR Baseline", "baseline", {"mae": 0.0, "rmse": 0.0, "mape": None}, 0, 0)
        return {
            "selected_model": fallback,
            "baseline_model": fallback,
            "average_growth_baseline": fallback,
            "all_models": [fallback],
            "raw_annual_forecast_rate": raw_rate,
            "annual_forecast_rate": max(3.0, min(12.0, raw_rate)),
            "residual_std": 1.5,
            "validation_folds": 0,
            "validation_horizon_quarters": 0,
            "validation_method": "insufficient_observations_no_rolling_validation",
            "model_selection_explanation": "Insufficient observations for chronological validation; used the simple historical CAGR baseline.",
            "legacy_holdout": _legacy_holdout_evaluation(observations),
        }

    rolling = _rolling_evaluation(observations)
    selected_name = rolling["selected_name"]
    selected_model = dict(rolling["models"][selected_name])
    full_forecast, full_params = _forecast_model(selected_name, indices, 4)
    raw_rate = _annualized_rate(float(indices[-1]), float(full_forecast[-1]), 4)
    selected_model.update(full_params)
    selected_model["refit_on_observations"] = n

    return {
        "selected_model": selected_model,
        "baseline_model": rolling["models"]["Historical CAGR Baseline"],
        "average_growth_baseline": rolling["models"]["Historical Average Growth Baseline"],
        "all_models": list(rolling["models"].values()),
        "raw_annual_forecast_rate": round(float(raw_rate), 2),
        "annual_forecast_rate": round(max(3.0, min(12.0, float(raw_rate))), 2),
        "planning_rate_min": 3.0,
        "planning_rate_max": 12.0,
        "rate_constraint_applied": bool(raw_rate < 3.0 or raw_rate > 12.0),
        "residual_std": float(np.std(rolling["selected_actual"] - rolling["selected_predicted"])),
        "validation_method": "expanding_window_rolling_origin",
        "validation_folds": len(rolling["origins"]),
        "validation_origins": rolling["origins"],
        "validation_horizon_quarters": rolling["horizon"],
        "validation_horizon_years": round(rolling["horizon"] / 4.0, 2),
        "evaluation_units": {"mae_rmse": "index points", "mape": "percent absolute error", "rate_error": "annualized percentage points"},
        "validation_rate_error_mae": rolling["rate_error_mae"],
        "validation_rate_error_rmse": rolling["rate_error_rmse"],
        "validation_rate_error_samples": rolling["rate_error_samples"],
        "model_selection_metric": "rolling_origin_rmse",
        "model_selection_tie_tolerance": "2% RMSE; simpler model preferred within tolerance",
        "model_selection_explanation": f"Selected {selected_name} using the lowest expanding-window RMSE. Models within 2% RMSE are treated as comparable and the simpler model is preferred.",
        "training_window": f"{observations[0]['period']} to {observations[-1]['period']}",
        "holdout_window": "Rolling origins; no single holdout used for primary selection",
        "legacy_holdout": _legacy_holdout_evaluation(observations),
    }
