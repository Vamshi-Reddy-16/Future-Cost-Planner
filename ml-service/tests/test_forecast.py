"""
Unit and API integration tests for FastAPI Inflation Forecasting Engine (Part 4)
"""

import pytest
from fastapi.testclient import TestClient

from main import app
from models.forecaster import AssetInflationForecaster

client = TestClient(app)


# =============================================================================
# 1. API Endpoint Tests
# =============================================================================

def test_health_check_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "future-cost-planner-ml-service"
    assert "models_available" in data
    assert "data_sources" in data


def test_forecast_residential_flat():
    response = client.get("/forecast?asset=flat&years=10")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True

    payload = body["data"]
    assert payload["asset"] == "flat"
    assert payload["horizon_years"] == 10

    # Forecast values
    forecast = payload["forecast"]
    assert 3.0 <= forecast["projected_annual_inflation_rate"] <= 12.0
    assert forecast["cumulative_compounding_factor"] > 1.0
    assert len(forecast["trajectory"]) == 10

    # Expanding rolling-origin evaluation
    evaluation = payload["evaluation"]
    assert evaluation["validation_method"] == "expanding_window_rolling_origin"
    assert "test_mae" in evaluation
    assert "test_rmse" in evaluation
    assert "test_mape" in evaluation
    assert evaluation["validation_folds"] >= 2
    assert evaluation["validation_horizon_quarters"] > 0

    # Model comparison
    assert "selected_model" in payload
    assert "baseline_model" in payload
    assert payload["baseline_model"]["type"] == "baseline"

    # Data source metadata & CPI distinction
    data_source = payload["data_source"]
    assert "Reserve Bank of India" in data_source["agency"]
    assert "House Price Index" in data_source["series_name"]
    assert "cpi_distinction_notice" in data_source
    assert "General MoSPI CPI was NOT used" in data_source["cpi_distinction_notice"]

    # Limitations & uncertainty fan
    assert len(payload["limitations"]) >= 3
    assert any("Long-Horizon Uncertainty Fan" in lim for lim in payload["limitations"])


def test_forecast_automobile_car():
    response = client.get("/forecast?asset=car&years=5")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True

    payload = body["data"]
    assert payload["asset"] == "car"
    assert payload["horizon_years"] == 5

    data_source = payload["data_source"]
    assert "DPIIT" in data_source["agency"] or "Ministry of Commerce" in data_source["agency"]
    assert "Motor Vehicles" in data_source["series_name"]


def test_forecast_invalid_asset():
    response = client.get("/forecast?asset=gold&years=5")
    assert response.status_code == 400
    data = response.json()
    assert "Invalid Asset Parameter" in str(data)


def test_forecast_invalid_years_boundary():
    # years < 1
    res_low = client.get("/forecast?asset=flat&years=0")
    assert res_low.status_code == 422

    # years > 25
    res_high = client.get("/forecast?asset=flat&years=30")
    assert res_high.status_code == 422


# =============================================================================
# 2. Model & Algorithm Unit Tests
# =============================================================================

def test_forecaster_holdout_split_and_no_shuffling():
    forecaster = AssetInflationForecaster()
    observations, _, is_sample = forecaster.load_series("flat")
    assert len(observations) == 18
    assert is_sample is False
    assert forecaster.load_series("flat")[1]["provenance"]["verification_status"] == "verified"

    eval_result = forecaster.evaluate_models(observations)
    assert eval_result["selected_model"]["rmse"] >= 0.0
    assert eval_result["baseline_model"]["rmse"] >= 0.0
    assert "training_window" in eval_result
    assert "holdout_window" in eval_result


def test_uncertainty_fan_widens_over_time():
    forecaster = AssetInflationForecaster()
    result = forecaster.generate_forecast("flat", 15)
    traj = result["forecast"]["trajectory"]

    # Year 1 spread vs Year 15 spread
    spread_year_1 = traj[0]["uncertainty_upper_bound_percent"] - traj[0]["uncertainty_lower_bound_percent"]
    spread_year_15 = traj[-1]["uncertainty_upper_bound_percent"] - traj[-1]["uncertainty_lower_bound_percent"]

    # Uncertainty fan must widen over longer horizons
    assert spread_year_15 > spread_year_1


