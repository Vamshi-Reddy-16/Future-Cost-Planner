import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, BarChart3, Calculator, Download, Home, LineChart, RefreshCw, Save, ShieldCheck, WalletCards } from 'lucide-react';
import { downloadSavedReport, requestFinancialIntelligence, saveWorkspaceResource } from '../services/api';
import { formatINR } from '../utils/formatters';
import { reportBlob } from '../utils/report';

const TOOLS = [
  { id: 'plan', label: 'Digital twin', icon: Calculator },
  { id: 'simulate', label: 'Monte Carlo', icon: Activity },
  { id: 'rent-vs-buy', label: 'Rent vs buy', icon: Home },
  { id: 'loan', label: 'Loan schedule', icon: WalletCards },
  { id: 'stress', label: 'Stress lab', icon: LineChart },
  { id: 'sensitivity', label: 'Sensitivity', icon: BarChart3 },
  { id: 'affordability', label: 'Affordability', icon: ShieldCheck },
  { id: 'optimize', label: 'Goal optimizer', icon: Calculator },
  { id: 'buy-now-vs-later', label: 'Buy timing', icon: Home },
  { id: 'required-salary-growth', label: 'Salary target', icon: WalletCards },
];

function Field({ label, value, onChange, suffix = '', step = '1000' }) {
  return <label className="intel-field"><span>{label}</span><div><input aria-label={label} type="number" min="0" step={step} value={value} onChange={(event) => onChange(event.target.value)} />{suffix && <em>{suffix}</em>}</div></label>;
}

function MetricGrid({ items }) {
  return <div className="intel-output-grid">{items.filter((item) => item.value !== undefined && item.value !== null).map((item) => <div key={item.label}><small>{item.label}</small><strong>{item.value}</strong></div>)}</div>;
}

function BarList({ items }) {
  return <div className="intel-bars">{items.map((item) => <div className="intel-bar-row" key={item.label}><span>{item.label}</span><div><i style={{ width: `${Math.max(3, Math.min(100, item.value))}%` }} /></div><strong>{item.display}</strong></div>)}</div>;
}

