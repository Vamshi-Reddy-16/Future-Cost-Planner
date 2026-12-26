import { Router } from 'express';
import { changePassword, deleteAccount, login, logout, register, userFromToken } from '../services/auth-store.js';
import { featureFlags } from '../config/features.js';
import { databaseStatus } from '../db/connection.js';
import { persistentChangePassword, persistentDeleteAccount, persistentLogin, persistentLogout, persistentRegister, persistentUserFromToken } from '../services/persistent-store.js';

const router = Router();
const COOKIE = 'fcp_session';
const accountEnabled = (req, res, next) => featureFlags().accountPersistence ? next() : res.status(403).json({ success: false, message: 'Account persistence is disabled in the current release.' });
function token(req) { return (req.headers.cookie || '').split(';').map((part) => part.trim().split('=')).find(([key]) => key === COOKIE)?.[1] || ''; }
function persistentMode() { return databaseStatus().available; }
export async function requireAuth(req, res, next) { try { const sessionToken = token(req); const user = persistentMode() ? await persistentUserFromToken(sessionToken) : userFromToken(sessionToken); if (!user) return res.status(401).json({ success: false, message: 'Authentication required.' }); req.user = user; req.sessionToken = sessionToken; return next(); } catch { return res.status(503).json({ success: false, message: 'Persistent account service unavailable.' }); } }
function setCookie(res, value) { const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''; res.setHeader('Set-Cookie', `${COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${secure}`); }
function clearCookie(res) { res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`); }

router.post('/auth/register', async (req, res) => { if (!featureFlags().accountPersistence) return res.status(403).json({ success: false, message: 'Account persistence is disabled in the current release.' }); try { const user = persistentMode() ? await persistentRegister(req.body || {}) : await register(req.body || {}); const session = persistentMode() ? await persistentLogin(req.body || {}) : await login(req.body || {}); setCookie(res, session.token); return res.status(201).json({ success: true, user }); } catch (error) { return res.status(400).json({ success: false, message: error.message === 'Invalid registration details' ? error.message : 'Registration could not be completed.' }); } });
router.post('/auth/login', accountEnabled, async (req, res) => { try { const session = persistentMode() ? await persistentLogin(req.body || {}) : await login(req.body || {}); setCookie(res, session.token); return res.json({ success: true, user: session.user }); } catch (error) { return res.status(error.message.startsWith('Too many') ? 429 : 401).json({ success: false, message: error.message.startsWith('Too many') ? error.message : 'Invalid email or password.' }); } });
router.post('/auth/logout', async (req, res) => { if (persistentMode()) await persistentLogout(token(req)); else logout(token(req)); clearCookie(res); return res.json({ success: true }); });
router.get('/auth/me', accountEnabled, requireAuth, (req, res) => res.json({ success: true, user: { id: req.user.id, email: req.user.email, displayName: req.user.displayName, preferences: req.user.preferences } }));
router.patch('/auth/password', accountEnabled, requireAuth, async (req, res) => { try { if (persistentMode()) await persistentChangePassword(req.user.id, req.body?.currentPassword, req.body?.newPassword); else await changePassword(req.user.id, req.body?.currentPassword, req.body?.newPassword); return res.json({ success: true }); } catch { return res.status(400).json({ success: false, message: 'Password could not be changed.' }); } });
router.delete('/auth/account', accountEnabled, requireAuth, async (req, res) => { if (persistentMode()) await persistentDeleteAccount(req.user.id); else deleteAccount(req.user.id); clearCookie(res); return res.json({ success: true }); });
export default router;
