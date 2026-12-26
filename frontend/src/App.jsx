import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import AppShell from './components/AppShell';
import PlanningForm from './components/PlanningForm';
import ResultsSection from './components/ResultsSection';
import AffordabilityCard from './components/AffordabilityCard';
import ScenarioComparison from './components/ScenarioComparison';
import EmptyState from './components/EmptyState';
import FinancialIntelligencePanel from './components/FinancialIntelligencePanel';
import AIAssistantPanel from './components/AIAssistantPanel';
import AccountPanel from './components/AccountPanel';
import { ASSET_TYPES, ASSET_CONFIG, DEFAULT_ANNUAL_SALARY_HIKE } from './utils/constants';
import { isFeatureEnabled, sanitizeAssetType } from './utils/releaseFlags';
import { computePlanResults, calculateScenarios, generateGrowthTrajectory, validateFinanceInputs } from './utils/finance';
import { checkApiHealth, calculatePlan } from './services/api';
import './App.css';

const SHOW_AI = import.meta.env?.VITE_FEATURE_AI_ASSISTANT === 'true';
const SHOW_ACCOUNT = import.meta.env?.VITE_FEATURE_ACCOUNT_PERSISTENCE === 'true';
const SHOW_AUTOMOBILE = isFeatureEnabled(import.meta.env?.VITE_FEATURE_AUTOMOBILE_PLANNING, false);

const GrowthChart = lazy(() => import('./components/GrowthChart'));
const ForecastInsightsCard = lazy(() => import('./components/ForecastInsightsCard'));

