"""
Future Cost Planner - Inflation Forecasting Service (FastAPI)
Part 4: Python Inflation Forecasting Engine

ENDPOINTS:
- GET /health: Health probe with service metadata and capability status
- GET /forecast?asset=flat&years=10: Inflation projection, rolling-origin metrics, data source, and limitations
- GET /historical?asset=flat: Normalized historical index series, QoQ/YoY growth, and data source metadata
"""

import os

from fastapi import FastAPI, Query, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from models.forecaster import AssetInflationForecaster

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
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

# Initialize forecasting model
forecaster = AssetInflationForecaster()


@app.get("/health", status_code=status.HTTP_200_OK)
def get_health():
    """Service health probe and capability disclosure."""
    return {
        "status": "ok",
        "service": "future-cost-planner-ml-service",
        "version": "0.1.0",
        "models_available": [
            "Historical CAGR Baseline",
            "Historical Average Growth Baseline",
            "Holt's Linear Trend Smoothing",
        ],
        "data_sources": [
            "Reserve Bank of India (RBI All-India House Price Index)",
            "DPIIT (WPI Manufacture of Motor Vehicles)",
        ],
        "cpi_disclaimer": "General MoSPI CPI is not used as a direct proxy for capital asset acquisition prices.",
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

    try:
        forecast_result = forecaster.generate_forecast(asset=normalized_asset, years=years)
        return {
            "success": True,
            "data": forecast_result,
        }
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


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="127.0.0.1", port=port, reload=True)
