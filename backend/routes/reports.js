import { Router } from 'express';
import { requireAuth } from './auth.js';
import { getResource } from '../services/auth-store.js';
import { databaseStatus } from '../db/connection.js';
import { persistentGetResource } from '../services/persistent-store.js';
import { createCsv, createPdf } from '../services/report-generation.js';

const router = Router();
router.get('/reports/analysis/:id', requireAuth, async (req, res) => {
  const format = String(req.query.format || 'pdf').toLowerCase();
  if (!['pdf', 'csv'].includes(format)) return res.status(400).json({ success: false, message: 'format must be pdf or csv' });
  const analysis = databaseStatus().available ? await persistentGetResource(req.user.id, 'analysis', req.params.id) : getResource(req.user.id, 'analysis', req.params.id);
  if (!analysis) return res.status(404).json({ success: false, message: 'Saved analysis not found.' });
  const report = { product: 'Future Cost Planner 2.0', generatedAt: new Date().toISOString(), operation: analysis.analysisType, inputs: analysis.inputs, result: analysis.result, limitations: ['Assumption-based planning output; not a lender decision or guarantee.', 'Historical market observations remain unverified unless explicitly marked otherwise.'] };
  const body = format === 'pdf' ? createPdf(report) : createCsv(report);
  res.setHeader('Content-Type', format === 'pdf' ? 'application/pdf' : 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="future-cost-${analysis.analysisType || 'analysis'}-report.${format}"`);
  return res.send(body);
});
export default router;
