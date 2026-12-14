/**
 * Future Cost Planner - Backend Financial Calculation Service
 * 
 * Authoritative, pure JavaScript financial calculation engine:
 * - Compounded Future Asset Cost
 * - Down Payment & Financed Loan Principal
 * - Standard Reducing-Balance Monthly Loan EMI (safe zero interest & zero duration)
 * - Required Monthly Income (40% FOIR planning guideline)
 * - Monthly SIP Accumulation (annuity due compounding, safe zero returns & zero years)
 * - Inflation Scenarios for Residential Flats and Automobiles
 * - Clearly labeled deterministic fallback assumptions when Python forecasting is unavailable
 * - Input validation with field-level diagnostics
 */

// ============================================================================
// 1. BENCHMARKS, CONSTANTS & DATA GOVERNANCE
// ============================================================================

import {
  RECOMMENDED_FOIR_LIMIT,
  DEFAULT_ASSUMED_SIP_ANNUAL_RETURN,
  DEFAULT_ANNUAL_SALARY_HIKE,
  normalizeRate,
  normalizePercentage,
  validateFinanceInputs,
} from '../utils/validation.js';

export {
  RECOMMENDED_FOIR_LIMIT,
  DEFAULT_ASSUMED_SIP_ANNUAL_RETURN,
  DEFAULT_ANNUAL_SALARY_HIKE,
  normalizeRate,
  normalizePercentage,
  validateFinanceInputs,
};

export const FINANCIAL_DATA_SOURCES = {
  observed: {
    homeLoanRate: 'Historical Indian retail home loan rates benchmarked to RBI repo rate (~8.35% - 9.50% p.a.).',
    carLoanRate: 'Prevailing commercial auto loan rates in India (~8.75% - 11.00% p.a.).',
    foirGuideline: 'Indian commercial banks (SBI, HDFC, ICICI) apply a 35% - 50% FOIR guideline when underwriting retail loans.',
    inrCurrencyFormat: 'Compliant with Reserve Bank of India and Indian numbering system (Lakhs & Crores via en-IN).',
  },
  estimates: {
    flatInflation: 'Illustrative 4.5% - 8.5% p.a. compounding model based on long-term urban residential property indices (NHB RESIDEX proxies).',
    carInflation: 'Illustrative 3.5% - 7.0% p.a. compounding model reflecting commodity index and safety regulation mandates.',
    sipAnnualReturn: 'Assumed 8.0% p.a. nominal return for medium-term conservative debt/hybrid mutual funds (not a guaranteed market return).',
    salaryIncrement: 'Assumed 7.5% p.a. nominal annual hike for corporate salaried professionals in India.',
  },
};

