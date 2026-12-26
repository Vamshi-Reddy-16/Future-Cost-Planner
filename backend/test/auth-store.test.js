import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { changePassword, clearTestStore, deleteResource, getResource, hashPassword, listResources, login, register, upsertResource, userFromToken, verifyPassword } from '../services/auth-store.js';

describe('Phase 7 authentication and ownership primitives', () => {
  beforeEach(() => clearTestStore());

  it('hashes passwords and never stores plaintext', async () => {
    const encoded = await hashPassword('correct horse battery staple');
    assert.notEqual(encoded, 'correct horse battery staple');
    assert.equal(await verifyPassword('correct horse battery staple', encoded), true);
    assert.equal(await verifyPassword('wrong password', encoded), false);
  });

  it('registers and authenticates with expiring opaque sessions', async () => {
    await register({ email: 'person@example.com', password: 'correct horse battery staple' });
    const session = await login({ email: 'person@example.com', password: 'correct horse battery staple' });
    assert.ok(session.token);
    assert.equal(userFromToken(session.token).email, 'person@example.com');
  });

  it('enforces ownership for workspace resources', async () => {
    const first = await register({ email: 'one@example.com', password: 'correct horse battery staple' });
    const second = await register({ email: 'two@example.com', password: 'correct horse battery staple' });
    const goal = upsertResource(first.id, 'goal', { name: 'Home' });
    assert.equal(listResources(second.id, 'goal').length, 0);
    assert.equal(getResource(second.id, 'goal', goal.id), null);
    assert.equal(deleteResource(second.id, 'goal', goal.id), false);
    assert.equal(getResource(first.id, 'goal', goal.id).name, 'Home');
  });

  it('rotates sessions on login and revokes them on password change', async () => {
    await register({ email: 'rotate@example.com', password: 'correct horse battery staple' });
    const first = await login({ email: 'rotate@example.com', password: 'correct horse battery staple' });
    const second = await login({ email: 'rotate@example.com', password: 'correct horse battery staple' });
    assert.equal(userFromToken(first.token), null);
    assert.ok(userFromToken(second.token));
    await changePassword(second.user.id, 'correct horse battery staple', 'new correct horse password');
    assert.equal(userFromToken(second.token), null);
  });
});
