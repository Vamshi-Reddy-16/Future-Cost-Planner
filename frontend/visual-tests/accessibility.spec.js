import { test, expect } from '@playwright/test';

test('planner exposes named inputs and keyboard-operable theme controls', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const id of ['todayPrice', 'years', 'downPaymentPercent', 'interestRate', 'tenureYears', 'currentMonthlyIncome']) {
    const field = page.locator('#' + id);
    await expect(field).toBeVisible();
    expect(await field.evaluate(element => Array.from(element.labels || []).some(label => label.textContent.trim().length > 0))).toBe(true);
  }
  const theme = page.getByRole('button', { name: 'Dark theme' });
  await theme.focus();
  await expect(theme).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Light theme' })).toBeVisible();
  const cost = page.locator('#todayPrice');
  await cost.focus();
  await expect(cost).toBeFocused();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement !== document.body && document.activeElement.id !== 'todayPrice')).toBe(true);
});


test('mobile navigation is keyboard dismissible and the narrow layout is usable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Open navigation' });
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
