import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateFutureCost,
  calculateFutureValue,
  calculateDownPayment,
  calculateLoanPrincipal,
  calculateEMI,
  calculateRequiredIncome,
  calculateRecommendedIncome,
  calculateMonthlySIP,
  getInflationScenarios,
  calculateScenarios,
  validateFinanceInputs,
  formatINR,
  computePlanResults,
  DEFAULT_ASSUMED_SIP_ANNUAL_RETURN,
  RECOMMENDED_FOIR_LIMIT,
  INFLATION_SCENARIOS,
  FINANCIAL_DATA_SOURCES,
} from '../src/utils/finance.js';

describe('Part 2 - Pure JavaScript Financial Calculation Engine (finance.js)', () => {

  // --------------------------------------------------------------------------
  // 1. calculateFutureCost
  // --------------------------------------------------------------------------
  describe('calculateFutureCost: FV = PV * (1 + annualInflationRate)^years', () => {
    it('correctly calculates compounded future cost with percentage input', () => {
      // ₹10,00,000 at 6.5% for 5 years: 1000000 * (1.065)^5 ≈ 13,70,086.66
      const result = calculateFutureCost(1000000, 6.5, 5);
      assert.ok(Math.abs(result - 1370086.66) < 1, `Expected ~1370086.66, got ${result}`);
    });

    it('correctly calculates compounded future cost with decimal input', () => {
      // ₹10,00,000 at 0.065 for 5 years
      const result = calculateFutureCost(1000000, 0.065, 5);
      assert.ok(Math.abs(result - 1370086.66) < 1, `Expected ~1370086.66, got ${result}`);
    });

    it('returns todaysCost when years is 0', () => {
      assert.strictEqual(calculateFutureCost(8500000, 6.5, 0), 8500000);
    });

    it('returns todaysCost when inflation rate is 0', () => {
      assert.strictEqual(calculateFutureCost(8500000, 0, 5), 8500000);
    });

    it('handles zero or negative todaysCost safely', () => {
      assert.strictEqual(calculateFutureCost(0, 6.5, 5), 0);
      assert.strictEqual(calculateFutureCost(-500000, 6.5, 5), 0);
    });

    it('handles negative years safely', () => {
      assert.strictEqual(calculateFutureCost(1000000, 6.5, -3), 0);
    });

    it('alias calculateFutureValue functions identically', () => {
      assert.strictEqual(
        calculateFutureValue(5000000, 5.0, 3),
        calculateFutureCost(5000000, 5.0, 3)
      );
    });
  });

  // --------------------------------------------------------------------------
  // 2. calculateDownPayment
  // --------------------------------------------------------------------------
  describe('calculateDownPayment: Down Payment = Future Cost * DP Percentage', () => {
    it('calculates down payment correctly with percentage number (e.g. 20)', () => {
      // 20% of ₹10,00,000 = ₹2,00,000
      const dp = calculateDownPayment(1000000, 20);
      assert.strictEqual(dp, 200000);
    });

    it('calculates down payment correctly with decimal number (e.g. 0.20)', () => {
      const dp = calculateDownPayment(1000000, 0.20);
      assert.strictEqual(dp, 200000);
    });

    it('handles 0% down payment', () => {
      assert.strictEqual(calculateDownPayment(1000000, 0), 0);
    });

    it('handles 100% down payment', () => {
      assert.strictEqual(calculateDownPayment(1000000, 100), 1000000);
      assert.strictEqual(calculateDownPayment(1000000, 1.0), 1000000);
    });

    it('caps down payment at 100% if percentage exceeds 100%', () => {
      assert.strictEqual(calculateDownPayment(1000000, 120), 1000000);
    });

    it('handles zero or negative future cost safely', () => {
      assert.strictEqual(calculateDownPayment(0, 20), 0);
      assert.strictEqual(calculateDownPayment(-100000, 20), 0);
    });
  });

  // --------------------------------------------------------------------------
  // 3. calculateLoanPrincipal
  // --------------------------------------------------------------------------
  describe('calculateLoanPrincipal: Loan Principal = Future Cost - Down Payment', () => {
    it('calculates loan principal correctly', () => {
      // ₹10,00,000 - ₹2,00,000 = ₹8,00,000
      assert.strictEqual(calculateLoanPrincipal(1000000, 200000), 800000);
    });

    it('returns 0 when down payment equals or exceeds future cost', () => {
      assert.strictEqual(calculateLoanPrincipal(1000000, 1000000), 0);
      assert.strictEqual(calculateLoanPrincipal(1000000, 1500000), 0);
    });

    it('returns entire future cost when down payment is zero or negative', () => {
      assert.strictEqual(calculateLoanPrincipal(1000000, 0), 1000000);
      assert.strictEqual(calculateLoanPrincipal(1000000, -50000), 1000000);
    });

    it('handles zero or negative future cost safely', () => {
      assert.strictEqual(calculateLoanPrincipal(0, 50000), 0);
      assert.strictEqual(calculateLoanPrincipal(-500000, 50000), 0);
    });
  });

  // --------------------------------------------------------------------------
  // 4. calculateEMI
  // --------------------------------------------------------------------------
  describe('calculateEMI: Standard reducing-balance loan formula', () => {
    it('calculates standard home loan EMI accurately', () => {
      // Principal: ₹68,00,000, Interest: 8.5% p.a., Tenure: 20 years (240 months)
      // Standard EMI ≈ ₹59,011.96
      const emi = calculateEMI(6800000, 8.5, 20);
      assert.ok(Math.abs(emi - 59011.96) < 1, `Expected ~59011.96, got ${emi}`);
    });

    it('calculates standard car loan EMI accurately', () => {
      // Principal: ₹12,00,000, Interest: 9.0% p.a., Tenure: 5 years (60 months)
      // Standard EMI ≈ ₹24,910.04
      const emi = calculateEMI(1200000, 9.0, 5);
      assert.ok(Math.abs(emi - 24910.04) < 1, `Expected ~24910.04, got ${emi}`);
    });

    it('safely handles zero interest (linear principal / months)', () => {
      // ₹1,20,000 principal at 0% for 1 year (12 months) -> exactly ₹10,000 / mo
      const emi = calculateEMI(120000, 0, 1);
      assert.strictEqual(emi, 10000);
    });

    it('safely handles zero duration (tenureYears = 0)', () => {
      // Must not throw Division by Zero, Infinity or NaN
      const emi = calculateEMI(1000000, 8.5, 0);
      assert.strictEqual(emi, 0);
    });

    it('safely handles zero duration AND zero interest', () => {
      const emi = calculateEMI(1000000, 0, 0);
      assert.strictEqual(emi, 0);
    });

    it('safely handles zero or negative principal', () => {
      assert.strictEqual(calculateEMI(0, 8.5, 20), 0);
      assert.strictEqual(calculateEMI(-500000, 8.5, 20), 0);
    });

    it('supports custom tenureMonths option', () => {
      // Principal ₹12,00,000 over 36 months at 9%
      const emi = calculateEMI(1200000, 9.0, 0, { tenureMonths: 36 });
      assert.ok(emi > 0);
      const expected = calculateEMI(1200000, 9.0, 3);
      assert.ok(Math.abs(emi - expected) < 0.01);
    });
  });

  // --------------------------------------------------------------------------
  // 5. calculateRequiredIncome (40% FOIR Planning Guideline)
  // --------------------------------------------------------------------------
  describe('calculateRequiredIncome: EMI / 0.40 planning guideline', () => {
    it('calculates required income with default 40% FOIR limit', () => {
      // EMI = ₹40,000 -> Required Income = 40000 / 0.40 = ₹1,00,000
      const income = calculateRequiredIncome(40000);
      assert.strictEqual(income, 100000);
    });

    it('supports custom FOIR guideline thresholds (e.g. 0.35 or 0.50)', () => {
      assert.strictEqual(calculateRequiredIncome(35000, 0.35), 100000);
      assert.strictEqual(calculateRequiredIncome(50000, 50), 100000);
    });

    it('safely handles zero or negative EMI', () => {
      assert.strictEqual(calculateRequiredIncome(0), 0);
      assert.strictEqual(calculateRequiredIncome(-1000), 0);
    });

    it('safely handles invalid FOIR threshold', () => {
      assert.strictEqual(calculateRequiredIncome(40000, 0), 0);
      assert.strictEqual(calculateRequiredIncome(40000, -0.4), 0);
    });

    it('alias calculateRecommendedIncome matches calculateRequiredIncome', () => {
      assert.strictEqual(
        calculateRecommendedIncome(50000),
        calculateRequiredIncome(50000)
      );
    });
  });

  // --------------------------------------------------------------------------
  // 6. calculateMonthlySIP
  // --------------------------------------------------------------------------
  describe('calculateMonthlySIP: Annuity due monthly investment for down payment', () => {
    it('calculates monthly SIP target with explicitly stated assumed return (8.0% default)', () => {
      // Target: ₹17,00,000 in 5 years at 8.0% p.a.
      // Monthly SIP ≈ ₹22,983.29
      const sip = calculateMonthlySIP(1700000, 5, DEFAULT_ASSUMED_SIP_ANNUAL_RETURN);
      assert.ok(Math.abs(sip - 22983.29) < 2, `Expected ~22983.29, got ${sip}`);
    });

    it('safely handles zero returns (linear monthly savings)', () => {
      // Target: ₹1,20,000 in 1 year (12 months) at 0% return -> exactly ₹10,000 / mo
      const sip = calculateMonthlySIP(120000, 1, 0);
      assert.strictEqual(sip, 10000);
    });

    it('safely handles zero years (years = 0)', () => {
      // Must not divide by zero or return Infinity/NaN
      const sip = calculateMonthlySIP(1000000, 0, 8.0);
      assert.strictEqual(sip, 0);
    });

    it('safely handles zero returns AND zero years', () => {
      const sip = calculateMonthlySIP(1000000, 0, 0);
      assert.strictEqual(sip, 0);
    });

    it('safely handles zero or negative corpus', () => {
      assert.strictEqual(calculateMonthlySIP(0, 5, 8.0), 0);
      assert.strictEqual(calculateMonthlySIP(-50000, 5, 8.0), 0);
    });

    it('supports end-of-month timing (ordinary annuity)', () => {
      const sipDue = calculateMonthlySIP(1000000, 5, 8.0, { timing: 'beginning' });
      const sipOrdinary = calculateMonthlySIP(1000000, 5, 8.0, { timing: 'end' });
      // In ordinary annuity, money earns 1 month less interest, so required monthly payment is slightly higher
      assert.ok(sipOrdinary > sipDue);
    });
  });

  // --------------------------------------------------------------------------
  // 7. Inflation Scenarios for Flats and Cars
  // --------------------------------------------------------------------------
  describe('Inflation Scenarios: Low, Medium, High for Flats and Cars', () => {
    it('provides distinct low (4.5%), medium (6.5%), and high (8.5%) rates for Flats', () => {
      const scenarios = getInflationScenarios('Flat');
      assert.strictEqual(scenarios.low.percent, 4.5);
      assert.strictEqual(scenarios.medium.percent, 6.5);
      assert.strictEqual(scenarios.high.percent, 8.5);
    });

    it('provides distinct low (3.5%), medium (5.0%), and high (7.0%) rates for Cars', () => {
      const scenarios = getInflationScenarios('Car');
      assert.strictEqual(scenarios.low.percent, 3.5);
      assert.strictEqual(scenarios.medium.percent, 5.0);
      assert.strictEqual(scenarios.high.percent, 7.0);
    });

    it('handles case-insensitive and variant asset type keys', () => {
      assert.strictEqual(getInflationScenarios('flat').medium.percent, 6.5);
      assert.strictEqual(getInflationScenarios('CAR').medium.percent, 5.0);
      assert.strictEqual(getInflationScenarios('car').low.percent, 3.5);
    });

    it('evaluates full scenario set with calculateScenarios for Flat', () => {
      const evaluated = calculateScenarios({
        assetType: 'Flat',
        todaysCost: 8500000,
        years: 5,
        downPaymentPercentage: 20,
        interestRate: 8.5,
        tenureYears: 20,
      });

      assert.strictEqual(evaluated.length, 3);
      const [low, med, high] = evaluated;

      assert.strictEqual(low.key, 'low');
      assert.strictEqual(med.key, 'medium');
      assert.strictEqual(high.key, 'high');

      // High inflation leads to higher future price than medium, which is higher than low
      assert.ok(high.futurePrice > med.futurePrice);
      assert.ok(med.futurePrice > low.futurePrice);

      // Higher future price translates to higher down payment, loan amount, and EMI
      assert.ok(high.downPayment > med.downPayment);
      assert.ok(high.emi > med.emi);
      assert.ok(high.requiredIncome > med.requiredIncome);
      assert.ok(high.monthlySIP > med.monthlySIP);
    });

    it('evaluates full scenario set with calculateScenarios for Car', () => {
      const evaluated = calculateScenarios({
        assetType: 'Car',
        todaysCost: 1600000,
        years: 3,
        downPaymentPercentage: 25,
        interestRate: 9.0,
        tenureYears: 5,
      });

      assert.strictEqual(evaluated.length, 3);
      assert.strictEqual(evaluated[0].inflationRate, 3.5);
      assert.strictEqual(evaluated[1].inflationRate, 5.0);
      assert.strictEqual(evaluated[2].inflationRate, 7.0);
      assert.ok(evaluated[2].futurePrice > evaluated[0].futurePrice);
    });
  });

  // --------------------------------------------------------------------------
  // 8. formatINR using Intl.NumberFormat('en-IN')
  // --------------------------------------------------------------------------
  describe('formatINR: Indian Rupee formatting with Intl.NumberFormat(en-IN)', () => {
    it('formats Lakhs and Crores with Indian grouping commas', () => {
      const formattedLakh = formatINR(8500000);
      // In Indian numbering, 85 Lakhs is formatted as ₹85,00,000
      assert.ok(formattedLakh.includes('85,00,000'));
      assert.ok(formattedLakh.includes('₹'));

      const formattedCrore = formatINR(12500000);
      assert.ok(formattedCrore.includes('1,25,00,000'));
    });

    it('handles zero, null, undefined, and NaN gracefully', () => {
      assert.strictEqual(formatINR(0), '₹0');
      assert.strictEqual(formatINR(null), '₹0');
      assert.strictEqual(formatINR(undefined), '₹0');
      assert.strictEqual(formatINR(NaN), '₹0');
    });

    it('supports optional decimal fraction configuration', () => {
      const formatted = formatINR(10500.5, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      assert.ok(formatted.includes('10,500.50') || formatted.includes('10,501'));
    });
  });

  // --------------------------------------------------------------------------
  // 9. Input Validation
  // --------------------------------------------------------------------------
  describe('validateFinanceInputs', () => {
    it('returns isValid: true for standard valid planning payload', () => {
      const validation = validateFinanceInputs({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        currentMonthlyIncome: 150000,
      });
      assert.strictEqual(validation.isValid, true);
      assert.strictEqual(Object.keys(validation.errors).length, 0);
    });

    it('flags invalid price <= 0 or out of bounds', () => {
      const res1 = validateFinanceInputs({ todayPrice: 0, years: 5, downPaymentPercent: 20, interestRate: 8.5, tenureYears: 20 });
      assert.strictEqual(res1.isValid, false);
      assert.ok(res1.errors.todayPrice);

      const res2 = validateFinanceInputs({ todayPrice: 50000, years: 5, downPaymentPercent: 20, interestRate: 8.5, tenureYears: 20 });
      assert.strictEqual(res2.isValid, false);
      assert.ok(res2.errors.todayPrice);
    });

    it('flags invalid years and tenure limits', () => {
      const res = validateFinanceInputs({
        assetType: 'Car',
        todayPrice: 1500000,
        years: 0,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 15, // max 7 for car
      });
      assert.strictEqual(res.isValid, false);
      assert.ok(res.errors.years);
      assert.ok(res.errors.tenureYears);
    });
  });

  // --------------------------------------------------------------------------
  // 10. End-to-End computePlanResults Integration & Transparency
  // --------------------------------------------------------------------------
  describe('computePlanResults: Complete planning engine integration', () => {
    it('computes full cohesive plan results for a 5-year Flat purchase', () => {
      const plan = computePlanResults({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        currentMonthlyIncome: 175000,
      });

      assert.ok(plan.futurePrice > plan.todayPrice);
      assert.strictEqual(plan.downPayment, plan.futurePrice * 0.20);
      assert.strictEqual(plan.loanAmount, plan.futurePrice - plan.downPayment);
      assert.ok(plan.emi > 0);
      assert.strictEqual(plan.recommendedIncome, plan.emi / RECOMMENDED_FOIR_LIMIT);
      assert.ok(plan.monthlySavingsTarget > 0);

      // Affordability analysis is attached
      assert.ok(plan.affordability);
      assert.ok(plan.affordability.status);
      assert.ok(plan.affordability.emiRatio > 0);

      // Assumptions & metadata distinguishing estimates from observed data
      assert.strictEqual(plan.assumptions.isPlanningGuideline, true);
      assert.strictEqual(plan.assumptions.assumedSipAnnualReturn, DEFAULT_ASSUMED_SIP_ANNUAL_RETURN);
      assert.ok(plan.assumptions.dataSourceMetadata.observed.foirGuideline);
      assert.ok(plan.assumptions.dataSourceMetadata.estimates.flatInflation);
    });
  });
});

describe('Housing refinement edge cases', () => {
  it('accepts a bounded negative appreciation assumption and rejects invalid values', () => {
    const valid = validateFinanceInputs({ todayPrice: 5_000_000, years: 5, downPaymentPercent: 20, interestRate: 8, tenureYears: 20, customInflationRate: -5 });
    const invalid = validateFinanceInputs({ todayPrice: 5_000_000, years: 5, downPaymentPercent: 20, interestRate: 8, tenureYears: 20, customInflationRate: -11 });
    assert.equal(valid.isValid, true);
    assert.equal(invalid.isValid, false);
  });

  it('keeps zero appreciation and zero salary growth finite', () => {
    const result = computePlanResults({ assetType: 'Flat', todayPrice: 5_000_000, years: 5, downPaymentPercent: 20, interestRate: 0, tenureYears: 20, currentMonthlyIncome: 100_000, customInflationRate: 0, salaryGrowthRate: 0 });
    assert.equal(result.futurePrice, 5_000_000);
    assert.equal(result.affordability.projectedMonthlyIncome, 100_000);
    assert.ok(Number.isFinite(result.emi));
  });
});
