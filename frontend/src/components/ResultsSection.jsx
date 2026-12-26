import React, { useState } from 'react';
import {
  TrendingUp,
  ShieldAlert,
  Info,
  Calculator,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  AlertCircle,
} from 'lucide-react';
import { formatINR, formatCompactINR, formatPercent, formatYears } from '../utils/formatters';

export default function ResultsSection({ results, apiSource = 'backend' }) {
  const [showFormulaDetails, setShowFormulaDetails] = useState(false);

  if (!results) return null;

  const {
    todayPrice,
    years,
    inflationRate,
    futurePrice,
    priceIncrease,
    compoundingFactor,
    downPayment,
    downPaymentPercent,
    loanAmount,
    emi,
    tenureYears,
    totalInterestPayable,
    totalLoanRepayment,
    recommendedIncome,
    monthlySavingsTarget,
    pythonForecasting,
    appreciationRateSource,
  } = results;

  const isMlOnline = pythonForecasting && pythonForecasting.status === 'online';
  const isFallback = !pythonForecasting || pythonForecasting.isFallbackActive;
  const rateSourceLabel = {
    user_defined: 'Your entered appreciation rate',
    source_reconciled_model: 'Source-reconciled model planning rate',
    unverified_model: 'Unverified model scenario',
    sample_model: 'Synthetic sample-model scenario',
    deterministic_fallback: 'Deterministic fallback assumption',
  }[appreciationRateSource] || 'Planning assumption';

  return (
    <div className="results-wrapper">
      {/* Illustrative Disclaimer Notice */}
      <div className="illustrative-banner" role="status">
        <div className="banner-icon-col">
          <ShieldAlert size={18} className="banner-icon" />
        </div>
        <div className="banner-text">
          <strong className="banner-title">Illustrative Projections & Planning Engine</strong>
          <span className="banner-description">
            {rateSourceLabel}: {formatPercent(inflationRate)} p.a. These are illustrative calculations, not property-specific forecasts, bank approval or guarantees.
          </span>
        </div>
      </div>

      {/* Python ML Service Status Banner */}
      {isMlOnline ? (
        <div className="python-online-banner" role="status">
          <div className="online-banner-icon-col">
            <Cpu size={16} className="text-green" />
          </div>
          <div className="online-banner-text">
            <span className="online-badge-pill">Python ML Engine: Online</span>
            <span className="online-desc-inline">
              Model: <strong>{pythonForecasting.forecastingModel}</strong> on {pythonForecasting.dataSource?.is_verified_official ? 'verified official' : 'unverified'} {pythonForecasting.dataSource?.agency} series ({pythonForecasting.dataSource?.series_name}). 
              Rolling-origin MAE: <strong>{pythonForecasting.evaluation?.test_mae}</strong> | RMSE: <strong>{pythonForecasting.evaluation?.test_rmse}</strong>.
              {Number.isInteger(pythonForecasting.evaluation?.validation_folds) && (
                <> Validation: {pythonForecasting.evaluation.validation_folds} folds at {pythonForecasting.evaluation.validation_horizon_quarters} quarters.</>
              )}
              {pythonForecasting.modelRateApplied === false && <> The model estimate is shown separately; it was not used in this plan.</>}
              {pythonForecasting.planningRateConstraints?.applied && Number.isFinite(pythonForecasting.rawProjectedInflationRate) && Number.isFinite(pythonForecasting.planningInflationRate) && (
                <> Raw model estimate: {formatPercent(pythonForecasting.rawProjectedInflationRate)}; bounded planning rate: {formatPercent(pythonForecasting.planningInflationRate)}.</>
              )}
            </span>
          </div>
        </div>
      ) : (
        <div className="python-fallback-banner" role="status">
          <div className="fallback-banner-icon-col">
            <Info size={16} className="text-amber" />
          </div>
          <div className="fallback-banner-text">
            <span className="fallback-badge-pill">Python Forecasting: Fallback Mode</span>
            <span className="fallback-desc-inline">
              {pythonForecasting?.message || 'Deterministic compounding baseline model is actively utilized.'}
            </span>
          </div>
        </div>
      )}

      {/* Main Results Grid */}
      <div className="results-cards-grid">
        {/* Card 1: Illustrative Future Price */}
        <div className="result-card highlight-card">
          <div className="result-card-header">
            <span className="result-card-label">Illustrative Future Cost</span>
            <span className="result-card-badge">In {formatYears(years)}</span>
          </div>

          <div className="result-metric-large font-mono-num">
            {formatINR(futurePrice)}
          </div>

          <div className="result-sub-detail">
            <div className="inflation-delta">
              <TrendingUp size={14} className="text-green" />
              <span>+{formatCompactINR(priceIncrease)} inflation surge</span>
            </div>
            <span className="multiplier-tag font-mono-num">
              {compoundingFactor.toFixed(2)}x today's cost
            </span>
          </div>

          <div className="result-card-footer">
            <span>Today's cost: <strong>{formatINR(todayPrice)}</strong></span>
            <span>Rate: <strong>{formatPercent(inflationRate)} p.a.</strong> {isMlOnline ? '(ML Forecast)' : '(Baseline)'}</span>
          </div>
        </div>

        {/* Card 2: Required Down Payment */}
        <div className="result-card">
          <div className="result-card-header">
            <span className="result-card-label">Target Down Payment</span>
            <span className="result-card-badge badge-neutral">{downPaymentPercent}% Target</span>
          </div>

          <div className="result-metric-large font-mono-num">
            {formatINR(downPayment)}
          </div>

          <div className="result-sub-detail">
            <span className="detail-compact font-mono-num">
              {formatCompactINR(downPayment)} cash equity required upfront
            </span>
          </div>

          <div className="result-card-footer">
            <span>Formula: <code>Future Cost × DP %</code></span>
          </div>
        </div>

        {/* Card 3: Estimated Loan Amount */}
        <div className="result-card">
          <div className="result-card-header">
            <span className="result-card-label">Loan Principal</span>
            <span className="result-card-badge badge-neutral">{100 - Number(downPaymentPercent)}% Financed</span>
          </div>

          <div className="result-metric-large font-mono-num">
            {formatINR(loanAmount)}
          </div>

          <div className="result-sub-detail">
            <span className="detail-compact font-mono-num">
              Principal for {formatYears(tenureYears)} ({Number(tenureYears) * 12} EMIs)
            </span>
          </div>

          <div className="result-card-footer">
            <span>Formula: <code>Future Cost − Down Payment</code></span>
          </div>
        </div>

        {/* Card 4: Estimated Monthly EMI */}
        <div className="result-card highlight-accent-card">
          <div className="result-card-header">
            <span className="result-card-label">Estimated Monthly EMI</span>
            <span className="result-card-badge badge-green font-mono-num">{formatPercent(results.interestRate)} p.a.</span>
          </div>

          <div className="result-metric-large text-accent font-mono-num">
            {formatINR(emi)}
            <span className="metric-per-month">/mo</span>
          </div>

          <div className="result-sub-detail">
            <span className="detail-compact font-mono-num">
              Total interest: {formatCompactINR(totalInterestPayable)} over tenure
            </span>
          </div>

          <div className="result-card-footer">
            <span>Total repayment: <strong>{formatINR(totalLoanRepayment)}</strong></span>
          </div>
        </div>

        {/* Card 5: Recommended Monthly Income */}
        <div className="result-card">
          <div className="result-card-header">
            <span className="result-card-label">Required Monthly Income</span>
            <span className="result-card-badge badge-neutral">40% Planning Reference</span>
          </div>

          <div className="result-metric-large font-mono-num">
            {formatINR(recommendedIncome)}
            <span className="metric-per-month">/mo</span>
          </div>

          <div className="result-sub-detail">
            <span className="detail-compact font-mono-num">
              ~{formatCompactINR(recommendedIncome * 12)} / year take-home guideline
            </span>
          </div>

          <div className="result-card-footer">
            <span>Planning guideline: <code>EMI / 0.40</code> (not universal rule).</span>
          </div>
        </div>

        {/* Card 6: Disciplined Monthly Savings Target */}
        <div className="result-card">
          <div className="result-card-header">
            <span className="result-card-label">Required Monthly SIP</span>
            <span className="result-card-badge badge-green">8.0% Assumed Return</span>
          </div>

          <div className="result-metric-large text-accent font-mono-num">
            {formatINR(monthlySavingsTarget)}
            <span className="metric-per-month">/mo</span>
          </div>

          <div className="result-sub-detail">
            <span className="detail-compact font-mono-num">
              Accumulates {formatINR(downPayment)} over {formatYears(years)}
            </span>
          </div>

          <div className="result-card-footer">
            <span>Uses an assumed 8% p.a. return for planning only; not guaranteed or tied to a specific fund.</span>
          </div>
        </div>
      </div>

      {/* Formula & Assumptions Reference Accordion */}
      <div className="formula-disclosure-card">
        <button
          type="button"
          onClick={() => setShowFormulaDetails(!showFormulaDetails)}
          className="formula-toggle-btn"
          aria-expanded={showFormulaDetails}
        >
          <div className="formula-toggle-title">
            <Calculator size={16} className="text-accent" />
            <span>Mathematical Methodology, Data Sources & Uncertainty Governance</span>
          </div>
          {showFormulaDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showFormulaDetails && (
          <div className="formula-details-content">
            <div className="formula-grid">
              <div className="formula-box">
                <span className="formula-name">1. Future Asset Cost</span>
                <code className="formula-code">Future Cost = Today's Cost × (1 + r)^n</code>
                <p className="formula-desc">
                  Compounded annually where <em>r</em> is the annual asset inflation rate and <em>n</em> is horizon in years.
                </p>
              </div>

              <div className="formula-box">
                <span className="formula-name">2. Down Payment & Loan Principal</span>
                <code className="formula-code">Down Payment = Future Cost × DP %</code>
                <code className="formula-code">Loan Principal = Future Cost − Down Payment</code>
                <p className="formula-desc">
                  Calculates required equity capital and financed bank loan principal.
                </p>
              </div>

              <div className="formula-box">
                <span className="formula-name">3. Reducing-Balance EMI</span>
                <code className="formula-code">EMI = [P · r_m · (1 + r_m)^N] / [(1 + r_m)^N − 1]</code>
                <p className="formula-desc">
                  Standard retail amortisation formula. Safely collapses to <code>P / N</code> when interest rate is 0%, and <code>0</code> when duration is 0.
                </p>
              </div>

              <div className="formula-box">
                <span className="formula-name">4. Required Income (FOIR Guideline)</span>
                <code className="formula-code">Required Income = EMI / 0.40</code>
                <p className="formula-desc">
                  The 40% ratio is an illustrative personal-planning reference within a broader range of lender practices. It is not a statutory rule, universal lending requirement or approval guarantee.
                </p>
              </div>

              <div className="formula-box">
                <span className="formula-name">5. Monthly SIP Accumulation</span>
                <code className="formula-code">SIP = DP / [((1 + r_s)^N − 1) / r_s · (1 + r_s)]</code>
                <p className="formula-desc">
                  Annuity-due compounding using an explicitly stated 8.0% p.a. planning assumption. The return is not guaranteed and is not tied to a particular fund category. Gracefully handles 0% return and 0 years.
                </p>
              </div>

              <div className="formula-box">
                <span className="formula-name">6. MoSPI CPI vs. Asset Inflation Governance</span>
                <p className="formula-desc">
                  <strong>Important Notice:</strong> General MoSPI CPI is NOT a direct house or vehicle price index. General CPI Housing strictly tracks urban tenant rent, whereas freehold property acquisition compounds with land scarcity and construction raw materials. Residential real estate is tracked via the <strong>RBI All-India House Price Index (HPI)</strong>, and automobiles via <strong>DPIIT WPI Motor Vehicles</strong>.
                </p>
              </div>

              <div className="formula-box">
                <span className="formula-name">7. Rolling-Origin Model Evaluation</span>
                <p className="formula-desc">
                  Models are compared using expanding-window rolling-origin validation with identical forecast origins and horizons. No random shuffling is performed, preventing temporal data leakage. RMSE is primary; when models are within 2% RMSE, the simpler model is preferred.
                </p>
              </div>

              <div className="formula-box">
                <span className="formula-name">8. Long-Horizon Compounding Uncertainty</span>
                <p className="formula-desc">
                  Forecast variance expands with <code>sqrt(horizon)</code>. Over horizons of 5–25 years, compounding spreads widen substantially due to macroeconomic regime changes, RBI repo rate cycles, and urban land reforms.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
