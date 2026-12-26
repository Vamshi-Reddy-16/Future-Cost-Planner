import crypto from 'node:crypto';
import { getDatabaseModels } from '../db/connection.js';
import { hashPassword, verifyPassword } from './auth-store.js';

const SESSION_MS = 1000 * 60 * 60 * 24;
const resourceModels = {
  profile: 'FinancialProfile',
  goal: 'Goal',
  analysis: 'SavedAnalysis',
  conversation: 'Conversation',
  contribution: 'Contribution',
};

function modelsOrThrow() {
  const models = getDatabaseModels();
  if (!models) throw new Error('Persistent database is unavailable');
  return models;
}

function normalizeEmail(email) { return String(email || '').trim().toLowerCase(); }
function publicUser(user) { return { id: String(user._id), email: user.email, displayName: user.displayName || '', preferences: user.preferences }; }
function tokenHash(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
function newToken() { return crypto.randomBytes(32).toString('base64url'); }

export async function persistentRegister({ email, password, displayName }) {
  const models = modelsOrThrow();
  const normalized = normalizeEmail(email);
  if (!/^\S+@\S+\.\S+$/.test(normalized)) throw new Error('Invalid registration details');
  try {
    const user = await models.User.create({ email: normalized, passwordHash: await hashPassword(password), displayName: String(displayName || '').slice(0, 80) });
    return publicUser(user);
  } catch (error) {
    if (error?.code === 11000) throw new Error('Invalid registration details');
    throw error;
  }
}

export async function persistentLogin({ email, password }) {
  const models = modelsOrThrow();
  const user = await models.User.findOne({ email: normalizeEmail(email) }).select('+passwordHash');
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new Error('Invalid email or password');
  await models.Session.deleteMany({ user: user._id });
  const token = newToken();
  await models.Session.create({ tokenHash: tokenHash(token), user: user._id, expiresAt: new Date(Date.now() + SESSION_MS) });
  return { token, user: publicUser(user) };
}

export async function persistentUserFromToken(token) {
  if (!token) return null;
  const models = modelsOrThrow();
  const session = await models.Session.findOne({ tokenHash: tokenHash(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await models.User.findById(session.user);
  return user ? publicUser(user) : null;
}

export async function persistentLogout(token) {
  if (!token) return;
  const models = modelsOrThrow();
  await models.Session.deleteOne({ tokenHash: tokenHash(token) });
}

export async function persistentChangePassword(userId, currentPassword, nextPassword) {
  const models = modelsOrThrow();
  const user = await models.User.findById(userId).select('+passwordHash');
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) throw new Error('Invalid password');
  user.passwordHash = await hashPassword(nextPassword);
  await user.save();
  await models.Session.deleteMany({ user: user._id });
}

export async function persistentDeleteAccount(userId) {
  const models = modelsOrThrow();
  await Promise.all(Object.values(resourceModels).map((modelName) => models[modelName].deleteMany({ user: userId })));
  await models.Session.deleteMany({ user: userId });
  await models.User.deleteOne({ _id: userId });
}

function modelFor(type) {
  const modelName = resourceModels[type];
  if (!modelName) throw new Error('Unknown workspace resource');
  return modelsOrThrow()[modelName];
}

function serialize(value) {
  const data = value.toObject ? value.toObject() : value;
  if (data._id) { data.id = String(data._id); delete data._id; }
  delete data.__v;
  if (data.user) data.userId = String(data.user);
  delete data.user;
  return data;
}

export async function persistentListResources(userId, type) {
  const rows = await modelFor(type).find({ user: userId }).sort({ updatedAt: -1 });
  return rows.map(serialize);
}

export async function persistentGetResource(userId, type, id) {
  const row = await modelFor(type).findOne({ _id: id, user: userId });
  return row ? serialize(row) : null;
}

export async function persistentUpsertResource(userId, type, value) {
  const Model = modelFor(type);
  const payload = { ...value, user: userId };
  delete payload.id;
  let row;
  if (value.id) row = await Model.findOneAndUpdate({ _id: value.id, user: userId }, payload, { new: true, runValidators: true });
  else row = await Model.create(payload);
  if (!row) throw new Error('Resource not found');
  return serialize(row);
}

export async function persistentDeleteResource(userId, type, id) {
  const result = await modelFor(type).deleteOne({ _id: id, user: userId });
  return result.deletedCount === 1;
}
