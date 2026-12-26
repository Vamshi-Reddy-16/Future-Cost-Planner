import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { createClient } from 'redis';
import { rateLimit } from '../middleware/rate-limit.js';

async function request(middleware, ip = '192.0.2.1') {
  const result = { status: 200, headers: {}, allowed: false };
  const res = {
    setHeader(key, value) { result.headers[key] = value; },
    status(code) { result.status = code; return this; },
    json(body) { result.body = body; return this; },
  };
  await middleware({ ip }, res, () => { result.allowed = true; });
  return result;
}

test('local limiter rejects excess traffic and isolates clients', async () => {
  const limiter = rateLimit({ max: 1, windowMs: 1000, client: null });
  assert.equal((await request(limiter)).allowed, true);
  const blocked = await request(limiter);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers['RateLimit-Remaining'], '0');
  assert.ok(Number(blocked.headers['Retry-After']) >= 1);
  assert.equal((await request(limiter, '192.0.2.2')).allowed, true);
});

test('real Redis shares an atomic window between independent limiter clients and expires it', {
  skip: !process.env.REDIS_TEST_URL,
  timeout: 15000,
}, async () => {
  const a = createClient({ url: process.env.REDIS_TEST_URL, disableOfflineQueue: true });
  const b = createClient({ url: process.env.REDIS_TEST_URL, disableOfflineQueue: true });
  a.on('error', () => {});
  b.on('error', () => {});
  const namespace = 'fcp:test:' + randomUUID();
  const key = namespace + ':192.0.2.1';
  try {
    await Promise.all([a.connect(), b.connect()]);
    const first = rateLimit({ max: 2, windowMs: 2500, namespace, client: a });
    const second = rateLimit({ max: 2, windowMs: 2500, namespace, client: b });
    const concurrent = await Promise.all([request(first), request(second), request(first)]);
    assert.equal(concurrent.filter(r => r.allowed).length, 2);
    assert.equal(concurrent.filter(r => r.status === 429).length, 1);
    assert.equal(await a.get(key), '3');
    const ttl = await a.pTTL(key);
    assert.ok(ttl > 0 && ttl <= 2500, 'Redis counter must have a finite TTL');
    await delay(ttl + 100);
    assert.equal((await request(second)).allowed, true);
    assert.equal(await b.get(key), '1');
    assert.equal((await request(first, '192.0.2.2')).allowed, true);
  } finally {
    if (a.isReady) await a.del([key, namespace + ':192.0.2.2']);
    if (a.isOpen) await a.close();
    if (b.isOpen) await b.close();
  }
});
