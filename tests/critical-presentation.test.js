import test from 'node:test';
import assert from 'node:assert/strict';
import { journeyComparison } from '../src/domain/journey-comparison.js';
import { toggleChoice, outcomes } from '../src/domain/recovery-journey.js';
import { calculatePremiumSchedule, renderPremiumSchedule } from '../src/domain/premium-engine.js';
import fs from 'node:fs';

test('P06 selections toggle independently and survive ordering', () => {
  let selected = toggleChoice([],outcomes[0]);
  selected = toggleChoice(selected,outcomes[2]);
  assert.deepEqual(selected,[outcomes[0],outcomes[2]]);
  assert.deepEqual(toggleChoice(selected,outcomes[0]),[outcomes[2]]);
  const app = fs.readFileSync('src/app.js','utf8');
  assert.match(app,/data-recovery-choice="outcomes"/);
  assert.match(app,/j\[b.dataset.recoveryChoice\] = toggleChoice/);
});

test('P05 separates savings, protection and gap and handles surplus', () => {
  assert.deepEqual(journeyComparison({income:30000,savings:300000,protection:120000,months:18}), {
    required:540000,conditionalTotal:420000,gap:120000,savingsMonths:10,conditionalMonths:14
  });
  assert.equal(journeyComparison({income:10000,savings:300000,protection:100000,months:12}).gap,0);
  assert.equal(journeyComparison({income:0,savings:0,protection:0,months:12}).conditionalMonths,null);
});

test('five-year premium bands and separate totals remain visible', () => {
  const rows = Array.from({length:25},(_,i)=>({year:i+1,attainedAge:40+i,
    SCE:{value:100,cumulative:100*(i+1)},OYS2:{value:200,cumulative:200*(i+1)}}));
  const html = renderPremiumSchedule({rows,totals:{SCE:2500,OYS2:5000}});
  assert.match(html,/<tr data-band="0" data-band-start="true"><td>1<\/td>/);
  assert.match(html,/<tr data-band="1" data-band-start="true"><td>6<\/td>/);
  assert.match(html,/<tr data-band="2" data-band-start="true"><td>11<\/td>/);
  assert.match(html,/簡護累積總保費：HK\$2,500/);
  assert.doesNotMatch(html,/兩份方案累積總保費/);
});
