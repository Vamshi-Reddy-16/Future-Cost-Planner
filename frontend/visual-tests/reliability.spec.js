import { test, expect } from '@playwright/test';

test('policy denials hide previous results and allow explicit retry', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Illustrative Future Cost', { exact: true })).toBeVisible();
  await page.route('**/api/plan/calculate', route => route.fulfill({
    status: 429, contentType: 'application/json',
    body: JSON.stringify({ success: false, message: 'Rate limit reached. Please retry.' }),
  }));
  await page.locator('#todayPrice').fill('9000000');
  await expect(page.getByRole('alert')).toContainText('Rate limit reached');
  await expect(page.getByText('Illustrative Future Cost', { exact: true })).toHaveCount(0);
  await expect(page.locator('.results-wrapper')).toHaveCount(0);
  await expect(page.getByText('Request unavailable').first()).toBeVisible();
  await page.unroute('**/api/plan/calculate');
  await page.getByRole('button', { name: 'Retry calculation' }).click();
  await expect(page.getByText('Illustrative Future Cost', { exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('offline response is visibly labelled, unlike policy denials', async ({ page }) => {
  await page.route('**/api/plan/calculate', route => route.abort());
  await page.goto('/');
  await expect(page.getByText('Illustrative Future Cost', { exact: true })).toBeVisible();
  await expect(page.getByText('Offline-ready').first()).toBeVisible();
  await expect(page.getByText('Python Forecasting: Fallback Mode')).toBeVisible();
});
