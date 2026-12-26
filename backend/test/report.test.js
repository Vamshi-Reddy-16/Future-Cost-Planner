import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../app.js';
import { clearTestStore } from '../services/auth-store.js';

describe('authenticated report exports', () => {
  let server;
  let baseUrl;
  before(async () => { clearTestStore(); server = app.listen(0); await new Promise((resolve) => server.once('listening', resolve)); baseUrl = `http://127.0.0.1:${server.address().port}`; });
  after(async () => { clearTestStore(); await new Promise((resolve) => server.close(resolve)); });
  async function request(path, options = {}, cookie = '') {
    const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(options.headers || {}) } });
    return { response, body: response.headers.get('content-type')?.includes('json') ? await response.json() : Buffer.from(await response.arrayBuffer()) };
  }
  it('generates valid PDF and CSV only for the owning session', async () => {
    const registration = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: 'report-owner@example.com', password: 'correct horse battery staple' }) });
    const login = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'report-owner@example.com', password: 'correct horse battery staple' }) });
    const cookie = login.response.headers.get('set-cookie').split(';')[0];
    const saved = await request('/api/workspace/analysis', { method: 'POST', body: JSON.stringify({ analysisType: 'loan', inputs: { principal: 5000000 }, result: { monthly_payment: 45000, schedule: [{ month: 1, principal: 10000, interest: 35000 }] } }) }, cookie);
    assert.equal(registration.response.status, 201);
    assert.equal(saved.response.status, 201);
    const pdf = await request(`/api/reports/analysis/${saved.body.data.id}?format=pdf`, {}, cookie);
    assert.equal(pdf.response.status, 200);
    assert.equal(pdf.response.headers.get('content-type'), 'application/pdf');
    assert.equal(pdf.body.subarray(0, 8).toString(), '%PDF-1.4');
    assert.match(pdf.body.toString('latin1'), /%%EOF/);
    const csv = await request(`/api/reports/analysis/${saved.body.data.id}?format=csv`, {}, cookie);
    assert.equal(csv.response.status, 200);
    assert.match(csv.body.toString(), /result\.monthly_payment/);
    const other = await request('/api/auth/register', { method: 'POST', body: JSON.stringify({ email: 'report-other@example.com', password: 'correct horse battery staple' }) });
    const otherLogin = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'report-other@example.com', password: 'correct horse battery staple' }) });
    const otherCookie = otherLogin.response.headers.get('set-cookie').split(';')[0];
    const denied = await request(`/api/reports/analysis/${saved.body.data.id}?format=pdf`, {}, otherCookie);
    assert.equal(denied.response.status, 404);
  });
});
