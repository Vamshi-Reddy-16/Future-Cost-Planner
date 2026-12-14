/**
 * Future Cost Planner - Pure JavaScript Financial Calculation Engine (Part 2)
 * 
 * Reusable, deterministic, pure mathematical functions for Indian personal finance planning:
 * - Compounded Future Asset Cost
 * - Down Payment & Loan Principal
 * - Standard Reducing-Balance Monthly Loan EMI (safe zero interest & zero duration)
 * - Required Monthly Income (40% FOIR planning guideline)
 * - Monthly SIP Accumulation (annuity due compounding, safe zero returns & zero years)
 * - Inflation Scenarios for Residential Flats and Automobiles
 * - Indian Rupee (INR) formatting via Intl.NumberFormat('en-IN')
 * - Rigorous input validation and transparent formula explanations
 * 
 * NOTE ON METHODOLOGY & DATA GOVERNANCE:
 * - Loan rates, FOIR, salary growth and SIP returns are user-facing illustrative
 *   planning assumptions, not universal lender rules, forecasts or guarantees.
 * - Mathematical estimates are deterministic and do not constitute sanctioned credit
 *   offers or investment advice.
 */

// ============================================================================
// 1. BENCHMARKS, CONSTANTS & DATA METADATA
// ============================================================================

/**
 * Illustrative Fixed Obligation to Income Ratio (FOIR) planning reference.
 * Used here as an illustrative planning reference for total debt EMIs.
 * It is not a statutory or universal lending rule.
 */
export const RECOMMENDED_FOIR_LIMIT = 0.40; // 40%

/**
 * Explicitly stated assumed annual return for SIP down payment accumulation.
 * Uses an 8.0% p.a. illustrative planning assumption. It is not guaranteed
 * and is not tied to a particular fund category.
 */
export const DEFAULT_ASSUMED_SIP_ANNUAL_RETURN = 0.08; // 8.0% p.a.

/**
 * Observed vs. Estimated financial data sources and assumptions.
 */
export const FINANCIAL_DATA_SOURCES = {
  // Retained for API compatibility; these strings intentionally do not claim
  // a universal lender rule or a current market-rate observation.
  observed: {
    homeLoanRate: 'Loan rate is user-entered or illustrative; actual home-loan offers vary by lender, borrower and time.',
    carLoanRate: 'Loan rate is user-entered or illustrative; actual auto-loan offers vary by lender, borrower and time.',
    foirGuideline: '40% is an illustrative planning reference, not a statutory or universal lending rule.',
    inrCurrencyFormat: 'Indian numbering display via en-IN formatting.',
  },
  assumptions: {
    loanRate: 'Loan interest rate entered by the user; rates vary by lender, borrower and time.',
    foirGuideline: '40% is an illustrative planning reference, not a statutory or universal lending rule.',
    flatInflation: 'Fixed sensitivity range for residential planning; separate from the ML forecast.',
    carInflation: 'Fixed sensitivity range for vehicle planning; wholesale prices are not retail/on-road prices.',
    sipAnnualReturn: 'Assumed 8.0% p.a. planning return; not guaranteed and not tied to a specific fund.',
    salaryIncrement: 'Default 7.5% p.a. user-editable salary-growth assumption; not a forecast or guarantee.',
    inrCurrencyFormat: 'Indian numbering display via en-IN formatting.',
  },
  // Retained for compatibility with existing consumers and tests.
  estimates: {
    flatInflation: 'Illustrative fixed sensitivity range for residential planning; separate from the ML forecast.',
    carInflation: 'Illustrative fixed sensitivity range for vehicle planning; wholesale prices are not retail/on-road prices.',
    sipAnnualReturn: 'Assumed 8.0% p.a. planning return; not guaranteed and not tied to a specific fund.',
    salaryIncrement: 'Default 7.5% p.a. user-editable salary-growth assumption; not a forecast or guarantee.',
  },
};

/**
 * Asset-specific inflation scenarios (Flat vs Car)
 * Low, Medium (Base Case), and High scenarios.
 */
