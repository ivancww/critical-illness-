const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});const page=await browser.newPage();
await page.route('https://ivancww.github.io/**',route=>route.fulfill({contentType:'text/html',body:'<header><a href="https://ivancww.github.io/avaplatform/">返回 AVA</a></header>'}));
await page.goto('https://ivancww.github.io/medical/?avaEntry=frontend&avaFrom=recruit&avaRecruitPage=ava-method');await page.addScriptTag({content:fs.readFileSync('recruit-return.js','utf8')});
await page.getByRole('link',{name:'返回 Recruit'}).click();await page.waitForURL('**/recruit/**');assert.equal(new URL(page.url()).pathname,'/recruit/');await browser.close()})().catch(e=>{console.error(e);process.exit(1)});
