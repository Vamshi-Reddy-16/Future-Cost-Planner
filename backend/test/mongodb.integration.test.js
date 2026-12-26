import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import { connectDatabase, disconnectDatabase, getDatabaseModels } from '../db/connection.js';
import { drainLocalEmails } from '../services/email-service.js';

describe('real MongoDB persistence journeys', () => {
  let mongo;
  let server;
  let baseUrl;

  before(async () => {
    mongo = await MongoMemoryServer.create();
    await connectDatabase({ uri: mongo.getUri('future_cost_planner_integration') });
    assert.equal(getDatabaseModels()?.User?.modelName, 'User');
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
    if (mongo) await mongo.stop();
  });

  async function request(path, options = {}, cookie = '') {
    const headers = { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(options.headers || {}) };
    const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
    return { response, body: await response.json() };
  }

  it('persists registration and authentication across server restarts', async () => {
    const registered = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: 'mongo@example.com', password: 'correct horse battery staple', displayName: 'Mongo User' }) });
    assert.equal(registered.response.status, 201);
    assert.equal(registered.body.verificationRequired, true);
    const verificationMessage = drainLocalEmails()[0];
    const verificationToken = new URL(verificationMessage.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
    const verified = await request(`/api/auth/verify-email?token=${encodeURIComponent(verificationToken)}`);
    assert.equal(verified.response.status, 200);
    const reusedVerification = await request(`/api/auth/verify-email?token=${encodeURIComponent(verificationToken)}`);
    assert.equal(reusedVerification.response.status, 400);
    const login = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'mongo@example.com', password: 'correct horse battery staple' }) });
    const cookie = login.response.headers.get('set-cookie').split(';')[0];
    const firstMe = await request('/api/auth/me', {}, cookie);
    assert.equal(firstMe.response.status, 200);
    assert.equal(firstMe.body.user.email, 'mongo@example.com');

    await new Promise((resolve) => server.close(resolve));
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    const afterRestart = await request('/api/auth/me', {}, cookie);
    assert.equal(afterRestart.response.status, 200);
    assert.equal(afterRestart.body.user.id, firstMe.body.user.id);
  });

  it('persists plans and enforces ownership isolation', async () => {
    const second = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: 'other@example.com', password: 'correct horse battery staple' }) });
    const secondMessage = drainLocalEmails()[0];
    const secondToken = new URL(secondMessage.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
    await request(`/api/auth/verify-email?token=${encodeURIComponent(secondToken)}`);
    const secondLogin = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'other@example.com', password: 'correct horse battery staple' }) });
    const secondCookie = secondLogin.response.headers.get('set-cookie').split(';')[0];
    const firstLogin = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'mongo@example.com', password: 'correct horse battery staple' }) });
    const firstCookie = firstLogin.response.headers.get('set-cookie').split(';')[0];
    const saved = await request('/api/workspace/goal', { method: 'POST', body: JSON.stringify({ name: 'Persistent Home', assetType: 'flat', currentAssetPrice: 8500000, downPaymentPercent: 20 }) }, firstCookie);
    assert.equal(saved.response.status, 201);
    const hidden = await request(`/api/workspace/goal/${saved.body.data.id}`, {}, secondCookie);
    assert.equal(hidden.response.status, 404);
    const listed = await request('/api/workspace/goal', {}, firstCookie);
    assert.equal(listed.response.status, 200);
    assert.equal(listed.body.data[0].name, 'Persistent Home');
  });

  it('uses expiring single-use password recovery tokens', async () => {
    const recovery = await request('/api/auth/password/recovery', { method: 'POST', body: JSON.stringify({ email: 'mongo@example.com' }) });
    assert.equal(recovery.response.status, 200);
    const message = drainLocalEmails()[0];
    const token = new URL(message.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
    const reset = await request('/api/auth/password/reset', { method: 'POST', body: JSON.stringify({ token, newPassword: 'new correct horse password' }) });
    assert.equal(reset.response.status, 200);
    const reused = await request('/api/auth/password/reset', { method: 'POST', body: JSON.stringify({ token, newPassword: 'another password' }) });
    assert.equal(reused.response.status, 400);
    const oldPassword = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'mongo@example.com', password: 'correct horse battery staple' }) });
    assert.equal(oldPassword.response.status, 401);
    const newPassword = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'mongo@example.com', password: 'new correct horse password' }) });
    assert.equal(newPassword.response.status, 200);
  });

  it('expires sessions and creates declared indexes', async () => {
    const models = getDatabaseModels();
    const indexes = await models.Session.listIndexes();
    assert.ok(indexes.some((index) => index.key?.expiresAt === 1 && index.expireAfterSeconds === 0));
    const sessionCookie = (await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'mongo@example.com', password: 'new correct horse password' }) })).response.headers.get('set-cookie').split(';')[0];
    const token = sessionCookie.split('=')[1];
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await models.Session.updateOne({ tokenHash }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expired = await request('/api/auth/me', {}, `fcp_session=${token}`);
    assert.equal(expired.response.status, 401);
  });
});
