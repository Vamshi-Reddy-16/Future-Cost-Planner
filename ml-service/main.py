"""
Future Cost Planner - Inflation Forecasting Service (FastAPI)
Part 4: Python Inflation Forecasting Engine

ENDPOINTS:
- GET /health: Health probe with service metadata and capability status
- GET /forecast?asset=flat&years=10: Inflation projection, rolling-origin metrics, data source, and limitations
- GET /historical?asset=flat: Normalized historical index series, QoQ/YoY growth, and data source metadata
"""

import os

from fastapi import Body, FastAPI, Query, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from models.forecaster import AssetInflationForecaster
from services.financial_intelligence import (
    advanced_plan,
    buy_now_vs_later,
    optimize_goal,
    rent_vs_buy,
    reverse_affordability,
    simulate_plan,
    sensitivity_analysis,
    stress_test,
    required_salary_growth,
    amortization_schedule,
    validate_profile,
)
from services.assistant import chat as assistant_chat
from services.agent_tools import describe_tools
from services.llm_provider import LLMProvider
from services.retrieval import retrieve
from services.release_config import release_flags

app = FastAPI(
    title="Future Cost Planner - Inflation Forecasting Engine",
    description="Statistical time-series inflation forecasting service for Indian residential real estate (RBI HPI) and automobiles (DPIIT WPI).",
    version="0.1.0",
)

# CORS configuration for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5001",
        "http://127.0.0.1:5001",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

# Initialize forecasting model
forecaster = AssetInflationForecaster()


@app.get("/health", status_code=status.HTTP_200_OK)
def get_health():
    """Service health probe and capability disclosure."""
    try:
        housing_history = forecaster.get_historical(asset="flat")
        forecast_readiness = {
            "housing": {
                "ready": bool(housing_history.get("is_verified_official", False)),
                "verified_official": bool(housing_history.get("is_verified_official", False)),
                "freshness": housing_history.get("data_source", {}).get("freshness", {}),
                "mode": "verified_data_backed" if housing_history.get("is_verified_official", False) else "fallback_only",
            }
        }
    except Exception as exc:
        forecast_readiness = {"housing": {"ready": False, "verified_official": False, "mode": "unavailable", "error": str(exc)}}
    return {
        "status": "ok",
        "service": "future-cost-planner-ml-service",
        "version": "0.1.0",
        "models_available": [
            "Naive Last Observation",
            "Historical CAGR Baseline",
            "Historical Average Growth Baseline",
            "Holt's Linear Trend Smoothing",
            "Damped Holt Trend",
        ],
        "data_sources": [
            "Reserve Bank of India (RBI All-India House Price Index)",
            "DPIIT (WPI Manufacture of Motor Vehicles)",
        ],
        "cpi_disclaimer": "General MoSPI CPI is not used as a direct proxy for capital asset acquisition prices.",
        "release_flags": release_flags(),
        "forecast_readiness": forecast_readiness,
    }


def _validate_asset_param(asset: str) -> str:
    normalized_asset = asset.lower().strip()
    if normalized_asset not in ["flat", "car", "apartment", "vehicle"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "Invalid Asset Parameter",
                "message": "Asset parameter must be either 'flat' or 'car'.",
                "received": asset,
            },
        )
    return "flat" if normalized_asset in ["flat", "apartment"] else "car"


@app.get("/historical", status_code=status.HTTP_200_OK)
def get_historical(
    asset: str = Query(
        default="flat",
        description="Target asset category: 'flat' (Residential Flat) or 'car' (Automobile)",
    ),
):
    """
    Returns normalized historical observations for the selected Indian asset index.
    Explicitly flags whether data is genuine official observations or synthetic sample fallback.
    """
    normalized_asset = _validate_asset_param(asset)

    try:
        historical_payload = forecaster.get_historical(asset=normalized_asset)
        return {
            "success": True,
            "data": historical_payload,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "Historical Data Load Error",
                "message": f"Failed to load historical series: {str(exc)}",
            },
        )


