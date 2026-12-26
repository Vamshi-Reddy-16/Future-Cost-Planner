import test from 'node:test';
import assert from 'node:assert/strict';
import { getStoredTheme, persistTheme, resolveTheme, THEME_STORAGE_KEY } from '../src/utils/theme.js';
import { isFeatureEnabled, sanitizeAssetType, shouldRenderAssetCard } from '../src/utils/releaseFlags.js';

function storage(initial = {}) {
  const values = { ...initial };
  return { getItem: (key) => values[key] ?? null, setItem: (key, value) => { values[key] = value; } };
}

test('theme preference persists and rejects unknown values', () => {
  const store = storage();
  assert.equal(getStoredTheme(store), 'system');
  assert.equal(persistTheme('dark', store), true);
  assert.equal(store.getItem(THEME_STORAGE_KEY), 'dark');
  assert.equal(getStoredTheme(store), 'dark');
  assert.equal(persistTheme('neon', store), false);
  assert.equal(getStoredTheme(store), 'dark');
});

test('system theme resolves from the OS while explicit themes win', () => {
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

test('housing-first release flags hide automobile planning and sanitize stale selections', () => {
  assert.equal(isFeatureEnabled(undefined, false), false);
  assert.equal(isFeatureEnabled('false'), false);
  assert.equal(isFeatureEnabled('true'), true);
  assert.equal(sanitizeAssetType('Car', false), 'Flat');
  assert.equal(sanitizeAssetType('Car', true), 'Car');
});

test('PlanningForm asset-card contract always renders housing and gates automobile', () => {
  assert.equal(shouldRenderAssetCard('Flat', false), true);
  assert.equal(shouldRenderAssetCard('Car', false), false);
  assert.equal(shouldRenderAssetCard('Flat', true), true);
  assert.equal(shouldRenderAssetCard('Car', true), true);
});
