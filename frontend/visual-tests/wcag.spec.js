import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';

const require = createRequire(import.meta.url);
test('WCAG A/AA automated scan in both themes and mobile', async ({ page }, testInfo) => {
  test.skip(process.env.FCP_ACCESSIBILITY_AUDIT !== '1', 'Install pinned axe-core and enable FCP_ACCESSIBILITY_AUDIT for this scan.');
  test.setTimeout(60_000);
  const reports = [];
  for (const [theme, width, height] of [['Light', 1440, 1000], ['Dark', 1440, 1000], ['Light', 390, 844], ['Dark', 390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.getByRole('button', { name: theme + ' theme' }).click();
    await expect(page.getByText('Growth & Projection Trajectory')).toBeVisible();
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const result = await page.evaluate(async () => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
    const report = { theme, width, engine: result.testEngine, violations: result.violations.map(({ id, impact, description, helpUrl, nodes }) => ({ id, impact, description, helpUrl, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) })), incomplete: result.incomplete.map(({ id, description }) => ({ id, description })), passes: result.passes.length };
    reports.push(report);
    console.log(JSON.stringify({theme,width,violations:report.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.slice(0,5).map(n=>n.target)})),passes:report.passes}));
  }
  await writeFile(testInfo.outputPath('wcag-audit.json'), JSON.stringify(reports, null, 2));
  expect(reports.flatMap(r => r.violations.filter(v => ['serious','critical'].includes(v.impact)).map(v => ({theme:r.theme,width:r.width,id:v.id,targets:v.nodes.slice(0,5).map(n=>n.target)})))).toEqual([]);
});
