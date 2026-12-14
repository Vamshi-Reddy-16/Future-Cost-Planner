import React from 'react';
import { Layers, ArrowRight, Check, TrendingUp, Info } from 'lucide-react';
import { formatINR, formatCompactINR, formatPercent, formatYears } from '../utils/formatters';

export default function ScenarioComparison({ scenarios, years }) {
  if (!scenarios || scenarios.length === 0) return null;

  return (
    <div className="scenarios-section">
      <div className="section-header-block">
        <div className="section-title-group">
          <div className="section-pill">
            <Layers size={14} className="section-pill-icon" />
            <span>Sensitivity Analysis</span>
          </div>
          <h2 className="section-title">Scenario Comparison: Low, Base & High</h2>
          <p className="section-subtitle">
            Fixed sensitivity assumptions—not ML forecasts—show how different inflation paths and illustrative loan-rate adjustments affect capital requirements over {formatYears(years)}.
          </p>
        </div>
      </div>

      <div className="scenario-cards-grid">
        {scenarios.map((sc) => {
          const isBase = sc.key === 'medium';

          return (
            <div
              key={sc.key}
              className={`scenario-card ${isBase ? 'scenario-base-card' : ''}`}
            >
              {isBase && (
                <div className="base-tag-banner">
                  <Check size={12} strokeWidth={3} />
                  <span>Recommended Baseline Scenario</span>
                </div>
              )}

              <div className="scenario-card-top">
                <div>
                  <h3 className="scenario-name">{sc.name}</h3>
                  <span className={`scenario-badge badge-${sc.key}`}>
                    {sc.badge} ({formatPercent(sc.inflationRate)} p.a.)
                  </span>
                </div>
                <div className="scenario-interest-box">
                  <span className="sc-rate-label">Loan Rate</span>
                  <span className="sc-rate-val font-mono-num">{formatPercent(sc.interestRate)}</span>
                </div>
              </div>

              <p className="scenario-summary-desc">{sc.description}</p>

              <div className="scenario-metrics-list">
                <div className="sc-metric-row highlight-row">
                  <span className="sc-m-label">Projected Future Price</span>
                  <div className="sc-m-val-group">
                    <span className="sc-m-val font-mono-num">{formatINR(sc.futurePrice)}</span>
                    <span className="sc-m-delta font-mono-num">
                      +{formatCompactINR(sc.priceDifference)}
                    </span>
                  </div>
                </div>

                <div className="sc-metric-row">
                  <span className="sc-m-label">Target Down Payment</span>
                  <span className="sc-m-val font-mono-num">{formatINR(sc.downPayment)}</span>
                </div>

                <div className="sc-metric-row">
                  <span className="sc-m-label">Principal Loan Needed</span>
                  <span className="sc-m-val font-mono-num">{formatINR(sc.loanAmount)}</span>
                </div>

                <div className="sc-metric-row highlight-subtle-row">
                  <span className="sc-m-label">Estimated Monthly EMI</span>
                  <span className="sc-m-val text-accent font-mono-num">
                    {formatINR(sc.emi)} <span className="sc-sub">/mo</span>
                  </span>
                </div>

                <div className="sc-metric-row">
                  <span className="sc-m-label">Recommended Income</span>
                  <span className="sc-m-val font-mono-num">
                    {formatINR(sc.recommendedIncome)} <span className="sc-sub">/mo</span>
                  </span>
                </div>

                <div className="sc-metric-row">
                  <span className="sc-m-label">Required Monthly Savings</span>
                  <span className="sc-m-val font-mono-num">
                    {formatINR(sc.monthlySavings)} <span className="sc-sub">/mo</span>
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="scenario-footer-note">
        <Info size={14} className="note-icon" />
        <span>
          Note: Scenario loan-rate adjustments are fixed sensitivities (+0.75% high, -0.5% low); they are illustrative and separate from the ML forecast.
        </span>
      </div>
    </div>
  );
}
