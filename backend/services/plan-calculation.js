import {
  DEFAULT_ANNUAL_SALARY_HIKE,
  computePlanResults,
  calculateScenarios,
  generateGrowthTrajectory,
} from './finance.js';
import { fetchInflationForecast, fetchHistoricalSeries } from './forecasting.js';

/** Performs the ML-to-finance integration without owning HTTP state. */
export async function calculatePlanData(inputs, forecastingClient = { fetchInflationForecast, fetchHistoricalSeries }) {
  const assetType = inputs.assetType || 'Flat';
  const todayPrice = Number(inputs.todayPrice ?? inputs.todaysCost);
  const years = Number(inputs.years);
  const downPaymentPercent = Number(inputs.downPaymentPercent ?? inputs.downPaymentPercentage);
  const interestRate = Number(inputs.interestRate);
  const tenureYears = Number(inputs.tenureYears);
  const currentMonthlyIncome = inputs.currentMonthlyIncome;
  const salaryGrowthRate =
    inputs.salaryGrowthRate !== undefined && inputs.salaryGrowthRate !== null && inputs.salaryGrowthRate !== ''
      ? Number(inputs.salaryGrowthRate)
      : DEFAULT_ANNUAL_SALARY_HIKE;

  const [forecastResponse, historicalResponse] = await Promise.all([
    forecastingClient.fetchInflationForecast(assetType, years),
    forecastingClient.fetchHistoricalSeries(assetType),
  ]);

  let effectiveInflationRate =
    inputs.customInflationRate !== undefined && inputs.customInflationRate !== null && inputs.customInflationRate !== ''
      ? Number(inputs.customInflationRate)
      : undefined;
  const hasUserDefinedAppreciation = effectiveInflationRate !== undefined;
  const requireVerifiedForecast = process.env.PUBLIC_REQUIRE_VERIFIED_HOUSING_DATA === undefined
    ? process.env.NODE_ENV === 'production'
    : String(process.env.PUBLIC_REQUIRE_VERIFIED_HOUSING_DATA).toLowerCase() === 'true';
  let pythonForecastingMetadata;
  let appreciationRateSource = hasUserDefinedAppreciation ? 'user_defined' : 'deterministic_fallback';

  if (forecastResponse.isAvailable && forecastResponse.data && (!requireVerifiedForecast || hasUserDefinedAppreciation || forecastResponse.data.is_verified_official === true)) {
    const mlData = forecastResponse.data;
    if (effectiveInflationRate === undefined) {
      effectiveInflationRate = mlData.forecast.projected_annual_inflation_rate;
      appreciationRateSource = mlData.data_source?.is_sample_mode ? 'sample_model' : mlData.is_verified_official ? 'source_reconciled_model' : 'unverified_model';
    }

    const isSampleMode = Boolean(mlData.data_source?.is_sample_mode);
    const genuineHistorical =
      !isSampleMode &&
      mlData.data_source?.is_verified_official === true &&
      historicalResponse.isAvailable &&
      historicalResponse.data?.is_sample_mode === false &&
      historicalResponse.data?.is_verified_official === true
        ? {
            observationCount: historicalResponse.data.observation_count,
            observations: historicalResponse.data.observations,
            dateRange: historicalResponse.data.data_source?.date_range,
            seriesName: historicalResponse.data.data_source?.series_name,
            agency: historicalResponse.data.data_source?.agency,
          }
        : null;

    pythonForecastingMetadata = {
      status: 'online',
      isFallbackActive: false,
      isVerifiedOfficial: mlData.data_source?.is_verified_official === true,
      isRealDataBacked: mlData.data_source?.is_real_data_backed === true,
      forecastingModel: mlData.selected_model.name,
      projectedInflationRate: mlData.forecast.projected_annual_inflation_rate,
      rawProjectedInflationRate: mlData.forecast.raw_projected_annual_inflation_rate,
      planningInflationRate: mlData.forecast.planning_annual_inflation_rate,
      planningRateConstraints: mlData.forecast.planning_rate_constraints,
      cumulativeCompoundingFactor: mlData.forecast.cumulative_compounding_factor,
      evaluation: mlData.evaluation,
      uncertainty: mlData.uncertainty,
      selectedModel: mlData.selected_model,
      baselineModel: mlData.baseline_model,
      allModelsEvaluated: mlData.all_models_evaluated || [],
      dataSource: mlData.data_source,
      limitations: mlData.limitations,
      uncertaintyTrajectory: mlData.forecast.trajectory,
      historical: genuineHistorical,
    };
  } else {
    pythonForecastingMetadata = {
      status: 'offline_fallback_active',
      isFallbackActive: true,
      isVerifiedOfficial: false,
      isRealDataBacked: false,
      forecastingModel: 'Deterministic Compounding Baseline (Fallback)',
      message: hasUserDefinedAppreciation ? 'User-defined appreciation assumption is active; unverified historical data was not used.' : `Python ML forecasting engine is unavailable or unverified (${forecastResponse.error || 'source not verified'}). Deterministic user-defined/baseline planning fallback is active.`,
      assumedInflationRate: assetType.toLowerCase() === 'car' ? 5.0 : 6.5,
    };
  }

  const plan = computePlanResults({
    assetType,
    todayPrice,
    years,
    downPaymentPercent,
    interestRate,
    tenureYears,
    currentMonthlyIncome,
    customInflationRate: effectiveInflationRate,
    salaryGrowthRate,
  });
  plan.pythonForecasting = { ...pythonForecastingMetadata, modelRateApplied: appreciationRateSource.endsWith('_model') };
  plan.appreciationRateSource = appreciationRateSource;

  const scenarios = calculateScenarios({ assetType, todayPrice, years, downPaymentPercent, interestRate, tenureYears });
  const chartData = generateGrowthTrajectory({
    todayPrice,
    years,
    inflationRate: plan.inflationRate,
    downPaymentPercent,
    currentMonthlyIncome,
    salaryHikeRate: salaryGrowthRate,
    salaryHikeIsPercent: true,
  });

  return { plan, scenarios, chartData };
}
