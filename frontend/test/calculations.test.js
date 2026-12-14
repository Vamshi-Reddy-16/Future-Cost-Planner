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
  calculateScenarios,
  computePlanResults,
  generateGrowthTrajectory,
  validateFinanceInputs,
  formatINR,
  formatCompactINR,
  formatToIndianWords,
  formatPercent,
  formatYears,
} from '../src/utils/calculations.js';

describe('Part 2 - calculations.js & Indian Formatting / Salary Growth Tests', () => {
  describe('calculations.js re-exports core math functions', () => {
    it('computes future cost, down payment, loan principal, EMI, and SIP end-to-end', () => {
      const futureCost = calculateFutureCost(5000000, 6.5, 4);
      const downPayment = calculateDownPayment(futureCost, 20);
      const principal = calculateLoanPrincipal(futureCost, downPayment);
      const emi = calculateEMI(principal, 8.5, 20);
      const reqIncome = calculateRequiredIncome(emi);
      const sip = calculateMonthlySIP(downPayment, 4);

      assert.ok(futureCost > 5000000);
      assert.ok(Math.abs(downPayment - futureCost * 0.2) < 0.01);
      assert.ok(Math.abs(principal - futureCost * 0.8) < 0.01);
      assert.ok(emi > 0);
      assert.ok(Math.abs(reqIncome - emi / 0.4) < 0.01);
      assert.ok(sip > 0);
    });
  });

  describe('Indian currency formatting and words conversion', () => {
    it('formatINR preserves decimals when fraction digits > 0 and handles invalid inputs', () => {
      assert.strictEqual(formatINR(10500.5, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), '₹10,500.50');
      assert.strictEqual(formatINR(-0.1), '₹0');
      assert.strictEqual(formatINR(Infinity), '₹0');
      assert.strictEqual(formatINR(''), '₹0');
    });

    it('formatCompactINR formats Thousands, Lakhs, and Crores accurately', () => {
      assert.strictEqual(formatCompactINR(45000), '₹45.0 K');
      assert.strictEqual(formatCompactINR(1250000), '₹12.5 L');
      assert.strictEqual(formatCompactINR(14000000), '₹1.40 Cr');
      assert.strictEqual(formatCompactINR(-500000), '-₹5.00 L');
      assert.strictEqual(formatCompactINR(Infinity), '₹0');
    });

    it('formatToIndianWords converts INR amounts to readable Indian words', () => {
      assert.strictEqual(formatToIndianWords(8500000), '₹85 Lakhs');
      assert.strictEqual(formatToIndianWords(100000), '₹1 Lakh');
      assert.strictEqual(formatToIndianWords(12000000), '₹1.20 Crore');
      assert.strictEqual(formatToIndianWords(25000000), '₹2.50 Crores');
      assert.strictEqual(formatToIndianWords(50000), '₹50 Thousand');
      assert.strictEqual(formatToIndianWords(0), '');
      assert.strictEqual(formatToIndianWords(-100), '');
      assert.strictEqual(formatToIndianWords(Infinity), '');
    });

    it('formatPercent and formatYears format labels cleanly', () => {
      assert.strictEqual(formatPercent(7.5), '7.5%');
      assert.strictEqual(formatPercent(Infinity), '0%');
      assert.strictEqual(formatYears(1), '1 Year');
      assert.strictEqual(formatYears(5), '5 Years');
      assert.strictEqual(formatYears(-2), '0 Years');
    });
  });

  describe('calculateProjectedSalary', () => {
    it('compounds monthly salary accurately with percentage mode', () => {
      // 1,00,000 * (1.075)^5 ≈ 143,562.93
      const projected = calculateProjectedSalary(100000, 7.5, 5, { isPercentage: true });
      assert.ok(Math.abs(projected - 143562.93) < 0.5, `Got ${projected}`);
    });

    it('treats 1 as 1% (not 100%) when isPercentage is true', () => {
      const projected = calculateProjectedSalary(100000, 1, 2, { isPercentage: true });
      // 100000 * 1.01^2 = 102010
      assert.ok(Math.abs(projected - 102010) < 0.01, `Got ${projected}`);
    });

    it('returns current income when growth rate is 0 or years is 0', () => {
      assert.strictEqual(calculateProjectedSalary(120000, 0, 5, { isPercentage: true }), 120000);
      assert.strictEqual(calculateProjectedSalary(120000, 7.5, 0, { isPercentage: true }), 120000);
    });

    it('returns 0 for non-positive income or negative years', () => {
      assert.strictEqual(calculateProjectedSalary(0, 7.5, 5, { isPercentage: true }), 0);
      assert.strictEqual(calculateProjectedSalary(-50000, 7.5, 5, { isPercentage: true }), 0);
      assert.strictEqual(calculateProjectedSalary(100000, 7.5, -1, { isPercentage: true }), 0);
    });
  });

  describe('generateGrowthTrajectory with salary growth assumptions', () => {
    it('generates year-by-year asset price and salary series using custom salaryHikeRate', () => {
      const data = generateGrowthTrajectory({
        todayPrice: 5000000,
        years: 3,
        inflationRate: 6.5,
        downPaymentPercent: 20,
        currentMonthlyIncome: 100000,
        salaryHikeRate: 10,
        salaryHikeIsPercent: true,
      });

      assert.strictEqual(data.length, 4);
      assert.strictEqual(data[0].yearLabel, 'Today');
      assert.strictEqual(data[0].assetPrice, 5000000);
      assert.strictEqual(data[0].downPaymentTarget, 1000000);
      assert.strictEqual(data[0].monthlyIncome, 100000);
      assert.strictEqual(data[0].annualIncome, 1200000);

      assert.strictEqual(data[3].yearLabel, 'Year 3');
      // 100000 * 1.1^3 = 133100
      assert.strictEqual(data[3].monthlyIncome, 133100);
      assert.strictEqual(data[3].annualIncome, 133100 * 12);
    });

    it('handles 1% and 0% salary growth accurately when salaryHikeIsPercent is true', () => {
      const data1Pct = generateGrowthTrajectory({
        todayPrice: 1000000,
        years: 2,
        inflationRate: 5,
        downPaymentPercent: 20,
        currentMonthlyIncome: 100000,
        salaryHikeRate: 1,
        salaryHikeIsPercent: true,
      });
      assert.strictEqual(data1Pct[2].monthlyIncome, 102010);

      const data0Pct = generateGrowthTrajectory({
        todayPrice: 1000000,
        years: 2,
        inflationRate: 5,
        downPaymentPercent: 20,
        currentMonthlyIncome: 100000,
        salaryHikeRate: 0,
        salaryHikeIsPercent: true,
      });
      assert.strictEqual(data0Pct[2].monthlyIncome, 100000);
    });

    it('sets income fields to null when currentMonthlyIncome is omitted', () => {
      const data = generateGrowthTrajectory({
        todayPrice: 1000000,
        years: 2,
        inflationRate: 5,
        downPaymentPercent: 20,
      });
      assert.strictEqual(data[0].monthlyIncome, null);
      assert.strictEqual(data[0].annualIncome, null);
    });
  });

  describe('computePlanResults & validateFinanceInputs edge cases', () => {
    it('attaches projected income affordability metrics using salaryGrowthRate', () => {
      const plan = computePlanResults({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        currentMonthlyIncome: 150000,
        salaryGrowthRate: 10,
      });

      assert.strictEqual(plan.assumptions.assumedSalaryGrowthRate, 10);
      assert.ok(plan.affordability.projectedMonthlyIncome > 150000);
      assert.strictEqual(typeof plan.affordability.closesIncomeGap, 'boolean');
    });

    it('validates salaryGrowthRate, currentMonthlyIncome upper bounds, and case-insensitive car tenure', () => {
      const bad = validateFinanceInputs({
        assetType: 'car',
        todayPrice: 1500000,
        years: 3,
        downPaymentPercent: 20,
        interestRate: 9,
        tenureYears: 10, // > 7 max for Car
        currentMonthlyIncome: 200000000, // > 10 Cr/mo max
        salaryGrowthRate: 30, // > 25% max
      });

      assert.strictEqual(bad.isValid, false);
      assert.ok(bad.errors.tenureYears);
      assert.ok(bad.errors.currentMonthlyIncome);
      assert.ok(bad.errors.salaryGrowthRate);

      const zeroHikeValid = validateFinanceInputs({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        salaryGrowthRate: 0,
      });
      assert.strictEqual(zeroHikeValid.isValid, true);
    });

    it('calculateScenarios produces Conservative, Base Case, and Aggressive scenarios', () => {
      const scenarios = calculateScenarios({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
      });

      assert.deepStrictEqual(
        scenarios.map((s) => s.name),
        ['Conservative', 'Base Case', 'Aggressive']
      );
      assert.ok(scenarios[0].futurePrice < scenarios[1].futurePrice);
      assert.ok(scenarios[1].futurePrice < scenarios[2].futurePrice);
    });
  });
});
