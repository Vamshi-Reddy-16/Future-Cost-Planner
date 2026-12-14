/**
 * Future Cost Planner - Python ML Forecasting Integration Service
 *
 * Communicates with the Python FastAPI inflation forecasting engine (Part 4):
 * - Configurable URL via process.env.ML_SERVICE_URL (default: 'http://127.0.0.1:8000')
 * - Configurable Timeout via process.env.ML_SERVICE_TIMEOUT_MS (default: 2500ms)
 * - Strict payload validation & safe error handling: preserves full system functionality if Python is offline, times out, or returns invalid data.
 */

export function getMlServiceConfig(overrides = {}) {
  const baseUrl = (overrides.baseUrl || process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const parsedTimeout = parseInt(overrides.timeoutMs ?? process.env.ML_SERVICE_TIMEOUT_MS ?? '2500', 10);
  const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 2500;
  return { baseUrl, timeoutMs };
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNullableFiniteNumber(value) {
  return value === null || isFiniteNumber(value);
}

function isValidModel(model) {
  return Boolean(
    model &&
      typeof model === 'object' &&
      typeof model.name === 'string' &&
      model.name.length > 0 &&
      typeof model.type === 'string' &&
      isFiniteNumber(model.mae) &&
      model.mae >= 0 &&
      isFiniteNumber(model.rmse) &&
      model.rmse >= 0 &&
      isNullableFiniteNumber(model.mape) &&
      (model.mape === null || model.mape >= 0)
  );
}

function isValidProvenance(dataSource) {
  const provenance = dataSource?.provenance;
  return Boolean(
    provenance &&
      typeof provenance === 'object' &&
      ['verified', 'unverified', 'synthetic_sample'].includes(provenance.verification_status) &&
      typeof provenance.is_verified_official === 'boolean'
  );
}

function isValidDataSource(dataSource) {
  return Boolean(
    dataSource &&
      typeof dataSource === 'object' &&
      typeof dataSource.agency === 'string' &&
      typeof dataSource.series_name === 'string' &&
      typeof dataSource.base_year === 'string' &&
      typeof dataSource.frequency === 'string' &&
      typeof dataSource.is_sample_mode === 'boolean' &&
      typeof dataSource.is_verified_official === 'boolean' &&
      typeof dataSource.is_real_data_backed === 'boolean' &&
      dataSource.is_verified_official === (dataSource.provenance?.is_verified_official === true) &&
      (!dataSource.is_sample_mode || !dataSource.is_verified_official) &&
      isValidProvenance(dataSource)
  );
}

export function isValidForecastPayload(data) {
  if (!data || typeof data !== 'object') return false;
  const forecast = data.forecast;
  const trajectory = forecast?.trajectory;
  const evaluation = data.evaluation;
  const selectedModel = data.selected_model;
  const models = data.all_models_evaluated;
  if (
    !['flat', 'car'].includes(data.asset) ||
    !Number.isInteger(data.horizon_years) ||
    data.horizon_years < 1 ||
    data.horizon_years > 25 ||
    !forecast ||
    typeof forecast !== 'object' ||
    !isFiniteNumber(forecast.projected_annual_inflation_rate) ||
    forecast.projected_annual_inflation_rate <= 0 ||
    forecast.projected_annual_inflation_rate > 50 ||
    !isFiniteNumber(forecast.raw_projected_annual_inflation_rate) ||
    !isFiniteNumber(forecast.planning_annual_inflation_rate) ||
    !Array.isArray(trajectory) ||
    trajectory.length !== data.horizon_years ||
    !isValidModel(selectedModel) ||
    !isValidModel(data.baseline_model) ||
    !Array.isArray(models) ||
    models.length < 3 ||
    !models.every(isValidModel) ||
    !evaluation ||
    typeof evaluation.validation_method !== 'string' ||
    !Number.isInteger(evaluation.validation_folds) ||
    evaluation.validation_folds < 0 ||
    !Number.isInteger(evaluation.validation_horizon_quarters) ||
    evaluation.validation_horizon_quarters < 0 ||
    !isFiniteNumber(evaluation.test_mae) ||
    !isFiniteNumber(evaluation.test_rmse) ||
    !isNullableFiniteNumber(evaluation.test_mape) ||
    !isValidDataSource(data.data_source) ||
    !Array.isArray(data.limitations) ||
    !data.uncertainty ||
    typeof data.uncertainty.method !== 'string' ||
    typeof data.uncertainty.is_calibrated_confidence_interval !== 'boolean'
  ) {
    return false;
  }

  return trajectory.every((row, index) => (
    row &&
    Number.isInteger(row.year) &&
    row.year === index + 1 &&
    isFiniteNumber(row.projected_annual_inflation) &&
    isFiniteNumber(row.raw_projected_annual_inflation) &&
    isFiniteNumber(row.cumulative_compounding_multiplier) &&
    isFiniteNumber(row.raw_uncertainty_lower_bound_percent) &&
    isFiniteNumber(row.raw_uncertainty_upper_bound_percent) &&
    isFiniteNumber(row.uncertainty_lower_bound_percent) &&
    isFiniteNumber(row.uncertainty_upper_bound_percent) &&
    row.uncertainty_lower_bound_percent <= row.uncertainty_upper_bound_percent
  ));
}

export function isValidHistoricalPayload(data) {
  if (
    !data ||
    typeof data !== 'object' ||
    !['flat', 'car'].includes(data.asset) ||
    !Number.isInteger(data.observation_count) ||
    data.observation_count <= 0 ||
    !Array.isArray(data.observations) ||
    data.observation_count !== data.observations.length ||
    typeof data.is_sample_mode !== 'boolean' ||
    typeof data.is_verified_official !== 'boolean' ||
    !isValidDataSource(data.data_source)
  ) return false;

  return data.observations.every((row) => (
    row &&
    typeof row.period === 'string' &&
    typeof row.date === 'string' &&
    isFiniteNumber(row.index) &&
    row.index > 0 &&
    isNullableFiniteNumber(row.qoq_change) &&
    isNullableFiniteNumber(row.yoy_growth)
  ));
}

/**
 * Checks whether the Python FastAPI ML forecasting service is online.
 *
 * @param {object} [options] - Optional overrides (baseUrl, timeoutMs)
 * @returns {Promise<{ isOnline: boolean, data?: object }>}
 */
export async function checkMlServiceHealth(options = {}) {
  const { baseUrl, timeoutMs } = getMlServiceConfig(options);
  const healthTimeout = Math.min(timeoutMs, 1500);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), healthTimeout);

  try {
    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data && data.status === 'ok') {
        return { isOnline: true, data };
      }
    }
    return { isOnline: false };
  } catch {
    clearTimeout(timeout);
    return { isOnline: false };
  }
}

