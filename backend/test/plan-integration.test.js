import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePlanData } from '../services/plan-calculation.js';
import { computePlanResults as frontendComputePlanResults } from '../../frontend/src/utils/finance.js';

const input = (assetType, overrides = {}) => ({
  assetType,
  todayPrice: assetType === 'Car' ? 1600000 : 8500000,
  years: 5,
  downPaymentPercent: 20,
  interestRate: assetType === 'Car' ? 9 : 8.5,
  tenureYears: assetType === 'Car' ? 5 : 20,
  currentMonthlyIncome: 150000,
  salaryGrowthRate: 11,
  ...overrides,
});

function model(name, type = 'baseline') {
  return { name, type, mae: 1.2, rmse: 2.3, mape: 0.8, validation_folds: 3, evaluation_horizon_quarters: 4 };
}

function source(isSampleMode = false) {
  return {
    agency: 'Test agency',
    series_name: 'Test index',
    base_year: '2011-12 = 100',
    frequency: 'Quarterly',
    is_sample_mode: isSampleMode,
    is_verified_official: false,
    is_real_data_backed: !isSampleMode,
    provenance: {
      verification_status: isSampleMode ? 'synthetic_sample' : 'unverified',
      is_verified_official: false,
    },
  };
}

function forecastPayload(asset, isSampleMode = false) {
  const horizon = 5;
  const trajectory = Array.from({ length: horizon }, (_, i) => ({
    year: i + 1,
    projected_annual_inflation: 7.25,
    raw_projected_annual_inflation: 7.25,
    cumulative_compounding_multiplier: 1.07 ** (i + 1),
    raw_uncertainty_lower_bound_percent: 5.5,
    raw_uncertainty_upper_bound_percent: 9,
    uncertainty_lower_bound_percent: 5.5,
    uncertainty_upper_bound_percent: 9,
  }));
  return {
    asset: asset.toLowerCase(),
    horizon_years: horizon,
    mode: isSampleMode ? 'sample_fallback' : 'unverified_data_backed',
    historical_observation_count: 2,
    is_verified_official: false,
    is_real_data_backed: !isSampleMode,
    forecast: {
      projected_annual_inflation_rate: 7.25,
      raw_projected_annual_inflation_rate: 7.25,
      planning_annual_inflation_rate: 7.25,
      planning_rate_constraints: { minimum_percent: 3, maximum_percent: 12, applied: false },
      cumulative_compounding_factor: 1.419,
      trajectory,
    },
    selected_model: model("Historical CAGR Baseline"),
    baseline_model: model("Historical CAGR Baseline"),
    all_models_evaluated: [model("Historical CAGR Baseline"), model("Historical Average Growth Baseline"), model("Holt's Linear Trend Smoothing", 'time_series')],
    evaluation: {
      validation_method: 'expanding_window_rolling_origin',
      historical_observation_count: 2,
      validation_folds: 3,
      validation_horizon_quarters: 4,
      test_mae: 1.2,
      test_rmse: 2.3,
      test_mape: 0.8,
    },
    uncertainty: { method: 'empirical_validation_rate_error_with_sqrt_time_extension', is_calibrated_confidence_interval: false },
    data_source: source(isSampleMode),
    limitations: ['Test limitation'],
  };
}

function historicalPayload(asset, isSampleMode = false) {
  return {
    asset: asset.toLowerCase(),
    observation_count: 2,
    is_sample_mode: isSampleMode,
    is_verified_official: false,
    is_real_data_backed: !isSampleMode,
    data_source: source(isSampleMode),
    observations: [
      { period: '2024-Q3', date: '2024-07-01', index: 100, qoq_change: null, yoy_growth: null },
      { period: '2024-Q4', date: '2024-10-01', index: 102, qoq_change: 2, yoy_growth: 5 },
    ],
  };
}

function onlineClient(asset, isSampleMode = false) {
  return {
    fetchInflationForecast: async () => ({ isAvailable: true, data: forecastPayload(asset, isSampleMode) }),
    fetchHistoricalSeries: async () => ({ isAvailable: true, data: historicalPayload(asset, isSampleMode) }),
  };
}

