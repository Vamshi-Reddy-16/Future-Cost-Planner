import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const users = new Map();
const sessions = new Map();
const resources = new Map();
const attempts = new Map();
const SESSION_MS = 1000 * 60 * 60 * 24;

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 200) throw new Error('Password must be 10 to 200 characters');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password, encoded) {
  try {
    const [, salt, expected] = encoded.split('$');
    const actual = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), actual);
  } catch { return false; }
}

function normalizeEmail(email) { return String(email || '').trim().toLowerCase(); }
function publicUser(user) { return { id: user.id, email: user.email, displayName: user.displayName || '', preferences: user.preferences }; }
function rateLimit(email) { const now = Date.now(); const recent = (attempts.get(email) || []).filter((time) => now - time < 15 * 60 * 1000); recent.push(now); attempts.set(email, recent); return recent.length <= 10; }

export async function register({ email, password, displayName }) {
  const normalized = normalizeEmail(email);
  if (!/^\S+@\S+\.\S+$/.test(normalized)) throw new Error('Invalid registration details');
  if (users.has(normalized)) throw new Error('Invalid registration details');
  const user = { id: crypto.randomUUID(), email: normalized, passwordHash: await hashPassword(password), displayName: String(displayName || '').slice(0, 80), preferences: { theme: 'system', persistConversations: false }, createdAt: new Date().toISOString() };
  users.set(normalized, user); return publicUser(user);
}

export async function login({ email, password }) {
  const normalized = normalizeEmail(email);
  if (!rateLimit(normalized)) throw new Error('Too many authentication attempts');
  const user = users.get(normalized);
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new Error('Invalid email or password');
  for (const [existingToken, session] of sessions) if (session.userId === user.id) sessions.delete(existingToken);
  const token = crypto.randomBytes(32).toString('base64url');
  sessions.set(token, { userId: user.id, expiresAt: Date.now() + SESSION_MS });
  return { token, user: publicUser(user) };
}

export function userFromToken(token) { const session = sessions.get(token); if (!session || session.expiresAt < Date.now()) { if (token) sessions.delete(token); return null; } return [...users.values()].find((user) => user.id === session.userId) || null; }
export function logout(token) { if (token) sessions.delete(token); }
export async function changePassword(userId, currentPassword, nextPassword) { const user = [...users.values()].find((item) => item.id === userId); if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) throw new Error('Invalid password'); user.passwordHash = await hashPassword(nextPassword); for (const [token, session] of sessions) if (session.userId === userId) sessions.delete(token); }
export function deleteAccount(userId) { for (const [email, user] of users) if (user.id === userId) users.delete(email); for (const [token, session] of sessions) if (session.userId === userId) sessions.delete(token); for (const [key, resource] of resources) if (resource.userId === userId) resources.delete(key); }
export function upsertResource(userId, type, value) { const id = value.id || crypto.randomUUID(); resources.set(`${type}:${id}`, { ...value, id, userId, type, updatedAt: new Date().toISOString() }); return resources.get(`${type}:${id}`); }
export function listResources(userId, type) { return [...resources.values()].filter((item) => item.userId === userId && item.type === type); }
export function getResource(userId, type, id) { const value = resources.get(`${type}:${id}`); return value?.userId === userId ? value : null; }
export function deleteResource(userId, type, id) { const value = getResource(userId, type, id); if (!value) return false; resources.delete(`${type}:${id}`); return true; }
export function clearTestStore() { users.clear(); sessions.clear(); resources.clear(); attempts.clear(); }
