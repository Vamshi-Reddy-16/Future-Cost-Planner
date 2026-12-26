import React, { useState } from 'react';
import { Bot, Send, ShieldCheck } from 'lucide-react';
import { requestAssistant } from '../services/api';
import { formatINR } from '../utils/formatters';

const SUGGESTIONS = ['How much will a ₹50 lakh flat cost after ten years?', 'What property budget can my income support?', 'How would a higher interest rate affect my EMI?'];

export default function AIAssistantPanel({ profile }) {
  const [message, setMessage] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ask = async (value = message) => { if (!value.trim()) return; setBusy(true); setError(''); const response = await requestAssistant(value, profile); setBusy(false); if (response.success) { setResult(response.data); setMessage(''); } else setError(response.error || 'Assistant unavailable.'); };
  const toolResult = result?.calculation_results?.[0]?.result;
  return <div className="intel-panel v2-panel ai-panel"><div className="intel-heading"><div><p className="v2-eyebrow">Grounded assistant</p><h3 className="v2-section-title"><Bot size={20} /> Financial Assistant</h3><p className="v2-subtitle">Numbers come from validated planning tools. Conversational AI is optional and never replaces the calculation engine.</p></div><span className="ai-provider-status">{result?.provider_status?.configured ? 'Provider configured' : 'Deterministic mode'}</span></div><div className="ai-suggestions">{SUGGESTIONS.map((item) => <button key={item} type="button" onClick={() => { setMessage(item); ask(item); }}>{item}</button>)}</div><div className="ai-composer"><input aria-label="Ask a financial planning question" value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && ask()} placeholder="Ask about a price, EMI, affordability or risk…" /><button type="button" onClick={() => ask()} disabled={busy || !message.trim()}><Send size={16} />{busy ? 'Working' : 'Ask'}</button></div>{error && <p className="intel-error" role="alert">{error}</p>}{result && <div className="ai-response"><p>{result.message}</p>{toolResult?.plan && <div className="intel-output-grid"><div><small>Future asset price</small><strong>{formatINR(toolResult.plan.future_asset_price)}</strong></div><div><small>Savings shortfall</small><strong>{formatINR(toolResult.plan.savings_shortfall)}</strong></div></div>}{result.tools_executed?.length > 0 && <small>Tool executed: {result.tools_executed.join(', ')}</small>}<div className="ai-disclosure"><ShieldCheck size={15} />{result.forecast_limitations?.[0] || 'Planning estimates are not guarantees.'}</div></div>}</div>;
}