export const INFLATION_SCENARIOS = {
  Flat: {
    low: {
      key: 'low',
      name: 'Conservative',
      badge: 'Low Inflation',
      rate: 0.045,
      percent: 4.5,
      interestRateModifier: -0.50,
      description: 'Fixed low sensitivity assumption for residential planning; not an observed appreciation forecast.',
      isDefault: false,
    },
    medium: {
      key: 'medium',
      name: 'Base Case',
      badge: 'Realistic Baseline',
      rate: 0.065,
      percent: 6.5,
      interestRateModifier: 0.0,
      description: 'Fixed base sensitivity assumption for residential planning; separate from the ML forecast.',
      isDefault: true,
    },
    high: {
      key: 'high',
      name: 'Aggressive',
      badge: 'High Inflation',
      rate: 0.085,
      percent: 8.5,
      interestRateModifier: 0.75,
      description: 'Fixed high sensitivity assumption for residential planning; not a guaranteed market outcome.',
      isDefault: false,
    },
  },
  Car: {
    low: {
      key: 'low',
      name: 'Conservative',
      badge: 'Low Inflation',
      rate: 0.035,
      percent: 3.5,
      interestRateModifier: -0.50,
      description: 'Fixed low sensitivity assumption for vehicle planning; not a retail price forecast.',
      isDefault: false,
    },
    medium: {
      key: 'medium',
      name: 'Base Case',
      badge: 'Realistic Baseline',
      rate: 0.050,
      percent: 5.0,
      interestRateModifier: 0.0,
      description: 'Fixed base sensitivity assumption for vehicle planning; separate from the ML forecast.',
      isDefault: true,
    },
    high: {
      key: 'high',
      name: 'Aggressive',
      badge: 'High Inflation',
      rate: 0.070,
      percent: 7.0,
      interestRateModifier: 0.75,
      description: 'Elevated 7.0% p.a. rise reflecting raw material escalation (steel, lithium/battery cells, microchips) and emission overhauls.',
      isDefault: false,
    },
  },
};

// Aliases for case-insensitive lookup
INFLATION_SCENARIOS.FLAT = INFLATION_SCENARIOS.Flat;
INFLATION_SCENARIOS.flat = INFLATION_SCENARIOS.Flat;
INFLATION_SCENARIOS.CAR = INFLATION_SCENARIOS.Car;
INFLATION_SCENARIOS.car = INFLATION_SCENARIOS.Car;

// ============================================================================
// 2. HELPER UTILITIES: RATE NORMALIZATION & FORMATTING
// ============================================================================

/**
 * Normalizes an interest or inflation rate input to a decimal fraction.
 * If input > 1 (e.g., 6.5 for 6.5%), converts it to 0.065.
 * If input <= 1 (e.g., 0.065), treats it as already a decimal fraction.
 * 
 * @param {number|string} rate - The rate as percentage or decimal
 * @returns {number} Decimal rate fraction (e.g. 0.065)
 */
export function normalizeRate(rate) {
  if (rate === null || rate === undefined || rate === '') return 0;
  const num = Number(rate);
  if (!Number.isFinite(num)) return 0;
  if (Math.abs(num) > 1) {
    return num / 100;
  }
  return num;
}

/**
 * Normalizes a percentage (e.g. 20 for 20% or 0.20 for 20%) to a decimal fraction [0, 1].
 * 
 * @param {number|string} percentage - Percentage value
 * @returns {number} Decimal fraction bounded between 0 and 1
 */
export function normalizePercentage(percentage) {
  if (percentage === null || percentage === undefined || percentage === '') return 0;
  const num = Number(percentage);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const decimal = num > 1 ? num / 100 : num;
  return Math.min(1, Math.max(0, decimal));
}

/**
 * Formats a numeric currency value into Indian Rupee format using Intl.NumberFormat('en-IN').
 * Complies with the Indian numbering standard (Lakhs and Crores, e.g. ₹85,00,000).
 * 
 * @param {number} amount - The numeric amount in INR
 * @param {object} [options] - Optional formatting overrides
 * @param {number} [options.maximumFractionDigits=0] - Maximum fraction digits
 * @param {number} [options.minimumFractionDigits=0] - Minimum fraction digits
 * @returns {string} Formatted Indian Rupee string (e.g. "₹85,00,000")
 */
export function formatINR(amount, options = {}) {
  if (amount === null || amount === undefined || amount === '' || isNaN(amount)) {
    return '₹0';
  }

  const num = Number(amount);
  if (!Number.isFinite(num)) {
    return '₹0';
  }

  const { maximumFractionDigits = 0, minimumFractionDigits = 0 } = options;
  const valueToFormat = maximumFractionDigits === 0 ? Math.round(num) : num;
  const safeValue = Object.is(valueToFormat, -0) ? 0 : valueToFormat;

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits,
      minimumFractionDigits,
    }).format(safeValue);
  } catch {
    return `₹${Math.round(safeValue).toLocaleString('en-IN')}`;
  }
}

