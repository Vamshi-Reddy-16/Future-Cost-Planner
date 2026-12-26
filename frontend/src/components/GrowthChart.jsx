import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { LineChart as LineChartIcon, Info } from 'lucide-react';
import { formatCompactINR, formatINR, formatPercent } from '../utils/formatters';

// Custom Tooltip component for Recharts
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="custom-chart-tooltip">
      <p className="tooltip-title">{label}</p>
      <div className="tooltip-items">
        {payload.map((item) => (
          <div key={item.dataKey} className="tooltip-item-row">
            <span
              className="tooltip-dot"
              style={{ backgroundColor: item.color || item.stroke }}
            />
            <span className="tooltip-name">{item.name}:</span>
            <span className="tooltip-val font-mono-num">
              {formatINR(item.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function GrowthChart({
  chartData,
  assetType,
  inflationRate,
  currentMonthlyIncome,
  salaryGrowthRate = 7.5,
  onSalaryGrowthChange,
}) {
  const [viewMode, setViewMode] = useState('assetGrowth'); // 'assetGrowth' or 'incomeVsAsset'
  const hasIncome = Boolean(currentMonthlyIncome && Number(currentMonthlyIncome) > 0);
  const effectiveViewMode = hasIncome ? viewMode : 'assetGrowth';
  const displaySalaryRate =
    salaryGrowthRate !== '' && salaryGrowthRate !== undefined && Number.isFinite(Number(salaryGrowthRate))
      ? Number(salaryGrowthRate)
      : 7.5;

  if (!chartData || chartData.length === 0) return null;

  return (
    <div className="chart-card">
      <div className="chart-header-block">
        <div>
          <div className="section-pill">
            <LineChartIcon size={14} className="section-pill-icon" />
            <span>Compounding Trajectory</span>
          </div>
          <h2 className="section-title">Growth & Projection Trajectory</h2>
          <p className="section-subtitle">
            Visualize how the price of your target {assetType.toLowerCase()} compounds year-on-year against your required capital.
          </p>
        </div>

        {hasIncome && (
          <div className="chart-controls-col">
            <div className="chart-view-toggle">
              <button
                type="button"
                className={`toggle-btn ${effectiveViewMode === 'assetGrowth' ? 'active' : ''}`}
                onClick={() => setViewMode('assetGrowth')}
              >
                Asset & Down Payment
              </button>
              <button
                type="button"
                className={`toggle-btn ${effectiveViewMode === 'incomeVsAsset' ? 'active' : ''}`}
                onClick={() => setViewMode('incomeVsAsset')}
              >
                Salary Growth vs Asset
              </button>
            </div>

            {effectiveViewMode === 'incomeVsAsset' && onSalaryGrowthChange && (
              <div className="chart-assumption-inline">
                <label htmlFor="chart-salary-hike" className="chart-assumption-label">
                  Assumed Salary Hike (Illustrative):
                </label>
                <div className="chart-assumption-input-wrap">
                  <input
                    id="chart-salary-hike"
                    type="number"
                    min="0"
                    max="25"
                    step="0.5"
                    value={salaryGrowthRate}
                    onChange={(e) => onSalaryGrowthChange(e.target.value)}
                    className="chart-assumption-input font-mono-num"
                  />
                  <span className="chart-assumption-unit">% p.a.</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="chart-container" style={{ width: '100%', height: 380 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 20, right: 30, left: 15, bottom: 20 }}
          >
            <defs>
              <linearGradient id="assetGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-primary)" stopOpacity={0.12} />
                <stop offset="95%" stopColor="var(--chart-primary)" stopOpacity={0.00} />
              </linearGradient>
              <linearGradient id="dpGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-secondary)" stopOpacity={0.15} />
                <stop offset="95%" stopColor="var(--chart-secondary)" stopOpacity={0.00} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />

            <XAxis
              dataKey="yearLabel"
              stroke="var(--chart-axis)"
              fontSize={12}
              tickLine={false}
              axisLine={{ stroke: 'var(--chart-grid)' }}
            />

            <YAxis
              stroke="var(--chart-axis)"
              fontSize={12}
              tickLine={false}
              axisLine={{ stroke: 'var(--chart-grid)' }}
              tickFormatter={(val) => formatCompactINR(val)}
            />

            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ paddingTop: '15px' }}
              iconType="circle"
              iconSize={8}
            />

            {effectiveViewMode === 'assetGrowth' ? (
              <>
                <Area
                  type="monotone"
                  dataKey="assetPrice"
                  name={`Projected ${assetType} Price (${formatPercent(inflationRate)} inflation)`}
                  stroke="var(--chart-primary)"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#assetGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="downPaymentTarget"
                  name="Required Down Payment Target"
                  stroke="var(--chart-secondary)"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#dpGradient)"
                />
              </>
            ) : (
              <>
                <Line
                  type="monotone"
                  dataKey="assetPrice"
                  name={`Projected ${assetType} Price (${formatPercent(inflationRate)} p.a.)`}
                  stroke="var(--chart-primary)"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: 'var(--chart-primary)' }}
                />
                <Area
                  type="monotone"
                  dataKey="annualIncome"
                  name={`Projected Annual Salary (at ${formatPercent(displaySalaryRate)} p.a. hike)`}
                  stroke="var(--chart-secondary)"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#dpGradient)"
                  dot={{ r: 3, fill: 'var(--chart-secondary)' }}
                />
                <Line
                  type="monotone"
                  dataKey="downPaymentTarget"
                  name="Down Payment Target"
                  stroke="var(--chart-warning)"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="chart-footer-note">
        <Info size={14} className="note-icon" />
        <span>
          {hasIncome
            ? `Illustrative projection assuming ${formatPercent(displaySalaryRate)} p.a. salary growth and ${formatPercent(inflationRate)} p.a. asset inflation compounding (assumptions are editable and not guaranteed).`
            : `Illustrative projection showing ${formatPercent(inflationRate)} p.a. compounding of asset price and down payment target over time. Add your current monthly income above to compare salary growth.`}
        </span>
      </div>
    </div>
  );
}
