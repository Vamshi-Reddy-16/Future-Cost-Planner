export function featureFlags() {
  const test = process.env.NODE_ENV === 'test';
  const enabled = (name, fallback) => process.env[name] === undefined ? (test ? true : fallback) : ['1', 'true', 'yes', 'on'].includes(process.env[name].toLowerCase());
  return { automobilePlanning: enabled('FEATURE_AUTOMOBILE_PLANNING', false), aiAssistant: enabled('FEATURE_AI_ASSISTANT', false), monteCarlo: enabled('FEATURE_MONTE_CARLO', false), accountPersistence: enabled('FEATURE_ACCOUNT_PERSISTENCE', Boolean(process.env.MONGODB_URI)) };
}
