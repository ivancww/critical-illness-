const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
 try { for (const [width,height] of [[390,844],[768,1024],[375,812],[790,720]]) {
  const page=await browser.newPage({viewport:{width,height}});
  await page.goto('http://127.0.0.1:8765/'); await page.locator('a[href="#/recovery"]').first().click(); await page.locator('.recovery-photo').first().waitFor();
  for (let i=0;i<2;i++) { assert.equal(await page.locator('.recovery-photo').count(),4); const img=await page.locator('.recovery-photo').first().evaluate(e=>({height:e.offsetHeight,background:getComputedStyle(e).backgroundImage})); assert.ok(img.height>0 && img.background.includes('recovery-scenarios.png')); await page.locator('#recovery-next').click(); }
  await page.locator('#recovery-next').click(); assert.match(await page.locator('#status').innerText(),/請輸入/);
  await page.locator('#recovery-custom').fill('18'); await page.locator('#recovery-next').click();
  await page.locator('#recovery-next').click(); assert.match(await page.locator('#status').innerText(),/請填寫/);
  await page.locator('#recovery-income').fill('10000'); await page.locator('#recovery-savings').fill('60000'); await page.locator('#recovery-protection').fill('120000'); await page.locator('#recovery-next').click();
  assert.match(await page.locator('main').innerText(),/180,000/); assert.match(await page.locator('main').innerText(),/成功索償/);
  await page.locator('#recovery-next').click(); assert.equal(await page.locator('.recovery-photo').count(),4); assert.equal(await page.getByRole('button',{name:'直接查看方案'}).count(),1); await page.locator('#recovery-next').click(); await page.getByRole('heading',{name:'危疾保障可以有兩種模式'}).waitFor();
  await page.reload(); assert.match(await page.locator('main').innerText(),/開始了解/); await page.locator('a[href="#/recovery"]').first().click(); await page.getByRole('heading',{name:/最擔心/}).waitFor();
  await page.evaluate(()=>navigator.serviceWorker.ready); await page.waitForFunction(()=>!!navigator.serviceWorker.controller); await page.context().setOffline(true); await page.reload(); await page.locator('a[href="#/recovery"]').first().click(); await page.locator('.recovery-photo').first().waitFor(); assert.equal(await page.locator('.recovery-photo').count(),4); assert.equal(await page.evaluate(async()=> (await fetch('./assets/recovery-scenarios.png')).ok),true); await page.context().setOffline(false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),true); console.log(`PASS ${width}x${height}`); await page.close();
 }} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
