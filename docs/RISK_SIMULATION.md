# Monte Carlo Risk Simulation

## Interpretation

The simulator produces distributions under explicit assumptions. Goal-achievement and affordability frequencies are simulated outcome frequencies, not calibrated probabilities of real-world success and not guarantees.

## Method

NumPy's seeded generator creates annual bounded-normal shocks for asset growth, salary growth, investment returns, expense inflation and interest rates. A correlation matrix is accepted only when it is square, symmetric, unit-diagonal and positive semidefinite. Simulation counts are limited to 20,000 and horizons to 40 years.

Each path projects asset value, salary, expenses and savings. Savings compound existing funds and monthly contributions separately. The simulation then calculates down payment, loan principal, EMI, EMI-to-income and remaining cash-flow constraints. Emergency reserves are not counted as purchase funds.

## Outputs

The API returns p10, p25, p50, p75 and p90 for future price, EMI, required down payment and savings shortfall, plus simulated goal-achievement and affordability frequencies, downside values, simulation count, seed and assumptions.

## Limitations

The active asset datasets were source-reconciled, but risk distributions are not empirically calibrated. Distributions, volatility, correlations and future rate paths are assumption-based rather than empirically calibrated. Annual shocks are a planning approximation and do not model every monthly regime change, tax, lender rule or behavioral response.