// ============================================================================
// 3. PURE FINANCIAL CALCULATION FUNCTIONS
// ============================================================================

/**
 * Calculates the compounded future cost of an asset given today's cost,
 * an annual inflation rate, and a purchase horizon in years.
 * 
 * FORMULA:
 * Future Cost = Today's Cost * (1 + annualInflationRate)^years
 * 
 * ASSUMPTION:
 * Annual discrete compounding at year-end.
 * 
 * EDGE CASES HANDLED:
 * - todaysCost <= 0 -> returns 0
 * - years === 0 -> returns todaysCost (no compounding time elapsed)
 * - years < 0 -> returns 0 (invalid time horizon)
 * - annualInflationRate === 0 -> returns todaysCost (zero inflation)
 * - Negative / NaN inputs -> returns safe numeric values
 * 
 * @param {number} todaysCost - Current cost of asset in INR (PV)
 * @param {number} annualInflationRate - Annual inflation rate (e.g. 0.065 or 6.5 for 6.5%)
 * @param {number} years - Purchase horizon in years (n)
 * @returns {number} Compounded future cost in INR (FV)
 */
export function calculateFutureCost(todaysCost, annualInflationRate, years) {
  const pv = Number(todaysCost);
  const n = Number(years);

  if (isNaN(pv) || pv <= 0 || isNaN(n) || n < 0) {
    return 0;
  }

  if (n === 0) {
    return pv;
  }

  const rate = normalizeRate(annualInflationRate);

  if (rate === 0) {
    return pv;
  }

  const fv = pv * Math.pow(1 + rate, n);
  return isFinite(fv) && fv >= 0 ? fv : 0;
}

// Backward compatibility alias
export const calculateFutureValue = calculateFutureCost;

/**
 * Calculates the required down payment amount for an asset purchase.
 * 
 * FORMULA:
 * Down Payment = Future Cost * Down Payment Percentage
 * 
 * ASSUMPTION:
 * Down payment percentage represents upfront equity required before loan disbursement.
 * 
 * EDGE CASES HANDLED:
 * - futureCost <= 0 -> returns 0
 * - downPaymentPercentage <= 0 -> returns 0
 * - downPaymentPercentage >= 100% -> returns futureCost (capped at 100%)
 * 
 * @param {number} futureCost - Target future price in INR
 * @param {number} downPaymentPercentage - Target down payment percentage (e.g. 20 or 0.20 for 20%)
 * @returns {number} Down payment amount in INR
 */
export function calculateDownPayment(futureCost, downPaymentPercentage) {
  const fv = Number(futureCost);
  if (isNaN(fv) || fv <= 0) return 0;

  const pct = normalizePercentage(downPaymentPercentage);
  const dp = fv * pct;
  return isFinite(dp) && dp >= 0 ? dp : 0;
}

/**
 * Calculates the loan principal to be borrowed after deducting down payment.
 * 
 * FORMULA:
 * Loan Principal = Future Cost - Down Payment
 * 
 * EDGE CASES HANDLED:
 * - futureCost <= 0 -> returns 0
 * - downPayment >= futureCost -> returns 0 (fully self-funded, zero borrowing)
 * - downPayment <= 0 -> returns futureCost (100% financed)
 * 
 * @param {number} futureCost - Total future cost in INR
 * @param {number} downPayment - Upfront equity down payment in INR
 * @returns {number} Net loan principal amount in INR
 */
export function calculateLoanPrincipal(futureCost, downPayment) {
  const fv = Number(futureCost);
  const dp = Number(downPayment);

  if (isNaN(fv) || fv <= 0) return 0;
  const safeDp = isNaN(dp) || dp < 0 ? 0 : dp;

  const principal = fv - safeDp;
  return Math.max(0, isFinite(principal) ? principal : 0);
}