describe('Part 4C dependency-injected end-to-end plan integration', () => {
  it('runs the flat ML-to-finance flow and preserves salary growth', async () => {
    const result = await calculatePlanData(input('Flat'), onlineClient('Flat'));
    const expected = frontendComputePlanResults({
      assetType: 'Flat', todayPrice: 8500000, years: 5, downPaymentPercent: 20,
      interestRate: 8.5, tenureYears: 20, currentMonthlyIncome: 150000, salaryGrowthRate: 11,
      customInflationRate: 7.25,
    });
    assert.equal(result.plan.inflationRate, 7.25);
    assert.equal(result.plan.appreciationRateSource, 'unverified_model');
    assert.equal(result.plan.pythonForecasting.modelRateApplied, true);
    assert.equal(result.plan.futurePrice, expected.futurePrice);
    assert.equal(result.plan.emi, expected.emi);
    assert.equal(result.plan.monthlySavingsTarget, expected.monthlySavingsTarget);
    assert.equal(result.plan.affordability.projectedMonthlyIncome, expected.affordability.projectedMonthlyIncome);
    assert.equal(result.plan.pythonForecasting.status, 'online');
    assert.equal(result.plan.pythonForecasting.isVerifiedOfficial, false);
    assert.equal(result.plan.pythonForecasting.historical, null);
    assert.equal(result.scenarios.length, 3);
    assert.equal(result.chartData.length, 6);
  });

  it('runs the car flow with sample-mode historical data without exposing it as official', async () => {
    const result = await calculatePlanData(input('Car', { salaryGrowthRate: 0, downPaymentPercent: 25, tenureYears: 5 }), onlineClient('Car', true));
    assert.equal(result.plan.assetType, 'Car');
    assert.equal(result.plan.inflationRate, 7.25);
    assert.equal(result.plan.affordability.projectedMonthlyIncome, 150000);
    assert.equal(result.plan.pythonForecasting.isVerifiedOfficial, false);
    assert.equal(result.plan.pythonForecasting.historical, null);
    assert.equal(result.scenarios.length, 3);
  });

  it('uses deterministic asset-specific fallback when ML is unavailable', async () => {
    const unavailable = {
      fetchInflationForecast: async () => ({ isAvailable: false, error: 'offline' }),
      fetchHistoricalSeries: async () => ({ isAvailable: false, error: 'offline' }),
    };
    const flat = await calculatePlanData(input('Flat'), unavailable);
    const car = await calculatePlanData(input('Car'), unavailable);
    assert.equal(flat.plan.inflationRate, 6.5);
    assert.equal(car.plan.inflationRate, 5);
    assert.equal(flat.plan.appreciationRateSource, 'deterministic_fallback');
    assert.equal(flat.plan.pythonForecasting.modelRateApplied, false);
    assert.equal(flat.plan.pythonForecasting.isFallbackActive, true);
    assert.equal(car.plan.pythonForecasting.isVerifiedOfficial, false);
  });
});


describe('Applied appreciation rate provenance', () => {
  it('keeps a user-entered rate separate from an available ML estimate', async () => {
    const result = await calculatePlanData(input('Flat', { customInflationRate: 4.5 }), onlineClient('Flat'));
    assert.equal(result.plan.inflationRate, 4.5);
    assert.equal(result.plan.appreciationRateSource, 'user_defined');
    assert.equal(result.plan.pythonForecasting.modelRateApplied, false);
    assert.equal(result.plan.pythonForecasting.projectedInflationRate, 7.25);
  });
  it('labels a verified model planning rate independently of the raw estimate', async () => {
    const payload = forecastPayload('Car');
    payload.is_verified_official = true;
    payload.data_source.is_verified_official = true;
    payload.data_source.provenance = { verification_status: 'verified', is_verified_official: true };
    payload.forecast.projected_annual_inflation_rate = 3;
    payload.forecast.planning_annual_inflation_rate = 3;
    payload.forecast.raw_projected_annual_inflation_rate = 1.99;
    payload.forecast.planning_rate_constraints.applied = true;
    const result = await calculatePlanData(input('Car'), {
      fetchInflationForecast: async () => ({ isAvailable: true, data: payload }),
      fetchHistoricalSeries: async () => ({ isAvailable: false }),
    });
    assert.equal(result.plan.inflationRate, 3);
    assert.equal(result.plan.appreciationRateSource, 'source_reconciled_model');
    assert.equal(result.plan.pythonForecasting.rawProjectedInflationRate, 1.99);
    assert.equal(result.plan.pythonForecasting.modelRateApplied, true);
  });
});
