import { test, expect } from '@playwright/test';

test.describe('Future Cost Planner visual smoke checks', () => {
  for (const theme of ['light', 'dark']) {
    test(`${theme} housing planner is readable on desktop and mobile`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto('/');
      await page.getByRole('button', { name: `${theme === 'dark' ? 'Dark' : 'Light'} theme` }).click();
      await expect(page.getByText('Residential Flat')).toBeVisible();
      await expect(page.getByText('Car / Vehicle')).toHaveCount(0);
      await expect(page.locator('.income-optional-group')).toBeVisible();
      await expect(page.getByText('Illustrative Future Cost', { exact: true })).toBeVisible();
      await page.screenshot({ path: `test-results/planner-${theme}-desktop.png`, fullPage: true });

      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: `test-results/planner-${theme}-mobile.png`, fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
  }
});