/**
 * Calculates standard Equated Monthly Installment (EMI) for a reducing-balance loan.
 * 
 * FORMULA (Reducing Balance Amortization):
 * EMI = [P * r * (1 + r)^N] / [(1 + r)^N - 1]
 * where:
 *   P = Loan Principal
 *   r = Monthly Interest Rate = (Annual Interest Rate / 12)
 *   N = Total Number of Monthly Installments = (Tenure in Years * 12)
 * 
 * EDGE CASES SAFELY HANDLED:
 * - Zero interest (annualInterestRate === 0):
 *   Formula gracefully collapses to linear division: EMI = P / N
 * - Zero duration (tenureYears === 0 or N === 0):
 *   Safely returns 0 (loan cannot be amortized across zero months; avoids Division by Zero)
 * - Zero principal (principal <= 0):
 *   Safely returns 0
 * - Negative inputs or non-numeric values:
 *   Safely returns 0
 * 
 * @param {number} principal - Loan principal amount in INR (P)
 * @param {number} annualInterestRate - Annual interest rate (e.g. 8.5 or 0.085 for 8.5% p.a.)
 * @param {number} tenureYears - Loan tenure in years (T)
 * @param {object} [options] - Optional overrides (e.g. tenureMonths)
 * @param {number} [options.tenureMonths] - Explicit total months (N)
 * @returns {number} Equated Monthly Installment (EMI) in INR
 */
export function calculateEMI(principal, annualInterestRate, tenureYears, options = {}) {
  const p = Number(principal);
  if (isNaN(p) || p <= 0) return 0;

  const totalMonths = options.tenureMonths !== undefined 
    ? Number(options.tenureMonths) 
    : Number(tenureYears) * 12;

  // Zero duration safety: Loan cannot be amortized across 0 months
  if (isNaN(totalMonths) || totalMonths <= 0) {
    return 0;
  }

  const rate = normalizeRate(annualInterestRate);

  if (isNaN(rate) || rate < 0) {
    return 0;
  }

  const monthlyRate = rate / 12;

  // Zero interest safety: Simple linear principal division
  if (monthlyRate === 0) {
    const linearEmi = p / totalMonths;
    return isFinite(linearEmi) ? linearEmi : 0;
  }

  // Standard reducing-balance compound formula
  const factor = Math.pow(1 + monthlyRate, totalMonths);
  const emi = (p * monthlyRate * factor) / (factor - 1);

  return isFinite(emi) && emi > 0 ? emi : 0;
}

/**
 * Calculates an illustrative planning income reference from the selected
 * Fixed Obligation to Income Ratio (FOIR) assumption.
 * 
 * FORMULA:
 * Required Income = EMI / 0.40
 * 
 * PLANNING GUIDELINE VS. UNIVERSAL RULE:
 * This metric is presented strictly as a prudent personal finance planning guideline,
 * It is not a statutory or universal lending mandate. Actual lender criteria
 * vary by borrower, product, institution and time.
 * 
 * EDGE CASES HANDLED:
 * - emi <= 0 -> returns 0
 * - foir <= 0 -> returns 0
 * 
 * @param {number} emi - Estimated monthly loan EMI in INR
 * @param {number} [foir=RECOMMENDED_FOIR_LIMIT] - FOIR ceiling ratio (defaults to 0.40 = 40%)
 * @returns {number} Recommended net monthly income in INR
 */
export function calculateRequiredIncome(emi, foir = RECOMMENDED_FOIR_LIMIT) {
  const monthlyEmi = Number(emi);
  if (isNaN(monthlyEmi) || monthlyEmi <= 0) return 0;

  const foirFraction = normalizePercentage(foir);
  if (foirFraction <= 0) return 0;

  const required = monthlyEmi / foirFraction;
  return isFinite(required) && required > 0 ? required : 0;
}

// Backward compatibility alias
export const calculateRecommendedIncome = calculateRequiredIncome;

/**
 * Calculates the required monthly SIP investment needed to accumulate the target
 * down payment corpus over a given planning horizon, using an explicitly stated assumed annual return.
 * 
 * FORMULA (Future Value of SIP Annuity Due - Invested at beginning of month):
 * FV = Monthly SIP * [((1 + r_m)^N - 1) / r_m] * (1 + r_m)
 * 
 * Inverted to solve for Monthly SIP:
 * Monthly SIP = FV / { [((1 + r_m)^N - 1) / r_m] * (1 + r_m) }
 * where:
 *   FV = Target Down Payment Corpus
 *   r_m = Assumed Monthly Return = (Annual Return / 12)
 *   N = Total Months = (Years * 12)
 * 
 * EXPLICIT ASSUMPTION:
 * Assumed annual return defaults to DEFAULT_ASSUMED_SIP_ANNUAL_RETURN (~8.0% p.a.),
 * not tied to a particular fund category or investment product.
 * 
 * EDGE CASES SAFELY HANDLED:
 * - Zero years (years <= 0):
 *   Safely returns 0 (no investment timeline exists; corpus cannot be accumulated over 0 months)
 * - Zero returns (assumedAnnualReturn === 0):
 *   Safely falls back to linear monthly savings: targetCorpus / (years * 12)
 * - Zero returns AND zero years:
 *   Safely returns 0
 * - targetCorpus <= 0:
 *   Safely returns 0
 * 
 * @param {number} targetCorpus - Down payment corpus target in INR (FV)
 * @param {number} years - Accumulation period in years (n)
 * @param {number} [assumedAnnualReturn=DEFAULT_ASSUMED_SIP_ANNUAL_RETURN] - Explicit assumed annual return (e.g. 0.08 or 8.0 for 8% p.a.)
 * @param {object} [options] - Optional configuration
 * @param {string} [options.timing='beginning'] - 'beginning' (Annuity Due) or 'end' (Ordinary Annuity)
 * @returns {number} Required monthly SIP contribution in INR
 */
