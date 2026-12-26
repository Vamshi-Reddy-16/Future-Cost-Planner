import { test, expect } from '@playwright/test';

test.describe('connected planning journeys', () => {
  test.use({ video: 'on' });
  test.beforeEach(async ({ page }) => {
    page.__consoleErrors = [];
    page.on('console', (message) => { if (message.type() === 'error') page.__consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => page.__consoleErrors.push(error.message));
  });
  test.afterEach(async ({ page }) => {
    expect(page.__consoleErrors, `browser console errors: ${page.__consoleErrors.join(' | ')}`).toEqual([]);
  });

  test('runs rent-vs-buy and Monte Carlo analyses and exports a report', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('tab', { name: 'Rent vs buy' }).click();
    await page.getByRole('button', { name: 'Run analysis' }).click();
    await expect(page.getByText('Buy terminal wealth')).toBeVisible();
    await page.getByRole('tab', { name: 'Loan schedule' }).click();
    await page.getByRole('button', { name: 'Run analysis' }).click();
    await expect(page.getByText('Amortization preview')).toBeVisible();
    await expect(page.getByText('Monthly payment')).toBeVisible();
    await page.getByRole('tab', { name: 'Monte Carlo' }).click();
    await page.getByRole('button', { name: 'Run analysis' }).click();
    await expect(page.getByText('Goal achievement').first()).toBeVisible();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download report' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('future-cost-simulate-report.pdf');
    const csvDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download CSV report' }).click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toContain('future-cost-simulate-report.csv');
  });

  test('keeps the planning workspace usable on tablet width', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    await expect(page.getByText('Make the future cost of a home feel actionable.')).toBeVisible();
    await expect(page.locator('body')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  });
});
