import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {journeyComparison} from '../src/domain/journey-comparison.js';
import {premiumEvidence} from '../src/domain/frontstage-experience.js';
import {normalizePremiumData} from '../src/data/data-api.js';
import {calculatePremiumSchedule,renderPremiumSchedule} from '../src/domain/premium-engine.js';
import {recoverySpriteIndex} from '../src/domain/recovery-journey.js';

const adjustment = [
 ['原有保額（US$）','10年供','18年供','25年供','調整值幣別','USD'],
 ['10,000–19,999',2,1.75,1.75,'美元兌港幣匯率',7.8],
 ['20,000–39,999',0.75,0.6,0.6,'基本費率幣別','HKD'],
 ['40,000–79,999','不適用','不適用','不適用','基本費率保額基準（HKD）',7800],
 ['80,000–129,999',-0.25,-0.2,-0.2],
 ['130,000–249,999',-0.4,-0.3,-0.3],
 ['250,000–499,999',-0.6,-0.45,-0.45],
 ['500,000或以上',-0.85,-0.65,-0.65]
];
test('GAS maps explicit 不適用 to normal OYS2 premiums, retaining invalid cells as unavailable',()=>{
 const source=fs.readFileSync('gas/Code.gs','utf8');
 const context=vm.createContext({book_:()=>({getSheetByName:()=>({getDataRange:()=>({getValues:()=>adjustment})})})});
 vm.runInContext(source,context);
 // The source defines book_ itself. Replace the sheet accessor for this isolated read.
 vm.runInContext('book_ = () => ({getSheetByName: () => ({getDataRange: () => ({getValues: () => fixture})})})',Object.assign(context,{fixture:adjustment}));
 const a=JSON.parse(JSON.stringify(context.readOys2Adjustment_()));
 assert.deepEqual([a.rows[2].pay10,a.rows[2].pay18,a.rows[2].pay25],[0,0,0]);
 assert.equal(a.rows[0].pay10,2);
 assert.equal(a.rows[3].pay25,-0.2);
 const matrix=(sex,rates)=>[[`OYS2 Premium Rate Table (Per hk$7800) - ${sex}`],['Age','10-Year Pay','','18-Year Pay','','25-Year Pay',''],['','Non-Smoker','Smoker','Non-Smoker','Smoker','Non-Smoker','Smoker'],[40,...rates]];
 const p=normalizePremiumData({OYS2_ADJUSTMENT:a,OYS2_MALE:matrix('Male',[578.994,758.316,351,465.27,282.204,369.408]),OYS2_FEMALE:matrix('Female',[593.502,799.032,362.7,485.706,288.444,379.158])});
 const plan={plan_id:'OYS2',rate_basis:7800};
 const rates={M:[578.994,758.316,351,465.27,282.204,369.408],F:[593.502,799.032,362.7,485.706,288.444,379.158]};
 for(const sex of ['M','F']) for(const [i,term] of [10,18,25].entries()) for(const [j,smoker] of ['non-smoker','smoker'].entries()) {
  const quote=premiumEvidence(p,plan,sex,40,smoker,term,500000);
  assert.equal(quote.status,'AVAILABLE');
  assert.equal(quote.annualPremium,500000/7800*rates[sex][i*2+j]);
  const discounted=premiumEvidence(p,plan,sex,40,smoker,term,780000);
  assert.equal(discounted.status,'AVAILABLE');
  assert.ok(discounted.annualPremium < 780000/7800*rates[sex][i*2+j]);
 }
 const invalid=adjustment.map(row=>row.slice());
 invalid[3][1]=''; invalid[3][2]='未知'; invalid[3][3]=' 不適用 ';
 context.fixture=invalid;
 const invalidTable=JSON.parse(JSON.stringify(context.readOys2Adjustment_()));
 assert.deepEqual([invalidTable.rows[2].pay10,invalidTable.rows[2].pay18,invalidTable.rows[2].pay25],[null,null,0]);
 const invalidPremium={...p,OYS2_ADJUSTMENT:invalidTable};
 assert.equal(premiumEvidence(invalidPremium,plan,'M',40,'non-smoker',10,500000).status,'VERIFY_REQUIRED');
 assert.equal(premiumEvidence(invalidPremium,plan,'M',40,'non-smoker',18,500000).status,'VERIFY_REQUIRED');
 assert.equal(premiumEvidence(invalidPremium,plan,'M',40,'non-smoker',25,500000).status,'AVAILABLE');
});
test('journey gap and support are bounded for zero and excess coverage',()=>{
 const r=journeyComparison({income:30000,savings:500000,protection:0,months:36});
 assert.equal(r.required,1080000);assert.equal(r.gap,580000);assert.equal(r.conditionalMonths.toFixed(1),'16.7');
 assert.equal(journeyComparison({income:0,savings:100,protection:0,months:36}).conditionalMonths,null);
 assert.equal(journeyComparison({income:10,savings:1000,protection:0,months:36}).gap,0);
});
test('single mode schedules omit the other plan and preserve photo references',()=>{
 const schedule=calculatePremiumSchedule({issueAge:40,horizon:2,term:25,vitality:false,plans:[],sums:{},healthProgram:[],gender:'M',smoker:'non-smoker',lookup:()=>null,healthEffect:()=>null,visibleIds:['SCE']});
 const html=renderPremiumSchedule(schedule); assert.match(html,/簡護/);assert.doesNotMatch(html,/愛伴航2|兩份方案/);
 assert.deepEqual([0,1,2,3].map(i=>recoverySpriteIndex([],'P02',i)),[4,6,7,5]);
});
