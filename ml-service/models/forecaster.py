"""
Future Cost Planner - Inflation Forecasting Engine
Wraps modular data loading, preprocessing, rolling-origin evaluation,
and uncertainty-quantified forecasting services.
"""

import os
from typing import Any, Dict, List, Tuple

from services.data_loader import load_asset_series, load_sources_metadata, normalize_asset_key
from services.evaluation import evaluate_time_series_models
from services.forecasting import generate_asset_forecast, get_historical_series_payload
from services.preprocessing import preprocess_observations


class AssetInflationForecaster:
    """
    Time-series forecasting facade with rolling-origin validation
    and long-horizon uncertainty quantification.
    """

    def __init__(self, data_dir: str = None):
        if data_dir is None:
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            self.data_dir = os.path.join(base_dir, "data")
        else:
            self.data_dir = data_dir

        self.metadata = load_sources_metadata(self.data_dir)

    def load_series(self, asset: str) -> Tuple[List[Dict[str, Any]], Dict[str, Any], bool]:
        """Loads and normalizes official historical time series (or labeled sample fallback)."""
        observations, meta, is_sample = load_asset_series(asset, self.data_dir)
        processed = preprocess_observations(observations, fill_missing=False)
        return processed["records"], meta, is_sample

    def evaluate_models(self, observations: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Evaluates baseline and time-series models via expanding rolling-origin validation."""
        return evaluate_time_series_models(observations)

    def get_historical(self, asset: str) -> Dict[str, Any]:
        """Returns normalized historical observations and metadata."""
        return get_historical_series_payload(normalize_asset_key(asset), self.data_dir)

    def generate_forecast(self, asset: str, years: int) -> Dict[str, Any]:
        """Generates forecast with expanding uncertainty bounds over 1 to 25 years."""
        return generate_asset_forecast(asset, years, self.data_dir)
