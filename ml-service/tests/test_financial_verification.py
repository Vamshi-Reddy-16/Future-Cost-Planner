"""Independent reference calculations for the deterministic financial engine."""
import math

from services.financial_intelligence import advanced_plan, amortization_schedule, monthly_annuity, rent_vs_buy, simulate_plan


def ref_fv(present, annual_rate, years):
    return present * (1 + annual_rate) ** years


def ref_emi(principal, annual_rate, years):
    months = years * 12
    monthly = annual_rate / 12
    return principal / months if monthly == 0 else principal * monthly * (1 + monthly) ** months / ((1 + monthly) ** months - 1)


def ref_annuity(contribution, annual_rate, years):
    months = years * 12
    monthly = annual_rate / 12
    return contribution * months if monthly == 0 else contribution * (((1 + monthly) ** months - 1) / monthly) * (1 + monthly)


def test_independent_compound_emi_and_sip_references():
    assert math.isclose(ref_fv(1_000_000, 0.065, 5), 1_370_086.66, rel_tol=0, abs_tol=0.02)
    assert math.isclose(ref_emi(800_000, 0.085, 20), 6_942.59, rel_tol=0, abs_tol=0.02)
    assert math.isclose(ref_annuity(10_000, 0.08, 5), 739_667.02, rel_tol=0, abs_tol=0.05)


def test_engine_matches_independent_zero_rate_and_return_cases():
    profile = {"asset_type": "flat", "today_price": 1_000_000, "horizon_years": 5, "down_payment_percent": 20, "interest_rate": 0, "tenure_years": 10, "monthly_income": 100_000, "salary_growth": 0, "investment_return": 0, "monthly_contribution": 10_000, "existing_savings": 0}
    plan = advanced_plan(profile)["plan"]
    assert math.isclose(plan["monthly_emi"], plan["loan_principal"] / 120, abs_tol=0.01)
    assert math.isclose(plan["savings_at_purchase"], 600_000, abs_tol=0.01)
    assert plan["required_monthly_savings"] >= 0


def test_acquisition_costs_and_savings_are_not_double_counted():
    profile = {"asset_type": "flat", "today_price": 1_000_000, "horizon_years": 1, "down_payment_percent": 20, "interest_rate": 8, "tenure_years": 10, "monthly_income": 200_000, "existing_savings": 100_000, "monthly_contribution": 0, "investment_return": 0, "acquisition_costs": {"registration_percent": 5, "interior_cost": 50_000}}
    plan = advanced_plan(profile)["plan"]
    expected_cost = plan["future_asset_price"] * 0.05 + 50_000
    assert math.isclose(plan["acquisition_costs"]["one_time"], expected_cost, abs_tol=0.01)
    assert math.isclose(plan["target_cash"], plan["future_asset_price"] * 0.20 + expected_cost, abs_tol=0.01)
    assert math.isclose(plan["savings_at_purchase"], 100_000, abs_tol=0.01)


def test_independent_amortization_reference_and_prepayment_floor():
    schedule = amortization_schedule(120_000, 0, 2)
    assert math.isclose(schedule["monthly_payment"], 5_000, abs_tol=0.001)
    assert schedule["schedule"][-1]["balance"] == 0
    prepaid = amortization_schedule(120_000, 0.12, 2, prepayment_month=1, prepayment_amount=20_000)
    assert prepaid["schedule"][-1]["balance"] >= 0
    assert prepaid["total_interest"] < amortization_schedule(120_000, 0.12, 2)["total_interest"]


def test_edge_cases_never_emit_non_finite_values():
    profile = {"asset_type": "flat", "today_price": 10_000_000_000, "horizon_years": 25, "down_payment_percent": 5, "interest_rate": 0, "tenure_years": 30, "monthly_income": 0, "essential_expenses": 100_000, "existing_debt_payments": 200_000, "salary_growth": 0, "investment_return": 0, "monthly_contribution": 0, "existing_savings": 0, "emergency_fund_months": 12}
    plan = advanced_plan(profile)["plan"]
    assert all(math.isfinite(float(plan[key])) for key in ("future_asset_price", "monthly_emi", "remaining_monthly_cash", "savings_shortfall"))
    assert plan["feasible"] is False
    simulation = simulate_plan({**profile, "simulations": 100, "seed": 11})
    assert simulation["percentiles"]["future_asset_price"]["p10"] >= 0


def test_rent_buy_result_has_common_horizon_and_finite_wealth():
    result = rent_vs_buy({"asset_type": "flat", "today_price": 5_000_000, "horizon_years": 5, "down_payment_percent": 20, "interest_rate": 8, "tenure_years": 20, "monthly_rent": 20_000, "investment_return": 0})
    assert result["horizon_years"] == 5
    assert math.isfinite(result["comparison"]["difference"])
