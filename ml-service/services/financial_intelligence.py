"""Deterministic planning and assumption-based risk simulation.

This module is deliberately separate from the historical forecasting engine.
It never changes datasets and never treats simulation frequency as a calibrated
real-world probability.
"""

from __future__ import annotations

from typing import Any, Dict, Iterable, List, Mapping, Optional, Tuple

import numpy as np


MAX_SIMULATIONS = 20_000
MAX_HORIZON_YEARS = 40


def _number(value: Any, default: float = 0.0) -> float:
    try:
        result = float(value)
        return result if np.isfinite(result) else default
    except (TypeError, ValueError):
        return default


def _non_negative(value: Any, default: float = 0.0) -> float:
    return max(0.0, _number(value, default))


def _rate(value: Any, default: float = 0.0) -> float:
    return max(-0.99, _number(value, default) / 100.0)


def validate_profile(profile: Mapping[str, Any]) -> Dict[str, Any]:
    """Normalize optional inputs while retaining a list of validation errors."""
    errors: Dict[str, str] = {}
    asset = str(profile.get("asset_type", profile.get("assetType", "flat"))).lower()
    if asset not in {"flat", "car"}:
        errors["asset_type"] = "asset_type must be flat or car"
        asset = "flat"
    horizon = int(_number(profile.get("horizon_years", profile.get("years", 5)), 5))
    if horizon < 1 or horizon > MAX_HORIZON_YEARS:
        errors["horizon_years"] = f"horizon_years must be between 1 and {MAX_HORIZON_YEARS}"
        horizon = min(MAX_HORIZON_YEARS, max(1, horizon))
    max_emi = _number(profile.get("max_emi_to_income", 40.0), 40.0)
    if max_emi <= 0 or max_emi > 100:
        errors["max_emi_to_income"] = "max_emi_to_income must be between 0 and 100 percent"
        max_emi = min(100.0, max(1.0, max_emi))
    return {
        "asset_type": asset,
        "today_price": _non_negative(profile.get("today_price", profile.get("todayPrice"))),
        # Asset growth is represented in percentage points; salary/investment rates are decimals.
        "asset_growth": _number(profile.get("asset_growth"), 6.5 if asset == "flat" else 5.0),
        "horizon_years": horizon,
        "down_payment_percent": min(100.0, max(0.0, _number(profile.get("down_payment_percent", profile.get("downPaymentPercent", 20)), 20))),
        "interest_rate": _non_negative(profile.get("interest_rate", profile.get("interestRate", 8.5))),
        "tenure_years": min(MAX_HORIZON_YEARS, max(1, _number(profile.get("tenure_years", profile.get("tenureYears", 20)), 20))),
        "monthly_income": _non_negative(profile.get("monthly_income", profile.get("currentMonthlyIncome"))),
        "essential_expenses": _non_negative(profile.get("essential_expenses")),
        "existing_debt_payments": _non_negative(profile.get("existing_debt_payments")),
        "existing_savings": _non_negative(profile.get("existing_savings")),
        "monthly_contribution": _non_negative(profile.get("monthly_contribution", profile.get("currentMonthlyInvestment"))),
        "salary_growth": _rate(profile.get("salary_growth", profile.get("salaryGrowthRate", 0))),
        "expense_inflation": _rate(profile.get("expense_inflation", 0)),
        "investment_return": _rate(profile.get("investment_return", 0)),
        "emergency_fund_months": max(0.0, _number(profile.get("emergency_fund_months", 6), 6)),
        "max_emi_to_income": max_emi / 100.0,
        "acquisition_costs": dict(profile.get("acquisition_costs") or {}),
        "assumption_source": "user-provided values plus explicitly listed defaults",
        "validation_errors": errors,
    }


def future_value(value: float, annual_rate: float, years: float) -> float:
    return max(0.0, value * (1.0 + annual_rate) ** max(0.0, years))


def monthly_annuity(contribution: float, annual_return: float, years: int) -> float:
    months = max(0, int(years) * 12)
    if months == 0 or contribution <= 0:
        return 0.0
    monthly = annual_return / 12.0
    if abs(monthly) < 1e-12:
        return contribution * months
    return contribution * (((1 + monthly) ** months - 1) / monthly) * (1 + monthly)


