# Portfolio Presentation

## Project description

Future Cost Planner is an India-focused financial planning application that combines transparent asset-price forecasting with down-payment, EMI, SIP, salary-growth and affordability calculations for residential flats and automobiles.

## Résumé description

Built a fault-tolerant React, Express and FastAPI financial planning application with provenance-aware statistical forecasting, chronological model evaluation and deterministic multi-layer fallbacks.

## Résumé bullets

- Designed a three-service React/Express/FastAPI architecture that preserves usable financial calculations when the backend or forecasting service is offline.
- Implemented expanding-window rolling-origin validation for CAGR, average-growth and Holt models, exposing MAE, RMSE, MAPE, model selection reasoning and non-calibrated planning uncertainty.
- Added strict nested API validation and provenance governance so unverified and synthetic historical data cannot be presented as authenticated official observations.

## Engineering challenges

The primary challenges were integrating a small-data forecasting service without overstating accuracy, preventing future leakage in model comparison, preserving financial calculation parity across JavaScript and Node, and making every degraded mode visible to users.

## Interview topics

- Why rolling-origin validation? Financial series are ordered; random shuffling leaks future regimes into training.
- Why not deep learning? The datasets are small and the simpler models are more explainable and defensible.
- Why does the UI suppress unverified history? Provenance status is a product-trust boundary, not merely a display label.
- Why two fallbacks? Express protects the API when FastAPI is unavailable; the browser protects basic planning when Express is unavailable.

## Demonstration script

1. Run the three local services.
2. Show a flat plan and explain future price, down payment, EMI, SIP and affordability.
3. Show model, metrics, uncertainty and provenance metadata.
4. Switch to car planning and compare scenarios.
5. Stop FastAPI and show deterministic fallback.
6. Stop Express and show browser fallback.
7. Restore services and confirm recovery.
