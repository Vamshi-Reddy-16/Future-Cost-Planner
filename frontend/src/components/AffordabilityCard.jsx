import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, UserCheck, TrendingUp } from 'lucide-react';
import { formatINR, formatCompactINR, formatPercent } from '../utils/formatters';

export default function AffordabilityCard({ results, salaryGrowthRate }) {
  if (!results || !results.affordability) return null;

  const { affordability, currentMonthlyIncome, recommendedIncome, emi, assumptions } = results;
  const {
    emiRatio,
    incomeGap,
    projectedMonthlyIncome,
    projectedEmiRatio,
    closesIncomeGap,
    status,
    statusText,
    statusDescription,
  } = affordability;
  const effectiveGrowthRate =
    salaryGrowthRate !== undefined && salaryGrowthRate !== ''
      ? Number(salaryGrowthRate)
      : (assumptions?.assumedSalaryGrowthRate ?? 7.5);

  const getStatusIcon = () => {
    switch (status) {
      case 'comfortable':
        return <CheckCircle2 size={18} className="status-badge-icon text-green" />;
      case 'moderate':
        return <AlertCircle size={18} className="status-badge-icon text-amber" />;
      case 'stretched':
        return <AlertTriangle size={18} className="status-badge-icon text-red" />;
      default:
        return null;
    }
  };

  return (
    <div className={`affordability-panel status-${status}`}>
      <div className="affordability-top-row">
        <div className="affordability-header-info">
          <div className="affordability-status-badge">
            {getStatusIcon()}
            <span>Affordability Check: {statusText}</span>
          </div>
          <p className="affordability-desc">{statusDescription}</p>
        </div>

        <div className="affordability-metrics-group">
          <div className="afford-metric-box">
            <span className="afford-metric-label">Your Current Net Income</span>
            <span className="afford-metric-val font-mono-num">{formatINR(currentMonthlyIncome)}/mo</span>
          </div>
          <div className="afford-metric-box">
            <span className="afford-metric-label">Projected EMI Share (FOIR)</span>
            <span className="afford-metric-val font-mono-num">{formatPercent(emiRatio, 1)} of Income</span>
          </div>
        </div>
      </div>

      <div className="affordability-progress-container">
        <div className="progress-bar-labels">
          <span>0%</span>
          <span className="benchmark-marker">35% Reference</span>
          <span className="benchmark-marker-max">50% Reference</span>
          <span>100%</span>
        </div>
        <div className="progress-track">
          <div
            className={`progress-fill progress-${status}`}
            style={{ width: `${Math.min(100, Math.max(5, emiRatio))}%` }}
          />
        </div>
      </div>

      <div className="affordability-insights">
        {incomeGap > 0 ? (
          <p className="insight-text">
            <strong>Income Gap:</strong> Your target EMI of {formatINR(emi)}/mo corresponds to a prudent guideline net monthly income of{' '}
            <strong className="font-mono-num">{formatINR(recommendedIncome)}</strong>.{' '}
            {projectedMonthlyIncome ? (
              <>
                At an illustrative <strong className="font-mono-num">{formatPercent(effectiveGrowthRate)} p.a.</strong> salary growth assumption,
                your projected income in Year {results.years} is <strong className="font-mono-num">{formatINR(projectedMonthlyIncome)}/mo</strong>{' '}
                (EMI share ~{formatPercent(projectedEmiRatio, 1)}), which{' '}
                {closesIncomeGap
                  ? 'would meet this planning reference before the target date.'
                  : 'still leaves a shortfall—consider a higher down payment or longer tenure.'}
              </>
            ) : (
              <>
                If your salary grows at the rate you entered, your projected monthly earnings may help close this planning gap before the target date.
              </>
            )}
          </p>
        ) : (
          <p className="insight-text text-green-dark">
            <strong>Within Planning Reference:</strong> Your current monthly income of {formatINR(currentMonthlyIncome)} is within the 40% FOIR planning reference for this estimate
            {projectedMonthlyIncome
              ? ` (projected ${formatINR(projectedMonthlyIncome)}/mo in Year ${results.years} at ${formatPercent(effectiveGrowthRate)} p.a. assumed growth)`
              : ''}. Continuing disciplined savings for your down payment will put you in a prime position.
          </p>
        )}
        <p className="affordability-guideline-note">
          * Planning note: 40% FOIR and {formatPercent(effectiveGrowthRate)} p.a. salary growth are illustrative assumptions, not universal lending rules, approval criteria or guaranteed increments.
        </p>
      </div>
    </div>
  );
}
