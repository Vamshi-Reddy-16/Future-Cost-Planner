# Independent financial verification report

## Method

The reference calculations below were implemented independently in `ml-service/tests/test_financial_verification.py`; they do not call the production formula to generate expected values. Currency results use an absolute tolerance of ₹0.05 for compound/SIP references and ₹0.02 for EMI references. Balance assertions require no negative balance after rounding.

## Reference cases

| Calculation | Independent reference | Expected | Result |
|---|---:|---:|---|
| ₹10,00,000 at 6.5% for 5 years | `P(1+r)^n` | ₹13,70,086.66 | Passed |
| ₹8,00,000 at 8.5% for 20 years | reducing-balance EMI | ₹6,942.59/month | Passed |
| ₹10,000/month at 8% for 5 years | beginning-of-month annuity | ₹7,39,667.02 | Passed |
| ₹1,20,000, zero interest, 2 years | principal / 24 | ₹5,000/month | Passed |
| Future price + 5% registration + ₹50,000 interior | explicit one-time costs | `future_price × 5% + ₹50,000` | Passed |

The suite also verifies zero investment return, existing savings, zero salary growth, zero interest, emergency reserves, debt-driven infeasibility, extreme prices, seeded simulation bounds, prepayment balance floors and common-horizon rent-versus-buy outputs.

## Discovered discrepancy and correction

`required_monthly_savings` previously divided the shortfall by the number of months even when an investment-return assumption was supplied. This understated or overstated the additional contribution required under the engine’s own annuity-due convention. It now divides by the independently accumulated annuity factor. Zero-return behavior remains simple shortfall/months.

## Limitations

The verification covers the implemented formulas, not lender underwriting, tax law, market authenticity or individual property valuation. Rent-versus-buy remains a simplified common-horizon comparison and excludes user-unentered taxes, transaction rules and changing rates.
