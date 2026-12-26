/**
 * Shared financial constants, rate normalizers, and input validation helpers
 * for the Future Cost Planner backend.
 */

export const RECOMMENDED_FOIR_LIMIT = 0.40; // 40% FOIR Indian Retail Banking Benchmark
export const DEFAULT_ASSUMED_SIP_ANNUAL_RETURN = 0.08; // 8.0% p.a. Assumed SIP Return
export const DEFAULT_ANNUAL_SALARY_HIKE = 7.5; // 7.5% p.a. Assumed Salary Growth

/**
 * Normalizes a rate input to a decimal fraction.
 * Values with |rate| > 1 are treated as percentages (e.g. 6.5 -> 0.065).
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
 * Normalizes a percentage input (e.g. 20 or 0.20) to a decimal fraction in [0, 1].
 */
export function normalizePercentage(percentage) {
  if (percentage === null || percentage === undefined || percentage === '') return 0;
  const num = Number(percentage);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const decimal = num > 1 ? num / 100 : num;
  return Math.min(1, Math.max(0, decimal));
}

/**
 * Validates planning request inputs and returns field-level error diagnostics.
 *
 * @param {object} inputs
 * @returns {{ isValid: boolean, errors: object }}
 */
export function validateFinanceInputs(inputs = {}) {
  const errors = {};

  const cost = Number(inputs.todayPrice ?? inputs.todaysCost);
  if (inputs.todayPrice === undefined && inputs.todaysCost === undefined) {
    errors.todayPrice = 'Today’s price is required.';
  } else if (!Number.isFinite(cost) || cost <= 0) {
    errors.todayPrice = 'Please enter a valid today’s price greater than ₹0.';
  } else if (cost < 100000) {
    errors.todayPrice = 'Minimum planning price is ₹1,00,000 (1 Lakh).';
  } else if (cost > 500000000) {
    errors.todayPrice = 'Maximum planning price is ₹50 Crores.';
  }

  const years = Number(inputs.years);
  if (inputs.years === undefined) {
    errors.years = 'Purchase horizon (years) is required.';
  } else if (!Number.isFinite(years) || years < 1 || years > 25) {
    errors.years = 'Purchase horizon must be between 1 and 25 years.';
  }

  const dp = Number(inputs.downPaymentPercent ?? inputs.downPaymentPercentage);
  if (inputs.downPaymentPercent === undefined && inputs.downPaymentPercentage === undefined) {
    errors.downPaymentPercent = 'Down payment percentage is required.';
  } else if (!Number.isFinite(dp) || dp < 5 || dp > 90) {
    errors.downPaymentPercent = 'Down payment target must be between 5% and 90%.';
  }

  const rate = Number(inputs.interestRate);
  if (inputs.interestRate === undefined) {
    errors.interestRate = 'Loan interest rate is required.';
  } else if (!Number.isFinite(rate) || rate < 2 || rate > 25) {
    errors.interestRate = 'Loan interest rate must be between 2% and 25% p.a.';
  }

  const assetType = inputs.assetType || 'Flat';
  const normalizedAsset = String(assetType).trim().toLowerCase();
  if (normalizedAsset !== 'flat' && normalizedAsset !== 'car') {
    errors.assetType = 'Asset type must be either "Flat" or "Car".';
  }

  const tenure = Number(inputs.tenureYears);
  const maxTenure = normalizedAsset === 'car' ? 7 : 30;
  if (inputs.tenureYears === undefined) {
    errors.tenureYears = 'Loan tenure in years is required.';
  } else if (!Number.isFinite(tenure) || tenure < 1 || tenure > maxTenure) {
    errors.tenureYears = `Tenure must be between 1 and ${maxTenure} years for ${assetType}.`;
  }

  if (inputs.currentMonthlyIncome !== undefined && inputs.currentMonthlyIncome !== null && inputs.currentMonthlyIncome !== '') {
    const income = Number(inputs.currentMonthlyIncome);
    if (!Number.isFinite(income) || income < 0) {
      errors.currentMonthlyIncome = 'Income must be a non-negative number.';
    } else if (income > 100000000) {
      errors.currentMonthlyIncome = 'Maximum supported monthly income is ₹10 Crores.';
    }
  }

  if (inputs.salaryGrowthRate !== undefined && inputs.salaryGrowthRate !== null && inputs.salaryGrowthRate !== '') {
    const hike = Number(inputs.salaryGrowthRate);
    if (!Number.isFinite(hike) || hike < 0 || hike > 25) {
      errors.salaryGrowthRate = 'Assumed annual salary growth must be between 0% and 25% p.a.';
    }
  }

  if (inputs.customInflationRate !== undefined && inputs.customInflationRate !== null && inputs.customInflationRate !== '') {
    const customRate = Number(inputs.customInflationRate);
    if (!Number.isFinite(customRate) || customRate < -10 || customRate > 25) {
      errors.customInflationRate = 'Property appreciation assumption must be between -10% and 25% p.a.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