def test_fallback_sample_mode_when_data_missing():
    forecaster = AssetInflationForecaster(data_dir="/non-existent-directory")
    obs, meta, is_sample = forecaster.load_series("flat")
    assert is_sample is True
    assert meta["is_sample_mode"] is True
    assert len(obs) > 0

    forecast = forecaster.generate_forecast("flat", 5)
    assert any("SAMPLE FALLBACK MODE" in lim for lim in forecast["limitations"])
    assert forecast["is_real_data_backed"] is False
    assert forecast["mode"] == "sample_fallback"


def test_historical_endpoint_flat_and_car():
    res_flat = client.get("/historical?asset=flat")
    assert res_flat.status_code == 200
    flat_data = res_flat.json()["data"]
    assert flat_data["asset"] == "flat"
    assert flat_data["is_real_data_backed"] is True
    assert flat_data["is_verified_official"] is True
    assert flat_data["is_sample_mode"] is False
    assert flat_data["observation_count"] == 18
    assert flat_data["frequency_consistent"] is True
    assert flat_data["observations"][0]["date"] == "2022-04-01"
    assert flat_data["observations"][1]["qoq_change"] is not None

    res_car = client.get("/historical?asset=car")
    assert res_car.status_code == 200
    car_data = res_car.json()["data"]
    assert car_data["asset"] == "car"
    assert car_data["is_real_data_backed"] is True
    assert car_data["is_verified_official"] is True
    assert car_data["observation_count"] == 56
    assert "wholesale" in car_data["data_source"]["asset_index_note"].lower()


def test_historical_invalid_asset_returns_400():
    res = client.get("/historical?asset=crypto")
    assert res.status_code == 400
    assert "Invalid Asset Parameter" in str(res.json())


def test_historical_missing_data_activates_labeled_sample_mode():
    forecaster = AssetInflationForecaster(data_dir="/non-existent-directory")
    hist = forecaster.get_historical("car")
    assert hist["is_sample_mode"] is True
    assert hist["is_real_data_backed"] is False
    assert any("SAMPLE FALLBACK MODE" in lim for lim in hist["limitations"])


def test_unverified_snapshot_is_explicitly_disclosed(monkeypatch):
    from services import provenance
    monkeypatch.setattr(provenance, "load_provenance_manifest", lambda _: {"datasets": {}})
    payload = client.get("/forecast?asset=flat&years=2").json()["data"]
    assert payload["is_verified_official"] is False
    assert payload["mode"] == "unverified_data_backed"
    assert any("UNVERIFIED SOURCE SNAPSHOT" in item for item in payload["limitations"])


def test_api_reads_do_not_write_processed_snapshots(tmp_path):
    import hashlib
    import json
    from services.forecasting import generate_asset_forecast, get_historical_series_payload

    data_dir = tmp_path / "data"
    data_dir.mkdir()
    raw_dir = data_dir / "raw"
    raw_dir.mkdir()
    source = {
        "series_id": "TEST",
        "name": "Test series",
        "source": "Test source",
        "base_year": "2011-12 = 100",
        "frequency": "Quarterly",
        "date_range": "2020-Q1 to 2020-Q4",
        "is_sample_mode": False,
        "observations": [
            {"period": "2020-Q1", "year": 2020, "quarter": 1, "index": 100},
            {"period": "2020-Q2", "year": 2020, "quarter": 2, "index": 101},
            {"period": "2020-Q3", "year": 2020, "quarter": 3, "index": 102},
            {"period": "2020-Q4", "year": 2020, "quarter": 4, "index": 103},
            {"period": "2021-Q1", "year": 2021, "quarter": 1, "index": 104},
            {"period": "2021-Q2", "year": 2021, "quarter": 2, "index": 105},
            {"period": "2021-Q3", "year": 2021, "quarter": 3, "index": 106},
            {"period": "2021-Q4", "year": 2021, "quarter": 4, "index": 107},
        ],
    }
    source_path = raw_dir / "rbi_hpi_data.json"
    source_path.write_text(json.dumps(source), encoding="utf-8")
    digest = hashlib.sha256(source_path.read_bytes()).hexdigest()
    (data_dir / "provenance_manifest.json").write_text(json.dumps({"datasets": {"flat": {"verification_status": "unverified", "snapshot_sha256": digest}}}), encoding="utf-8")

    get_historical_series_payload("flat", str(data_dir))
    generate_asset_forecast("flat", 2, str(data_dir))
    assert not (data_dir / "processed").exists()