export default function App() {
  const [formData, setFormData] = useState({ assetType: ASSET_TYPES.FLAT, todayPrice: 8500000, years: 5, downPaymentPercent: 20, interestRate: 8.5, tenureYears: 20, currentMonthlyIncome: '', customInflationRate: '' });
  const [salaryGrowthRate, setSalaryGrowthRate] = useState(DEFAULT_ANNUAL_SALARY_HIKE);
  const [errors, setErrors] = useState({});
  const [apiStatus, setApiStatus] = useState('checking');
  const [apiSource, setApiSource] = useState('backend');
  const [backendData, setBackendData] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');

  const validate = (data, hikeRate = salaryGrowthRate) => validateFinanceInputs({ ...data, salaryGrowthRate: hikeRate }).errors;
  const handleFieldChange = (field, value) => { const updated = { ...formData, [field]: value }; setFormData(updated); setErrors(validate(updated, salaryGrowthRate)); };
  const handleSalaryGrowthChange = (value) => { setSalaryGrowthRate(value); setErrors(validate(formData, value)); };
  const handleAssetTypeSelect = (type) => { const safeType = sanitizeAssetType(type, SHOW_AUTOMOBILE); const config = ASSET_CONFIG[safeType]; const updated = { ...formData, assetType: safeType, todayPrice: config.defaultPrice, years: config.defaultYears, downPaymentPercent: config.defaultDownPaymentPercent, interestRate: config.defaultInterestRate, tenureYears: config.defaultTenureYears }; setFormData(updated); setErrors(validate(updated, salaryGrowthRate)); };
  const handleReset = () => { const config = ASSET_CONFIG[formData.assetType]; const resetData = { ...formData, todayPrice: config.defaultPrice, years: config.defaultYears, downPaymentPercent: config.defaultDownPaymentPercent, interestRate: config.defaultInterestRate, tenureYears: config.defaultTenureYears, currentMonthlyIncome: '' }; setFormData(resetData); setSalaryGrowthRate(DEFAULT_ANNUAL_SALARY_HIKE); setErrors(validate(resetData, DEFAULT_ANNUAL_SALARY_HIKE)); };
  const handleLoadSample = (type) => handleAssetTypeSelect(type);
  const currentErrors = useMemo(() => validate(formData, salaryGrowthRate), [formData, salaryGrowthRate]);
  const isValid = Object.keys(currentErrors).length === 0;

  useEffect(() => {
    if (SHOW_AUTOMOBILE || formData.assetType !== ASSET_TYPES.CAR) return;
    handleAssetTypeSelect(ASSET_TYPES.FLAT);
  }, [formData.assetType]);

  useEffect(() => { let mounted = true; checkApiHealth(3000).then((health) => mounted && setApiStatus(health.isHealthy ? 'connected' : 'fallback')); return () => { mounted = false; }; }, []);
  useEffect(() => {
    if (!isValid) { setIsCalculating(false); return undefined; }
    let mounted = true; setIsCalculating(true);
    calculatePlan({ ...formData, salaryGrowthRate }).then((response) => {
      if (!mounted) return;
      if (response.success && response.data) { setBackendData(response.data); setApiSource(response.source); setApiStatus(response.source === 'backend' ? 'connected' : 'fallback'); }
      else if (response.source === 'backend' && response.errors) setErrors((previous) => ({ ...previous, ...response.errors }));
    }).finally(() => mounted && setIsCalculating(false));
    return () => { mounted = false; };
  }, [formData, salaryGrowthRate, isValid]);

  const effectiveSalaryGrowthRate = salaryGrowthRate !== undefined && salaryGrowthRate !== null && salaryGrowthRate !== '' ? Number(salaryGrowthRate) : DEFAULT_ANNUAL_SALARY_HIKE;
  const fallbackResults = useMemo(() => isValid ? computePlanResults({ assetType: formData.assetType, todayPrice: Number(formData.todayPrice), years: Number(formData.years), downPaymentPercent: Number(formData.downPaymentPercent), interestRate: Number(formData.interestRate), tenureYears: Number(formData.tenureYears), currentMonthlyIncome: formData.currentMonthlyIncome, customInflationRate: formData.customInflationRate, salaryGrowthRate: effectiveSalaryGrowthRate }) : null, [formData, effectiveSalaryGrowthRate, isValid]);
  const fallbackScenarios = useMemo(() => isValid ? calculateScenarios({ assetType: formData.assetType, todayPrice: Number(formData.todayPrice), years: Number(formData.years), downPaymentPercent: Number(formData.downPaymentPercent), interestRate: Number(formData.interestRate), tenureYears: Number(formData.tenureYears) }) : [], [formData, isValid]);
  const fallbackChartData = useMemo(() => isValid && fallbackResults ? generateGrowthTrajectory({ todayPrice: Number(formData.todayPrice), years: Number(formData.years), inflationRate: fallbackResults.inflationRate, downPaymentPercent: Number(formData.downPaymentPercent), currentMonthlyIncome: formData.currentMonthlyIncome, salaryHikeRate: effectiveSalaryGrowthRate, salaryHikeIsPercent: true }) : [], [formData, effectiveSalaryGrowthRate, isValid, fallbackResults]);
  const results = apiSource === 'backend' && backendData?.plan ? backendData.plan : fallbackResults;
  const scenarios = apiSource === 'backend' && backendData?.scenarios ? backendData.scenarios : fallbackScenarios;
  const chartData = apiSource === 'backend' && backendData?.chartData ? backendData.chartData : fallbackChartData;

  useEffect(() => {
    const sections = ['overview', 'goal-planner', 'financial-intelligence', 'forecast-analytics', 'scenario-comparison', 'methodology'].map((id) => document.getElementById(id)).filter(Boolean);
    const observer = new IntersectionObserver((entries) => { const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]; if (visible) setActiveSection(visible.target.id); }, { rootMargin: '-20% 0px -65% 0px', threshold: [0, .2, .5] });
    sections.forEach((section) => observer.observe(section)); return () => observer.disconnect();
  }, []);
  const navigate = (id) => { setActiveSection(id); (document.getElementById(id) || document.getElementById('financial-intelligence'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <AppShell activeSection={activeSection} onNavigate={navigate} apiStatus={apiStatus} apiSource={apiSource} isCalculating={isCalculating}>
      <section id="overview" className="v2-section overview-section">
        <div className="v2-section-heading"><div><p className="v2-eyebrow">Housing planning workspace</p><h1 className="v2-title">Make the future cost of a home feel actionable.</h1><p className="v2-subtitle">Set a property goal, review the cash and income required, then choose a path that fits your finances.</p><div className="v2-kpi-row"><span className="v2-kpi">Currency <strong>INR</strong></span><span className="v2-kpi">Engine <strong>{apiSource === 'backend' && apiStatus === 'connected' ? 'Connected' : 'Offline-ready'}</strong></span><span className="v2-kpi">Data <strong>Assumptions labeled</strong></span></div></div></div>
        <div className="dashboard-grid">
          <div id="goal-planner" className="planner-column">
            <PlanningForm formData={formData} errors={errors} salaryGrowthRate={salaryGrowthRate} onChange={handleFieldChange} onSalaryGrowthChange={handleSalaryGrowthChange} onAssetTypeSelect={handleAssetTypeSelect} onReset={handleReset} onPresetPriceSelect={(price) => handleFieldChange('todayPrice', price)} showAutomobile={SHOW_AUTOMOBILE} compactHeader />
          </div>
          <div className="results-column">
            {isValid && results ? <><ResultsSection results={results} apiSource={apiSource} />{results.affordability && <AffordabilityCard results={results} salaryGrowthRate={salaryGrowthRate} />}</> : <EmptyState message="Check the highlighted inputs to generate your planning view." onReset={handleReset} onLoadSample={handleLoadSample} showAutomobile={SHOW_AUTOMOBILE} />}
          </div>
        </div>
      </section>
      <section id="financial-intelligence" className="v2-section"><FinancialIntelligencePanel formData={formData} salaryGrowthRate={salaryGrowthRate} /></section>
      {SHOW_AI && <section id="ai-assistant" className="v2-section"><AIAssistantPanel profile={{ asset_type: 'flat', today_price: Number(formData.todayPrice), horizon_years: Number(formData.years), down_payment_percent: Number(formData.downPaymentPercent), interest_rate: Number(formData.interestRate), tenure_years: Number(formData.tenureYears), monthly_income: Number(formData.currentMonthlyIncome || 0), salary_growth: Number(salaryGrowthRate || 0) }} /></section>}
      {SHOW_ACCOUNT && <section id="account" className="v2-section"><AccountPanel /></section>}
      <section id="forecast-analytics" className="v2-section"><div className="v2-section-heading"><div><p className="v2-eyebrow">Forecast analytics</p><h2 className="v2-section-title">See the path, not just the endpoint</h2><p className="v2-subtitle">Explore asset growth, income progression, uncertainty and the model evidence behind the estimate.</p></div></div>{isValid && results ? <Suspense fallback={<div className="v2-panel" role="status">Loading analytics…</div>}><GrowthChart chartData={chartData} assetType={formData.assetType} inflationRate={results.inflationRate} currentMonthlyIncome={formData.currentMonthlyIncome} salaryGrowthRate={salaryGrowthRate} onSalaryGrowthChange={handleSalaryGrowthChange} /><ForecastInsightsCard results={results} /></Suspense> : <div className="v2-panel">Complete the goal planner to unlock forecast analytics.</div>}</section>
      <section id="scenario-comparison" className="v2-section"><div className="v2-section-heading"><div><p className="v2-eyebrow">Decision range</p><h2 className="v2-section-title">Compare planning scenarios</h2><p className="v2-subtitle">Fixed sensitivity cases sit alongside the model output; they are not additional ML forecasts.</p></div></div>{isValid ? <ScenarioComparison scenarios={scenarios} years={formData.years} /> : <div className="v2-panel">Complete the goal planner to compare scenarios.</div>}</section>
      <section id="methodology" className="v2-section"><div className="v2-section-heading"><div><p className="v2-eyebrow">Methodology</p><h2 className="v2-section-title">Transparent by design</h2><p className="v2-subtitle">A useful planning model should make its assumptions visible, especially when the future is uncertain.</p></div></div><div className="v2-methodology"><article className="methodology-wide"><h3>Designed for decisions, not certainty</h3><p>Future Cost Planner combines deterministic financial mathematics with lightweight statistical forecasting. It is an educational planning tool, not a lender decision, investment recommendation or guarantee of future prices.</p></article><article><h3>Financial engine</h3><p>Future value, down payment, reducing-balance EMI, SIP target and affordability calculations are deterministic and auditable.</p></article><article><h3>Forecast evidence</h3><p>Candidate models are compared using expanding-window rolling-origin validation. Source provenance and provisional observations are disclosed; short housing history limits validation.</p></article><article><h3>Fallback behavior</h3><p>If a connected service is unavailable, the application preserves a deterministic local calculation so your inputs remain useful.</p></article><article><h3>Important exclusions</h3><p>Taxes, registration, insurance, maintenance, changing rates and lender-specific eligibility are outside the current model.</p></article></div><div className="v2-disclosure"><strong>Planning note</strong><span>Assumed returns, salary growth and sensitivity rates are illustrative. Historical performance does not guarantee future results.</span></div></section>
    </AppShell>
  );
}
