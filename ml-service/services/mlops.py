"""Optional MLflow recording with an explicit no-server status."""
from __future__ import annotations

from typing import Any, Dict


def record_evaluation(report: Dict[str, Any], asset: str) -> Dict[str, Any]:
    try:
        import mlflow  # type: ignore
    except ImportError:
        return {"status": "not_configured", "message": "Install requirements-mlops.txt and configure MLFLOW_TRACKING_URI to record experiments."}
    mlflow.set_experiment("future-cost-planner-forecasting")
    with mlflow.start_run(run_name=f"{asset}-{report.get('selected_model', {}).get('name', 'unknown')}") as run:
        selected = report.get("selected_model", {})
        for key in ("mae", "rmse", "mape", "smape", "mase", "bias"):
            if isinstance(selected.get(key), (int, float)):
                mlflow.log_metric(key, float(selected[key]))
        mlflow.log_param("asset", asset)
        mlflow.log_param("validation_method", report.get("validation_method", "unknown"))
        mlflow.set_tag("model_selection_metric", report.get("model_selection_metric", "unknown"))
        return {"status": "recorded", "run_id": run.info.run_id, "tracking_uri": mlflow.get_tracking_uri()}
