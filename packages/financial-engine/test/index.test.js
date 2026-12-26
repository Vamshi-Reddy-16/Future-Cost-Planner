import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RATE_UNITS,
  downPayment,
  emi,
  futureValue,
  monthlySip,
  projectedSalary,
  requiredIncome,
  seededRandom,
} from '../src/index.js';

test('explicit rate units remove 0.01/1% ambiguity', () => {
  assert.equal(futureValue(100, 1, 1, { rateUnit: RATE_UNITS.PERCENT }), 101);
  assert.equal(futureValue(100, 0.01, 1, { rateUnit: RATE_UNITS.DECIMAL }), 101);
  assert.equal(futureValue(100, 1, 1, { rateUnit: RATE_UNITS.DECIMAL }), 200);
});

test('shared engine calculates core financial primitives', () => {
  const price = futureValue(8_500_000, 6.5, 5, { rateUnit: RATE_UNITS.PERCENT });
  const dp = downPayment(price, 20, { percentageUnit: RATE_UNITS.PERCENT });
  const loan = price - dp;
  const payment = emi(loan, 8.5, 20, { rateUnit: RATE_UNITS.PERCENT });
  assert.ok(price > 8_500_000);
  assert.equal(dp, price * 0.2);
  assert.ok(payment > 0);
  assert.equal(requiredIncome(payment, 0.4, { foirUnit: RATE_UNITS.DECIMAL }), payment / 0.4);
  assert.ok(monthlySip(dp, 5, 8, { rateUnit: RATE_UNITS.PERCENT }) > 0);
  assert.equal(projectedSalary(100_000, 1, 2, { growthUnit: RATE_UNITS.PERCENT }), 102010);
});

test('seeded random generator is reproducible', () => {
  const first = seededRandom(2026);
  const second = seededRandom(2026);
  assert.deepEqual(Array.from({ length: 5 }, first), Array.from({ length: 5 }, second));
});

test('1,000 seeded financial scenarios remain finite and monotonic', () => {
  const random = seededRandom(2_026_1226);
  for (let index = 0; index < 1_000; index += 1) {
    const price = 100_000 + Math.floor(random() * 49_900_000);
    const years = 1 + Math.floor(random() * 25);
    const rate = random() * 0.25;
    const future = futureValue(price, rate, years, { rateUnit: RATE_UNITS.DECIMAL });
    const dp = downPayment(future, 5 + random() * 85, { percentageUnit: RATE_UNITS.PERCENT });
    const loan = future - dp;
    const payment = emi(loan, 2 + random() * 23, 1 + Math.floor(random() * 30), { rateUnit: RATE_UNITS.PERCENT });
    assert.ok(Number.isFinite(future) && future >= price);
    assert.ok(Number.isFinite(dp) && dp >= 0 && dp <= future);
    assert.ok(Number.isFinite(loan) && loan >= 0);
    assert.ok(Number.isFinite(payment) && payment >= 0);
  }
});

