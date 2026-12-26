import { Router } from 'express';
import { requestFinancialIntelligence } from '../services/financial-intelligence.js';
import { featureFlags } from '../config/features.js';

const router = Router();
const operations = ['plan', 'affordability', 'optimize', 'required-salary-growth', 'stress', 'rent-vs-buy', 'buy-now-vs-later', 'loan', 'simulate', 'sensitivity'];

operations.forEach((operation) => {
  router.post(`/financial/${operation}`, async (req, res) => {
    if (operation === 'simulate' && !featureFlags().monteCarlo) return res.status(403).json({ success: false, message: 'Monte Carlo simulation is disabled in the current release.' });
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ success: false, error: 'Invalid Request Body', message: 'A JSON object is required.' });
    try {
      return res.status(200).json({ success: true, data: await requestFinancialIntelligence(operation, req.body) });
    } catch (error) {
      const isTimeout = error?.name === 'AbortError';
      return res.status(isTimeout ? 504 : 502).json({ success: false, error: 'Financial Intelligence Unavailable', message: isTimeout ? 'The planning analysis timed out.' : 'The financial intelligence service is unavailable or returned an invalid response.' });
    }
  });
});

for (const operation of ['health', 'tools']) {
  router.get(`/ai/${operation}`, async (req, res) => {
    if (!featureFlags().aiAssistant) return res.status(403).json({ success: false, message: 'AI assistant is disabled in the current release.' });
    try { return res.json({ success: true, data: await requestFinancialIntelligence(`ai/${operation}`, {}, { method: 'GET' }) }); }
    catch { return res.status(502).json({ success: false, message: 'AI service unavailable.' }); }
  });
}

for (const operation of ['retrieve', 'chat']) {
  router.post(`/ai/${operation}`, async (req, res) => {
    if (!featureFlags().aiAssistant) return res.status(403).json({ success: false, message: 'AI assistant is disabled in the current release.' });
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ success: false, message: 'A JSON object is required.' });
    try { return res.json({ success: true, data: await requestFinancialIntelligence(`ai/${operation}`, req.body) }); }
    catch (error) { return res.status(error?.name === 'AbortError' ? 504 : 502).json({ success: false, message: 'AI service unavailable.' }); }
  });
}

export default router;
