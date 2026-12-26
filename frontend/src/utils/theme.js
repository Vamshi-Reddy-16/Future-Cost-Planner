export const THEME_STORAGE_KEY = 'future-cost-planner-theme';
export const THEME_OPTIONS = ['light', 'dark', 'system'];

export function getStoredTheme(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  const value = storage?.getItem?.(THEME_STORAGE_KEY);
  return THEME_OPTIONS.includes(value) ? value : 'system';
}
export function resolveTheme(preference, systemDark = false) {
  return preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
}

export function persistTheme(preference, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!THEME_OPTIONS.includes(preference)) return false;
  storage?.setItem?.(THEME_STORAGE_KEY, preference);
  return true;
}