def emi(principal: float, annual_rate: float, tenure_years: float) -> float:
    months = max(1, int(round(tenure_years * 12)))
    if principal <= 0:
        return 0.0
    monthly = max(0.0, annual_rate) / 12.0
    if monthly == 0:
        return principal / months
    factor = (1 + monthly) ** months
    return principal * monthly * factor / (factor - 1)


def acquisition_costs(asset_type: str, asset_price: float, costs: Optional[Mapping[str, Any]] = None) -> Dict[str, float]:
    """Use user-entered amounts/percentages only; no state tax defaults are inferred."""
    costs = costs or {}
    p = max(0.0, asset_price)
    if asset_type == "flat":
        percent_keys = ("registration_percent", "brokerage_percent")
        amount_keys = ("interior_cost", "other_transaction_cost")
        annual = _non_negative(costs.get("annual_maintenance"))
    else:
        percent_keys = ("registration_percent", "insurance_percent")
        amount_keys = ("road_tax_amount", "other_transaction_cost")
        annual = _non_negative(costs.get("annual_maintenance"))
    percentages = sum(max(0.0, _number(costs.get(key))) for key in percent_keys) / 100.0
    amounts = sum(_non_negative(costs.get(key)) for key in amount_keys)
    one_time = p * percentages + amounts
    return {"asset_price": p, "one_time": one_time, "annual_maintenance": annual, "total_first_year": one_time + annual, "inputs_are_user_configured": True}


def amortization_schedule(principal: float, annual_rate: float, tenure_years: float, prepayment_month: int = 0, prepayment_amount: float = 0.0) -> Dict[str, Any]:
    if not all(np.isfinite(value) for value in (principal, annual_rate, tenure_years, prepayment_month, prepayment_amount)) or not 0 <= principal <= 1e12 or not 0 <= annual_rate <= 1 or not 1 <= tenure_years <= MAX_HORIZON_YEARS or not 0 <= prepayment_month <= MAX_HORIZON_YEARS * 12 or not 0 <= prepayment_amount <= 1e12:
        raise ValueError("Loan inputs exceed the supported planning bounds.")
    months = max(1, int(round(tenure_years * 12)))
    payment = emi(principal, annual_rate, tenure_years)
    balance = max(0.0, principal)
    rows: List[Dict[str, float]] = []
    total_interest = 0.0
    for month in range(1, months + 1):
        if balance <= 1e-8:
            break
        interest = balance * max(0.0, annual_rate) / 12.0
        principal_paid = min(balance, max(0.0, payment - interest)) if annual_rate > 0 else min(balance, payment)
        if annual_rate == 0:
            interest = 0.0
            principal_paid = min(balance, payment)
        extra = min(balance - principal_paid, max(0.0, prepayment_amount)) if month == int(prepayment_month) else 0.0
        principal_paid += extra
        balance = max(0.0, balance - principal_paid)
        total_interest += interest
        rows.append({"month": month, "payment": round(principal_paid + interest, 2), "principal": round(principal_paid, 2), "interest": round(interest, 2), "balance": round(balance, 2)})
    return {"monthly_payment": payment, "schedule": rows, "months": len(rows), "total_interest": total_interest, "prepayment": {"month": prepayment_month, "amount": prepayment_amount}}


