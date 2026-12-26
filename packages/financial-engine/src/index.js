/**
 * Shared financial primitives used by the browser and API services.
 *
 * Rates are represented as decimal fractions internally. Callers should use
 * an explicit unit (`percent` or `decimal`) whenever possible. `auto` exists
 * only for backwards compatibility with the v1 public function signatures.
 */

export const RATE_UNITS = Object.freeze({ PERCENT: 'percent', DECIMAL: 'decimal', AUTO: 'auto' });
export const MONEY_SCALE = 2;

export function roundMoney(value, scale = MONEY_SCALE) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  const factor = 10 ** scale;
  return Math.round((number + Number.EPSILON) * factor) / factor;
}

export function normalizeRate(value, { unit = RATE_UNITS.AUTO } = {}) {
  if (value === null || value === undefined || value === '') return 0;
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  if (unit === RATE_UNITS.PERCENT) return number / 100;
  if (unit === RATE_UNITS.DECIMAL) return number;
  if (unit === RATE_UNITS.AUTO) return Math.abs(number) > 1 ? number / 100 : number;
  throw new Error(`Unsupported rate unit: ${unit}`);
}

export function normalizePercentage(value, { unit = RATE_UNITS.AUTO } = {}) {
  const decimal = normalizeRate(value, { unit });
  if (!Number.isFinite(decimal) || decimal <= 0) return 0;
  return Math.min(1, decimal);
}

export function futureValue(todayPrice, annualRate, years, { rateUnit = RATE_UNITS.PERCENT, round = false } = {}) {
  const principal = Number(todayPrice);
  const horizon = Number(years);
  if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(horizon) || horizon < 0) return 0;
  const rate = normalizeRate(annualRate, { unit: rateUnit });
  const result = principal * (1 + rate) ** horizon;
  return round ? roundMoney(result) : result;
}

export function downPayment(futurePrice, percentage, { percentageUnit = RATE_UNITS.PERCENT, round = false } = {}) {
  const price = Number(futurePrice);
  if (!Number.isFinite(price) || price <= 0) return 0;
  const result = price * normalizePercentage(percentage, { unit: percentageUnit });
  return round ? roundMoney(result) : result;
}

export function loanPrincipal(futurePrice, payment, { round = false } = {}) {
  const price = Number(futurePrice);
  const dp = Number(payment);
  if (!Number.isFinite(price) || price <= 0) return 0;
  const result = Math.max(0, price - (Number.isFinite(dp) && dp > 0 ? dp : 0));
  return round ? roundMoney(result) : result;
}

export function emi(principal, annualRate, tenureYears, { rateUnit = RATE_UNITS.PERCENT, tenureMonths, round = false } = {}) {
  const amount = Number(principal);
  const months = tenureMonths === undefined ? Number(tenureYears) * 12 : Number(tenureMonths);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(months) || months <= 0) return 0;
  const monthlyRate = normalizeRate(annualRate, { unit: rateUnit }) / 12;
  const result = monthlyRate === 0
    ? amount / months
    : amount * monthlyRate * (1 + monthlyRate) ** months / ((1 + monthlyRate) ** months - 1);
  return round ? roundMoney(result) : result;
}

export function requiredIncome(monthlyEmi, foir = 0.4, { foirUnit = RATE_UNITS.DECIMAL, round = false } = {}) {
  const payment = Number(monthlyEmi);
  const ratio = normalizePercentage(foir, { unit: foirUnit });
  if (!Number.isFinite(payment) || payment <= 0 || ratio <= 0) return 0;
  const result = payment / ratio;
  return round ? roundMoney(result) : result;
}

export function monthlySip(targetCorpus, years, annualReturn = 0.08, { rateUnit = RATE_UNITS.DECIMAL, timing = 'beginning', round = false } = {}) {
  const target = Number(targetCorpus);
  const horizon = Number(years);
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(horizon) || horizon <= 0) return 0;
  const months = horizon * 12;
  const monthlyRate = normalizeRate(annualReturn, { unit: rateUnit }) / 12;
  const result = monthlyRate === 0
    ? target / months
    : target / (((1 + monthlyRate) ** months - 1) / monthlyRate * (timing === 'beginning' ? 1 + monthlyRate : 1));
  return round ? roundMoney(result) : result;
}

export function projectedSalary(currentIncome, annualGrowth, years, { growthUnit = RATE_UNITS.PERCENT, round = false } = {}) {
  const income = Number(currentIncome);
  const horizon = Number(years);
  if (!Number.isFinite(income) || income <= 0 || !Number.isFinite(horizon) || horizon < 0) return 0;
  const result = income * (1 + normalizeRate(annualGrowth, { unit: growthUnit })) ** horizon;
  return round ? roundMoney(result) : result;
}

export function seededRandom(seed = 42) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