def test_public_mode_rejects_unverified_data_driven_forecast(monkeypatch):
    from services import provenance
    monkeypatch.setattr(provenance, "load_provenance_manifest", lambda _: {"datasets": {}})
    monkeypatch.setenv("PUBLIC_REQUIRE_VERIFIED_HOUSING_DATA", "true")
    response = client.get("/forecast?asset=flat&years=2")
    assert response.status_code == 503
    assert "Verified housing data" in str(response.json())


def test_release_feature_flags_disable_automobiles_and_monte_carlo(monkeypatch):
    from services.release_config import release_flags
    monkeypatch.setenv("PUBLIC_BETA_HOUSING_ONLY", "true")
    monkeypatch.setenv("FEATURE_MONTE_CARLO", "false")
    flags = release_flags()
    assert flags["housing_only"] is True
    assert flags["monte_carlo"] is False


def test_official_importer_preserves_fiscal_mapping_and_pending_status(tmp_path):
    from scripts.import_official_housing import import_csv
    source = tmp_path / "housing.csv"
    source.write_text("period,index\nQ4:2022-23,100\nQ1:2023-24,101\n", encoding="utf-8")
    rows = import_csv(source)
    assert rows[0]["source_period"] == "Q4:2022-23"
    assert rows[0]["period"] == "2023-Q1"
    assert rows[1]["period"] == "2023-Q2"


def test_preprocessing_handles_missing_values_and_chronological_order():
    from services.preprocessing import preprocess_observations, chronological_train_test_split

    sample = [
        {"period": "2020-Q2", "year": 2020, "quarter": 2, "index": None},
        {"period": "2020-Q1", "year": 2020, "quarter": 1, "index": 100.0},
        {"period": "2020-Q3", "year": 2020, "quarter": 3, "index": 105.0},
    ]
    processed = preprocess_observations(sample)
    records = processed["records"]
    assert [r["period"] for r in records] == ["2020-Q1", "2020-Q3"]
    assert processed["missing_values_handled"] == 1
    assert processed["frequency_consistent"] is False
    assert records[1]["qoq_change"] == 5.0

    train, test = chronological_train_test_split(records, train_ratio=0.67)
    assert [r["period"] for r in train] == ["2020-Q1"]
    assert [r["period"] for r in test] == ["2020-Q3"]


def test_forward_fill_requires_explicit_opt_in():
    from services.preprocessing import preprocess_observations

    processed = preprocess_observations(
        [
            {"period": "2020-Q1", "year": 2020, "quarter": 1, "index": 100.0},
            {"period": "2020-Q2", "year": 2020, "quarter": 2, "index": None},
            {"period": "2020-Q3", "year": 2020, "quarter": 3, "index": 105.0},
        ],
        fill_missing=True,
    )
    assert [row["index"] for row in processed["records"]] == [100.0, 100.0, 105.0]


def test_quality_report_detects_duplicates_and_gaps_without_mutating_input():
    from services.preprocessing import validate_observations

    rows = [
        {"period": "2020-Q1", "year": 2020, "quarter": 1, "index": 100.0},
        {"period": "2020-Q1", "year": 2020, "quarter": 1, "index": 101.0},
        {"period": "2020-Q3", "year": 2020, "quarter": 3, "index": 103.0},
    ]
    report = validate_observations(rows)
    assert report["duplicate_periods"] == 1
    assert report["missing_quarters"] == 1
    assert report["is_valid"] is False
    assert len(rows) == 3


def test_multi_horizon_evaluation_reports_only_supported_folds():
    from services.evaluation import evaluate_time_series_models

    observations = [{"period": f"{2010 + (i // 4)}-Q{(i % 4) + 1}", "index": 100.0 + i} for i in range(56)]
    result = evaluate_time_series_models(observations)
    horizons = {item["horizon_quarters"]: item["validation_folds"] for item in result["multi_horizon_evaluation"]}
    assert horizons == {1: 28, 4: 7, 8: 3, 12: 2}
    assert 20 not in horizons
    assert result["selected_model"]["validation_folds"] == 7


