import { test, expect } from '@playwright/test';

test.use({ video: 'on' });

test.describe('connected planning journeys', () => {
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

  test('remaining planning operations produce results with keyboard navigation', async ({ page }) => {
    await page.goto('/');
    const tabs = page.getByRole('tablist', { name: 'Financial tools' });
    await tabs.getByRole('tab', { name: 'Digital twin' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.getByRole('tab', { name: 'Monte Carlo' })).toBeFocused();
    const operations = [
      ['Digital twin', 'Future asset price'],
      ['Stress lab', 'Stress scenarios'],
      ['Sensitivity', 'Sensitivity ranges'],
      ['Affordability', 'Maximum price today'],
      ['Goal optimizer', 'Savings shortfall'],
      ['Buy timing', 'Buy now future price'],
      ['Salary target', 'Required growth'],
    ];
    for (const [name, label] of operations) {
      await tabs.getByRole('tab', { name, exact: true }).click();
      await page.getByRole('button', { name: 'Run analysis' }).click();
      await expect(page.getByRole('tabpanel').getByText(label, { exact: true }).first()).toBeVisible();
    }
  });

  test('edits invalidate analysis and prevent stale exports', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Run analysis' }).click();
    await expect(page.getByRole('tabpanel').getByText('Future asset price', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download report' })).toBeVisible();
    await page.getByRole('spinbutton', { name: 'Monthly investment' }).fill('25000');
    await expect(page.getByRole('button', { name: 'Download report' })).toHaveCount(0);
    await expect(page.getByRole('tabpanel').getByText('Run an analysis to see transparent, assumption-based results.')).toBeVisible();
    await page.getByRole('button', { name: 'Run analysis' }).click();
    await expect(page.getByRole('button', { name: 'Download report' })).toBeVisible();
    await page.locator('#customInflationRate').fill('10');
    await expect(page.getByRole('button', { name: 'Download report' })).toHaveCount(0);
    await expect(page.getByRole('tabpanel').getByText('Illustrative asset appreciation: 10% p.a.', { exact: false })).toBeVisible();
  });

  test('keeps the planning workspace usable on tablet width', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    await expect(page.getByText('Make the future cost of a home feel actionable.')).toBeVisible();
    await expect(page.locator('body')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  });
});
