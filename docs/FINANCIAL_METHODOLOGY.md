# Financial Intelligence Methodology

## Scope

Phase 4 adds optional financial-profile planning without changing the existing V1 calculation formulas. User inputs are kept separate from defaults and include income, expenses, debt, existing savings, contributions, salary growth, expense inflation, investment return, emergency-fund months and an illustrative maximum EMI-to-income ratio.

## Deterministic planning

- Future asset value: `today price × (1 + assumed annual asset growth)^years`.
- Future savings: existing savings compound separately; monthly contributions use a beginning-of-month annuity formula.
- Target cash: down payment plus explicitly entered one-time acquisition costs.
- Loan principal: future asset price plus one-time costs minus available goal savings. Emergency reserves are never counted as available purchase cash.
- EMI: reducing-balance monthly amortization, with an exact linear branch for zero interest.
- Feasibility: savings target, configurable EMI-to-income ratio, remaining cash flow after expenses/debt/EMI and emergency-reserve requirements must all pass.
- Additional monthly savings required to close a shortfall is solved using the same beginning-of-month annuity factor as the savings accumulation calculation; at zero return it reduces to shortfall divided by months.

Residential and automobile acquisition costs are user-configured amounts or percentages. No state tax, registration or brokerage rate is inferred, and costs already included in the entered price must not be entered again.

## Optimization and alternatives

The optimizer evaluates every year from one through the supported horizon. It does not assume later is always better. It returns all alternatives, the earliest feasible alternative when one exists, or an explicit infeasible status and remaining gap.

Reverse affordability uses bounded binary search and the most restrictive applicable cash-flow/EMI constraint. It is a planning reference, not lender underwriting.

## Comparisons

Rent-versus-buy and buy-now-versus-later use a common horizon. Buy wealth includes terminal property value less remaining loan balance and maintenance. Rent wealth includes the opportunity growth of the buy cash requirement less rent paid. These are simplified comparisons and exclude taxes, transaction-specific legal rules and changing rates unless entered.

## Loan intelligence

Amortization records each payment's principal, interest and remaining balance. Final payments are capped at the outstanding balance to prevent negative balances. Optional prepayments are applied at a specified month; actual lender fees, lock-ins and prepayment rules are not modeled.

All verification values and tolerances are recorded in `docs/FINANCIAL_VERIFICATION_REPORT.md`.