export const INFLATION_SCENARIOS = {
  Flat: {
    low: {
      key: 'low',
      name: 'Conservative',
      badge: 'Low Inflation',
      rate: 0.045,
      percent: 4.5,
      interestRateModifier: -0.50,
      description: 'Benign 4.5% p.a. real estate price appreciation. Assumes soft urban demand or surplus residential inventory.',
      isDefault: false,
    },
    medium: {
      key: 'medium',
      name: 'Base Case',
      badge: 'Realistic Baseline',
      rate: 0.065,
      percent: 6.5,
      interestRateModifier: 0.0,
      description: 'Historical Indian urban residential appreciation benchmark (~6.5% p.a.) across major metro corridors.',
      isDefault: true,
    },
    high: {
      key: 'high',
      name: 'Aggressive',
      badge: 'High Inflation',
      rate: 0.085,
      percent: 8.5,
      interestRateModifier: 0.75,
      description: 'Elevated 8.5% p.a. surge driven by land scarcity, rapid infrastructure expansion, and construction raw material hikes.',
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
      description: 'Moderate vehicle price growth (~3.5% p.a.) during benign commodity cycles and competitive OEM discounting.',
      isDefault: false,
    },
    medium: {
      key: 'medium',
      name: 'Base Case',
      badge: 'Realistic Baseline',
      rate: 0.050,
      percent: 5.0,
      interestRateModifier: 0.0,
      description: 'Historical Indian automobile average (~5.0% p.a.) driven by regulatory safety mandates and technological features.',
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

INFLATION_SCENARIOS.FLAT = INFLATION_SCENARIOS.Flat;
INFLATION_SCENARIOS.flat = INFLATION_SCENARIOS.Flat;
INFLATION_SCENARIOS.CAR = INFLATION_SCENARIOS.Car;
INFLATION_SCENARIOS.car = INFLATION_SCENARIOS.Car;

// ============================================================================
// 2. CORE FINANCIAL CALCULATIONS
// ============================================================================

/**
 * Calculates compounded future asset cost.
 * Future Cost = Today's Cost * (1 + annualInflationRate)^years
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

export const calculateFutureValue = calculateFutureCost;

/**
 * Calculates down payment.
 * Down Payment = Future Cost * Down Payment Percentage
 */
export function calculateDownPayment(futureCost, downPaymentPercentage) {
  const fv = Number(futureCost);
  if (isNaN(fv) || fv <= 0) return 0;

  const pct = normalizePercentage(downPaymentPercentage);
  const dp = fv * pct;
  return isFinite(dp) && dp >= 0 ? dp : 0;
}

/**
 * Calculates loan principal.
 * Loan Principal = Future Cost - Down Payment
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
 * Calculates standard reducing-balance monthly loan EMI.
 * Handles zero interest and zero duration safely.
 */
export function calculateEMI(principal, annualInterestRate, tenureYears, options = {}) {
  const p = Number(principal);
  if (isNaN(p) || p <= 0) return 0;

  const totalMonths = options.tenureMonths !== undefined
    ? Number(options.tenureMonths)
    : Number(tenureYears) * 12;

  // Zero duration safety
  if (isNaN(totalMonths) || totalMonths <= 0) {
    return 0;
  }

  const rate = normalizeRate(annualInterestRate);

  if (isNaN(rate) || rate < 0) {
    return 0;
  }

  const monthlyRate = rate / 12;

  // Zero interest safety: linear principal division
  if (monthlyRate === 0) {
    const linearEmi = p / totalMonths;
    return isFinite(linearEmi) ? linearEmi : 0;
  }

  const factor = Math.pow(1 + monthlyRate, totalMonths);
  const emi = (p * monthlyRate * factor) / (factor - 1);

  return isFinite(emi) && emi > 0 ? emi : 0;
}

/**
 * Calculates required monthly income according to the 40% FOIR planning guideline.
 * Required Income = EMI / 0.40
 */
export function calculateRequiredIncome(emi, foir = RECOMMENDED_FOIR_LIMIT) {
  const monthlyEmi = Number(emi);
  if (isNaN(monthlyEmi) || monthlyEmi <= 0) return 0;

  const foirFraction = normalizePercentage(foir);
  if (foirFraction <= 0) return 0;

  const required = monthlyEmi / foirFraction;
  return isFinite(required) && required > 0 ? required : 0;
}

export const calculateRecommendedIncome = calculateRequiredIncome;

/**
 * Calculates monthly SIP contributions to reach the down payment target.
 * Handles zero returns (linear savings) and zero years safely.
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

  // Zero duration safety
  if (isNaN(nYears) || nYears <= 0) {
    return 0;
  }

  const totalMonths = nYears * 12;
  const returnRate = normalizeRate(assumedAnnualReturn);

  // Zero returns safety: linear monthly savings
  if (returnRate === 0) {
    const linearMonthly = corpus / totalMonths;
    return isFinite(linearMonthly) ? linearMonthly : 0;
  }

  const monthlyRate = returnRate / 12;
  const timing = options.timing || 'beginning';

  const compoundFactor = Math.pow(1 + monthlyRate, totalMonths);
  const ordinaryMultiplier = (compoundFactor - 1) / monthlyRate;
  const compoundMultiplier = timing === 'beginning'
    ? ordinaryMultiplier * (1 + monthlyRate)
    : ordinaryMultiplier;

  const monthlySIP = corpus / compoundMultiplier;

  return isFinite(monthlySIP) && monthlySIP > 0 ? monthlySIP : (corpus / totalMonths);
}

// ============================================================================
// 4. INFLATION SCENARIOS (FLATS & CARS)
// ============================================================================

export function getInflationScenarios(assetType = 'Flat') {
  const key = String(assetType).trim();
  const normalizedKey = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
  return INFLATION_SCENARIOS[normalizedKey] || INFLATION_SCENARIOS.Flat;
}

export function calculateScenarios({
  assetType = 'Flat',
  todaysCost,
  todayPrice,
  years,
  downPaymentPercentage,
  downPaymentPercent,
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

export const computeScenarios = calculateScenarios;

// ============================================================================
// 4. COMPREHENSIVE PLAN COMPUTATION & SALARY PROGRESSION
// ============================================================================

/**
 * Calculates projected monthly salary after compounding annual increments.
 * Illustrative deterministic model; salary hikes are never guaranteed.
 */
export function calculateProjectedSalary(
  currentMonthlyIncome,
  annualGrowthRate = DEFAULT_ANNUAL_SALARY_HIKE,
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
  salaryGrowthRate = DEFAULT_ANNUAL_SALARY_HIKE,
  assumedAnnualReturn = DEFAULT_ASSUMED_SIP_ANNUAL_RETURN,
}) {
  const cost = Number(todaysCost ?? todayPrice ?? 0);
  const nYears = Number(years ?? 5);
  const dpPct = Number(downPaymentPercentage ?? downPaymentPercent ?? 20);
  const loanRate = Number(interestRate ?? 8.5);
  const tenure = Number(tenureYears ?? 20);
  const effectiveSalaryGrowthRate =
    salaryGrowthRate !== undefined && salaryGrowthRate !== null && salaryGrowthRate !== '' && Number.isFinite(Number(salaryGrowthRate))
      ? Math.max(0, Number(salaryGrowthRate))
      : DEFAULT_ANNUAL_SALARY_HIKE;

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

  const recommendedIncome = calculateRequiredIncome(emi, RECOMMENDED_FOIR_LIMIT);
  const monthlySavingsTarget = calculateMonthlySIP(downPayment, nYears, assumedAnnualReturn);
  const linearMonthlySavings = nYears > 0 ? downPayment / (nYears * 12) : 0;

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
    let statusDescription = 'Your estimated EMI is well within the recommended 35% FOIR threshold.';

    if (emiRatio > 50) {
      status = 'stretched';
      statusText = 'High Financial Burden';
      statusDescription = 'EMI exceeds 50% of your current income. Consider a larger down payment or a longer tenure.';
    } else if (emiRatio > 35) {
      status = 'moderate';
      statusText = 'Moderate Stretch';
      statusDescription = 'EMI is between 35% - 50% of current income. Assumed salary growth may ease this before purchase.';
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
    // Clearly labeled fallback assumptions when Python forecasting is unavailable
    pythonForecasting: {
      status: 'unavailable_fallback_active',
      isFallbackActive: true,
      forecastingModel: 'Deterministic Compounding Baseline (Fallback)',
      message: 'Python econometric forecasting service is currently unavailable or unconfigured. Deterministic compounding fallback assumptions are actively utilized (historical urban CAGR model).',
      assumedInflationRate: effectiveInflationPercent,
    },
  };
}

export const calculateFullPlan = computePlanResults;

export function generateGrowthTrajectory({
  todayPrice,
  todaysCost,
  years,
  inflationRate,
  downPaymentPercent,
  downPaymentPercentage,
  currentMonthlyIncome,
  salaryHikeRate = DEFAULT_ANNUAL_SALARY_HIKE,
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
