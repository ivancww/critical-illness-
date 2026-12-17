// Synthetic rates and benefits; not a product quote.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const cache = {structured:{Plans:[{plan_id:'SCE',plan_name:'測試方案',protection_style:'single',rate_basis:7800,active:true}],Benefits:[{plan_id:'SCE',benefit_type:'major_ci',payout_percent:100}],Claim_Rules:[],Health_Program:[],Product_Content:[{content_id:'CI_JOURNEY_P01_CARD1',title:'每月收入中斷及家庭生活開支的長期安排'.repeat(12),enabled:true}],Settings_Versions:[]},premium:{SCE_MALE:{sheetName:'test',values:[['Simple Care Essence - Male (per hk$7800)'],['Age','Non-Smoker','Smoker'],[40,100,200]]}}};
    const user = {flow:{monthlyNeed:30000,existingProtection:120000,desiredMonths:24},frontstage:{age:40,gender:'M',smoker:'non-smoker',sums:{SCE:7800},posterPlanId:'SCE',recoveryJourney:{step:4,concerns:['每月收入中斷','影響家人的生活質素','多年累積的儲蓄被消耗','未完全康復便需要復工'],expectations:['安心休養，不急於復工','維持家人原有生活質素','保留原有儲蓄及人生計劃','自主安排康復及休養時間'],monthlyIncome:10000,availableSavings:60000,recoveryYears:2,targetMonths:24,outcomes:['有足夠時間康復'],confirmedInputs:{income:true,savings:true,protection:true}}}};
    for (const [name,width,height] of [['mobile',390,844],['ipad',820,1180],['honor-unfolded',790,720]]) {
      const page = await browser.newPage({viewport:{width,height},serviceWorkers:'block',acceptDownloads:true});
      await page.addInitScript(({cache,user}) => {
        localStorage.setItem('AVA_CI_OFFICIAL_CACHE_V2',JSON.stringify(cache));
        localStorage.setItem('AVA_CI_USER_STATE_V1',JSON.stringify(user));
        Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
        Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__sharedFile = {name:data.files[0].name,type:data.files[0].type,size:data.files[0].size};}});
      },{cache,user});
      await page.route('https://script.google.com/**',r=>r.abort());
      await page.goto('http://127.0.0.1:8765/'); await page.evaluate(() => location.hash = '#/poster');
      await page.waitForSelector('#poster-save');
      await page.waitForFunction(()=>!document.querySelector('#poster-save').disabled, null, {timeout:15000});
      assert.equal(await page.locator('#poster-save').isEnabled(),true,'synthetic verified quote is ready');
      const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#poster-save').click()]);
      const bytes = fs.readFileSync(await download.path());
      assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert.ok(bytes.length>10000);
      assert.equal(bytes.readUInt32BE(16),1440);
      assert.ok(bytes.readUInt32BE(20)>1600,'poster grows to fit selected scenarios');
      assert.equal(await page.locator('.poster-preview-image').count(),1);
      fs.mkdirSync('test-screenshots',{recursive:true});
      fs.writeFileSync(`test-screenshots/recovery-poster-generated-${name}.png`,bytes);
      await page.locator('#poster-share').click();
      await page.waitForFunction(()=>window.__sharedFile);
      assert.equal((await page.evaluate(()=>window.__sharedFile)).type,'image/png');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= document.documentElement.clientWidth+1),true,`${name} overflow`);
      fs.mkdirSync('test-screenshots',{recursive:true});
      await page.screenshot({path:`test-screenshots/recovery-poster-${name}.png`,fullPage:true});
      console.log(`${name}: PNG save and mocked native share passed`);
      if (name === 'mobile') {
        const partial = await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
        await partial.addInitScript(({cache,user}) => {
          localStorage.setItem('AVA_CI_OFFICIAL_CACHE_V2',JSON.stringify({...cache,premium:{}}));
          localStorage.setItem('AVA_CI_USER_STATE_V1',JSON.stringify({...user,frontstage:{...user.frontstage,sums:{}}}));
          Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
          Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__sharedFile = data.files[0].type;}});
        },{cache,user});
        await partial.route('https://script.google.com/**',r=>r.abort());
        await partial.goto('http://127.0.0.1:8765/');
        await partial.evaluate(()=>location.hash='#/poster');
        await partial.waitForFunction(()=>document.querySelector('#poster-share') && !document.querySelector('#poster-share').disabled);
        await partial.locator('#poster-share').click();
        await partial.waitForFunction(()=>window.__sharedFile === 'image/png');
        await partial.close();
      }
      await page.close();
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
