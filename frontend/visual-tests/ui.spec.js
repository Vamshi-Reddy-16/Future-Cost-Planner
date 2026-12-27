import { test, expect } from '@playwright/test';

test.describe('Future Cost Planner visual smoke checks', () => {
  for (const theme of ['light', 'dark']) {
    for (const [device, viewport] of Object.entries({
      desktop: { width: 1440, height: 1000 },
      mobile: { width: 390, height: 844 },
    })) {
      test(`${theme} housing planner is readable on ${device}`, async ({ page }) => {
        // Set the real viewport before mounting responsive charts.
        await page.setViewportSize(viewport);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto('/');
        await page.getByRole('button', { name: `${theme === 'dark' ? 'Dark' : 'Light'} theme` }).click();
        await expect(page.getByText('Residential Flat')).toBeVisible();
        await expect(page.getByText('Car / Vehicle')).toHaveCount(0);
        await expect(page.locator('.income-optional-group')).toBeVisible();
        await expect(page.getByText('Illustrative Future Cost', { exact: true })).toBeVisible();
        const appreciation = page.locator('#customInflationRate');
        await appreciation.fill('7');
        await page.getByRole('button', { name: 'Reset Defaults' }).click();
        await expect(appreciation).toHaveValue('');
        await expect(page.getByText('Illustrative Future Cost', { exact: true })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect.poll(() => page.evaluate(() => ({
          viewport: window.innerWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth,
          overflowing: document.body.scrollWidth > window.innerWidth ? [...document.querySelectorAll('body *')].map(element => ({ tag: element.tagName, className: element.getAttribute('class'), right: Math.round(element.getBoundingClientRect().right) })).filter(element => element.right > window.innerWidth).sort((a, b) => b.right - a.right).slice(0, 10) : [],
        }))).toEqual({
          viewport: viewport.width, document: viewport.width, body: viewport.width, overflowing: [],
        });

        // Check the PNG itself: scrollWidth alone can hide oversized captures.
        const screenshot = await page.screenshot({
          path: `test-results/planner-${theme}-${device}.png`,
          fullPage: true,
          animations: 'disabled',
          scale: 'css',
        });
        expect(screenshot.readUInt32BE(16), 'PNG width must match viewport').toBe(viewport.width);
      });
    }
  }
});