export function calculateMonthlySIP(
  targetCorpus,
  years,
  assumedAnnualReturn = DEFAULT_ASSUMED_SIP_ANNUAL_RETURN,
  options = {}
) {
  const corpus = Number(targetCorpus);
  const nYears = Number(years);

  if (isNaN(corpus) || corpus <= 0) return 0;

  // Zero duration / zero years safety: No monthly accumulation can be scheduled across 0 months
  if (isNaN(nYears) || nYears <= 0) {
    return 0;
  }

  const totalMonths = nYears * 12;
  const returnRate = normalizeRate(assumedAnnualReturn);

  // Zero returns safety: Linear monthly savings without investment compounding
  if (returnRate === 0) {
    const linearMonthly = corpus / totalMonths;
    return isFinite(linearMonthly) ? linearMonthly : 0;
  }

  const monthlyRate = returnRate / 12;
  const timing = options.timing || 'beginning';

  // Compound multiplier
  const compoundFactor = Math.pow(1 + monthlyRate, totalMonths);
  const ordinaryMultiplier = (compoundFactor - 1) / monthlyRate;
  const compoundMultiplier = timing === 'beginning'
    ? ordinaryMultiplier * (1 + monthlyRate)
    : ordinaryMultiplier;

  const monthlySIP = corpus / compoundMultiplier;

  return isFinite(monthlySIP) && monthlySIP > 0 ? monthlySIP : (corpus / totalMonths);
}

// ============================================================================
// 4. SCENARIO ANALYSIS FOR FLATS AND CARS (LOW, MEDIUM, HIGH)
// ============================================================================

/**
 * Retrieves inflation scenario configurations for a specified asset type.
 * Supports Residential Flat and Car / Automobile categories.
 * 
 * @param {string} assetType - 'Flat' or 'Car'
 * @returns {object} Object with low, medium, and high scenario definitions
 */
export function getInflationScenarios(assetType = 'Flat') {
  const key = String(assetType).trim();
  const normalizedKey = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
  return INFLATION_SCENARIOS[normalizedKey] || INFLATION_SCENARIOS.Flat;
}

/**
 * Calculates full Low, Medium (Base Case), and High inflation scenarios
 * for the selected asset type.
 * 
 * @param {object} params
 * @param {string} params.assetType - 'Flat' or 'Car'
 * @param {number} params.todaysCost - Current asset sticker price in INR
 * @param {number} params.years - Horizon in years
 * @param {number} params.downPaymentPercentage - Target down payment percentage (e.g. 20%)
 * @param {number} params.interestRate - Base loan interest rate (% p.a.)
 * @param {number} params.tenureYears - Loan tenure in years
 * @param {number} [params.assumedAnnualReturn] - Assumed SIP return rate
 * @returns {Array<object>} Evaluated scenario comparison objects
 */
