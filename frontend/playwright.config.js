import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './visual-tests',
  timeout: 30_000,
  expect: { toHaveScreenshot: { animations: 'disabled' } },
  use: {
    baseURL: 'http://127.0.0.1:5173',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'cd ../backend && NODE_ENV=development FEATURE_ACCOUNT_PERSISTENCE=false node app.js',
      url: 'http://127.0.0.1:5001/api/health',
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5173',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: true,
      timeout: 30_000,
    },
  ],
});