/**
 * Fetches time-series inflation forecast from the Python ML service.
 * If Python is unavailable, times out, or returns an invalid payload,
 * returns fallback indicator without throwing.
 *
 * @param {string} assetType - 'Flat' or 'Car'
 * @param {number} years - Horizon in years
 * @param {object} [options] - Optional overrides (baseUrl, timeoutMs)
 * @returns {Promise<{
 *   isAvailable: boolean,
 *   data?: object,
 *   error?: string,
 *   isFallbackActive: boolean
 * }>}
 */
export async function fetchInflationForecast(assetType = 'Flat', years = 5, options = {}) {
  const { baseUrl, timeoutMs } = getMlServiceConfig(options);
  const normalizedAsset = String(assetType).toLowerCase().trim() === 'car' ? 'car' : 'flat';
  const horizonYears = Math.max(1, Math.min(25, Number(years) || 5));
  const url = `${baseUrl}/forecast?asset=${normalizedAsset}&years=${horizonYears}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return {
        isAvailable: false,
        isFallbackActive: true,
        error: `Python service returned HTTP ${response.status}`,
      };
    }

    const json = await response.json();
    if (json && json.success === true && isValidForecastPayload(json.data)) {
      return {
        isAvailable: true,
        isFallbackActive: false,
        data: json.data,
      };
    }

    return {
      isAvailable: false,
      isFallbackActive: true,
      error: 'Python ML service returned an invalid or incomplete forecast payload',
    };
  } catch (err) {
    clearTimeout(timeout);
    return {
      isAvailable: false,
      isFallbackActive: true,
      error: err.name === 'AbortError' ? 'Python ML service request timed out' : err.message,
    };
  }
}

/**
 * Fetches normalized historical observations from the Python ML service.
 * Returns { isAvailable: false } gracefully on any error or invalid shape.
 *
 * @param {string} assetType - 'Flat' or 'Car'
 * @param {object} [options] - Optional overrides (baseUrl, timeoutMs)
 */
export async function fetchHistoricalSeries(assetType = 'Flat', options = {}) {
  const { baseUrl, timeoutMs } = getMlServiceConfig(options);
  const normalizedAsset = String(assetType).toLowerCase().trim() === 'car' ? 'car' : 'flat';
  const url = `${baseUrl}/historical?asset=${normalizedAsset}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return { isAvailable: false, error: `HTTP ${response.status}` };
    }

    const json = await response.json();
    if (json && json.success === true && isValidHistoricalPayload(json.data)) {
      return { isAvailable: true, data: json.data };
    }

    return { isAvailable: false, error: 'Invalid historical payload shape' };
  } catch (err) {
    clearTimeout(timeout);
    return {
      isAvailable: false,
      error: err.name === 'AbortError' ? 'Historical request timed out' : err.message,
    };
  }
}

export default {
  getMlServiceConfig,
  checkMlServiceHealth,
  fetchInflationForecast,
  fetchHistoricalSeries,
};
