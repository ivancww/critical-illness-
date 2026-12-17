import { syntheticAdjustment } from './adjustment-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePremiumData } from '../src/data/data-api.js';
import { premiumEvidence } from '../src/domain/frontstage-experience.js';
import { healthProgramEffect } from '../src/domain/plan-experience.js';
import { premiumQuote, renderPremiumFigures } from '../src/domain/premium-engine.js';

// Synthetic rates deliberately do not represent official production rates.
const tables = normalizePremiumData({ OYS2_ADJUSTMENT:syntheticAdjustment,
  SCE_MALE: [['Simple Care Essence - Male (per hk$7800)'], ['Age', 'Non-Smoker','Smoker'], [0, 100, 110], [40, 100, 110]],
  SCE_FEMALE: [['Simple Care Essence - Female (per hk$7800)'], ['Age', 'Non-Smoker','Smoker'], [0, 200, 210], [40, 200, 210]],
  OYS2_MALE: [['OYS2 Premium Rate Table (Per hk$7800) - Male'], ['Age', '10-Year Pay','','18-Year Pay','','25-Year Pay',''], ['', 'Non-Smoker','Smoker','Non-Smoker','Smoker','Non-Smoker','Smoker'], [0,300,310,320,330,340,350], [40,300,310,320,330,340,350]],
  OYS2_FEMALE: [['OYS2 Premium Rate Table (Per hk$7800) - Female'], ['Age', '10-Year Pay','','18-Year Pay','','25-Year Pay',''], ['', 'Non-Smoker','Smoker','Non-Smoker','Smoker','Non-Smoker','Smoker'], [0,400,410,420,430,440,450], [40,400,410,420,430,440,450]]
});
test('all four independent matrices map age, sex, smoking and product-specific terms', () => {
  for (const [id,sex,smoker,term,rate] of [['SCE','M','non-smoker',10,100],['SCE','F','smoker',25,210],['OYS2','M','smoker',18,330],['OYS2','F','non-smoker',25,440]]) {
    const x=premiumEvidence(tables,{plan_id:id,rate_basis:7800},sex,40,smoker,term,id==='OYS2'?78000:7800); assert.equal(x.rawRate,rate); assert.equal(x.annualPremium,id==='OYS2'?rate*10:rate);
  }
  assert.equal(premiumEvidence(tables,{plan_id:'OYS2',rate_basis:7800},'F',40,'smoker',99,7800).status,'VERIFY_REQUIRED');
  assert.equal(premiumEvidence(tables,{plan_id:'SCE',rate_basis:7800},'M',null,'smoker',10,7800).status,'VERIFY_REQUIRED');
});
test('monthly loading is applied once after health adjustment with whole-dollar display', () => {
  for (const [annual,expected] of [[1015,'90'],[6015,'531']]) {
    const q=premiumQuote({status:'AVAILABLE',annualPremium:annual},{status:'NOT_APPLICABLE'},false);
    assert.match(renderPremiumFigures(q, 'monthly'),new RegExp(expected.replace('.','\\.')));
  }
  const q=premiumQuote({status:'AVAILABLE',annualPremium:1000},{status:'VERIFIED',effectType:'premium_multiplier',premiumMultiplier:0.9},true);
  assert.equal(q.annual,900); assert.equal(q.monthly,79.5);
  assert.equal(premiumQuote({status:'AVAILABLE',annualPremium:1000},{status:'VERIFY_REQUIRED'},true).status,'VERIFY_REQUIRED');
  assert.doesNotMatch(renderPremiumFigures(premiumQuote({status:'VERIFY_REQUIRED'},null)),/HK\$0/);
});

