import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../app.js';
import {
  fetchInflationForecast,
  fetchHistoricalSeries,
  checkMlServiceHealth,
  isValidHistoricalPayload,
} from '../services/forecasting.js';
import { calculatePlanData } from '../services/plan-calculation.js';

// This is the same verified historical fixture served by the network-based
// integration test below. Keeping it as one object lets the socket-free
// regression test exercise the production validator and integration branch.
const verifiedHistoricalFixture = {
  asset: 'flat',
  observation_count: 2,
  frequency_consistent: true,
  missing_values_handled: 'No imputation; observations retained as provided.',
  is_sample_mode: false,
  is_verified_official: true,
  is_real_data_backed: true,
  data_source: {
    agency: 'Reserve Bank of India (DBIE Database)',
    series_name: 'RBI All-India House Price Index (HPI)',
    base_year: '2010-11 = 100',
    frequency: 'Quarterly',
    date_range: '2024-Q3 to 2024-Q4',
    is_sample_mode: false,
    is_verified_official: true,
    is_real_data_backed: true,
    provenance: { verification_status: 'verified', is_verified_official: true },
  },
  observations: [
    { period: '2024-Q3', date: '2024-09-30', index: 335.8, qoq_change: 1.2, yoy_growth: 6.4 },
    { period: '2024-Q4', date: '2024-12-31', index: 340.2, qoq_change: 1.31, yoy_growth: 5.85 },
  ],
  limitations: ['Illustrative test limitation'],
};

const verifiedForecastFixture = {
  asset: 'flat',
  horizon_years: 1,
  mode: 'verified_data_backed',
  historical_observation_count: 56,
  is_verified_official: true,
  is_real_data_backed: true,
  forecast: {
    projected_annual_inflation_rate: 7.25,
    raw_projected_annual_inflation_rate: 7.25,
    planning_annual_inflation_rate: 7.25,
    planning_rate_constraints: { minimum_percent: 3, maximum_percent: 12, applied: false },
    cumulative_compounding_factor: 1.419,
    trajectory: [{
      year: 1,
      projected_annual_inflation: 7.25,
      raw_projected_annual_inflation: 7.25,
      cumulative_compounding_multiplier: 1.0725,
      raw_uncertainty_lower_bound_percent: 6.5,
      raw_uncertainty_upper_bound_percent: 8.0,
      uncertainty_lower_bound_percent: 6.5,
      uncertainty_upper_bound_percent: 8.0,
    }],
  },
  selected_model: { name: "Holt's Linear Trend Smoothing", type: 'time_series', mae: 3.1, rmse: 4.2, mape: 1.2 },
  baseline_model: { name: 'Historical CAGR Baseline', type: 'baseline', mae: 5.0, rmse: 6.1, mape: 2.1 },
  all_models_evaluated: [
    { name: 'Historical CAGR Baseline', type: 'baseline', mae: 5.0, rmse: 6.1, mape: 2.1 },
    { name: 'Historical Average Growth Baseline', type: 'baseline', mae: 5.2, rmse: 6.3, mape: 2.2 },
    { name: "Holt's Linear Trend Smoothing", type: 'time_series', mae: 3.1, rmse: 4.2, mape: 1.2 },
  ],
  evaluation: {
    validation_method: 'chronological_time_ordered_holdout',
    validation_folds: 1,
    validation_horizon_quarters: 1,
    training_window: '2011-Q1 to 2021-Q4',
    holdout_window: '2022-Q1 to 2024-Q4',
    test_mae: 3.1,
    test_rmse: 4.2,
    test_mape: 1.2,
  },
  uncertainty: { method: 'test', is_calibrated_confidence_interval: false },
  data_source: verifiedHistoricalFixture.data_source,
  limitations: ['Illustrative test limitation'],
};

