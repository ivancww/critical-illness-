import test from 'node:test';
import assert from 'node:assert/strict';
import { concerns, expectations, outcomes, prioritizedOutcomes, toggleChoice, recoveryInputsComplete, resolveRecoveryPageTitles, recoveryPageTitles, recoveryConfiguredText, recoveryCardOrder, recoverySpriteIndex, recoveryPageOrder, recoveryExitRoute } from '../src/domain/recovery-journey.js';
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

test('official page titles use configured values with legacy and disabled fallback', () => {
 const titles = resolveRecoveryPageTitles([{content_id:'CI_JOURNEY_P01_TITLE',title:'自訂問題',enabled:true},{content_id:'CI_JOURNEY_P02_TITLE',title:'不顯示',enabled:false}]);
 assert.equal(titles[0], '自訂問題');
 assert.equal(titles[1], recoveryPageTitles[1]);
 assert.equal(titles[4], recoveryPageTitles[4]);
});

test('configured card text preserves a safe fallback', () => {
 assert.equal(recoveryConfiguredText([{content_id:'CI_JOURNEY_P01_CARD1',title:'新文字',enabled:true}], 'CI_JOURNEY_P01_CARD1', '原文字'), '新文字');
 assert.equal(recoveryConfiguredText([{content_id:'CI_JOURNEY_P01_CARD1',title:'新文字',enabled:false}], 'CI_JOURNEY_P01_CARD1', '原文字'), '原文字');
});

test('official order and safe sprite references fall back when invalid', () => {
 const records = [{content_id:'CI_JOURNEY_P01_CARD4',sort_order:0.5,resource_ref:'sprite:7'}, {content_id:'CI_JOURNEY_P01_CARD1',resource_ref:'https://example.invalid/a.png'}];
 assert.deepEqual(recoveryCardOrder(records,'P01'), [3,0,1,2]);
 assert.equal(recoverySpriteIndex(records,'P01',3), 7);
 assert.equal(recoverySpriteIndex(records,'P01',0), 0);
 assert.equal(recoveryExitRoute([{content_id:'CI_JOURNEY_P05_TITLE',short_text:'https://example.invalid'}]), '#/flow');
});
test('page ordering maintains dependencies and outcome priority stays first', () => {
 assert.deepEqual(recoveryPageOrder([{content_id:'CI_JOURNEY_P01_TITLE',sort_order:2},{content_id:'CI_JOURNEY_P02_TITLE',sort_order:1}]),[1,0,2,3,4]);
 assert.deepEqual(recoveryPageOrder([{content_id:'CI_JOURNEY_P04_TITLE',sort_order:0.5}]),[0,1,2,3,4]);
 assert.equal(prioritizedOutcomes([concerns[2]],[],[3,2,1,0])[0],outcomes[3]);
 assert.equal(prioritizedOutcomes([],[],[3,2,1,0])[0],outcomes[3]);
});

test('configured journey exit honors supported internal routes and rejects unsafe values', () => {
  for (const route of ['#/flow', '#/plans', '#/comparison', '#/claims', '#/premiums', '#/presentation', '#/poster']) {
    assert.equal(recoveryExitRoute([{content_id:'CI_JOURNEY_P05_TITLE', short_text:route, enabled:true}]), route);
  }
  for (const route of ['', 'https://example.invalid', '#/unknown', '//example.invalid']) {
    assert.equal(recoveryExitRoute([{content_id:'CI_JOURNEY_P05_TITLE', short_text:route, enabled:true}]), '#/flow');
  }
  assert.equal(recoveryExitRoute([{content_id:'CI_JOURNEY_P05_TITLE', short_text:'#/plans', enabled:false}]), '#/flow');
});
