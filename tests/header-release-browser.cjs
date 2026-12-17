const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
 const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || undefined});
 try {
  for (const [name,width,height] of [['mobile',390,844],['ipad',820,1180],['honor-unfolded',790,720],['honor-folded',393,852]]) {
   const page = await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
   await page.route('https://script.google.com/**',r=>r.abort());
   await page.route('**/release.json',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({version:'0.6.23',notes:'頂欄預設收合'})}));
   await page.goto('http://127.0.0.1:8765/#/');
   const header=page.locator('#app-header'), toggle=page.locator('#header-toggle');
   assert.equal(await header.isVisible(),false); assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   await toggle.click(); assert.equal(await header.isVisible(),true); assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   assert.equal(await header.locator('[data-return-to-ava]').count(),1);
   const collisions = await page.evaluate(() => { const t=document.querySelector('#header-toggle').getBoundingClientRect(); return [...document.querySelectorAll('#app-header .brand, #app-header .top-nav')].some(e => { const r=e.getBoundingClientRect(); return t.left<r.right && t.right>r.left && t.top<r.bottom && t.bottom>r.top; }); });
   assert.equal(collisions,false,`${name} toggle overlaps existing header controls`);
   fs.mkdirSync('test-screenshots',{recursive:true}); await page.screenshot({path:`test-screenshots/header-expanded-${name}.png`});
   const navBefore=await header.locator('.top-nav').boundingBox();
   await toggle.evaluate(e=>e.style.visibility='hidden');
   const navAfter=await header.locator('.top-nav').boundingBox();
   assert.ok(Math.abs(navBefore.x-navAfter.x)<1 && Math.abs(navBefore.y-navAfter.y)<1,`${name} header moved`);
   await toggle.evaluate(e=>e.style.visibility='');
   await toggle.click(); assert.equal(await header.isVisible(),false);
   await page.getByRole('button',{name:'知道了'}).click();
   await page.reload(); assert.equal(await header.isVisible(),false); assert.equal(await page.getByRole('button',{name:'知道了'}).count(),0);
   console.log(`${name}: header and one-time release notice passed`); await page.close();
  }
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.route('https://script.google.com/**',r=>r.abort());
  let publishedVersion = '0.6.24';
  await page.route('**/release.json',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({version:publishedVersion,notes:'test'})}));
  await page.goto('http://127.0.0.1:8765/#/');
  await page.getByRole('button',{name:'更新並重新載入'}).waitFor();
  assert.equal(await page.locator('dialog').evaluate(e=>e.matches(':modal')),true);
  await page.keyboard.press('Escape'); assert.equal(await page.getByRole('button',{name:'更新並重新載入'}).isVisible(),true);
  await page.evaluate(()=>localStorage.setItem('release-test-data','preserved'));
  publishedVersion = '0.6.23';
  await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'更新並重新載入'}).click()]);
  assert.equal(await page.evaluate(()=>localStorage.getItem('release-test-data')),'preserved');
  console.log('newer online release requires update; reload preserves local data'); await page.close();
  const offline=await browser.newPage({serviceWorkers:'block'});
  await offline.route('https://script.google.com/**',r=>r.abort());
  await offline.route('**/release.json',r=>r.abort());
  await offline.goto('http://127.0.0.1:8765/#/');
  await offline.locator('#header-toggle').waitFor();
  assert.equal(await offline.locator('dialog:modal').count(),0);
  console.log('unavailable release metadata fails open'); await offline.close();
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