def test_rolling_validation_has_identical_horizons_and_no_future_leakage():
    from services.evaluation import evaluate_time_series_models

    observations = [
        {"period": f"{2010 + (i // 4)}-Q{(i % 4) + 1}", "index": 100.0 + i}
        for i in range(24)
    ]
    result = evaluate_time_series_models(observations)
    origins = result["validation_origins"]
    horizon = result["validation_horizon_quarters"]
    assert result["validation_method"] == "expanding_window_rolling_origin"
    assert len(origins) >= 2
    assert all(origin + horizon <= len(observations) for origin in origins)
    assert all(model["validation_folds"] == len(origins) for model in result["all_models"])


def test_constant_and_negative_growth_expose_raw_rate_and_apply_planning_bound():
    from services.evaluation import evaluate_time_series_models

    constant = [{"period": f"2020-Q{(i % 4) + 1}", "index": 100.0} for i in range(12)]
    constant_result = evaluate_time_series_models(constant)
    assert constant_result["raw_annual_forecast_rate"] == 0.0
    assert constant_result["annual_forecast_rate"] == 3.0
    assert constant_result["rate_constraint_applied"] is True

    declining = [{"period": f"2020-Q{(i % 4) + 1}", "index": 120.0 - i} for i in range(12)]
    declining_result = evaluate_time_series_models(declining)
    assert declining_result["raw_annual_forecast_rate"] < 0.0
    assert declining_result["annual_forecast_rate"] == 3.0


def test_model_metrics_and_uncertainty_metadata_are_exposed():
    payload = client.get("/forecast?asset=car&years=5").json()["data"]
    assert payload["selected_model"]["mape"] is not None
    assert len(payload["all_models_evaluated"]) >= 3
    assert {"Naive Last Observation", "Damped Holt Trend"}.issubset({model["name"] for model in payload["all_models_evaluated"]})
    assert payload["evaluation"]["multi_horizon"]
    assert payload["evaluation"]["primary_metric"] == "rolling_origin_rmse"
    assert payload["uncertainty"]["is_calibrated_confidence_interval"] is False
    assert "raw_projected_annual_inflation_rate" in payload["forecast"]
    assert "planning_rate_constraints" in payload["forecast"]
    row = payload["forecast"]["trajectory"][0]
    assert "raw_uncertainty_lower_bound_percent" in row
    assert "uncertainty_lower_bound_percent" in row



def test_verified_source_is_available_under_public_gate(monkeypatch):
    monkeypatch.setenv("PUBLIC_REQUIRE_VERIFIED_HOUSING_DATA", "true")
    response = client.get("/forecast?asset=flat&years=3")
    assert response.status_code == 200
    payload = response.json()["data"]
    assert payload["mode"] == "verified_data_backed"
    assert payload["historical_observation_count"] == 18
    assert payload["data_source"]["base_year"] == "2022-23 = 100"
    assert any("Short history" in note for note in payload["limitations"])
    assert any("provisional" in note for note in payload["limitations"])
    history = client.get("/historical?asset=flat").json()["data"]
    assert history["observations"][-1]["provisional"] is True
    assert client.get("/health").json()["forecast_readiness"]["housing"]["ready"] is True


def test_source_snapshot_digest_detects_tampering(tmp_path):
    import shutil
    from pathlib import Path
    from services.data_loader import load_asset_series
    source = Path(__file__).resolve().parents[1] / "data"
    shutil.copytree(source, tmp_path / "data")
    snapshot = tmp_path / "data" / "rbi_hpi_data.json"
    snapshot.write_text(snapshot.read_text() + " ")
    assert not load_asset_series("flat", str(tmp_path / "data"))[1]["provenance"]["is_verified_official"]


def test_cagr_uses_elapsed_intervals_not_observation_count():
    import numpy as np
    from services.evaluation import _cagr_forecast
    train = np.array([100 * 1.02 ** i for i in range(9)])
    assert np.allclose(_cagr_forecast(train, 4), [100 * 1.02 ** i for i in range(9, 13)])
