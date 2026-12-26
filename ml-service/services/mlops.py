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


def register_evaluation(report: Dict[str, Any], asset: str, role: str = "challenger") -> Dict[str, Any]:
    """Log a reproducible pyfunc artifact and register its version when a registry is available."""
    try:
        import mlflow  # type: ignore
        from mlflow.models import infer_signature  # type: ignore
    except ImportError:
        return {"status": "not_configured", "message": "MLflow is not installed."}
    selected = report.get("selected_model", {})
    model_name = f"future-cost-{asset}-forecast"
    annual_rate = float(report.get("annual_forecast_rate", 0.0))
    example = [100.0]
    class ForecastSpecModel(mlflow.pyfunc.PythonModel):
        def __init__(self, asset_name: str, selected_name: str, rate: float):
            self.asset = asset_name
            self.model_name = selected_name
            self.annual_rate = float(rate)

        def predict(self, context, model_input):
            import numpy as np
            values = np.asarray(model_input, dtype=float).reshape(-1)
            return np.asarray([value * (1.0 + self.annual_rate / 100.0) ** 0.25 for value in values])

    with mlflow.start_run(run_name=f"{asset}-{role}-{selected.get('name', 'unknown')}") as run:
        mlflow.log_params({"asset": asset, "role": role, "model_name": selected.get("name", "unknown"), "source_sha256": report.get("source_sha256", "unknown")})
        if isinstance(selected.get("rmse"), (int, float)): mlflow.log_metric("rmse", float(selected["rmse"]))
        if isinstance(selected.get("mae"), (int, float)): mlflow.log_metric("mae", float(selected["mae"]))
        model_info = mlflow.pyfunc.log_model(
            artifact_path="forecast_model",
            python_model=ForecastSpecModel(asset, selected.get("name", "unknown"), annual_rate),
            registered_model_name=model_name,
            input_example=example,
            signature=infer_signature(example, [example[0] * (1 + annual_rate / 100) ** 0.25]),
            metadata={"asset": asset, "role": role, "source_sha256": report.get("source_sha256", "unknown")},
        )
        return {"status": "registered", "run_id": run.info.run_id, "model_name": model_name, "model_uri": model_info.model_uri, "tracking_uri": mlflow.get_tracking_uri(), "role": role}
