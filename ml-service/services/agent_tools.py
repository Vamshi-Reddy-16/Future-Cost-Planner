"""Bounded registry of deterministic financial tools."""
from __future__ import annotations

from typing import Any, Dict, Mapping

from .financial_intelligence import (
    advanced_plan, amortization_schedule, buy_now_vs_later, optimize_goal,
    required_salary_growth, rent_vs_buy, reverse_affordability, sensitivity_analysis,
    simulate_plan, stress_test, emi, acquisition_costs, monthly_annuity,
)

MAX_TOOL_CALLS = 8


def _required(payload: Mapping[str, Any], keys):
    missing = [key for key in keys if key not in payload]
    if missing:
        raise ValueError(f"Missing required tool arguments: {', '.join(missing)}")


REGISTRY = {
    "goal_feasibility": advanced_plan,
    "reverse_affordability": reverse_affordability,
    "earliest_feasible_purchase": optimize_goal,
    "required_salary_growth": required_salary_growth,
    "rent_vs_buy": rent_vs_buy,
    "buy_now_vs_later": buy_now_vs_later,
    "stress_test": lambda args: stress_test(args, args.get("scenarios")),
    "monte_carlo_simulation": simulate_plan,
    "sensitivity_analysis": sensitivity_analysis,
    "loan_amortization": lambda args: amortization_schedule(float(args.get("principal", 0)), max(0.0, float(args.get("annual_rate", 0))) / 100.0, float(args.get("tenure_years", 1)), int(args.get("prepayment_month", 0)), max(0.0, float(args.get("prepayment_amount", 0)))),
    "emi_calculation": lambda args: {"monthly_emi": emi(float(args.get("principal", 0)), max(0.0, float(args.get("annual_rate", 0))) / 100.0, float(args.get("tenure_years", 1)))},
    "down_payment_calculation": lambda args: {"down_payment": max(0.0, float(args.get("asset_price", 0)) * max(0.0, min(100.0, float(args.get("down_payment_percent", 20)))) / 100.0)},
    "investment_contribution": lambda args: {"future_value": monthly_annuity(float(args.get("monthly_contribution", 0)), float(args.get("annual_return", 0)) / 100.0, int(args.get("years", 1)))},
}


def describe_tools():
    return {"max_tool_calls": MAX_TOOL_CALLS, "tools": [{"name": name, "deterministic": True, "description": getattr(fn, "__name__", "financial calculation")} for name, fn in REGISTRY.items()]}


def execute_tool(name: str, args: Mapping[str, Any]) -> Dict[str, Any]:
    if name not in REGISTRY:
        raise ValueError(f"Unknown financial tool: {name}")
    if not isinstance(args, Mapping):
        raise ValueError("Tool arguments must be an object")
    result = REGISTRY[name](dict(args))
    return {"tool": name, "result": result}
