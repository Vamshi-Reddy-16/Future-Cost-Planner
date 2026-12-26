import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePlan, checkApiHealth } from '../src/services/api.js';

const validInput = {
  assetType: 'Flat',
  todayPrice: 8500000,
  years: 5,
  downPaymentPercent: 20,
  interestRate: 8.5,
  tenureYears: 20,
  currentMonthlyIncome: 150000,
  salaryGrowthRate: 7.5,
};

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('Part 4C frontend API and fallback behavior', () => {
  it('returns local validation errors without making a network request', async () => {
    let called = false;
    globalThis.fetch = async () => { called = true; };
    const result = await calculatePlan({ ...validInput, years: 0 });
    assert.equal(result.success, false);
    assert.equal(result.source, 'local-validation');
    assert.equal(called, false);
  });

  it('uses the deterministic client fallback when Express is offline', async () => {
    globalThis.fetch = async () => { throw new Error('backend offline'); };
    const result = await calculatePlan(validInput);
    assert.equal(result.success, true);
    assert.equal(result.source, 'client-fallback');
    assert.equal(result.data.plan.todayPrice, validInput.todayPrice);
    assert.equal(result.data.scenarios.length, 3);
    assert.equal(result.data.chartData.length, validInput.years + 1);
  });

  it('uses the client fallback for malformed backend JSON shapes', async () => {
    globalThis.fetch = async () => new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    const result = await calculatePlan(validInput);
    assert.equal(result.success, true);
    assert.equal(result.source, 'client-fallback');
  });

  it('accepts a valid backend plan response and handles health failures', async () => {
    const backendData = {
      plan: { todayPrice: validInput.todayPrice, inflationRate: 6.5 },
      scenarios: [],
      chartData: [],
    };
    globalThis.fetch = async (url) => {
      if (url.endsWith('/api/health')) {
        return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
      }
      return new Response(JSON.stringify({ success: true, data: backendData }), { status: 200 });
    };
    const health = await checkApiHealth(100);
    assert.equal(health.isHealthy, true);
    const result = await calculatePlan(validInput);
    assert.equal(result.source, 'backend');
    assert.deepEqual(result.data, backendData);
  });
});


describe('Explicit policy denial and local rate provenance', () => {
  for (const status of [401, 403, 429]) {
    it(`does not return a successful local plan for HTTP ${status}`, async () => {
      globalThis.fetch = async () => new Response('Access denied', { status });
      const result = await calculatePlan(validInput);
      assert.equal(result.success, false);
      assert.equal(result.source, 'backend');
    });
  }
  it('labels a user-specified rate on disconnected local calculation', async () => {
    globalThis.fetch = async () => { throw new Error('offline'); };
    const result = await calculatePlan({ ...validInput, customInflationRate: 4.5 });
    assert.equal(result.data.plan.appreciationRateSource, 'user_defined');
    assert.equal(result.data.plan.inflationRate, 4.5);
  });
});
