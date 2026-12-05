const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});const page=await browser.newPage();
await page.route('https://ivancww.github.io/**',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><header><a href="https://ivancww.github.io/avaplatform/">返回 AVA</a></header>'}));
await page.goto('https://ivancww.github.io/medical/?avaEntry=frontend&avaFrom=recruit&avaRecruitPage=ava-method');await page.addScriptTag({content:fs.readFileSync(require('node:path').join(__dirname,'../recruit-return.js'),'utf8')});
// A completion link rendered later follows the same return context.
await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<a id="complete" href="https://ivancww.github.io/avaplatform/">完成並返回 AVA</a>'));
await page.getByRole('link',{name:'完成並返回 Recruit',exact:true}).waitFor();
assert.equal(await page.locator('#complete').getAttribute('href'),'https://ivancww.github.io/recruit/?avaEntry=frontend&avaResume=1&avaPage=ava-method');
await page.locator('header a').click();await page.waitForURL('**/recruit/**');assert.equal(new URL(page.url()).pathname,'/recruit/');await browser.close()})().catch(e=>{console.error(e);process.exit(1)});