describe('Part 4 - Express <-> Python ML Integration & Fallback Tests', () => {
  let mockMlServer;
  let expressServer;
  let originalMlUrl;
  let originalTimeout;

  beforeEach(() => {
    originalMlUrl = process.env.ML_SERVICE_URL;
    originalTimeout = process.env.ML_SERVICE_TIMEOUT_MS;
  });

  afterEach(async () => {
    if (originalMlUrl === undefined) delete process.env.ML_SERVICE_URL;
    else process.env.ML_SERVICE_URL = originalMlUrl;

    if (originalTimeout === undefined) delete process.env.ML_SERVICE_TIMEOUT_MS;
    else process.env.ML_SERVICE_TIMEOUT_MS = originalTimeout;

    if (mockMlServer) {
      await new Promise((resolve) => mockMlServer.close(resolve));
      mockMlServer = null;
    }
    if (expressServer) {
      await new Promise((resolve) => expressServer.close(resolve));
      expressServer = null;
    }
  });

  function startServer(handlerOrApp) {
    const srv = typeof handlerOrApp === 'function' && !handlerOrApp.listen
      ? http.createServer(handlerOrApp)
      : handlerOrApp;
    return new Promise((resolve) => {
      const listeningSrv = srv.listen ? srv.listen(0, '127.0.0.1', () => {
        resolve({ server: listeningSrv, url: `http://127.0.0.1:${listeningSrv.address().port}` });
      }) : null;
      if (!listeningSrv) throw new Error('Invalid server');
    });
  }

  it('integrates valid Python ML forecast and historical series while preserving salaryGrowthRate', async () => {
    const mock = await startServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url.startsWith('/health')) {
        res.end(JSON.stringify({ status: 'ok', service: 'mock-ml' }));
        return;
      }
      if (req.url.startsWith('/forecast')) {
        res.end(JSON.stringify({ success: true, data: {
              asset: 'flat',
              horizon_years: 1,
              mode: 'verified_data_backed',
              historical_observation_count: 56,
              is_verified_official: true,
              is_real_data_backed: true,
              forecast: {
                projected_annual_inflation_rate: 7.25,
                raw_projected_annual_inflation_rate: 7.25,
                planning_annual_inflation_rate: 7.25,
                planning_rate_constraints: { minimum_percent: 3, maximum_percent: 12, applied: false },
                cumulative_compounding_factor: 1.419,
                trajectory: [
                  {
                    year: 1,
                    projected_annual_inflation: 7.25,
                    raw_projected_annual_inflation: 7.25,
                    cumulative_compounding_multiplier: 1.0725,
                    raw_uncertainty_lower_bound_percent: 6.5,
                    raw_uncertainty_upper_bound_percent: 8.0,
                    uncertainty_lower_bound_percent: 6.5,
                    uncertainty_upper_bound_percent: 8.0,
                  },
                ],
              },
              selected_model: { name: "Holt's Linear Trend Smoothing", type: 'time_series', mae: 3.1, rmse: 4.2, mape: 1.2 },
              baseline_model: { name: 'Historical CAGR Baseline', type: 'baseline', mae: 5.0, rmse: 6.1, mape: 2.1 },
              all_models_evaluated: [
                { name: 'Historical CAGR Baseline', type: 'baseline', mae: 5.0, rmse: 6.1, mape: 2.1 },
                { name: 'Historical Average Growth Baseline', type: 'baseline', mae: 5.2, rmse: 6.3, mape: 2.2 },
                { name: "Holt's Linear Trend Smoothing", type: 'time_series', mae: 3.1, rmse: 4.2, mape: 1.2 },
              ],
              evaluation: {
                validation_method: 'chronological_time_ordered_holdout',
                validation_folds: 1,
                validation_horizon_quarters: 1,
                training_window: '2011-Q1 to 2021-Q4',
                holdout_window: '2022-Q1 to 2024-Q4',
                test_mae: 3.1,
                test_rmse: 4.2,
                test_mape: 1.2,
              },
              uncertainty: { method: 'test', is_calibrated_confidence_interval: false },
              data_source: {
                agency: 'Reserve Bank of India (DBIE Database)',
                series_name: 'RBI All-India House Price Index (HPI)',
                base_year: '2010-11 = 100',
                frequency: 'Quarterly',
                date_range: '2011-Q1 to 2024-Q4',
                is_sample_mode: false,
                is_verified_official: true,
                is_real_data_backed: true,
                provenance: { verification_status: 'verified', is_verified_official: true },
              },
              limitations: ['Illustrative test limitation'],
        }}));
        return;
      }
      if (req.url.startsWith('/historical')) {
        res.end(JSON.stringify({ success: true, data: verifiedHistoricalFixture }));
        return;
      }
      res.statusCode = 404;
      res.end('{}');
    });
    mockMlServer = mock.server;
    process.env.ML_SERVICE_URL = mock.url;
    process.env.ML_SERVICE_TIMEOUT_MS = '2000';

    const exp = await startServer(app);
    expressServer = exp.server;

    const healthRes = await fetch(`${exp.url}/api/health`);
    const health = await healthRes.json();
    assert.strictEqual(health.capabilities.pythonForecasting, 'online');

    const calcRes = await fetch(`${exp.url}/api/plan/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        currentMonthlyIncome: 150000,
        salaryGrowthRate: 11,
      }),
    });

    assert.strictEqual(calcRes.status, 200);
    const body = await calcRes.json();
    const { plan, chartData } = body.data;
    assert.strictEqual(plan.inflationRate, 7.25);
    assert.strictEqual(plan.pythonForecasting.status, 'online');
    assert.strictEqual(plan.pythonForecasting.isFallbackActive, false);
    assert.strictEqual(plan.pythonForecasting.isVerifiedOfficial, true);
    assert.strictEqual(plan.pythonForecasting.isRealDataBacked, true);
    assert.strictEqual(plan.pythonForecasting.historical.observations.length, 2);
    assert.strictEqual(plan.assumptions.assumedSalaryGrowthRate, 11);
    // 150000 * 1.11^5 ≈ 252758.72
    assert.strictEqual(chartData[5].monthlyIncome, 252759);
  });

  it('regresses the verified fixture through production validation and integration without sockets', async () => {
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = async (url) => {
        const data = String(url).includes('/historical')
          ? verifiedHistoricalFixture
          : verifiedForecastFixture;
        return new Response(JSON.stringify({ success: true, data }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };

      const forecast = await fetchInflationForecast('Flat', 5, { baseUrl: 'http://fixture', timeoutMs: 100 });
      const historical = await fetchHistoricalSeries('Flat', { baseUrl: 'http://fixture', timeoutMs: 100 });
      assert.equal(forecast.isAvailable, true);
      assert.equal(historical.isAvailable, true);
      assert.equal(isValidHistoricalPayload(historical.data), true);
      assert.equal(historical.data.observations.length, 2);

      const result = await calculatePlanData(
        {
          assetType: 'Flat', todayPrice: 8500000, years: 5, downPaymentPercent: 20,
          interestRate: 8.5, tenureYears: 20, currentMonthlyIncome: 150000, salaryGrowthRate: 11,
        },
        {
          fetchInflationForecast: async () => forecast,
          fetchHistoricalSeries: async () => historical,
        },
      );
      assert.equal(result.plan.inflationRate, 7.25);
      assert.equal(result.plan.pythonForecasting.isVerifiedOfficial, true);
      assert.equal(result.plan.pythonForecasting.historical.observations.length, 2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('activates deterministic fallback when Python ML service is unavailable', async () => {
    process.env.ML_SERVICE_URL = 'http://127.0.0.1:59999';
    process.env.ML_SERVICE_TIMEOUT_MS = '400';

    const exp = await startServer(app);
    expressServer = exp.server;

    const res = await fetch(`${exp.url}/api/plan/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetType: 'Flat',
        todayPrice: 8500000,
        years: 5,
        downPaymentPercent: 20,
        interestRate: 8.5,
        tenureYears: 20,
        currentMonthlyIncome: 150000,
        salaryGrowthRate: 10,
      }),
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.data.plan.inflationRate, 6.5);
    assert.strictEqual(body.data.plan.pythonForecasting.isFallbackActive, true);
    assert.strictEqual(body.data.plan.assumptions.assumedSalaryGrowthRate, 10);
  });

  it('handles Python ML timeout cleanly via AbortController', async () => {
    const slow = await startServer((req, res) => {
      setTimeout(() => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ status: 'ok' }));
      }, 500);
    });
    mockMlServer = slow.server;

    const forecastRes = await fetchInflationForecast('Flat', 5, {
      baseUrl: slow.url,
      timeoutMs: 60,
    });
    assert.strictEqual(forecastRes.isAvailable, false);
    assert.strictEqual(forecastRes.isFallbackActive, true);
    assert.ok(forecastRes.error.toLowerCase().includes('timed out'));

    const histRes = await fetchHistoricalSeries('Flat', {
      baseUrl: slow.url,
      timeoutMs: 60,
    });
    assert.strictEqual(histRes.isAvailable, false);
  });

  it('rejects invalid / malformed ML payloads and activates deterministic fallback', async () => {
    const broken = await startServer((req, res) => {
      if (req.url.startsWith('/health')) {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ status: 'broken' }));
        return;
      }
      if (req.url.startsWith('/forecast')) {
        res.setHeader('Content-Type', 'application/json');
        // Missing forecast.projected_annual_inflation_rate and selected_model
        res.end(JSON.stringify({ success: true, data: { asset: 'flat' } }));
        return;
      }
      res.end('not-json');
    });
    mockMlServer = broken.server;
    process.env.ML_SERVICE_URL = broken.url;
    process.env.ML_SERVICE_TIMEOUT_MS = '1000';

    const health = await checkMlServiceHealth();
    assert.strictEqual(health.isOnline, false);

    const exp = await startServer(app);
    expressServer = exp.server;

    const res = await fetch(`${exp.url}/api/plan/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetType: 'Car',
        todayPrice: 1600000,
        years: 3,
        downPaymentPercent: 25,
        interestRate: 9.0,
        tenureYears: 5,
      }),
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.data.plan.inflationRate, 5.0);
    assert.strictEqual(body.data.plan.pythonForecasting.isFallbackActive, true);
  });

  it('rejects malformed nested payloads without requiring a listening socket', async () => {
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = async () => new Response(JSON.stringify({
        success: true,
        data: {
          asset: 'flat',
          horizon_years: 2,
          forecast: { projected_annual_inflation_rate: 7.2, trajectory: [] },
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });

      const forecast = await fetchInflationForecast('Flat', 2, { baseUrl: 'http://mock', timeoutMs: 100 });
      assert.equal(forecast.isAvailable, false);
      assert.equal(forecast.isFallbackActive, true);

      globalThis.fetch = async () => new Response(JSON.stringify({
        success: true,
        data: {
          asset: 'flat',
          observation_count: 0,
          observations: [],
          is_sample_mode: false,
          is_verified_official: false,
          data_source: {},
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      const historical = await fetchHistoricalSeries('Flat', { baseUrl: 'http://mock', timeoutMs: 100 });
      assert.equal(historical.isAvailable, false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('handles HTTP errors, malformed JSON, and abort timeouts without sockets', async () => {
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = async () => new Response('{"error":"unavailable"}', { status: 503 });
      const httpError = await fetchInflationForecast('Flat', 2, { baseUrl: 'http://mock', timeoutMs: 100 });
      assert.equal(httpError.isAvailable, false);
      assert.equal(httpError.isFallbackActive, true);

      globalThis.fetch = async () => new Response('not-json', { status: 200 });
      const malformedJson = await fetchHistoricalSeries('Car', { baseUrl: 'http://mock', timeoutMs: 100 });
      assert.equal(malformedJson.isAvailable, false);

      globalThis.fetch = async (_url, options) => {
        options.signal.addEventListener('abort', () => {});
        throw new DOMException('The operation was aborted.', 'AbortError');
      };
      const aborted = await fetchInflationForecast('Car', 2, { baseUrl: 'http://mock', timeoutMs: 1 });
      assert.equal(aborted.isAvailable, false);
      assert.equal(aborted.isFallbackActive, true);
      assert.match(aborted.error, /timed out/i);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