export default function FinancialIntelligencePanel({ formData, salaryGrowthRate, showMonteCarlo = false, showAccount = false }) {
  const [tool, setTool] = useState('plan');
  const [record, setRecord] = useState(null);
  const generation = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedId, setSavedId] = useState('');
  const [profile, setProfile] = useState({ essential_expenses: 0, existing_debt_payments: 0, existing_savings: 0, monthly_contribution: 0, investment_return: 8, expense_inflation: 5, emergency_fund_months: 6, monthly_rent: 0, simulations: 2000, seed: 42, prepayment_month: 0, prepayment_amount: 0, acquisition_costs: { registration_percent: 0, brokerage_percent: 0, insurance_percent: 0, interior_cost: 0, road_tax_amount: 0, other_transaction_cost: 0, annual_maintenance: 0 } });
  const basePayload = useMemo(() => ({ asset_type: String(formData.assetType).toLowerCase() === 'car' ? 'car' : 'flat', today_price: Number(formData.todayPrice), horizon_years: Number(formData.years), down_payment_percent: Number(formData.downPaymentPercent), interest_rate: Number(formData.interestRate), tenure_years: Number(formData.tenureYears), monthly_income: Number(formData.currentMonthlyIncome || 0), salary_growth: Number(salaryGrowthRate || 0), asset_growth: formData.customInflationRate === '' || formData.customInflationRate == null ? (String(formData.assetType).toLowerCase() === 'car' ? 5 : 6.5) : Number(formData.customInflationRate), ...profile }), [formData, salaryGrowthRate, profile]);
  const setValue = (key, value) => setProfile((current) => ({ ...current, [key]: value === '' ? '' : Number(value) }));
  const setCost = (key, value) => setProfile((current) => ({ ...current, acquisition_costs: { ...current.acquisition_costs, [key]: value === '' ? '' : Number(value) } }));
  const operationPayload = () => tool === 'loan' ? { ...basePayload, principal: Math.max(0, basePayload.today_price * (1 - basePayload.down_payment_percent / 100)), annual_rate: basePayload.interest_rate } : basePayload;
  const inputKey = JSON.stringify([tool, operationPayload()]);
  const result = record?.key === inputKey ? record.result : null;
  useEffect(() => {
    generation.current += 1;
    setRecord(null); setBusy(false); setSavedId(''); setError(''); setNotice('');
  }, [inputKey]);
  const run = async () => {
    const request = ++generation.current;
    const inputs = operationPayload();
    setBusy(true); setRecord(null); setSavedId(''); setError(''); setNotice('');
    const response = await requestFinancialIntelligence(tool, inputs);
    if (request !== generation.current) return;
    setBusy(false);
    if (response.success) setRecord({ key: inputKey, inputs, result: response.data });
    else setError(response.error || 'Analysis unavailable.');
  };
  const save = async () => {
    if (!result) return;
    const request = generation.current;
    const response = await saveWorkspaceResource('analysis', { analysisType: tool, inputs: record.inputs, result, engineVersion: 'financial-intelligence-2.0', calculatedAt: new Date().toISOString() });
    if (request !== generation.current) return;
    if (response.success) { setSavedId(response.data?.id || ''); setNotice('Analysis saved to your private workspace.'); }
    else setNotice(response.error || 'Sign in to save analyses.');
  };
  const exportReport = async (format = 'pdf') => {
    if (!result) return;
    const request = generation.current;
    const report = { product: 'Future Cost Planner 2.0', generatedAt: new Date().toISOString(), operation: tool, inputs: record.inputs, result, limitations: ['Assumption-based planning output; not a lender decision or guarantee.', 'Market observations remain unverified unless explicitly marked otherwise.'] };
    let blob; let filename = `future-cost-${tool}-report.${format}`;
    if (savedId) { const remote = await downloadSavedReport(savedId, format); if (remote.success) { blob = remote.blob; filename = remote.filename; } }
    if (request !== generation.current) return;
    if (!blob) blob = reportBlob(report, format);
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(`${format.toUpperCase()} report downloaded.`);
  };
  const availableTools = TOOLS.filter(item => item.id !== 'simulate' || showMonteCarlo);
  const selectTool = id => setTool(id);
  const handleTabKey = (event, id) => {
    const index = availableTools.findIndex(item => item.id === id);
    const last = availableTools.length - 1;
    const next = event.key === 'ArrowRight' ? (index + 1) % availableTools.length : event.key === 'ArrowLeft' ? (index + last) % availableTools.length : event.key === 'Home' ? 0 : event.key === 'End' ? last : null;
    if (next === null) return;
    event.preventDefault();
    const nextId = availableTools[next].id;
    selectTool(nextId); document.getElementById(`intel-tab-${nextId}`)?.focus();
  };
  const renderResult = () => {
    if (!result) return <div className="intel-empty"><ShieldCheck size={18} /><span>Run an analysis to see transparent, assumption-based results.</span></div>;
    if (tool === 'simulate') return <><MetricGrid items={[{ label: 'Goal achievement', value: `${(result.goal_achievement_frequency * 100).toFixed(1)}%` }, { label: 'Affordability', value: `${(result.affordability_frequency * 100).toFixed(1)}%` }, { label: 'Future price P50', value: formatINR(result.percentiles?.future_asset_price?.p50) }, { label: 'Shortfall P90', value: formatINR(result.percentiles?.savings_shortfall?.p90) }]} /><BarList items={[{ label: 'Goal achievement', value: result.goal_achievement_frequency * 100, display: `${(result.goal_achievement_frequency * 100).toFixed(1)}%` }, { label: 'Affordability', value: result.affordability_frequency * 100, display: `${(result.affordability_frequency * 100).toFixed(1)}%` }]} /><p className="intel-caption">Seed {result.seed}; {result.simulation_count} paths. Frequencies are simulated outcomes under stated assumptions, not calibrated probabilities.</p></>;
    if (tool === 'loan') return <><MetricGrid items={[{ label: 'Monthly payment', value: formatINR(result.monthly_payment) }, { label: 'Total interest', value: formatINR(result.total_interest) }, { label: 'Scheduled months', value: result.months }, { label: 'Prepayment', value: formatINR(result.prepayment?.amount) }]} /><div className="intel-table-wrap"><table><caption>Amortization preview</caption><thead><tr><th>Month</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody>{(result.schedule || []).slice(0, 6).map((row) => <tr key={row.month}><td>{row.month}</td><td>{formatINR(row.principal)}</td><td>{formatINR(row.interest)}</td><td>{formatINR(row.balance)}</td></tr>)}</tbody></table></div></>;
    if (tool === 'rent-vs-buy') return <MetricGrid items={[{ label: 'Buy terminal wealth', value: formatINR(result.buy?.terminal_net_wealth) }, { label: 'Rent terminal wealth', value: formatINR(result.rent?.terminal_net_wealth) }, { label: 'Difference', value: formatINR(result.comparison?.difference) }, { label: 'Decision note', value: 'Review assumptions' }]} />;
    if (tool === 'stress') return <><MetricGrid items={[{ label: 'Base shortfall', value: formatINR(result.base?.savings_shortfall) }, { label: 'Stress cases', value: result.scenarios?.length }, { label: 'Method', value: 'Deterministic' }]} /><div className="intel-table-wrap"><table><caption>Stress scenarios</caption><thead><tr><th>Scenario</th><th>Feasible</th><th>Shortfall</th><th>EMI ratio</th></tr></thead><tbody>{(result.scenarios || []).map((row) => <tr key={row.name}><td>{row.name}</td><td>{row.plan?.feasible ? 'Yes' : 'No'}</td><td>{formatINR(row.plan?.savings_shortfall)}</td><td>{row.plan?.emi_to_income == null ? '—' : `${(row.plan.emi_to_income * 100).toFixed(1)}%`}</td></tr>)}</tbody></table></div></>;
    if (tool === 'sensitivity') return <><MetricGrid items={[{ label: 'Most sensitive', value: result.sensitivity?.[0]?.variable || '—' }, { label: 'Largest shortfall range', value: formatINR(result.sensitivity?.[0]?.shortfall_range) }, { label: 'Method', value: 'One-at-a-time' }]} /><div className="intel-table-wrap"><table><caption>Sensitivity ranges</caption><thead><tr><th>Variable</th><th>Shortfall range</th><th>Values</th></tr></thead><tbody>{(result.sensitivity || []).map((row) => <tr key={row.variable}><td>{row.variable}</td><td>{formatINR(row.shortfall_range)}</td><td>{row.values?.map((value) => formatINR(value)).join(' · ')}</td></tr>)}</tbody></table></div></>;
    if (tool === 'buy-now-vs-later') return <MetricGrid items={[{ label: 'Buy now future price', value: formatINR(result.buy_now?.future_asset_price) }, { label: 'Buy later future price', value: formatINR(result.buy_later?.future_asset_price) }, { label: 'Difference', value: formatINR(result.comparison?.future_price_difference) }]} />;
    if (tool === 'affordability') return <MetricGrid items={[{ label: 'Maximum price today', value: formatINR(result.maximum_affordable_price_today) }, { label: 'Maximum future price', value: formatINR(result.maximum_affordable_future_price) }, { label: 'Method', value: 'Constraint search' }]} />;
    if (tool === 'required-salary-growth') return <MetricGrid items={[{ label: 'Status', value: result.status }, { label: 'Required growth', value: result.required_salary_growth === null ? 'Beyond bound' : `${(result.required_salary_growth * 100).toFixed(2)}%` }, { label: 'Maximum tested', value: `${((result.maximum_tested_growth || 0.3) * 100).toFixed(0)}%` }]} />;
    const plan = result.plan || result.earliest_feasible_purchase || {};
    return <MetricGrid items={[{ label: 'Future asset price', value: formatINR(plan.future_asset_price) }, { label: 'Monthly EMI', value: formatINR(plan.monthly_emi) }, { label: 'Savings shortfall', value: formatINR(plan.savings_shortfall) }, { label: 'Status', value: plan.feasible ? 'Feasible' : result.status || 'Review assumptions' }]} />;
  };
  return <div className="intel-panel v2-panel"><div className="intel-heading"><div><p className="v2-eyebrow">Scenario laboratory</p><h3 className="v2-section-title">Financial digital twin</h3><p className="v2-subtitle">Explore affordability, ownership, uncertainty and stress using the shared deterministic engine.</p></div><div className="intel-actions"><button type="button" className="intel-run" onClick={run} disabled={busy}>{busy ? <RefreshCw className="spin" size={15} /> : <Activity size={15} />}{busy ? 'Running' : 'Run analysis'}</button>{result && <>{showAccount && <button type="button" className="intel-icon-button" onClick={save} aria-label="Save analysis" title="Save analysis"><Save size={16} /></button>}<button type="button" className="intel-icon-button" onClick={() => exportReport('pdf')} aria-label="Download report" title="Download PDF report"><Download size={16} /></button><button type="button" className="intel-icon-button" onClick={() => exportReport('csv')} aria-label="Download CSV report" title="Download CSV report">CSV</button></>}</div></div><div className="intel-tabs" role="tablist" aria-label="Financial tools">{availableTools.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" id={`intel-tab-${id}`} aria-controls="intel-workspace" tabIndex={tool === id ? 0 : -1} aria-selected={tool === id} onKeyDown={event => handleTabKey(event, id)} className={tool === id ? 'active' : ''} onClick={() => selectTool(id)}><Icon size={15} />{label}</button>)}</div><div id="intel-workspace" role="tabpanel" aria-labelledby={`intel-tab-${tool}`}><p className="intel-caption">Illustrative asset appreciation: {basePayload.asset_growth}% p.a. (custom assumption or scenario default, not the ML forecast).</p><div className="intel-fields"><Field label="Essential expenses / month" value={profile.essential_expenses} onChange={(value) => setValue('essential_expenses', value)} /><Field label="Existing debt / month" value={profile.existing_debt_payments} onChange={(value) => setValue('existing_debt_payments', value)} /><Field label="Existing goal savings" value={profile.existing_savings} onChange={(value) => setValue('existing_savings', value)} /><Field label="Monthly investment" value={profile.monthly_contribution} onChange={(value) => setValue('monthly_contribution', value)} /><Field label={tool === 'rent-vs-buy' ? 'Current monthly rent' : 'Investment return'} value={tool === 'rent-vs-buy' ? profile.monthly_rent : profile.investment_return} suffix={tool === 'rent-vs-buy' ? '₹' : '%'} step={tool === 'rent-vs-buy' ? '1000' : '0.5'} onChange={(value) => setValue(tool === 'rent-vs-buy' ? 'monthly_rent' : 'investment_return', value)} />{tool === 'simulate' && <><Field label="Simulation count" value={profile.simulations} onChange={(value) => setValue('simulations', value)} step="100" /><Field label="Random seed" value={profile.seed} onChange={(value) => setValue('seed', value)} step="1" /></>}{tool === 'loan' && <><Field label="Prepayment month" value={profile.prepayment_month} onChange={(value) => setValue('prepayment_month', value)} step="1" /><Field label="Prepayment amount" value={profile.prepayment_amount} onChange={(value) => setValue('prepayment_amount', value)} /></>}</div><details className="intel-costs"><summary>Total cost of ownership inputs</summary><div className="intel-fields"><Field label="Registration %" value={profile.acquisition_costs.registration_percent} onChange={(value) => setCost('registration_percent', value)} suffix="%" step="0.1" /><Field label="Brokerage %" value={profile.acquisition_costs.brokerage_percent} onChange={(value) => setCost('brokerage_percent', value)} suffix="%" step="0.1" /><Field label="Insurance %" value={profile.acquisition_costs.insurance_percent} onChange={(value) => setCost('insurance_percent', value)} /><Field label={formData.assetType === 'car' ? 'Road tax' : 'Interior cost'} value={formData.assetType === 'car' ? profile.acquisition_costs.road_tax_amount : profile.acquisition_costs.interior_cost} onChange={(value) => setCost(formData.assetType === 'car' ? 'road_tax_amount' : 'interior_cost', value)} /><Field label="Other one-time cost" value={profile.acquisition_costs.other_transaction_cost} onChange={(value) => setCost('other_transaction_cost', value)} /><Field label="Annual maintenance" value={profile.acquisition_costs.annual_maintenance} onChange={(value) => setCost('annual_maintenance', value)} /></div></details>{error && <p className="intel-error" role="alert">{error}</p>}{notice && <p className="intel-success" role="status">{notice}</p>}<div className="intel-result" aria-live="polite" aria-busy={busy}>{renderResult()}</div></div></div>;
}
