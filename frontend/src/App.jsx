import React, { useState, useMemo, useEffect, Suspense, lazy } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import PlanningForm from './components/PlanningForm';
import ResultsSection from './components/ResultsSection';
import AffordabilityCard from './components/AffordabilityCard';
import ScenarioComparison from './components/ScenarioComparison';
const ForecastInsightsCard = lazy(() => import('./components/ForecastInsightsCard'));
const GrowthChart = lazy(() => import('./components/GrowthChart'));
import EmptyState from './components/EmptyState';
import { ASSET_TYPES, ASSET_CONFIG, DEFAULT_ANNUAL_SALARY_HIKE } from './utils/constants';
import {
  computePlanResults,
  calculateScenarios,
  generateGrowthTrajectory,
  validateFinanceInputs,
} from './utils/finance';
import { checkApiHealth, calculatePlan } from './services/api';
import './App.css';

export default function App() {
  const [formData, setFormData] = useState({
    assetType: ASSET_TYPES.FLAT,
    todayPrice: 8500000, // ₹85 Lakhs default
    years: 5,
    downPaymentPercent: 20,
    interestRate: 8.5,
    tenureYears: 20,
    currentMonthlyIncome: '',
  });

  // Salary growth assumption — editable, explicitly shown as an assumption
  // Default: 7.5% p.a. (median corporate hike in India, illustrative, not guaranteed)
  const [salaryGrowthRate, setSalaryGrowthRate] = useState(DEFAULT_ANNUAL_SALARY_HIKE);

  const [errors, setErrors] = useState({});
  const [apiStatus, setApiStatus] = useState('checking'); // 'connected' | 'fallback'
  const [apiSource, setApiSource] = useState('backend'); // 'backend' | 'client-fallback'
  const [backendData, setBackendData] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);

  // Validate form inputs using pure validation engine
  const validate = (data, hikeRate = salaryGrowthRate) => {
    return validateFinanceInputs({ ...data, salaryGrowthRate: hikeRate }).errors;
  };

  const handleFieldChange = (field, value) => {
    const updated = { ...formData, [field]: value };
    setFormData(updated);
    setErrors(validate(updated, salaryGrowthRate));
  };

  const handleSalaryGrowthChange = (value) => {
    setSalaryGrowthRate(value);
    setErrors(validate(formData, value));
  };

  const handleAssetTypeSelect = (type) => {
    const config = ASSET_CONFIG[type];
    const updated = {
      ...formData,
      assetType: type,
      todayPrice: config.defaultPrice,
      years: config.defaultYears,
      downPaymentPercent: config.defaultDownPaymentPercent,
      interestRate: config.defaultInterestRate,
      tenureYears: config.defaultTenureYears,
    };
    setFormData(updated);
    setErrors(validate(updated, salaryGrowthRate));
  };

  const handlePresetPriceSelect = (price) => {
    handleFieldChange('todayPrice', price);
  };

  const handleReset = () => {
    const config = ASSET_CONFIG[formData.assetType];
    const resetData = {
      ...formData,
      todayPrice: config.defaultPrice,
      years: config.defaultYears,
      downPaymentPercent: config.defaultDownPaymentPercent,
      interestRate: config.defaultInterestRate,
      tenureYears: config.defaultTenureYears,
      currentMonthlyIncome: '',
    };
    setFormData(resetData);
    setSalaryGrowthRate(DEFAULT_ANNUAL_SALARY_HIKE);
    setErrors(validate(resetData, DEFAULT_ANNUAL_SALARY_HIKE));
  };

  const handleLoadSample = (type) => {
    handleAssetTypeSelect(type);
  };

  const currentErrors = useMemo(() => validate(formData, salaryGrowthRate), [formData, salaryGrowthRate]);
  const isValid = Object.keys(currentErrors).length === 0;

  // Initial backend health probe
  useEffect(() => {
    let isMounted = true;
    checkApiHealth(3000).then((health) => {
      if (isMounted) {
        setApiStatus(health.isHealthy ? 'connected' : 'fallback');
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Synchronize with backend API server with optimistic fallback
  useEffect(() => {
    if (!isValid) {
      setIsCalculating(false);
      return;
    }

    let isMounted = true;
    setIsCalculating(true);

    calculatePlan({ ...formData, salaryGrowthRate })
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.data) {
          setBackendData(res.data);
          setApiSource(res.source);
          setApiStatus(res.source === 'backend' ? 'connected' : 'fallback');
        } else if (res.source === 'backend' && res.errors) {
          setErrors((prev) => ({ ...prev, ...res.errors }));
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsCalculating(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [formData, salaryGrowthRate, isValid]);

  // Synchronous optimistic fallback values to prevent any rendering jitter
  const effectiveSalaryGrowthRate =
    salaryGrowthRate !== undefined && salaryGrowthRate !== null && salaryGrowthRate !== ''
      ? Number(salaryGrowthRate)
      : DEFAULT_ANNUAL_SALARY_HIKE;

  const fallbackResults = useMemo(() => {
    if (!isValid) return null;
    return computePlanResults({
      assetType: formData.assetType,
      todayPrice: Number(formData.todayPrice),
      years: Number(formData.years),
      downPaymentPercent: Number(formData.downPaymentPercent),
      interestRate: Number(formData.interestRate),
      tenureYears: Number(formData.tenureYears),
      currentMonthlyIncome: formData.currentMonthlyIncome,
      salaryGrowthRate: effectiveSalaryGrowthRate,
    });
  }, [formData, effectiveSalaryGrowthRate, isValid]);

  const fallbackScenarios = useMemo(() => {
    if (!isValid) return [];
    return calculateScenarios({
      assetType: formData.assetType,
      todayPrice: Number(formData.todayPrice),
      years: Number(formData.years),
      downPaymentPercent: Number(formData.downPaymentPercent),
      interestRate: Number(formData.interestRate),
      tenureYears: Number(formData.tenureYears),
    });
  }, [formData, isValid]);

  const fallbackChartData = useMemo(() => {
    if (!isValid || !fallbackResults) return [];
    return generateGrowthTrajectory({
      todayPrice: Number(formData.todayPrice),
      years: Number(formData.years),
      inflationRate: fallbackResults.inflationRate,
      downPaymentPercent: Number(formData.downPaymentPercent),
      currentMonthlyIncome: formData.currentMonthlyIncome,
      salaryHikeRate: effectiveSalaryGrowthRate,
      salaryHikeIsPercent: true,
    });
  }, [formData, effectiveSalaryGrowthRate, isValid, fallbackResults]);

  // Active results: prefers authoritative backend data when connected, otherwise live local engine
  const results = apiSource === 'backend' && backendData?.plan ? backendData.plan : fallbackResults;
  const scenarios = apiSource === 'backend' && backendData?.scenarios ? backendData.scenarios : fallbackScenarios;
  const chartData = apiSource === 'backend' && backendData?.chartData ? backendData.chartData : fallbackChartData;

  return (
    <div className="app-shell">
      <Header apiStatus={apiStatus} apiSource={apiSource} isCalculating={isCalculating} />
      <Hero />

      <main className="main-content">
        <div className="container">
          <div className="planner-layout">
            {/* Form Column */}
            <div className="planner-form-col">
              <PlanningForm
                formData={formData}
                errors={errors}
                salaryGrowthRate={salaryGrowthRate}
                onChange={handleFieldChange}
                onSalaryGrowthChange={handleSalaryGrowthChange}
                onAssetTypeSelect={handleAssetTypeSelect}
                onReset={handleReset}
                onPresetPriceSelect={handlePresetPriceSelect}
              />
            </div>

            {/* Results Column */}
            <div className="planner-results-col">
              {isValid && results ? (
                <>
                  <ResultsSection results={results} apiSource={apiSource} />
                  
                  {results.affordability && (
                    <AffordabilityCard results={results} salaryGrowthRate={salaryGrowthRate} />
                  )}

                  <Suspense fallback={<div className="chart-loading-state" role="status">Loading financial visualizations…</div>}>
                    <GrowthChart
                      chartData={chartData}
                      assetType={formData.assetType}
                      inflationRate={results.inflationRate}
                      currentMonthlyIncome={formData.currentMonthlyIncome}
                      salaryGrowthRate={salaryGrowthRate}
                      onSalaryGrowthChange={handleSalaryGrowthChange}
                    />

                    <ForecastInsightsCard results={results} />
                  </Suspense>

                  <ScenarioComparison
                    scenarios={scenarios}
                    years={formData.years}
                  />

                </>
              ) : (
                <EmptyState
                  message="Invalid inputs detected. Please check the highlighted fields in the form to generate your future cost projection."
                  onReset={handleReset}
                  onLoadSample={handleLoadSample}
                />
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer with financial assumptions and architecture notes */}
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-col-main">
              <h4 className="footer-brand">Future Cost Planner</h4>
              <p className="footer-copy">
                An India-focused personal finance decision tool engineered to calculate realistic future purchasing requirements, asset inflation compounding, and credit obligations.
              </p>
              <div className="footer-badge-tag">
                Local three-service architecture
              </div>
            </div>

            <div className="footer-col">
              <h5 className="footer-heading">Calculation & Service Architecture</h5>
              <ul className="footer-list">
                <li>Backend: Node.js & Express REST API (`GET /api/health`, `POST /api/plan/calculate`).</li>
                <li>Calculations: Authoritative, reducing-balance EMI and SIP compounding.</li>
                <li>Python Service: Statistical forecasts with deterministic fallback when unavailable.</li>
                <li>Privacy: No sensitive income figures stored or logged in server output.</li>
              </ul>
            </div>

            <div className="footer-col">
              <h5 className="footer-heading">Compliance & Disclaimers</h5>
              <p className="footer-disclaimer-text">
                This web application provides mathematical estimates for educational and illustrative personal planning only. It is not an offer of credit, nor does it constitute SEBI-registered investment advice or banking sanction. Projections are deterministic models.
              </p>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} Future Cost Planner (India Edition). Clean Fintech Interface.</span>
            <span>All monetary figures in Indian Rupees (₹).</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
