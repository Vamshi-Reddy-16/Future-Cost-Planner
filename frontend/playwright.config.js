import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './visual-tests',
  timeout: 30_000,
  expect: { toHaveScreenshot: { animations: 'disabled' } },
  use: {
    browserName: process.env.PLAYWRIGHT_BROWSER || 'chromium',
    baseURL: 'http://127.0.0.1:5173',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'cd ../ml-service && FEATURE_MONTE_CARLO=true ./venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000',
      url: 'http://127.0.0.1:8000/health',
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: 'cd ../backend && NODE_ENV=development FEATURE_ACCOUNT_PERSISTENCE=false FEATURE_MONTE_CARLO=true node app.js',
      url: 'http://127.0.0.1:5001/api/health',
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: 'VITE_FEATURE_MONTE_CARLO=true npm run dev -- --host 127.0.0.1 --port 5173',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: true,
      timeout: 30_000,
    },
  ],
});
