import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { featureFlags } from '../config/features.js';

describe('Phase 8 release security controls', () => {
  const original = { ...process.env };
  afterEach(() => { for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key]; for (const [key, value] of Object.entries(original)) process.env[key] = value; });

  it('defaults optional public-beta features off outside tests', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.FEATURE_AUTOMOBILE_PLANNING;
    delete process.env.FEATURE_AI_ASSISTANT;
    delete process.env.FEATURE_MONTE_CARLO;
    delete process.env.FEATURE_ACCOUNT_PERSISTENCE;
    const flags = featureFlags();
    assert.deepEqual(flags, { automobilePlanning: false, aiAssistant: false, monteCarlo: false, accountPersistence: false });
  });

  it('allows explicit feature enablement only through server environment', () => {
    process.env.NODE_ENV = 'production';
    process.env.FEATURE_AI_ASSISTANT = 'true';
    process.env.FEATURE_MONTE_CARLO = '1';
    assert.equal(featureFlags().aiAssistant, true);
    assert.equal(featureFlags().monteCarlo, true);
  });
});
