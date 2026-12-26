import { Router } from 'express';
import { requireAuth } from './auth.js';
import { deleteResource, getResource, listResources, upsertResource } from '../services/auth-store.js';
import { featureFlags } from '../config/features.js';
import { databaseStatus } from '../db/connection.js';
import { persistentDeleteResource, persistentGetResource, persistentListResources, persistentUpsertResource } from '../services/persistent-store.js';

const router = Router();
const types = new Set(['profile', 'goal', 'analysis', 'conversation', 'contribution']);
function validateType(type) { return types.has(type); }
function safeDocument(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.keys(value).every((key) => !key.startsWith('$') && !key.includes('.') && (typeof value[key] !== 'object' || value[key] === null || safeDocument(value[key])));
}
// This router is mounted at /api. Scope the guard to workspace routes so an
// unknown public /api path can reach the application's 404 handler.
router.use('/workspace', (req, res, next) => featureFlags().accountPersistence ? requireAuth(req, res, next) : res.status(403).json({ success: false, message: 'Account persistence is disabled in the current release.' }));

function persistentMode() { return databaseStatus().available; }
async function list(req, type) { return persistentMode() ? persistentListResources(req.user.id, type) : listResources(req.user.id, type); }
async function get(req, type, id) { return persistentMode() ? persistentGetResource(req.user.id, type, id) : getResource(req.user.id, type, id); }
async function upsert(req, type, value) { return persistentMode() ? persistentUpsertResource(req.user.id, type, value) : upsertResource(req.user.id, type, value); }
router.get('/workspace/:type', async (req, res) => { if (!validateType(req.params.type)) return res.status(404).json({ success: false, message: 'Unknown workspace resource.' }); return res.json({ success: true, data: await list(req, req.params.type) }); });
router.get('/workspace/:type/:id', async (req, res) => { const value = await get(req, req.params.type, req.params.id); return value ? res.json({ success: true, data: value }) : res.status(404).json({ success: false, message: 'Resource not found.' }); });
router.post('/workspace/:type', async (req, res) => { if (!validateType(req.params.type) || !safeDocument(req.body)) return res.status(400).json({ success: false, message: 'Invalid workspace resource.' }); if (req.params.type === 'conversation' && req.body.persist !== true) return res.status(400).json({ success: false, message: 'Conversation persistence requires explicit consent.' }); if (req.params.type === 'contribution' && req.body.idempotencyKey && (await list(req, 'contribution')).some((item) => item.idempotencyKey === req.body.idempotencyKey)) return res.status(409).json({ success: false, message: 'Contribution already recorded.' }); try { return res.status(201).json({ success: true, data: await upsert(req, req.params.type, req.body) }); } catch (error) { return res.status(error.message === 'Resource not found' ? 404 : 400).json({ success: false, message: 'Invalid workspace resource.' }); } });
router.put('/workspace/:type/:id', async (req, res) => { const existing = await get(req, req.params.type, req.params.id); if (!existing) return res.status(404).json({ success: false, message: 'Resource not found.' }); if (!safeDocument(req.body)) return res.status(400).json({ success: false, message: 'Invalid workspace resource.' }); return res.json({ success: true, data: await upsert(req, req.params.type, { ...req.body, id: req.params.id }) }); });
router.delete('/workspace/:type/:id', async (req, res) => (persistentMode() ? await persistentDeleteResource(req.user.id, req.params.type, req.params.id) : deleteResource(req.user.id, req.params.type, req.params.id)) ? res.json({ success: true }) : res.status(404).json({ success: false, message: 'Resource not found.' }));

export default router;