export function calculateScenarios({
  assetType = 'Flat',
  todaysCost,
  todayPrice, // Support either naming
  years,
  downPaymentPercentage,
  downPaymentPercent, // Support either naming
  interestRate,
  tenureYears,
  assumedAnnualReturn = DEFAULT_ASSUMED_SIP_ANNUAL_RETURN,
}) {
  const cost = Number(todaysCost ?? todayPrice ?? 0);
  const nYears = Number(years ?? 5);
  const dpPct = Number(downPaymentPercentage ?? downPaymentPercent ?? 20);
  const baseRate = Number(interestRate ?? 8.5);
  const tenure = Number(tenureYears ?? 20);

  const scenarioConfig = getInflationScenarios(assetType);
  const scenarioKeys = ['low', 'medium', 'high'];

  return scenarioKeys.map((key) => {
    const config = scenarioConfig[key];
    const inflationRatePercent = config.percent;
    const inflationRateDecimal = config.rate;

    // Macroeconomic adjustment: rates slightly softer in low inflation, firmer in high
    const adjustedLoanRate = Math.max(4.0, baseRate + (config.interestRateModifier || 0));

    const futurePrice = calculateFutureCost(cost, inflationRateDecimal, nYears);
    const downPayment = calculateDownPayment(futurePrice, dpPct);
    const loanAmount = calculateLoanPrincipal(futurePrice, downPayment);
    const emi = calculateEMI(loanAmount, adjustedLoanRate, tenure);
    const recommendedIncome = calculateRequiredIncome(emi, RECOMMENDED_FOIR_LIMIT);
    const monthlySavings = calculateMonthlySIP(downPayment, nYears, assumedAnnualReturn);

    return {
      key: config.key,
      name: config.name,
      badge: config.badge,
      inflationRate: inflationRatePercent,
      inflationRateDecimal,
      interestRate: adjustedLoanRate,
      description: config.description,
      isDefault: !!config.isDefault,
      futurePrice,
      futureCost: futurePrice,
      priceDifference: futurePrice - cost,
      downPayment,
      loanAmount,
      loanPrincipal: loanAmount,
      emi,
      recommendedIncome,
      requiredIncome: recommendedIncome,
      monthlySavings,
      monthlySIP: monthlySavings,
    };
  });
}

// Backward compatibility alias
export const computeScenarios = calculateScenarios;

// ============================================================================
// 5. MASTER PLAN EVALUATION & INPUT VALIDATION
// ============================================================================

/**
 * Validates financial input parameters and returns field-level error messages.
 * 
 * @param {object} inputs
 * @returns {{ isValid: boolean, errors: object }}
 */
