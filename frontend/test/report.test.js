import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reportToCsv, reportToPdf } from '../src/utils/report.js';

const report = { product: 'Future Cost Planner 2.0', generatedAt: '2026-12-26T00:00:00.000Z', operation: 'loan', inputs: { principal: 5000000 }, result: { monthly_payment: 45000, schedule: [{ month: 1, principal: 10000 }] }, limitations: ['Planning estimate'] };

test('CSV export contains metadata and nested financial rows', () => {
  const csv = reportToCsv(report);
  assert.match(csv, /"field","value"/);
  assert.match(csv, /result\.schedule\[0\]\.principal/);
  assert.match(csv, /Planning estimate/);
});

test('PDF export is a valid PDF document with report content', async () => {
  const blob = reportToPdf(report);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const text = new TextDecoder('latin1').decode(bytes);
  assert.equal(new TextDecoder('latin1').decode(bytes.slice(0, 8)), '%PDF-1.4');
  assert.match(text, /Future Cost Planner 2\.0 report/);
  assert.match(text, /%%EOF/);
});
