/**
 * Future Cost Planner - API Client Service
 * 
 * Communicates with the Node.js/Express backend server:
 * - GET /api/health (Health check and capability verification)
 * - POST /api/plan/calculate (Authoritative financial calculations)
 * 
 * Features:
 * - Environment-based API URL or Vite proxy fallback
 * - Explicit error handling with field-level validation errors
 * - Seamless client-side fallback if backend server is unreachable
 * - Privacy-respecting: No sensitive data transmitted outside designated calculation endpoints
 */

import {
  computePlanResults as localComputePlan,
  calculateScenarios as localCalculateScenarios,
  generateGrowthTrajectory as localGenerateGrowthTrajectory,
  validateFinanceInputs as localValidateInputs,
} from '../utils/finance.js';

// Base API URL: Uses Vite proxy (/api) by default, or VITE_API_URL if explicitly set
const BASE_URL = import.meta.env?.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, '') : '';

/**
 * Checks backend API health.
 * 
 * @param {number} [timeoutMs=3000] - Request timeout in milliseconds
 * @returns {Promise<{ isHealthy: boolean, data?: object, error?: string }>}
 */
export async function checkApiHealth(timeoutMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${BASE_URL}/api/health`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (response.ok) {
      const data = await response.json();
      if (data && data.status === 'ok') {
        return { isHealthy: true, data };
      }
      return {
        isHealthy: false,
        error: 'Health check returned unexpected payload shape',
      };
    }

    return {
      isHealthy: false,
      error: `Health check returned HTTP ${response.status}`,
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      isHealthy: false,
      error: err.name === 'AbortError' ? 'Health check timed out' : err.message,
    };
  }
}

/**
 * Calls backend POST /api/plan/calculate with form inputs.
 * If backend server is unreachable, safely falls back to local authoritative calculation
 * while labeling the data source accordingly.
 * 
 * @param {object} formData - Form input parameters
 * @returns {Promise<{
 *   success: boolean,
 *   source: 'backend' | 'client-fallback',
 *   data?: { plan: object, scenarios: Array, chartData: Array },
 *   errors?: object,
 *   message?: string
 * }>}
 */
export async function calculatePlan(formData) {
  // Pre-validate locally
  const localValidation = localValidateInputs(formData);
  if (!localValidation.isValid) {
    return {
      success: false,
      source: 'local-validation',
      errors: localValidation.errors,
      message: 'Please resolve form input errors before calculating.',
    };
  }

  const salaryGrowthRate =
    formData.salaryGrowthRate !== undefined && formData.salaryGrowthRate !== ''
      ? Number(formData.salaryGrowthRate)
      : undefined;

  const payload = {
    assetType: formData.assetType,
    todayPrice: Number(formData.todayPrice),
    years: Number(formData.years),
    downPaymentPercent: Number(formData.downPaymentPercent),
    interestRate: Number(formData.interestRate),
    tenureYears: Number(formData.tenureYears),
    currentMonthlyIncome:
      formData.currentMonthlyIncome !== undefined && formData.currentMonthlyIncome !== ''
        ? Number(formData.currentMonthlyIncome)
        : undefined,
    customInflationRate:
      formData.customInflationRate !== undefined && formData.customInflationRate !== ''
        ? Number(formData.customInflationRate)
        : undefined,
    salaryGrowthRate,
  };

  let timeout;
  try {
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 6000);

    const response = await fetch(`${BASE_URL}/api/plan/calculate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    // Explicit server policy denials are not connectivity failures; do not turn them into successful local plans.
    if ([401, 403, 413, 429].includes(response.status)) {
      const denied = await response.json().catch(() => ({}));
      return {
        success: false,
        source: 'backend',
        errors: denied?.errors || {},
        message: typeof denied?.message === 'string' ? denied.message : response.status === 429 ? 'Too many requests. Please try again later.' : 'This planning request is not available under the current access or release policy.',
      };
    }

    const result = await response.json();

    const hasValidShape =
      result &&
      result.success === true &&
      result.data &&
      typeof result.data.plan === 'object' &&
      result.data.plan !== null &&
      Array.isArray(result.data.scenarios) &&
      Array.isArray(result.data.chartData);

    if (response.ok && hasValidShape) {
      return {
        success: true,
        source: 'backend',
        data: result.data,
      };
    }

    // Handled HTTP 400 validation error from backend
    if (response.status === 400 && result && typeof result === 'object') {
      return {
        success: false,
        source: 'backend',
        errors: result.errors || {},
        message: result.message || 'Validation failed on server.',
      };
    }

    throw new Error(
      (result && result.message) || `Invalid or failed server response (HTTP ${response.status})`
    );
  } catch (err) {
    // Graceful offline fallback: compute deterministically using local engine
    // Ensures app remains 100% operational with clearly labeled fallback metadata
    const plan = localComputePlan(payload);
    plan.appreciationRateSource = payload.customInflationRate !== undefined ? 'user_defined' : 'deterministic_fallback';
    const scenarios = localCalculateScenarios(payload);
    const chartData = localGenerateGrowthTrajectory({
      todayPrice: payload.todayPrice,
      years: payload.years,
      inflationRate: plan.inflationRate,
      downPaymentPercent: payload.downPaymentPercent,
      currentMonthlyIncome: payload.currentMonthlyIncome,
      salaryHikeRate: salaryGrowthRate !== undefined ? salaryGrowthRate : 7.5,
      salaryHikeIsPercent: true,
    });

    return {
      success: true,
      source: 'client-fallback',
      message: `Backend service unavailable (${err.message}). Deterministic fallback active.`,
      data: {
        plan,
        scenarios,
        chartData,
      },
    };
  } finally {
    // Clearing is harmless after AbortController fires and prevents timers
    // from lingering when response parsing fails.
    clearTimeout(timeout);
  }
}