test('actual premium route renders figures from customer state and keeps total pending', async () => {
  const main={innerHTML:'',focus(){}}; const status={textContent:'',className:''};
  const dummy={textContent:'',focus(){},addEventListener(){},classList:{toggle(){},remove(){},add(){}},setAttribute(){}};
  const handlers={}; const controls={};
  const structured={ Plans:[{plan_id:'SCE',plan_name:'SCE',rate_basis:7800,protection_style:'single',active:true},{plan_id:'OYS2',plan_name:'OYS2',rate_basis:7800,protection_style:'continuing',active:true}],Benefits:[],Claim_Rules:[],Health_Program:[{plan_id:'SCE',effect_type:'premium_multiplier',effect_value:0.9,annual_fee:430,enabled:true},{plan_id:'OYS2',effect_type:'coverage_bonus',effect_value:0.1,enabled:true}],Product_Content:[],Settings_Versions:[] };
  const cache={structured,premium:tables};
  const user={frontstage:{age:40,gender:'M',smoker:'non-smoker',payTerm:10,vitality:true,sums:{SCE:7800,OYS2:78000}}};
  globalThis.localStorage={getItem(k){return k==='AVA_CI_OFFICIAL_CACHE_V2'?JSON.stringify(cache):k==='AVA_CI_USER_STATE_V1'?JSON.stringify(user):null},setItem(){}};
  globalThis.document={querySelector(s){ if (s==='#main-content') return main; if (s==='#status') return status; return controls[s] ||= { ...dummy, addEventListener(name, cb){ handlers[s+':'+name]=cb; } }; },querySelectorAll(s){return s==='[data-diagnosis-age]' ? [{addEventListener(name,cb){handlers['diagnosis:'+name]=cb}}] : []},getElementById(){return dummy},body:dummy,addEventListener(){},visibilityState:'visible'};
  globalThis.window=globalThis; globalThis.addEventListener=(name,cb)=>{handlers[name]=cb};
  globalThis.location={search:'',hash:'#/premiums',href:'https://example.test/#/premiums'};
  globalThis.history={replaceState(){}}; Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
  globalThis.fetch=()=>new Promise(()=>{});
  const app=await import('../src/app.js?render-test');
  assert.match(main.innerHTML,/HK\$90/); assert.match(main.innerHTML,/原基準年繳保費 HK\$100/); assert.match(main.innerHTML,/會費另計 HK\$430／年/);
  assert.match(main.innerHTML,/HK\$3,000/); assert.match(main.innerHTML,/額外保障 HK\$7,800 · 合計 HK\$85,800/);
  handlers['#premium-mode:change']({target:{value:'monthly'}});
  assert.match(main.innerHTML,/HK\$8/); assert.match(main.innerHTML,/HK\$265/);
  handlers['#premium-mode:change']({target:{value:'annual'}});
  assert.match(main.innerHTML,/<summary>查看逐年保費<\/summary>/);
  assert.doesNotMatch(main.innerHTML,/premium-horizon|顯示年數/);
  assert.match(main.innerHTML,/每年保費及累積總保費/);
  assert.doesNotMatch(main.innerHTML,/按目前官方費率推算/);
  assert.match(main.innerHTML, /<td>61<\/td><td>100<\/td>/);
  const cards = [...main.innerHTML.matchAll(/<article class="card premium-plan">([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length,2);
  for (const card of cards) {
    assert.match(card[1],/基本保額/); assert.match(card[1],/每年保費/);
    assert.doesNotMatch(card[1],/總保費|VERIFY REQUIRED|年供/);
  }
  assert.doesNotMatch(main.innerHTML,/payment-timeline|官方方案資料：|重新載入官方資料/);
  handlers['#premium-gender:change']({target:{value:'F'}});
  assert.match(main.innerHTML,/HK\$180/);
  handlers['#premium-vitality:change']({target:{value:'no'}});
  assert.match(main.innerHTML,/HK\$200/);
  app.state.user.frontstage.recoveryJourney = { concerns:['每月收入中斷'], expectations:[], outcomes:[], targetMonths:12, monthlyIncome:10000, availableSavings:0, confirmedInputs:{income:true,savings:true,protection:true} };
  app.state.user.flow.existingProtection = 0;
  globalThis.location.hash='#/presentation'; handlers.hashchange();
  assert.match(main.innerHTML,/年繳保費 <strong>HK\$200<\/strong>/);
  assert.doesNotMatch(main.innerHTML,/年繳保費 <strong>方案或投保資料未提供/);
  globalThis.location.hash='#/plan-comparison'; handlers.hashchange();
  assert.equal((main.innerHTML.match(/data-plan-card=/g) || []).length,2);
  assert.doesNotMatch(main.innerHTML,/premium-summary|年繳保費|原年繳保費|id="health-program"/);
  assert.match(main.innerHTML,/主要危疾/); assert.match(main.innerHTML,/查看保障疾病種類/);
  handlers['#plan-age:change']({target:{value:'41'}});
  assert.equal(app.state.user.frontstage.age,41);
  handlers['#plan-age:change']({target:{value:'40'}});
  handlers['diagnosis:change']({target:{value:'40',id:'diagnosis-age-OYS2'}});
  assert.equal(app.state.user.frontstage.diagnosisAge,40);
  globalThis.location.hash='#/premiums'; handlers.hashchange();
  assert.match(main.innerHTML,/HK\$0（確診豁免保費）/);
  app.state.user.frontstage.diagnosisAge = null;
  assert.match(main.innerHTML,/HK\$200/);
  assert.equal(app.state.user.frontstage.vitality,false);
  handlers['#premium-age:change']({target:{value:'0'}});
  assert.equal(app.state.user.frontstage.age,0); assert.match(main.innerHTML,/id="premium-age"[^>]*value="0"/); assert.match(main.innerHTML, /<td>101<\/td><td>100<\/td>/);
  handlers['#premium-mode:change']({target:{value:'monthly'}}); assert.match(main.innerHTML,/id="premium-age"[^>]*value="0"/);
  handlers['#premium-age:change']({target:{value:''}}); assert.equal(app.state.user.frontstage.age,null); assert.match(main.innerHTML,/id="premium-age"[^>]*value=""/);
  handlers['#premium-age:change']({target:{value:'41'}});
  globalThis.location.hash='#/plan-comparison'; handlers.hashchange(); assert.match(main.innerHTML,/id="plan-age"[^>]*value="41"/);
  globalThis.location.hash='#/premiums'; handlers.hashchange();
  assert.match(main.innerHTML,/每月保費：VERIFY REQUIRED/);
});

test('bad source identity, swapped columns, blank coordinates and cross-product health rules fail closed', () => {
  const swapped = { ...tables, SCE_MALE: tables.SCE_FEMALE };
  assert.equal(premiumEvidence(swapped,{plan_id:'SCE',rate_basis:7800},'M',40,'non-smoker',10,7800).status,'VERIFY_REQUIRED');
  const rows = tables.OYS2_MALE.values.map(r => r.slice()); rows[2][1] = 'Smoker';
  assert.equal(premiumEvidence({...tables,OYS2_MALE:{...tables.OYS2_MALE,values:rows}},{plan_id:'OYS2',rate_basis:7800},'M',40,'non-smoker',10,7800).status,'VERIFY_REQUIRED');
  rows[2][1] = 'Non-Smoker'; rows[3][1] = '';
  assert.equal(premiumEvidence({...tables,OYS2_MALE:{...tables.OYS2_MALE,values:rows}},{plan_id:'OYS2',rate_basis:7800},'M',40,'non-smoker',10,7800).status,'VERIFY_REQUIRED');
  assert.equal(healthProgramEffect([{plan_id:'OYS2',effect_type:'premium_multiplier',effect_value:0.9}], 'OYS2', true).status,'VERIFY_REQUIRED');
  assert.equal(healthProgramEffect([{plan_id:'SCE',effect_type:'coverage_bonus',effect_value:0.1}], 'SCE', true).status,'VERIFY_REQUIRED');
});

test('offline-shell warning does not obscure premium while genuine error notifications remain available', async () => {
  const fs = await import('node:fs');
  const app = fs.readFileSync('src/app.js','utf8');
  assert.match(app, /if \(setStatus\.kind === 'offline-shell'\)/);
  assert.match(app, /location\.hash !== '#\/premiums'/);
  assert.match(app, /客戶資料未能儲存/);
  assert.match(app, /儲存失敗，修改仍保留/);
});