def _plan_for(profile: Dict[str, Any], horizon: Optional[int] = None, today_price: Optional[float] = None) -> Dict[str, Any]:
    years = int(profile["horizon_years"] if horizon is None else horizon)
    price = profile["today_price"] if today_price is None else max(0.0, today_price)
    # Asset growth is an explicit assumption, not an authenticated market forecast.
    asset_rate = _rate(profile.get("asset_growth", 6.5 if profile["asset_type"] == "flat" else 5.0), 6.5 if profile["asset_type"] == "flat" else 5.0)
    future_price = future_value(price, asset_rate, years)
    costs = acquisition_costs(profile["asset_type"], future_price, profile.get("acquisition_costs"))
    target_cash = future_price * profile["down_payment_percent"] / 100.0 + costs["one_time"]
    savings_at_purchase = future_value(profile["existing_savings"], profile["investment_return"], years) + monthly_annuity(profile["monthly_contribution"], profile["investment_return"], years)
    savings_gap = max(0.0, target_cash - savings_at_purchase)
    annuity_factor = monthly_annuity(1.0, profile["investment_return"], years)
    required_monthly_savings = savings_gap / annuity_factor if annuity_factor > 0 else 0.0
    loan = max(0.0, future_price + costs["one_time"] - savings_at_purchase)
    monthly_emi = emi(loan, profile["interest_rate"] / 100.0, profile["tenure_years"])
    projected_income = future_value(profile["monthly_income"], profile["salary_growth"], years)
    projected_expenses = future_value(profile["essential_expenses"], profile["expense_inflation"], years)
    emergency_reserve = projected_expenses * profile["emergency_fund_months"]
    remaining_cash = projected_income - projected_expenses - profile["existing_debt_payments"] - monthly_emi
    emi_ratio = monthly_emi / projected_income if projected_income > 0 else None
    feasible = bool(savings_gap <= 0 and emi_ratio is not None and emi_ratio <= profile["max_emi_to_income"] and remaining_cash >= 0 and savings_at_purchase >= emergency_reserve)
    return {"horizon_years": years, "future_asset_price": future_price, "acquisition_costs": costs, "target_cash": target_cash, "savings_at_purchase": savings_at_purchase, "savings_shortfall": savings_gap, "required_monthly_savings": required_monthly_savings, "loan_principal": loan, "monthly_emi": monthly_emi, "projected_income": projected_income, "projected_expenses": projected_expenses, "emergency_reserve": emergency_reserve, "remaining_monthly_cash": remaining_cash, "emi_to_income": emi_ratio, "feasible": feasible, "constraints": {"max_emi_to_income": profile["max_emi_to_income"], "emergency_fund_months": profile["emergency_fund_months"], "investment_return": profile["investment_return"], "asset_growth": asset_rate, "assumption_based": True}}


def advanced_plan(profile: Mapping[str, Any]) -> Dict[str, Any]:
    normalized = validate_profile(profile)
    result = _plan_for(normalized)
    return {"profile": normalized, "plan": result, "limitations": ["Asset growth, salary growth, returns and expense inflation are assumptions, not guarantees.", "Affordability thresholds are configurable planning references, not lender decisions.", "Emergency reserves are excluded from purchase funds."]}


def reverse_affordability(profile: Mapping[str, Any]) -> Dict[str, Any]:
    normalized = validate_profile(profile)
    horizon = normalized["horizon_years"]
    high = max(1.0, normalized["today_price"] or 10_000_000)
    for _ in range(20):
        if not _plan_for(normalized, horizon, high)["feasible"]:
            break
        high *= 2.0
    low = 0.0
    for _ in range(60):
        mid = (low + high) / 2
        if _plan_for(normalized, horizon, mid)["feasible"]:
            low = mid
        else:
            high = mid
    return {"profile": normalized, "maximum_affordable_price_today": low, "maximum_affordable_future_price": _plan_for(normalized, horizon, low)["future_asset_price"], "method": "binary search using savings, emergency reserve, cash flow and EMI constraints", "limitations": ["Uses user-configured rates and costs; no lender underwriting decision is implied."]}


def optimize_goal(profile: Mapping[str, Any]) -> Dict[str, Any]:
    normalized = validate_profile(profile)
    alternatives = [_plan_for(normalized, year) for year in range(1, normalized["horizon_years"] + 1)]
    feasible = [item for item in alternatives if item["feasible"]]
    return {"profile": normalized, "earliest_feasible_purchase": feasible[0] if feasible else None, "alternatives": alternatives, "status": "feasible" if feasible else "infeasible_with_current_assumptions", "remaining_affordability_gap": min((item["savings_shortfall"] for item in alternatives), default=0.0), "limitations": ["Delaying purchase is evaluated year by year and is not assumed to improve affordability."]}