@app.get("/forecast", status_code=status.HTTP_200_OK)
def get_forecast(
    asset: str = Query(
        default="flat",
        description="Target asset category: 'flat' (Residential Flat) or 'car' (Automobile)",
    ),
    years: int = Query(
        default=10,
        ge=1,
        le=25,
        description="Horizon in years (between 1 and 25)",
    ),
):
    """
    Computes statistical time-series inflation forecast for specified Indian asset.
    Includes rolling-origin evaluation (MAE/RMSE), provenance status, and uncertainty fan bounds.
    """
    normalized_asset = _validate_asset_param(asset)

    flags = release_flags()
    if flags["housing_only"] and normalized_asset == "car":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"error": "Automobile planning is disabled in the housing-focused public beta."})

    try:
        forecast_result = forecaster.generate_forecast(asset=normalized_asset, years=years)
        if flags["require_verified_housing_forecast"] and not forecast_result.get("is_verified_official", False):
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail={"error": "Verified housing data is not available for public data-driven forecasting.", "mode": forecast_result.get("mode"), "message": "Use the user-defined appreciation scenario calculator while authentication is incomplete."})
        return {
            "success": True,
            "data": forecast_result,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "Forecasting Computation Error",
                "message": f"Failed to compute statistical forecast: {str(exc)}",
            },
        )


@app.get("/")
def get_root():
    return {
        "service": "Future Cost Planner - Python FastAPI Inflation Forecasting Engine",
        "documentation": "/docs",
        "endpoints": {
            "health": "/health",
            "forecast": "/forecast?asset=flat&years=10",
            "historical": "/historical?asset=flat",
        },
    }


def _financial_call(function, payload):
    try:
        return {"success": True, "data": function(payload)}
    except (ValueError, TypeError, OverflowError) as exc:
        raise HTTPException(status_code=422, detail={"error": "Invalid financial intelligence request", "message": str(exc)})


def _require_feature(feature: str):
    if not release_flags().get(feature, False):
        raise HTTPException(status_code=403, detail={"error": f"Feature disabled in the current release configuration: {feature}"})


@app.post("/financial/plan")
def financial_plan(payload: dict = Body(...)):
    return _financial_call(advanced_plan, payload)


@app.post("/financial/affordability")
def financial_affordability(payload: dict = Body(...)):
    return _financial_call(reverse_affordability, payload)


@app.post("/financial/optimize")
def financial_optimize(payload: dict = Body(...)):
    return _financial_call(optimize_goal, payload)


@app.post("/financial/required-salary-growth")
def financial_required_salary_growth(payload: dict = Body(...)):
    return _financial_call(required_salary_growth, payload)


@app.post("/financial/stress")
def financial_stress(payload: dict = Body(...)):
    scenarios = payload.get("scenarios") if isinstance(payload, dict) else None
    return _financial_call(lambda value: stress_test(value, scenarios), payload)


@app.post("/financial/rent-vs-buy")
def financial_rent_vs_buy(payload: dict = Body(...)):
    return _financial_call(rent_vs_buy, payload)


@app.post("/financial/buy-now-vs-later")
def financial_buy_now_vs_later(payload: dict = Body(...)):
    return _financial_call(buy_now_vs_later, payload)


@app.post("/financial/loan")
def financial_loan(payload: dict = Body(...)):
    try:
        return {"success": True, "data": amortization_schedule(float(payload.get("principal", 0)), max(0.0, float(payload.get("annual_rate", 0))) / 100.0, float(payload.get("tenure_years", 1)), int(payload.get("prepayment_month", 0)), max(0.0, float(payload.get("prepayment_amount", 0))))}
    except (ValueError, TypeError, OverflowError) as exc:
        raise HTTPException(status_code=422, detail={"error": "Invalid loan request", "message": str(exc)})


@app.post("/financial/simulate")
def financial_simulate(payload: dict = Body(...)):
    _require_feature("monte_carlo")
    return _financial_call(simulate_plan, payload)


@app.post("/financial/sensitivity")
def financial_sensitivity(payload: dict = Body(...)):
    return _financial_call(sensitivity_analysis, payload)


@app.get("/ai/health")
def ai_health():
    return {"success": True, "data": LLMProvider().status()}


@app.get("/ai/tools")
def ai_tools():
    return {"success": True, "data": describe_tools()}


@app.post("/ai/retrieve")
def ai_retrieve(payload: dict = Body(...)):
    query = str(payload.get("query", ""))[:4000]
    if not query.strip():
        raise HTTPException(status_code=422, detail={"error": "query is required"})
    return {"success": True, "data": retrieve(query, payload.get("top_k", 4))}


@app.post("/ai/chat")
def ai_chat(payload: dict = Body(...)):
    _require_feature("ai_assistant")
    if not isinstance(payload, dict) or not str(payload.get("message", "")).strip() or len(str(payload.get("message", ""))) > 4000:
        raise HTTPException(status_code=422, detail={"error": "message must be a non-empty string of at most 4000 characters"})
    return _financial_call(assistant_chat, payload)


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="127.0.0.1", port=port, reload=True)
