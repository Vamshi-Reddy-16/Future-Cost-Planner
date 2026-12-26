import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../app.js';

describe('Part 3 - Backend API Server & Financial Calculation Endpoints', () => {
  let server;
  let baseUrl;

  before(async () => {
    // Bind to random free port for isolated testing
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  // ==========================================================================
  // 1. GET /api/health
  // ==========================================================================
  describe('GET /api/health', () => {
    it('returns 200 OK with status and service metadata', async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.strictEqual(res.status, 200);

      const data = await res.json();
      assert.strictEqual(data.status, 'ok');
      assert.strictEqual(data.service, 'future-cost-planner-api');
      assert.ok(typeof data.uptime === 'number');
      assert.ok(data.timestamp);
      assert.strictEqual(data.capabilities.deterministicCalculations, true);
      // pythonForecasting is 'online' when ML service is running, 'fallback_active' when offline
      assert.ok(
        data.capabilities.pythonForecasting === 'online' ||
        data.capabilities.pythonForecasting === 'fallback_active',
        `Expected pythonForecasting to be 'online' or 'fallback_active', got: ${data.capabilities.pythonForecasting}`
      );
    });
  });

  // ==========================================================================
  // 2. POST /api/plan/calculate - Happy Paths
  // ==========================================================================
  describe('POST /api/plan/calculate - Valid Planning Payloads', () => {
    it('computes complete plan for Residential Flat', async () => {
      const payload = {
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        currentMonthlyIncome: 175000,
      };

      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();

      assert.strictEqual(body.success, true);
      assert.ok(body.data);

      const { plan, scenarios, chartData } = body.data;

      // Validate core plan results
      assert.strictEqual(plan.assetType, 'Flat');
      assert.strictEqual(plan.todayPrice, 8500000);
      assert.strictEqual(plan.years, 5);
      assert.ok(plan.futurePrice > plan.todayPrice);
      assert.strictEqual(plan.downPayment, plan.futurePrice * 0.20);
      assert.strictEqual(plan.loanAmount, plan.futurePrice - plan.downPayment);
      assert.ok(plan.emi > 0);
      assert.strictEqual(plan.recommendedIncome, plan.emi / 0.40);
      assert.ok(plan.monthlySavingsTarget > 0);

      // Validate Affordability
      assert.ok(plan.affordability);
      assert.strictEqual(plan.currentMonthlyIncome, 175000);
      assert.ok(plan.affordability.emiRatio > 0);

      // Validate Python Forecasting metadata — status varies by whether ML service is running
      assert.ok(
        plan.pythonForecasting.status === 'online' ||
        plan.pythonForecasting.status.includes('fallback_active'),
        `Unexpected pythonForecasting.status: ${plan.pythonForecasting.status}`
      );
      // isFallbackActive is true when ML is offline, false when ML is online
      assert.strictEqual(typeof plan.pythonForecasting.isFallbackActive, 'boolean');

      // Validate Scenarios
      assert.strictEqual(scenarios.length, 3);
      const [low, med, high] = scenarios;
      assert.strictEqual(low.inflationRate, 4.5);
      assert.strictEqual(med.inflationRate, 6.5);
      assert.strictEqual(high.inflationRate, 8.5);
      assert.ok(high.futurePrice > low.futurePrice);

      // Validate Trajectory Chart Data
      assert.ok(Array.isArray(chartData));
      assert.strictEqual(chartData.length, 6); // Year 0 to Year 5
      assert.strictEqual(chartData[0].yearLabel, 'Today');
      assert.strictEqual(chartData[5].yearLabel, 'Year 5');
    });

    it('computes complete plan for Automobile / Car', async () => {
      const payload = {
        assetType: 'Car',
        todayPrice: 1600000,
        years: 3,
        downPaymentPercent: 25,
        interestRate: 9.0,
        tenureYears: 5,
        currentMonthlyIncome: 120000,
      };

      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);

      const { plan, scenarios } = body.data;
      assert.strictEqual(plan.assetType, 'Car');
      assert.strictEqual(scenarios[0].inflationRate, 3.5);
      assert.strictEqual(scenarios[1].inflationRate, 5.0);
      assert.strictEqual(scenarios[2].inflationRate, 7.0);
    });

    it('handles plan calculation without optional monthly income', async () => {
      const payload = {
        assetType: 'Flat',
        todayPrice: 5000000,
        years: 4,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 15,
      };

      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.plan.affordability, null);
    });

    it('uses custom salaryGrowthRate consistently in chartData and affordability (including 1% and 0%)', async () => {
      // Case A: Custom 12% salary growth
      const res12 = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'Flat',
          todayPrice: 8500000,
          years: 3,
          downPaymentPercent: 20,
          interestRate: 8.5,
          tenureYears: 20,
          currentMonthlyIncome: 100000,
          salaryGrowthRate: 12,
        }),
      });
      assert.strictEqual(res12.status, 200);
      const body12 = await res12.json();
      assert.strictEqual(body12.data.plan.assumptions.assumedSalaryGrowthRate, 12);
      // Year 3: 100000 * (1.12)^3 = 140492.8 -> rounded 140493
      assert.strictEqual(body12.data.chartData[3].monthlyIncome, 140493);
      assert.strictEqual(body12.data.chartData[3].annualIncome, 140493 * 12);
      assert.ok(
        Math.abs(body12.data.plan.affordability.projectedMonthlyIncome - 140492.8) < 1
      );

      // Case B: 1% salary growth (must NOT be misread as 100%)
      const res1 = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'Flat',
          todayPrice: 8500000,
          years: 2,
          downPaymentPercent: 20,
          interestRate: 8.5,
          tenureYears: 20,
          currentMonthlyIncome: 100000,
          salaryGrowthRate: 1,
        }),
      });
      assert.strictEqual(res1.status, 200);
      const body1 = await res1.json();
      assert.strictEqual(body1.data.plan.assumptions.assumedSalaryGrowthRate, 1);
      // Year 2: 100000 * (1.01)^2 = 102010
      assert.strictEqual(body1.data.chartData[2].monthlyIncome, 102010);
      assert.ok(
        Math.abs(body1.data.plan.affordability.projectedMonthlyIncome - 102010) < 0.5
      );

      // Case C: 0% salary growth (must NOT silently fall back to 7.5%)
      const res0 = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'Flat',
          todayPrice: 8500000,
          years: 4,
          downPaymentPercent: 20,
          interestRate: 8.5,
          tenureYears: 20,
          currentMonthlyIncome: 100000,
          salaryGrowthRate: 0,
        }),
      });
      assert.strictEqual(res0.status, 200);
      const body0 = await res0.json();
      assert.strictEqual(body0.data.plan.assumptions.assumedSalaryGrowthRate, 0);
      assert.strictEqual(body0.data.chartData[4].monthlyIncome, 100000);
      assert.strictEqual(body0.data.plan.affordability.projectedMonthlyIncome, 100000);
    });
  });

  // ==========================================================================
  // 3. POST /api/plan/calculate - Validation Errors (400 Bad Request)
  // ==========================================================================
  describe('POST /api/plan/calculate - Input Validation & HTTP 400 Errors', () => {
    it('returns 400 when body is empty or non-object', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([]),
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error, 'Invalid Request Body');
    });

    it('returns 400 when todayPrice is missing or <= 0', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'Flat',
          todayPrice: 0,
          years: 5,
          downPaymentPercent: 20,
          interestRate: 8.5,
          tenureYears: 20,
        }),
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error, 'Validation Error');
      assert.ok(data.errors.todayPrice);
    });

    it('returns 400 when todayPrice is below 1 Lakh', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          todayPrice: 50000,
          years: 5,
          downPaymentPercent: 20,
          interestRate: 8.5,
          tenureYears: 20,
        }),
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.ok(data.errors.todayPrice.includes('Minimum planning price'));
    });

    it('returns 400 when years is out of range (> 25 or < 1)', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          todayPrice: 8500000,
          years: 30,
          downPaymentPercent: 20,
          interestRate: 8.5,
          tenureYears: 20,
        }),
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.ok(data.errors.years);
    });

    it('returns 400 when car tenure exceeds max 7 years', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'Car',
          todayPrice: 1500000,
          years: 3,
          downPaymentPercent: 20,
          interestRate: 9.0,
          tenureYears: 10,
        }),
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.ok(data.errors.tenureYears.includes('7 years'));
    });

    it('returns 400 when interestRate is invalid', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          todayPrice: 8500000,
          years: 5,
          downPaymentPercent: 20,
          interestRate: 35, // > 25%
          tenureYears: 20,
        }),
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.ok(data.errors.interestRate);
    });

    it('returns 400 when downPaymentPercent is below 5%', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          todayPrice: 8500000,
          years: 5,
          downPaymentPercent: 2,
          interestRate: 8.5,
          tenureYears: 20,
        }),
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.ok(data.errors.downPaymentPercent);
    });

    it('returns 400 when salaryGrowthRate or currentMonthlyIncome is out of range', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          todayPrice: 8500000,
          years: 5,
          downPaymentPercent: 20,
          interestRate: 8.5,
          tenureYears: 20,
          currentMonthlyIncome: -5000,
          salaryGrowthRate: 30,
        }),
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert.ok(data.errors.currentMonthlyIncome);
      assert.ok(data.errors.salaryGrowthRate);
    });
  });

  // ==========================================================================
  // 4. Fallback & 404 Routing
  // ==========================================================================
  describe('Routing & Error Handling', () => {
    it('returns 400 for malformed JSON payloads', async () => {
      const res = await fetch(`${baseUrl}/api/plan/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{ invalid-json',
      });
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error, 'Malformed JSON');
    });

    it('returns 404 for unknown endpoints', async () => {
      const res = await fetch(`${baseUrl}/api/non-existent-endpoint`);
      assert.strictEqual(res.status, 404);
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.error, 'Not Found');
    });

    it('returns 401 for known protected workspace endpoints without a session', async () => {
      const res = await fetch(`${baseUrl}/api/workspace/goal`);
      assert.strictEqual(res.status, 401);
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert.strictEqual(data.message, 'Authentication required.');
    });
  });
});
