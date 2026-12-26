import React from 'react';
import { Building2, Car, RotateCcw, AlertTriangle, HelpCircle, ArrowRight } from 'lucide-react';
import { ASSET_TYPES, ASSET_CONFIG } from '../utils/constants';
import { shouldRenderAssetCard } from '../utils/releaseFlags';
import { formatINR, formatToIndianWords, formatPercent } from '../utils/formatters';

export default function PlanningForm({
  formData,
  errors,
  salaryGrowthRate = 7.5,
  onChange,
  onSalaryGrowthChange,
  onAssetTypeSelect,
  onReset,
  onPresetPriceSelect,
  showAutomobile = false,
}) {
  const currentConfig = ASSET_CONFIG[formData.assetType] || ASSET_CONFIG.Flat;
  const priceInWords = formatToIndianWords(formData.todayPrice);
  const incomeInWords = formatToIndianWords(formData.currentMonthlyIncome);

  return (
    <div className="planner-card">
      <div className="card-header-row">
        <div>
          <h2 className="card-title">Asset Planning Inputs</h2>
          <p className="card-subtitle">
            Start with your property goal, then add only the assumptions you know. All rates are planning inputs.
          </p>
        </div>

        <div className="form-group">
          <div className="label-with-helper"><label htmlFor="customInflationRate" className="form-label">Assumed Annual Property Appreciation <span className="optional-tag">(Optional)</span></label><span className="label-badge">User-defined</span></div>
          <div className="input-with-affix"><input id="customInflationRate" name="customInflationRate" type="number" min="-10" max="25" step="0.1" value={formData.customInflationRate ?? ''} onChange={(e) => onChange('customInflationRate', e.target.value)} className={`form-input font-mono-num ${errors.customInflationRate ? 'input-error' : ''}`} placeholder="Leave blank for baseline" /><span className="input-suffix">% p.a.</span></div>
          {errors.customInflationRate && <p className="field-error-msg" role="alert"><AlertTriangle size={13} />{errors.customInflationRate}</p>}
          <p className="form-help-text">Use a personal planning assumption. It is not an authenticated housing forecast.</p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="btn-text-action"
          title="Reset to default benchmark values"
        >
          <RotateCcw size={14} />
          <span>Reset Defaults</span>
        </button>
      </div>

      <form className="planner-form" onSubmit={(e) => e.preventDefault()}>
        {/* Asset Type Selector */}
        <div className="form-group">
          <label className="form-label" id="asset-type-label">
            Target Asset Category
          </label>
          <div className={`asset-type-grid ${showAutomobile ? 'has-automobile' : 'housing-only'}`} role="radiogroup" aria-labelledby="asset-type-label">
            {shouldRenderAssetCard(ASSET_TYPES.FLAT, showAutomobile) && <button
              type="button"
              role="radio"
              aria-checked={formData.assetType === ASSET_TYPES.FLAT}
              className={`asset-type-btn ${formData.assetType === ASSET_TYPES.FLAT ? 'active' : ''}`}
              onClick={() => onAssetTypeSelect(ASSET_TYPES.FLAT)}
            >
              <div className="asset-icon-box">
                <Building2 size={20} />
              </div>
              <div className="asset-btn-content">
                <span className="asset-btn-title">Residential Flat</span>
                <span className="asset-btn-desc">Apartment, Villa or Plot</span>
              </div>
            </button>}

            {shouldRenderAssetCard(ASSET_TYPES.CAR, showAutomobile) && <button
              type="button"
              role="radio"
              aria-checked={formData.assetType === ASSET_TYPES.CAR}
              className={`asset-type-btn ${formData.assetType === ASSET_TYPES.CAR ? 'active' : ''}`}
              onClick={() => onAssetTypeSelect(ASSET_TYPES.CAR)}
            >
              <div className="asset-icon-box">
                <Car size={20} />
              </div>
              <div className="asset-btn-content">
                <span className="asset-btn-title">Car / Vehicle</span>
                <span className="asset-btn-desc">EV, SUV or Sedan</span>
              </div>
            </button>}
          </div>
        </div>

        {/* Today's Price Input */}
        <div className="form-group">
          <div className="label-with-helper">
            <label htmlFor="todayPrice" className="form-label">
              Today's Market Price (₹ INR)
            </label>
            {priceInWords && (
              <span className="input-words-pill font-mono-num">
                {priceInWords}
              </span>
            )}
          </div>

          <div className="input-with-affix">
            <span className="input-affix">₹</span>
            <input
              id="todayPrice"
              name="todayPrice"
              type="number"
              min="100000"
              max="500000000"
              step="50000"
              value={formData.todayPrice}
              onChange={(e) => onChange('todayPrice', e.target.value)}
              className={`form-input font-mono-num ${errors.todayPrice ? 'input-error' : ''}`}
              placeholder="e.g. 8500000"
              aria-invalid={!!errors.todayPrice}
            />
          </div>

          {errors.todayPrice && (
            <p className="field-error-msg" role="alert">
              <AlertTriangle size={13} />
              {errors.todayPrice}
            </p>
          )}

          {/* Quick preset chips */}
          <div className="quick-chips-row">
            <span className="quick-chips-label">Quick select:</span>
            {currentConfig.quickPrices.map((preset) => (
              <button
                key={preset.value}
                type="button"
                className={`quick-chip-btn ${Number(formData.todayPrice) === preset.value ? 'chip-active' : ''}`}
                onClick={() => onPresetPriceSelect(preset.value)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Years Until Purchase & Down Payment Row */}
        <div className="form-grid-2">
          {/* Years Until Purchase */}
          <div className="form-group">
            <div className="label-with-helper">
              <label htmlFor="years" className="form-label">
                Years Until Purchase
              </label>
              <span className="label-badge font-mono-num">
                {formData.years} {Number(formData.years) === 1 ? 'Year' : 'Years'}
              </span>
            </div>

            <div className="slider-with-number">
              <input
                id="years-slider"
                type="range"
                min="1"
                max="15"
                step="1"
                value={formData.years}
                onChange={(e) => onChange('years', e.target.value)}
                className="form-range"
                aria-label="Years slider"
              />
              <input
                id="years"
                name="years"
                type="number"
                min="1"
                max="25"
                value={formData.years}
                onChange={(e) => onChange('years', e.target.value)}
                className={`form-input range-companion-input font-mono-num ${errors.years ? 'input-error' : ''}`}
              />
            </div>
            {errors.years && (
              <p className="field-error-msg" role="alert">
                <AlertTriangle size={13} />
                {errors.years}
              </p>
            )}
            <p className="form-help-text">Planned purchase horizon from today.</p>
          </div>

          {/* Down Payment % */}
          <div className="form-group">
            <div className="label-with-helper">
              <label htmlFor="downPaymentPercent" className="form-label">
                Down Payment Target (%)
              </label>
              <span className="label-badge font-mono-num">
                {formData.downPaymentPercent}%
              </span>
            </div>

            <div className="slider-with-number">
              <input
                id="downPaymentPercent-slider"
                type="range"
                min="10"
                max="60"
                step="5"
                value={formData.downPaymentPercent}
                onChange={(e) => onChange('downPaymentPercent', e.target.value)}
                className="form-range"
                aria-label="Down payment percentage slider"
              />
              <div className="input-with-affix range-companion-wrapper">
                <input
                  id="downPaymentPercent"
                  name="downPaymentPercent"
                  type="number"
                  min="5"
                  max="90"
                  step="1"
                  value={formData.downPaymentPercent}
                  onChange={(e) => onChange('downPaymentPercent', e.target.value)}
                  className={`form-input range-companion-input font-mono-num ${errors.downPaymentPercent ? 'input-error' : ''}`}
                />
                <span className="input-suffix">%</span>
              </div>
            </div>
            {errors.downPaymentPercent && (
              <p className="field-error-msg" role="alert">
                <AlertTriangle size={13} />
                {errors.downPaymentPercent}
              </p>
            )}
            <p className="form-help-text">Typically 20% for Indian Home Loans, 15–25% for Car Loans.</p>
          </div>
        </div>

        {/* Loan Interest Rate & Tenure Row */}
        <div className="form-grid-2">
          {/* Annual Loan Interest Rate */}
          <div className="form-group">
            <div className="label-with-helper">
              <label htmlFor="interestRate" className="form-label">
                Annual Loan Interest Rate (% p.a.)
              </label>
              <span className="label-badge font-mono-num">
                {formatPercent(formData.interestRate)}
              </span>
            </div>

            <div className="input-with-affix">
              <input
                id="interestRate"
                name="interestRate"
                type="number"
                min="2"
                max="25"
                step="0.1"
                value={formData.interestRate}
                onChange={(e) => onChange('interestRate', e.target.value)}
                className={`form-input font-mono-num ${errors.interestRate ? 'input-error' : ''}`}
                placeholder="8.5"
              />
              <span className="input-suffix">%</span>
            </div>
            {errors.interestRate && (
              <p className="field-error-msg" role="alert">
                <AlertTriangle size={13} />
                {errors.interestRate}
              </p>
            )}
            <p className="form-help-text">
              Enter the rate offered or assumed for your planning case; rates vary by lender, borrower and time.
            </p>
          </div>

          {/* Loan Tenure */}
          <div className="form-group">
            <div className="label-with-helper">
              <label htmlFor="tenureYears" className="form-label">
                Loan Tenure (Years)
              </label>
              <span className="label-badge font-mono-num">
                {formData.tenureYears} Years ({Number(formData.tenureYears) * 12} EMIs)
              </span>
            </div>

            <div className="input-with-affix">
              <input
                id="tenureYears"
                name="tenureYears"
                type="number"
                min="1"
                max={currentConfig.maxTenureYears}
                step="1"
                value={formData.tenureYears}
                onChange={(e) => onChange('tenureYears', e.target.value)}
                className={`form-input font-mono-num ${errors.tenureYears ? 'input-error' : ''}`}
              />
              <span className="input-suffix">Years</span>
            </div>
            {errors.tenureYears && (
              <p className="field-error-msg" role="alert">
                <AlertTriangle size={13} />
                {errors.tenureYears}
              </p>
            )}
            <p className="form-help-text">Standard: 20–25 yrs for Flat, 5–7 yrs for Car.</p>
          </div>
        </div>

        {/* Optional Current Monthly Income & Salary Growth Assumption */}
        <div className="form-group income-optional-group">
          <div className="label-with-helper">
            <label htmlFor="currentMonthlyIncome" className="form-label">
              Current Net Monthly Income <span className="optional-tag">(Optional)</span>
            </label>
            {incomeInWords && (
              <span className="input-words-pill font-mono-num">
                {incomeInWords} / mo
              </span>
            )}
          </div>

          <div className="input-with-affix">
            <span className="input-affix">₹</span>
            <input
              id="currentMonthlyIncome"
              name="currentMonthlyIncome"
              type="number"
              min="0"
              max="100000000"
              step="10000"
              value={formData.currentMonthlyIncome || ''}
              onChange={(e) => onChange('currentMonthlyIncome', e.target.value)}
              className={`form-input font-mono-num ${errors.currentMonthlyIncome ? 'input-error' : ''}`}
              placeholder="e.g. 150000"
              aria-invalid={!!errors.currentMonthlyIncome}
            />
          </div>
          {errors.currentMonthlyIncome && (
            <p className="field-error-msg" role="alert">
              <AlertTriangle size={13} />
              {errors.currentMonthlyIncome}
            </p>
          )}
          <p className="form-help-text">
            Enter your in-hand monthly salary to compare against an illustrative FOIR (Fixed Obligation to Income Ratio) planning reference.
          </p>

          {/* Editable Salary Growth Assumption */}
          {onSalaryGrowthChange && (
            <div className="salary-assumption-block">
              <div className="label-with-helper">
                <label htmlFor="salaryGrowthRate" className="form-label">
                  Assumed Annual Salary Hike <span className="optional-tag">(Illustrative Assumption)</span>
                </label>
                <span className="label-badge font-mono-num">
                  {formatPercent(salaryGrowthRate)} p.a.
                </span>
              </div>

              <div className="slider-with-number">
                <input
                  id="salaryGrowthRate-slider"
                  type="range"
                  min="0"
                  max="20"
                  step="0.5"
                  value={salaryGrowthRate === '' ? 0 : salaryGrowthRate}
                  onChange={(e) => onSalaryGrowthChange(e.target.value)}
                  className="form-range"
                  aria-label="Assumed annual salary growth rate slider"
                />
                <div className="input-with-affix range-companion-wrapper">
                  <input
                    id="salaryGrowthRate"
                    name="salaryGrowthRate"
                    type="number"
                    min="0"
                    max="25"
                    step="0.5"
                    value={salaryGrowthRate}
                    onChange={(e) => onSalaryGrowthChange(e.target.value)}
                    className={`form-input range-companion-input font-mono-num ${errors.salaryGrowthRate ? 'input-error' : ''}`}
                    aria-invalid={!!errors.salaryGrowthRate}
                  />
                  <span className="input-suffix">%</span>
                </div>
              </div>
              {errors.salaryGrowthRate && (
                <p className="field-error-msg" role="alert">
                  <AlertTriangle size={13} />
                  {errors.salaryGrowthRate}
                </p>
              )}
              <p className="form-help-text">
                Illustrative projection only (default 7.5% p.a. median corporate hike; not guaranteed). Drives the salary growth curve on the chart.
              </p>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