export async function requestFinancialIntelligence(operation, payload, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const route = String(operation).startsWith('ai/') ? `/api/${operation}` : `/api/financial/${operation}`;
    const response = await fetch(`${BASE_URL}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload || {}),
      signal: controller.signal,
    });
    const body = await response.json();
    if (!response.ok || body?.success !== true || !body.data) throw new Error(body?.message || body?.detail?.message || `HTTP ${response.status}`);
    return { success: true, data: body.data };
  } catch (error) {
    return { success: false, error: error.name === 'AbortError' ? 'Analysis timed out.' : error.message };
  } finally {
    clearTimeout(timer);
  }
}

export async function requestAssistant(message, profile = {}, messages = [], timeoutMs = 15000) {
  const result = await requestFinancialIntelligence('ai/chat', { message, profile, messages }, timeoutMs);
  return result;
}

async function authRequest(path, options = {}) {
  try {
    const response = await fetch(`${BASE_URL}/api/auth${path}`, { ...options, credentials: 'include', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
    const body = await response.json();
    return response.ok && body?.success ? body : { success: false, error: body?.message || 'Account request failed.' };
  } catch (error) { return { success: false, error: 'Account service unavailable.' }; }
}
export const registerAccount = (payload) => authRequest('/register', { method: 'POST', body: JSON.stringify(payload) });
export const loginAccount = (payload) => authRequest('/login', { method: 'POST', body: JSON.stringify(payload) });
export const getCurrentAccount = () => authRequest('/me', { method: 'GET' });
export const logoutAccount = () => authRequest('/logout', { method: 'POST', body: '{}' });
export const deleteAccount = () => authRequest('/account', { method: 'DELETE' });
export async function saveWorkspaceResource(type, payload) {
  try {
    const response = await fetch(`${BASE_URL}/api/workspace/${type}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const body = await response.json();
    return response.ok && body?.success ? body : { success: false, error: body?.message || 'Sign in to save this analysis.' };
  } catch { return { success: false, error: 'Account service unavailable.' }; }
}
export async function downloadSavedReport(id, format = 'pdf') {
  try {
    const response = await fetch(`${BASE_URL}/api/reports/analysis/${encodeURIComponent(id)}?format=${encodeURIComponent(format)}`, { credentials: 'include' });
    if (!response.ok) return { success: false, error: response.status === 404 ? 'Saved analysis not found.' : 'Report export unavailable.' };
    return { success: true, blob: await response.blob(), filename: response.headers.get('Content-Disposition')?.match(/filename="?([^";]+)"?/)?.[1] || `future-cost-report.${format}` };
  } catch { return { success: false, error: 'Report service unavailable.' }; }
}

export default {
  checkApiHealth,
  calculatePlan,
  requestFinancialIntelligence,
  requestAssistant,
  registerAccount,
  loginAccount,
  getCurrentAccount,
  logoutAccount,
  deleteAccount,
  saveWorkspaceResource,
  downloadSavedReport,
};
