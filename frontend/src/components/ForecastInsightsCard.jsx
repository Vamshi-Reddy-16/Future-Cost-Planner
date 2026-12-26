import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Cpu, Database, AlertTriangle, Info, TrendingUp } from 'lucide-react';
import { formatPercent } from '../utils/formatters';

function HistoricalTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="custom-chart-tooltip">
      <p className="tooltip-title">{label} (Observed)</p>
      <div className="tooltip-items">
        <div className="tooltip-item-row">
          <span className="tooltip-dot" style={{ backgroundColor: 'var(--chart-primary)' }} />
          <span className="tooltip-name">Index Level:</span>
          <span className="tooltip-val font-mono-num">{row?.index}</span>
        </div>
        {row?.yoy_growth !== null && row?.yoy_growth !== undefined && (
          <div className="tooltip-item-row">
            <span className="tooltip-dot" style={{ backgroundColor: 'var(--chart-secondary)' }} />
            <span className="tooltip-name">YoY Change:</span>
            <span className="tooltip-val font-mono-num">{formatPercent(row.yoy_growth, 2)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function ForecastTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="custom-chart-tooltip">
      <p className="tooltip-title">Year {label} (Projected Estimate)</p>
      <div className="tooltip-items">
        <div className="tooltip-item-row">
          <span className="tooltip-dot" style={{ backgroundColor: 'var(--chart-primary)' }} />
          <span className="tooltip-name">Projected Rate:</span>
          <span className="tooltip-val font-mono-num">
            {formatPercent(row?.projected_annual_inflation, 2)} p.a.
          </span>
        </div>
        <div className="tooltip-item-row">
          <span className="tooltip-dot" style={{ backgroundColor: 'var(--chart-warning)' }} />
          <span className="tooltip-name">Uncertainty Range:</span>
          <span className="tooltip-val font-mono-num">
            {formatPercent(row?.uncertainty_lower_bound_percent, 2)} – {formatPercent(row?.uncertainty_upper_bound_percent, 2)}
          </span>
        </div>
        <div className="tooltip-item-row">
          <span className="tooltip-dot" style={{ backgroundColor: 'var(--chart-axis)' }} />
          <span className="tooltip-name">Compounding Factor:</span>
          <span className="tooltip-val font-mono-num">{row?.cumulative_compounding_multiplier}x</span>
        </div>
      </div>
    </div>
  );
}

export default function ForecastInsightsCard({ results }) {
  const pf = results?.pythonForecasting;
  if (!pf) return null;

  const isOnline = pf.status === 'online' && !pf.isFallbackActive;
  const isSampleMode = Boolean(pf.dataSource?.is_sample_mode);
  const isVerifiedOfficial = Boolean(pf.dataSource?.is_verified_official);
  const historicalObs = pf.historical?.observations || [];
  const hasGenuineHistorical = isOnline && isVerifiedOfficial && !isSampleMode && pf.isRealDataBacked === true && historicalObs.length > 0;
  const trajectory = Array.isArray(pf.uncertaintyTrajectory) ? pf.uncertaintyTrajectory : [];

  return (
    <div className="forecast-insights-card">
      <div className="forecast-insights-header">
        <div>
          <div className="section-pill">
            <Cpu size={14} className="section-pill-icon" />
            <span>Econometric Inflation & Historical Analysis</span>
          </div>
          <h2 className="section-title">
            {isOnline
              ? `${results.assetType} Inflation Forecast & Observed Index Trend`
              : 'Deterministic Inflation Baseline (ML Fallback Active)'}
          </h2>
          <p className="section-subtitle">
            {isOnline
              ? 'Distinguishes observed historical Indian agency indices from out-of-sample model projections and uncertainty ranges.'
              : 'Python ML forecasting service is offline or unreachable; deterministic historical CAGR baseline assumptions are active.'}
          </p>
        </div>

        <span className={`forecast-mode-badge ${isOnline && isVerifiedOfficial ? 'mode-real' : 'mode-fallback'}`}>
          {isOnline
              ? isSampleMode
                ? 'Sample Mode (Not Historical)'
                : isVerifiedOfficial
                  ? 'Verified Official Index Data'
                  : 'Unverified Source Snapshot'
            : 'Deterministic Fallback'}
        </span>
      </div>

      {!isOnline ? (
        <div className="forecast-fallback-panel">
          <Info size={16} className="note-icon" />
          <div>
            <strong>Fallback Mode Notice:</strong> {pf.message || 'Python ML service unavailable.'}{' '}
            Using deterministic baseline inflation of{' '}
            <strong className="font-mono-num">{formatPercent(results.inflationRate)} p.a.</strong> for {results.assetType}.
            Historical index charts are only displayed when genuine official observations are loaded from the ML service.
          </div>
        </div>
      ) : (
        <>
          {/* Model & Source Metadata Grid */}
          <div className="forecast-meta-grid">
            <div className="forecast-meta-box">
              <span className="forecast-meta-label">Selected Model</span>
              <strong className="forecast-meta-value">{pf.selectedModel?.name || pf.forecastingModel}</strong>
              <span className="forecast-meta-sub font-mono-num">
                MAE: {pf.evaluation?.test_mae} | RMSE: {pf.evaluation?.test_rmse} | MAPE: {pf.evaluation?.test_mape ?? 'N/A'} | sMAPE: {pf.evaluation?.test_smape ?? 'N/A'}
              </span>
            </div>

            <div className="forecast-meta-box">
              <span className="forecast-meta-label">Rolling-Origin Validation</span>
              <strong className="forecast-meta-value">{pf.evaluation?.validation_method === 'expanding_window_rolling_origin' ? 'Expanding windows' : pf.evaluation?.holdout_window || 'Unavailable'}</strong>
              <span className="forecast-meta-sub">
                {pf.evaluation?.validation_folds ?? 0} folds × {pf.evaluation?.validation_horizon_quarters ?? 0} quarters; train: {pf.evaluation?.training_window || 'expanding windows'} (no future leakage)
              </span>
            </div>

            <div className="forecast-meta-box">
              <span className="forecast-meta-label">{isVerifiedOfficial ? 'Verified Official Source' : 'Claimed Source Snapshot'}</span>
              <strong className="forecast-meta-value">{pf.dataSource?.series_name}</strong>
              <span className="forecast-meta-sub">
                {pf.dataSource?.agency} ({pf.dataSource?.date_range})
              </span>
            </div>

            <div className="forecast-meta-box">
              <span className="forecast-meta-label">Geographic scope</span>
              <strong className="forecast-meta-value">National benchmark</strong>
              <span className="forecast-meta-sub">City-specific forecasts are not available without authenticated city series.</span>
            </div>
          </div>

          {Array.isArray(pf.evaluation?.multi_horizon) && pf.evaluation.multi_horizon.length > 0 && (
            <details className="forecast-multi-horizon">
              <summary>View multi-horizon validation</summary>
              <div className="forecast-horizon-grid">
                {pf.evaluation.multi_horizon.map((window) => (
                  <div className="forecast-horizon-item" key={`${window.horizon_quarters}-${window.validation_folds}`}>
                    <strong>{window.horizon_quarters} quarter{window.horizon_quarters === 1 ? '' : 's'}</strong>
                    <span>{window.validation_folds} folds · {window.selected_model}</span>
                  </div>
                ))}
              </div>
            </details>
          )}

          {pf.evaluation?.model_selection_explanation && (
            <div className="forecast-fallback-panel">
              <Info size={16} className="note-icon" />
              <div><strong>Model selection:</strong> {pf.evaluation.model_selection_explanation}</div>
            </div>
          )}

          {/* Charts Row: Historical Observed vs Projected Uncertainty */}
          <div className="forecast-charts-grid">
            {hasGenuineHistorical && (
              <div className="forecast-subchart-box">
                <div className="subchart-header">
                  <span className="subchart-tag tag-historical">
                    <Database size={12} /> Historical Observed Index
                  </span>
                  <span className="subchart-caption font-mono-num">
                    {historicalObs[0]?.period} – {historicalObs[historicalObs.length - 1]?.period} ({historicalObs.length} qtrs)
                  </span>
                </div>
                <div style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={historicalObs} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                      <defs>
                        <linearGradient id="histIdxGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--chart-secondary)" stopOpacity={0.16} />
                          <stop offset="95%" stopColor="var(--chart-secondary)" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis dataKey="period" stroke="var(--chart-axis)" fontSize={11} minTickGap={24} tickLine={false} />
                      <YAxis stroke="var(--chart-axis)" fontSize={11} tickLine={false} domain={['auto', 'auto']} />
                      <Tooltip content={<HistoricalTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="index"
                        name="Observed Index"
                        stroke="var(--chart-secondary)"
                        strokeWidth={2}
                        fill="url(#histIdxGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {trajectory.length > 0 && (
              <div className="forecast-subchart-box">
                <div className="subchart-header">
                  <span className="subchart-tag tag-projected">
                    <TrendingUp size={12} /> Projected Inflation & Uncertainty Range
                  </span>
                  <span className="subchart-caption font-mono-num">
                    {formatPercent(pf.projectedInflationRate, 2)} p.a. baseline
                  </span>
                </div>
                <div style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={trajectory} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="year"
                        stroke="var(--chart-axis)"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(y) => `Y${y}`}
                      />
                      <YAxis
                        stroke="var(--chart-axis)"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `${v}%`}
                        domain={['auto', 'auto']}
                      />
                      <Tooltip content={<ForecastTooltip />} />
                      <Legend iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="monotone"
                        dataKey="uncertainty_upper_bound_percent"
                        name="Upper Bound (%)"
                        stroke="var(--chart-warning)"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="projected_annual_inflation"
                        name="Projected Rate (%)"
                        stroke="var(--chart-primary)"
                        strokeWidth={2.5}
                        dot={{ r: 2.5 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="uncertainty_lower_bound_percent"
                        name="Lower Bound (%)"
                        stroke="var(--chart-axis)"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Limitations */}
          {Array.isArray(pf.limitations) && pf.limitations.length > 0 && (
            <div className="forecast-limitations-box">
              <div className="limitations-title">
                <AlertTriangle size={14} />
                <span>Model Limitations & Uncertainty Disclosures (Estimates, Not Guarantees)</span>
              </div>
              <ul className="limitations-list">
                {pf.limitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
