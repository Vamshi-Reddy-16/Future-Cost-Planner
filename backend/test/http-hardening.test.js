import { test } from 'node:test';
import assert from 'node:assert/strict';
import app from '../app.js';

test('HTTP error responses are bounded, correlated and do not reflect arbitrary paths', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const oversized = await fetch(base+'/api/plan/calculate', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({padding:'x'.repeat(110000)})
    });
    assert.equal(oversized.status, 413);
    assert.equal(oversized.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(oversized.headers.get('x-request-id'));
    assert.equal((await oversized.json()).error, 'Payload Too Large');
    for (const path of ['/api/not-a-route-test-a', '/api/not-a-route-test-b']) {
      const response = await fetch(base+path);
      assert.equal(response.status, 404);
      assert.ok(!(await response.text()).includes(path));
    }
    const metrics = await (await fetch(base+'/metrics')).text();
    assert.ok(metrics.includes('unmatched'));
    assert.ok(!metrics.includes('not-a-route-test'));
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
