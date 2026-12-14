import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRecoverySupport, conditionalDurationAfterProtection } from '../src/domain/recovery-support.js';

const sample = { monthlyExpenses: 30000, monthlyIncome: 10000, availableSavings: 60000, existingProtection: 120000, recoveryYears: 2 };
test('compares accessible savings separately from conditional claims and estimates the gap', () => {
  const result = calculateRecoverySupport(sample);
  assert.equal(result.monthlyShortfall, 20000);
  assert.equal(result.savingsMonths, 3);
  assert.equal(result.conditionalExistingMonths, 9);
  assert.equal(result.additionalProtection, 300000);
  assert.equal(conditionalDurationAfterProtection(result, 300000), 24);
});
test('zero income and assets have a finite zero duration', () => {
  const result = calculateRecoverySupport({ ...sample, monthlyIncome: 0, availableSavings: 0, existingProtection: 0, recoveryYears: 1 });
  assert.equal(result.savingsMonths, 0);
  assert.equal(result.conditionalExistingMonths, 0);
  assert.equal(result.additionalProtection, 360000);
});
test('no monthly shortfall does not report infinite recovery or additional need', () => {
  const result = calculateRecoverySupport({ ...sample, monthlyIncome: 30000 });
  assert.equal(result.savingsMonths, null);
  assert.equal(result.conditionalExistingMonths, null);
  assert.equal(result.additionalProtection, 0);
  assert.equal(conditionalDurationAfterProtection(result, 0), null);
});
test('excess existing resources do not yield a negative recommendation', () => {
  assert.equal(calculateRecoverySupport({ ...sample, existingProtection: 500000 }).additionalProtection, 0);
});
test('rejects invalid numbers and unsupported periods', () => {
  for (const value of [-1, '', null, Infinity, 'invalid']) assert.throws(() => calculateRecoverySupport({ ...sample, availableSavings: value }), RangeError);
  assert.throws(() => calculateRecoverySupport({ ...sample, recoveryYears: 4 }), RangeError);
  assert.throws(() => conditionalDurationAfterProtection(calculateRecoverySupport(sample), -1), RangeError);
});
