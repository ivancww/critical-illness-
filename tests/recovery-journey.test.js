import test from 'node:test';
import assert from 'node:assert/strict';
import { concerns, expectations, outcomes, prioritizedOutcomes, toggleChoice, recoveryInputsComplete } from '../src/domain/recovery-journey.js';
import { createMemoryStorage, loadUserState, saveUserState } from '../src/data/storage.js';

test('scenario choices allow multiple selections and deselection', () => {
  let selected = toggleChoice([], concerns[0]);
  selected = toggleChoice(selected, concerns[2]);
  assert.deepEqual(selected, [concerns[0], concerns[2]]);
  assert.deepEqual(toggleChoice(selected, concerns[0]), [concerns[2]]);
  assert.equal(concerns.length, 4);
  assert.equal(expectations.length, 4);
});
test('outcomes remain complete and prioritize the customer’s stated concern', () => {
  const sorted = prioritizedOutcomes([concerns[2]], []);
  assert.equal(sorted[0], outcomes[3]);
  assert.deepEqual(new Set(sorted), new Set(outcomes));
  assert.deepEqual(prioritizedOutcomes([], []), outcomes);
});
test('journey selections and financial input survive local save and reload', () => {
  const storage = createMemoryStorage();
  const recoveryJourney = { step: 2, concerns: [concerns[0]], expectations: [], monthlyIncome: 0, availableSavings: 25000, recoveryYears: 2 };
  saveUserState({ flow: { monthlyNeed: 30000, existingProtection: 100000 }, frontstage: { recoveryJourney } }, storage);
  assert.deepEqual(loadUserState(storage).frontstage.recoveryJourney, recoveryJourney);
  assert.equal(loadUserState(storage).flow.existingProtection, 100000);
});

test('all financial values require explicit confirmation, including zero', () => {
  assert.equal(recoveryInputsComplete(), false);
  assert.equal(recoveryInputsComplete({income: true, expense: true, savings: true}), false);
  assert.equal(recoveryInputsComplete({income: true, expense: true, savings: true, protection: true}), true);
});
