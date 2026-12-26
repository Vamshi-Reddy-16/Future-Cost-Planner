import { getMlServiceConfig } from './forecasting.js';

const PATHS = {
  plan: '/financial/plan',
  affordability: '/financial/affordability',
  optimize: '/financial/optimize',
  'rent-vs-buy': '/financial/rent-vs-buy',
  'buy-now-vs-later': '/financial/buy-now-vs-later',
  loan: '/financial/loan',
  simulate: '/financial/simulate',
  sensitivity: '/financial/sensitivity',
  'required-salary-growth': '/financial/required-salary-growth',
  stress: '/financial/stress',
  'ai/health': '/ai/health',
  'ai/tools': '/ai/tools',
  'ai/retrieve': '/ai/retrieve',
  'ai/chat': '/ai/chat',
};

export async function requestFinancialIntelligence(operation, payload, options = {}) {
  const path = PATHS[operation];
  if (!path) throw new Error('Unknown financial intelligence operation');
  const { baseUrl, timeoutMs } = getMlServiceConfig(options);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.min(timeoutMs, 10_000));
  try {
    const method = options.method || 'POST';
    const response = await fetch(`${baseUrl}${path}`, { method, headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, ...(method === 'POST' ? { body: JSON.stringify(payload || {}) } : {}), signal: controller.signal });
    const body = await response.json();
    if (!response.ok || body?.success !== true || !body.data || typeof body.data !== 'object') throw new Error(body?.detail?.message || body?.message || `Financial intelligence service returned HTTP ${response.status}`);
    return body.data;
  } finally {
    clearTimeout(timeout);
  }
}