def required_salary_growth(profile: Mapping[str, Any]) -> Dict[str, Any]:
    """Find the smallest annual salary growth that satisfies all planning constraints."""
    normalized = validate_profile(profile)
    if _plan_for(normalized)["feasible"]:
        return {"status": "already_feasible", "required_salary_growth": normalized["salary_growth"], "plan": _plan_for(normalized), "search_bounds": {"minimum": 0.0, "maximum": 0.30}}
    low, high = normalized["salary_growth"], 0.30
    candidate = dict(normalized)
    candidate["salary_growth"] = high
    if not _plan_for(candidate)["feasible"]:
        return {"status": "infeasible_within_bounds", "required_salary_growth": None, "maximum_tested_growth": high, "plan_at_maximum": _plan_for(candidate), "search_bounds": {"minimum": low, "maximum": high}}
    for _ in range(50):
        mid = (low + high) / 2
        candidate["salary_growth"] = mid
        if _plan_for(candidate)["feasible"]:
            high = mid
        else:
            low = mid
    candidate["salary_growth"] = high
    return {"status": "feasible", "required_salary_growth": high, "plan": _plan_for(candidate), "search_bounds": {"minimum": normalized["salary_growth"], "maximum": 0.30}, "limitations": ["This is a deterministic planning threshold under user assumptions, not a prediction or guarantee."]}


def stress_test(profile: Mapping[str, Any], scenarios: Optional[Mapping[str, Mapping[str, Any]]] = None) -> Dict[str, Any]:
    normalized = validate_profile(profile)
    defaults = {
        "higher_asset_growth": {"asset_growth_delta": 2.0},
        "lower_salary_growth": {"salary_growth_delta": -2.0},
        "higher_interest_rate": {"interest_rate_delta": 2.0},
        "lower_investment_return": {"investment_return_delta": -2.0},
        "income_interruption": {"income_multiplier": 0.0},
        "unexpected_expenses": {"expense_addition": 25_000.0},
    }
    if scenarios:
        defaults.update({str(key): dict(value) for key, value in scenarios.items()})
    def scenario_plan(changes):
        item = dict(normalized)
        item.setdefault("asset_growth", 6.5 if normalized["asset_type"] == "flat" else 5.0)
        for key, delta_key in (("asset_growth", "asset_growth_delta"), ("salary_growth", "salary_growth_delta"), ("interest_rate", "interest_rate_delta"), ("investment_return", "investment_return_delta")):
            if delta_key in changes:
                delta = _number(changes[delta_key]) / 100.0 if key in {"salary_growth", "investment_return"} else _number(changes[delta_key])
                item[key] = item[key] + delta
        if "income_multiplier" in changes:
            item["monthly_income"] *= max(0.0, min(1.0, _number(changes["income_multiplier"])))
        if "expense_addition" in changes:
            item["essential_expenses"] += _non_negative(changes["expense_addition"])
        return _plan_for(item)
    return {"base": _plan_for(normalized), "scenarios": [{"name": name, "assumptions": changes, "plan": scenario_plan(changes)} for name, changes in defaults.items()], "method": "deterministic stress scenarios; no probabilities are assigned", "limitations": ["Stress scenarios are illustrative assumption changes and are not forecasts."]}


def rent_vs_buy(profile: Mapping[str, Any]) -> Dict[str, Any]:
    normalized = validate_profile(profile)
    years = normalized["horizon_years"]
    rent = _non_negative(profile.get("monthly_rent"))
    rent_growth = _rate(profile.get("rent_growth", profile.get("expense_inflation", 0)))
    buy = _plan_for(normalized)
    property_value = buy["future_asset_price"]
    loan_schedule = amortization_schedule(buy["loan_principal"], normalized["interest_rate"] / 100.0, normalized["tenure_years"])
    balance = loan_schedule["schedule"][min(len(loan_schedule["schedule"]), years * 12) - 1]["balance"] if loan_schedule["schedule"] else 0.0
    rent_paid = sum(rent * 12 * (1 + rent_growth) ** year for year in range(years))
    opportunity_cost = future_value(buy["target_cash"], normalized["investment_return"], years)
    buy_net_wealth = property_value - balance - buy["acquisition_costs"]["annual_maintenance"] * years
    rent_net_wealth = opportunity_cost - rent_paid
    return {"horizon_years": years, "buy": {"terminal_property_value": property_value, "remaining_loan_balance": balance, "terminal_net_wealth": buy_net_wealth}, "rent": {"total_rent_paid": rent_paid, "terminal_net_wealth": rent_net_wealth}, "comparison": {"difference": buy_net_wealth - rent_net_wealth, "not_a_universal_recommendation": True}, "assumptions": {"rent_monthly": rent, "rent_growth": rent_growth, "investment_return": normalized["investment_return"]}}


