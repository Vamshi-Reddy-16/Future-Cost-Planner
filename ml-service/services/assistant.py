"""Grounded assistant orchestration with deterministic fallback."""
from __future__ import annotations

import re
from typing import Any, Dict, Mapping

from .agent_tools import execute_tool
from .llm_provider import LLMProvider
from .retrieval import retrieve


def _amount(text: str):
    match = re.search(r"(?:₹|rs\.?\s*)?([\d,.]+)\s*(lakh|lakhs|crore|crores)?", text.lower())
    if not match:
        return None
    value = float(match.group(1).replace(",", ""))
    return value * (100000 if match.group(2) in {"lakh", "lakhs"} else 10000000 if match.group(2) in {"crore", "crores"} else 1)


def chat(payload: Mapping[str, Any]) -> Dict[str, Any]:
    message = str(payload.get("message", "")).strip()[:4000]
    if not message:
        raise ValueError("message is required")
    context = list(payload.get("messages") or [])[-8:]
    sources = retrieve(message).get("results", [])
    lower = message.lower()
    profile = dict(payload.get("profile") or {})
    if "car" in lower or "automobile" in lower:
        profile.setdefault("asset_type", "car")
    else:
        profile.setdefault("asset_type", "flat")
    amount = _amount(message)
    if amount is not None:
        profile.setdefault("today_price", amount)
    year_match = re.search(r"(?:after|in|within)\s+(\d+)\s+years?", lower)
    if year_match:
        profile.setdefault("horizon_years", int(year_match.group(1)))
    if "emi" in lower:
        tool_name = "emi_calculation"
        args = {"principal": profile.get("principal", profile.get("today_price", 0)), "annual_rate": profile.get("interest_rate", 8.5), "tenure_years": profile.get("tenure_years", 20)}
    elif "salary growth" in lower:
        tool_name, args = "required_salary_growth", profile
    elif "rent" in lower and "buy" in lower:
        tool_name, args = "rent_vs_buy", profile
    elif "risk" in lower or "simulation" in lower:
        tool_name, args = "monte_carlo_simulation", {**profile, "simulations": min(1000, int(profile.get("simulations", 1000)))}
    elif "afford" in lower or "budget" in lower:
        tool_name, args = "reverse_affordability", profile
    elif amount is not None or "cost" in lower or "price" in lower:
        tool_name, args = "goal_feasibility", profile
    else:
        return {"status": "needs_input", "message": "Tell me the asset type, current price, horizon and the financial question you want to explore.", "tools_executed": [], "calculation_results": [], "sources": sources, "provider_status": LLMProvider().status(), "limitations": ["No calculation was run because essential intent or inputs were missing."]}
    tool_result = execute_tool(tool_name, args)
    provider = LLMProvider()
    provider_status = provider.status()
    response = {"status": "ok", "message": f"I ran the deterministic {tool_name.replace('_', ' ')} calculation. Review the structured result and assumptions below.", "tools_executed": [tool_name], "calculation_results": [tool_result], "assumptions": ["Inputs not supplied in the conversation use explicit application defaults.", "Results are planning estimates, not guarantees."], "sources": sources, "dataset_verification_status": "inherited historical datasets remain unverified", "forecast_limitations": ["Historical authenticity is not established by this assistant.", "Long-horizon results are sensitive to assumptions."], "provider_status": provider_status, "context_messages_used": len(context)}
    return response
