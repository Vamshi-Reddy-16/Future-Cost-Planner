const metrics = { requests: 0, errors: 0, durationsMs: 0, byRoute: new Map() };

export function recordRequest(method, path, status, durationMs) {
  metrics.requests += 1;
  if (status >= 500) metrics.errors += 1;
  metrics.durationsMs += durationMs;
  const key = `${method} ${path}`;
  const row = metrics.byRoute.get(key) || { requests: 0, errors: 0, durationsMs: 0 };
  row.requests += 1;
  if (status >= 500) row.errors += 1;
  row.durationsMs += durationMs;
  metrics.byRoute.set(key, row);
}

export function prometheusMetrics() {
  const lines = [
    '# TYPE fcp_http_requests_total counter',
    `fcp_http_requests_total ${metrics.requests}`,
    '# TYPE fcp_http_errors_total counter',
    `fcp_http_errors_total ${metrics.errors}`,
    '# TYPE fcp_http_request_duration_ms counter',
    `fcp_http_request_duration_ms ${metrics.durationsMs}`,
  ];
  for (const [route, row] of metrics.byRoute) lines.push(`fcp_http_route_requests_total{route="${route.replaceAll('"', '\\"')}"} ${row.requests}`);
  return `${lines.join('\n')}\n`;
}