def buy_now_vs_later(profile: Mapping[str, Any], later_year: Optional[int] = None) -> Dict[str, Any]:
    normalized = validate_profile(profile)
    later = later_year or normalized["horizon_years"]
    now = _plan_for(normalized, 0)
    later_plan = _plan_for(normalized, later)
    return {"common_horizon_years": later, "buy_now": now, "buy_later": later_plan, "comparison": {"future_price_difference": later_plan["future_asset_price"] - now["future_asset_price"], "not_a_universal_recommendation": True}, "assumptions": normalized}


def validate_correlation(matrix: Any, size: int) -> np.ndarray:
    correlation = np.asarray(matrix if matrix is not None else np.eye(size), dtype=float)
    if correlation.shape != (size, size) or not np.allclose(correlation, correlation.T) or not np.allclose(np.diag(correlation), 1.0) or np.any(np.linalg.eigvalsh(correlation) < -1e-8):
        raise ValueError("correlation matrix must be square, symmetric, unit-diagonal and positive semidefinite")
    return correlation


def _percentiles(values: np.ndarray) -> Dict[str, float]:
    return {f"p{level}": round(float(np.percentile(values, level)), 2) for level in (10, 25, 50, 75, 90)}


def simulate_plan(payload: Mapping[str, Any]) -> Dict[str, Any]:
    profile = validate_profile(payload)
    simulations = int(_number(payload.get("simulations", 2000), 2000))
    if simulations < 100 or simulations > MAX_SIMULATIONS:
        raise ValueError(f"simulations must be between 100 and {MAX_SIMULATIONS}")
    seed = int(_number(payload.get("seed", 42), 42))
    years = profile["horizon_years"]
    rng = np.random.default_rng(seed)
    names = ["asset_growth", "salary_growth", "investment_return", "expense_inflation", "interest_rate"]
    correlation = validate_correlation(payload.get("correlation"), len(names))
    shocks = rng.multivariate_normal(np.zeros(len(names)), correlation, size=(simulations, years))
    defaults = np.array([_number(payload.get("asset_growth_sd", 2.0)), _number(payload.get("salary_growth_sd", 2.0)), _number(payload.get("investment_return_sd", 4.0)), _number(payload.get("expense_inflation_sd", 1.5)), _number(payload.get("interest_rate_sd", 1.0))]) / 100.0
    means = np.array([_rate(payload.get("asset_growth", 6.5 if profile["asset_type"] == "flat" else 5.0)), profile["salary_growth"], profile["investment_return"], profile["expense_inflation"], profile["interest_rate"] / 100.0])
    annual_rates = np.clip(means + shocks * defaults, -0.95, 0.50)
    prices = np.full(simulations, profile["today_price"], dtype=float)
    salaries = np.full(simulations, profile["monthly_income"], dtype=float)
    expenses = np.full(simulations, profile["essential_expenses"], dtype=float)
    savings = np.full(simulations, profile["existing_savings"], dtype=float)
    for year in range(years):
        prices *= 1 + annual_rates[:, year, 0]
        salaries *= 1 + annual_rates[:, year, 1]
        expenses *= 1 + annual_rates[:, year, 3]
        monthly_return = annual_rates[:, year, 2] / 12.0
        savings = np.maximum(0.0, savings * (1 + monthly_return) ** 12 + profile["monthly_contribution"] * np.where(np.abs(monthly_return) < 1e-12, 12.0, (((1 + monthly_return) ** 12 - 1) / monthly_return) * (1 + monthly_return)))
    cost_percent = 0.0
    fixed_cost = 0.0
    cost_inputs = profile.get("acquisition_costs") or {}
    if profile["asset_type"] == "flat":
        cost_percent = (_number(cost_inputs.get("registration_percent")) + _number(cost_inputs.get("brokerage_percent"))) / 100.0
        fixed_cost = _non_negative(cost_inputs.get("interior_cost")) + _non_negative(cost_inputs.get("other_transaction_cost"))
    else:
        cost_percent = (_number(cost_inputs.get("registration_percent")) + _number(cost_inputs.get("insurance_percent"))) / 100.0
        fixed_cost = _non_negative(cost_inputs.get("road_tax_amount")) + _non_negative(cost_inputs.get("other_transaction_cost"))
    one_time_costs = prices * cost_percent + fixed_cost
    target_cash = prices * profile["down_payment_percent"] / 100.0 + one_time_costs
    loan = np.maximum(0.0, prices - np.minimum(savings, target_cash))
    rates = np.mean(annual_rates[:, :, 4], axis=1)
    monthly_rates = np.maximum(0.0, rates)
    payments = np.empty_like(loan)
    zero_rate = monthly_rates < 1e-12
    payments[zero_rate] = loan[zero_rate] / max(1, int(profile["tenure_years"] * 12))
    positive_rate = ~zero_rate
    monthly = monthly_rates[positive_rate] / 12.0
    months = max(1, int(profile["tenure_years"] * 12))
    factor = (1 + monthly) ** months
    payments[positive_rate] = loan[positive_rate] * monthly * factor / (factor - 1)
    income_limit = salaries * profile["max_emi_to_income"]
    achievement = savings >= target_cash
    affordability = (payments <= income_limit) & (payments <= np.maximum(0.0, salaries - expenses - profile["existing_debt_payments"]))
    return {"simulation_count": simulations, "seed": seed, "assumption_based": True, "percentiles": {"future_asset_price": _percentiles(prices), "monthly_emi": _percentiles(payments), "required_down_payment": _percentiles(target_cash), "savings_shortfall": _percentiles(np.maximum(0.0, target_cash - savings))}, "goal_achievement_frequency": round(float(np.mean(achievement)), 4), "affordability_frequency": round(float(np.mean(affordability)), 4), "downside": {"asset_price_p10": round(float(np.percentile(prices, 10)), 2), "shortfall_p90": round(float(np.percentile(np.maximum(0.0, target_cash - savings), 90)), 2)}, "assumptions": {"variables": names, "correlation": correlation.tolist(), "one_time_acquisition_costs_included": True, "distributions": "bounded normal annual shocks; correlations and standard deviations are user assumptions", "limitations": "Frequencies are simulated outcomes under assumptions, not calibrated probabilities or guarantees."}}


def sensitivity_analysis(payload: Mapping[str, Any]) -> Dict[str, Any]:
    base = validate_profile(payload)
    axes = {"asset_growth": [-2, 0, 2], "salary_growth": [-2, 0, 2], "investment_return": [-2, 0, 2], "monthly_contribution": [-0.2, 0, 0.2], "interest_rate": [-1, 0, 1]}
    results = []
    for key, changes in axes.items():
        values = []
        for change in changes:
            scenario = dict(base)
            if key == "monthly_contribution": scenario[key] = max(0.0, base[key] * (1 + change))
            elif key == "interest_rate": scenario[key] = max(0.0, base[key] + change)
            elif key == "asset_growth": scenario[key] = base[key] + change
            else: scenario[key] = base[key] + change / 100.0
            values.append(_plan_for(scenario)["savings_shortfall"])
        results.append({"variable": key, "shortfall_range": round(max(values) - min(values), 2), "values": values})
    return {"base_plan": _plan_for(base), "sensitivity": sorted(results, key=lambda item: item["shortfall_range"], reverse=True), "method": "one-at-a-time deterministic perturbation; not a causal attribution"}
