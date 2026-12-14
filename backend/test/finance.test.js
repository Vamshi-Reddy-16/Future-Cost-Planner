import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateFutureCost,
  calculateDownPayment,
  calculateLoanPrincipal,
  calculateEMI,
  calculateRequiredIncome,
  calculateMonthlySIP,
  calculateProjectedSalary,
  getInflationScenarios,
  calculateScenarios,
  validateFinanceInputs,
  computePlanResults,
  generateGrowthTrajectory,
  DEFAULT_ASSUMED_SIP_ANNUAL_RETURN,
  RECOMMENDED_FOIR_LIMIT,
} from '../services/finance.js';

describe('Part 3 - Backend Financial Calculation Service (services/finance.js)', () => {
  describe('calculateFutureCost', () => {
    it('correctly calculates compounded future cost', () => {
      const result = calculateFutureCost(1000000, 6.5, 5);
      assert.ok(Math.abs(result - 1370086.66) < 1);
    });

    it('returns todayPrice when years = 0 or inflation = 0', () => {
      assert.strictEqual(calculateFutureCost(8500000, 6.5, 0), 8500000);
      assert.strictEqual(calculateFutureCost(8500000, 0, 5), 8500000);
    });
  });

  describe('calculateDownPayment & calculateLoanPrincipal', () => {
    it('calculates down payment and loan principal accurately', () => {
      const dp = calculateDownPayment(1000000, 20);
      assert.strictEqual(dp, 200000);
      const principal = calculateLoanPrincipal(1000000, dp);
      assert.strictEqual(principal, 800000);
    });
  });

  describe('calculateEMI: Zero Interest & Zero Duration Safety', () => {
    it('calculates standard reducing balance EMI', () => {
      const emi = calculateEMI(6800000, 8.5, 20);
      assert.ok(Math.abs(emi - 59011.96) < 1);
    });

    it('handles zero interest safely (linear division)', () => {
      const emi = calculateEMI(120000, 0, 1);
      assert.strictEqual(emi, 10000);
    });

    it('handles zero duration safely (returns 0 without error)', () => {
      assert.strictEqual(calculateEMI(1000000, 8.5, 0), 0);
      assert.strictEqual(calculateEMI(1000000, 0, 0), 0);
    });
  });

  describe('calculateRequiredIncome: 40% FOIR Planning Guideline', () => {
    it('calculates required income with 40% FOIR', () => {
      assert.strictEqual(calculateRequiredIncome(40000), 100000);
    });
  });

  describe('calculateMonthlySIP: Zero Returns & Zero Years Safety', () => {
    it('calculates monthly SIP with 8% default return', () => {
      const sip = calculateMonthlySIP(1700000, 5, DEFAULT_ASSUMED_SIP_ANNUAL_RETURN);
      assert.ok(Math.abs(sip - 22983.29) < 2);
    });

    it('handles zero returns safely (linear division)', () => {
      assert.strictEqual(calculateMonthlySIP(120000, 1, 0), 10000);
    });

    it('handles zero years safely (returns 0 without error)', () => {
      assert.strictEqual(calculateMonthlySIP(1000000, 0, 8.0), 0);
      assert.strictEqual(calculateMonthlySIP(1000000, 0, 0), 0);
    });
  });

  describe('Inflation Scenarios for Flat and Car', () => {
    it('returns 4.5%, 6.5%, 8.5% for Flat', () => {
      const s = getInflationScenarios('Flat');
      assert.strictEqual(s.low.percent, 4.5);
      assert.strictEqual(s.medium.percent, 6.5);
      assert.strictEqual(s.high.percent, 8.5);
    });

    it('returns 3.5%, 5.0%, 7.0% for Car', () => {
      const s = getInflationScenarios('Car');
      assert.strictEqual(s.low.percent, 3.5);
      assert.strictEqual(s.medium.percent, 5.0);
      assert.strictEqual(s.high.percent, 7.0);
    });
  });

  describe('Salary Progression & Custom salaryGrowthRate', () => {
    it('calculateProjectedSalary compounds accurately for 0%, 1%, and 10%', () => {
      assert.strictEqual(calculateProjectedSalary(100000, 0, 5, { isPercentage: true }), 100000);
      assert.ok(Math.abs(calculateProjectedSalary(100000, 1, 2, { isPercentage: true }) - 102010) < 0.01);
      assert.ok(Math.abs(calculateProjectedSalary(100000, 10, 3, { isPercentage: true }) - 133100) < 0.01);
    });

    it('computePlanResults and generateGrowthTrajectory honor custom salaryGrowthRate', () => {
      const plan = computePlanResults({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 3,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        currentMonthlyIncome: 100000,
        salaryGrowthRate: 10,
      });
      assert.strictEqual(plan.assumptions.assumedSalaryGrowthRate, 10);
      assert.ok(Math.abs(plan.affordability.projectedMonthlyIncome - 133100) < 0.5);

      const chart = generateGrowthTrajectory({
        todayPrice: 8500000,
        years: 3,
        inflationRate: 6.5,
        downPaymentPercent: 20,
        currentMonthlyIncome: 100000,
        salaryHikeRate: 10,
        salaryHikeIsPercent: true,
      });
      assert.strictEqual(chart[3].monthlyIncome, 133100);
    });

    it('validateFinanceInputs rejects invalid salaryGrowthRate and oversized income', () => {
      const res = validateFinanceInputs({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        currentMonthlyIncome: 200000000,
        salaryGrowthRate: -1,
      });
      assert.strictEqual(res.isValid, false);
      assert.ok(res.errors.currentMonthlyIncome);
      assert.ok(res.errors.salaryGrowthRate);
    });
  });
});