export function validateFinanceInputs(inputs = {}) {
  const errors = {};

  const cost = Number(inputs.todayPrice ?? inputs.todaysCost);
  if (!Number.isFinite(cost) || cost <= 0) {
    errors.todayPrice = 'Please enter a valid today’s price greater than ₹0.';
  } else if (cost < 100000) {
    errors.todayPrice = 'Minimum planning price is ₹1,00,000 (1 Lakh).';
  } else if (cost > 500000000) {
    errors.todayPrice = 'Maximum planning price is ₹50 Crores.';
  }

  const years = Number(inputs.years);
  if (!Number.isFinite(years) || years < 1 || years > 25) {
    errors.years = 'Purchase horizon must be between 1 and 25 years.';
  }

  const dp = Number(inputs.downPaymentPercent ?? inputs.downPaymentPercentage);
  if (!Number.isFinite(dp) || dp < 5 || dp > 90) {
    errors.downPaymentPercent = 'Down payment target must be between 5% and 90%.';
  }

  const rate = Number(inputs.interestRate);
  if (!Number.isFinite(rate) || rate < 2 || rate > 25) {
    errors.interestRate = 'Loan interest rate must be between 2% and 25% p.a.';
  }

  const tenure = Number(inputs.tenureYears);
  const isCar = String(inputs.assetType || 'Flat').trim().toLowerCase() === 'car';
  const maxTenure = isCar ? 7 : 30;
  if (!Number.isFinite(tenure) || tenure < 1 || tenure > maxTenure) {
    errors.tenureYears = `Tenure must be between 1 and ${maxTenure} years for this asset.`;
  }

  if (inputs.currentMonthlyIncome !== undefined && inputs.currentMonthlyIncome !== '') {
    const income = Number(inputs.currentMonthlyIncome);
    if (!Number.isFinite(income) || income < 0) {
      errors.currentMonthlyIncome = 'Income must be a positive number.';
    } else if (income > 100000000) {
      errors.currentMonthlyIncome = 'Maximum supported monthly income is ₹10 Crores.';
    }
  }

  if (inputs.salaryGrowthRate !== undefined && inputs.salaryGrowthRate !== '') {
    const hike = Number(inputs.salaryGrowthRate);
    if (!Number.isFinite(hike) || hike < 0 || hike > 25) {
      errors.salaryGrowthRate = 'Assumed annual salary growth must be between 0% and 25% p.a.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Calculates projected monthly salary after compounding annual increments.
 * Illustrative deterministic model; salary hikes are never guaranteed.
 *
 * @param {number} currentMonthlyIncome - Current net monthly salary in INR
 * @param {number} [annualGrowthRate=7.5] - Assumed annual salary growth rate
 * @param {number} [years=0] - Number of years until purchase
 * @param {object} [options] - Optional config
 * @param {boolean} [options.isPercentage=false] - Treat annualGrowthRate strictly as percentage (e.g. 1 => 1%)
 * @returns {number} Projected monthly salary in INR
 */
export function calculateProjectedSalary(
  currentMonthlyIncome,
  annualGrowthRate = 7.5,
  years = 0,
  options = {}
) {
  const income = Number(currentMonthlyIncome);
  const n = Number(years);

  if (!Number.isFinite(income) || income <= 0 || !Number.isFinite(n) || n < 0) {
    return 0;
  }

  if (n === 0) {
    return income;
  }

  const rawRate = Number(annualGrowthRate);
  if (!Number.isFinite(rawRate) || rawRate <= 0) {
    return income;
  }

  const rate = options.isPercentage ? rawRate / 100 : normalizeRate(rawRate);
  if (rate <= 0) return income;

  const projected = income * Math.pow(1 + rate, n);
  return Number.isFinite(projected) && projected >= 0 ? projected : 0;
}

/**
 * Computes complete financial plan results combining all sub-models:
 * Future Cost, Down Payment, Loan Principal, EMI, FOIR Required Income, and SIP Target.
 * 
 * @param {object} params - Input parameters
 * @returns {object} Comprehensive plan calculations and affordability diagnostics
 */
export function computePlanResults({
  assetType = 'Flat',
  todayPrice,
  todaysCost,
  years,
  downPaymentPercent,
  downPaymentPercentage,
  interestRate,
  tenureYears,
  currentMonthlyIncome,
  customInflationRate,
  salaryGrowthRate = 7.5,
  assumedAnnualReturn = DEFAULT_ASSUMED_SIP_ANNUAL_RETURN,
}) {
  const cost = Number(todaysCost ?? todayPrice ?? 0);
  const nYears = Number(years ?? 5);
  const dpPct = Number(downPaymentPercentage ?? downPaymentPercent ?? 20);
  const loanRate = Number(interestRate ?? 8.5);
  const tenure = Number(tenureYears ?? 20);
  const effectiveSalaryGrowthRate =
    salaryGrowthRate !== undefined && salaryGrowthRate !== '' && Number.isFinite(Number(salaryGrowthRate))
      ? Math.max(0, Number(salaryGrowthRate))
      : 7.5;

  const scenarioConfig = getInflationScenarios(assetType);
  const effectiveInflationPercent = customInflationRate !== undefined
    ? Number(customInflationRate)
    : scenarioConfig.medium.percent;

  const futurePrice = calculateFutureCost(cost, effectiveInflationPercent, nYears);
  const priceIncrease = futurePrice - cost;
  const compoundingFactor = cost > 0 ? futurePrice / cost : 1;

  const downPayment = calculateDownPayment(futurePrice, dpPct);
  const loanAmount = calculateLoanPrincipal(futurePrice, downPayment);

  const emi = calculateEMI(loanAmount, loanRate, tenure);
  const totalLoanRepayment = emi * tenure * 12;
  const totalInterestPayable = Math.max(0, totalLoanRepayment - loanAmount);

  // 40% FOIR Planning Guideline
  const recommendedIncome = calculateRequiredIncome(emi, RECOMMENDED_FOIR_LIMIT);

  // Disciplined SIP savings target at explicitly stated assumed return
  const monthlySavingsTarget = calculateMonthlySIP(downPayment, nYears, assumedAnnualReturn);
  const linearMonthlySavings = nYears > 0 ? downPayment / (nYears * 12) : 0;

  // Affordability metrics if income is provided
  let affordability = null;
  if (currentMonthlyIncome && Number(currentMonthlyIncome) > 0) {
    const income = Number(currentMonthlyIncome);
    const emiRatio = (emi / income) * 100;
    const savingsRatio = (monthlySavingsTarget / income) * 100;
    const incomeGap = recommendedIncome - income;
    const projectedMonthlyIncome = calculateProjectedSalary(
      income,
      effectiveSalaryGrowthRate,
      nYears,
      { isPercentage: true }
    );
    const projectedEmiRatio = projectedMonthlyIncome > 0 ? (emi / projectedMonthlyIncome) * 100 : 0;
    const closesIncomeGap = projectedMonthlyIncome >= recommendedIncome;

    let status = 'comfortable';
    let statusText = 'Comfortable';
    let statusDescription = 'Your estimated EMI is within the lower illustrative FOIR reference range.';

    if (emiRatio > 50) {
      status = 'stretched';
      statusText = 'High Financial Burden';
      statusDescription = 'EMI exceeds the upper illustrative FOIR reference. Consider a larger down payment or a longer tenure.';
    } else if (emiRatio > 35) {
      status = 'moderate';
      statusText = 'Moderate Stretch';
      statusDescription = 'EMI is between the illustrative 35% and 50% FOIR references. Your entered salary assumption may change the future comparison.';
    }

    affordability = {
      emiRatio,
      savingsRatio,
      incomeGap,
      projectedMonthlyIncome,
      projectedAnnualIncome: projectedMonthlyIncome * 12,
      projectedEmiRatio,
      closesIncomeGap,
      status,
      statusText,
      statusDescription,
    };
  }

  return {
    assetType,
    todayPrice: cost,
    todaysCost: cost,
    years: nYears,
    downPaymentPercent: dpPct,
    downPaymentPercentage: dpPct,
    interestRate: loanRate,
    tenureYears: tenure,
    inflationRate: effectiveInflationPercent,
    futurePrice,
    futureCost: futurePrice,
    priceIncrease,
    compoundingFactor,
    downPayment,
    loanAmount,
    loanPrincipal: loanAmount,
    emi,
    totalLoanRepayment,
    totalInterestPayable,
    recommendedIncome,
    requiredIncome: recommendedIncome,
    monthlySavingsTarget,
    monthlySIP: monthlySavingsTarget,
    linearMonthlySavings,
    currentMonthlyIncome: currentMonthlyIncome ? Number(currentMonthlyIncome) : null,
    affordability,
    assumptions: {
      assumedSipAnnualReturn: assumedAnnualReturn,
      assumedSalaryGrowthRate: effectiveSalaryGrowthRate,
      foirGuidelineRatio: RECOMMENDED_FOIR_LIMIT,
      isPlanningGuideline: true,
      dataSourceMetadata: FINANCIAL_DATA_SOURCES,
    },
    pythonForecasting: {
      status: 'unavailable_fallback_active',
      isFallbackActive: true,
      forecastingModel: 'Deterministic Compounding Baseline (Fallback)',
      message: 'Python econometric forecasting service is currently unavailable or unconfigured. Deterministic compounding fallback assumptions are actively utilized (historical urban CAGR model).',
      assumedInflationRate: effectiveInflationPercent,
    },
  };
}

// Alias for clean naming
export const calculateFullPlan = computePlanResults;

/**
 * Generates year-by-year compounding trajectory for chart visualizations.
 * 
 * @param {object} params
 * @returns {Array<object>} Year-by-year trajectory series
 */
export function generateGrowthTrajectory({
  todayPrice,
  todaysCost,
  years,
  inflationRate,
  downPaymentPercent,
  downPaymentPercentage,
  currentMonthlyIncome,
  salaryHikeRate = 7.5,
  salaryHikeIsPercent = false,
}) {
  const cost = Number(todaysCost ?? todayPrice ?? 0);
  const totalYears = Math.max(1, Math.min(25, Math.floor(Number(years)) || 5));
  const rate = normalizeRate(inflationRate);
  const rawHike = Number(salaryHikeRate);
  const hike = !Number.isFinite(rawHike) || rawHike < 0
    ? 0
    : salaryHikeIsPercent
      ? rawHike / 100
      : normalizeRate(rawHike);
  const baseIncome = Number(currentMonthlyIncome) > 0 ? Number(currentMonthlyIncome) : 0;
  const dpPct = normalizePercentage(downPaymentPercentage ?? downPaymentPercent ?? 20);

  const data = [];

  for (let t = 0; t <= totalYears; t++) {
    const assetPrice = Math.round(cost * Math.pow(1 + rate, t));
    const downPaymentTarget = Math.round(assetPrice * dpPct);

    const monthlyIncome = baseIncome > 0 ? Math.round(baseIncome * Math.pow(1 + hike, t)) : null;
    const annualIncome = monthlyIncome ? monthlyIncome * 12 : null;

    data.push({
      yearIndex: t,
      yearLabel: t === 0 ? 'Today' : `Year ${t}`,
      assetPrice,
      downPaymentTarget,
      monthlyIncome,
      annualIncome,
    });
  }

  return data;
}
