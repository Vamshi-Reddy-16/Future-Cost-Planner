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
