const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
 try {
  for (const [width,height] of [[820,1180],[1180,820],[1024,768],[790,720],[390,844]]) {
   const page = await browser.newPage({viewport:{width,height}});
   await page.route('https://script.google.com/**',r=>r.abort());
   await page.goto('http://127.0.0.1:8765/?avaEntry=frontend');
   await page.locator('a[href="#/recovery"]').first().click();
   await page.locator('.journey-step-1').waitFor();
   const check = async () => {
    const size=await page.evaluate(()=>({height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth,viewport:innerHeight,vw:innerWidth}));
    assert.ok(size.width<=size.vw+1,JSON.stringify(size));
    if (width>650 && size.height>size.viewport+1) {
      console.log('Layout diagnostics',await page.evaluate(()=>[...document.querySelectorAll('.journey-screen, .journey-content, .journey-content h1, .recovery-grid, .recovery-card, .recovery-photo, .page-control, .journey-screen .actions')].map(el=>({class:el.className, height:Math.round(el.getBoundingClientRect().height),width:Math.round(el.getBoundingClientRect().width),aspect:getComputedStyle(el).aspectRatio, minHeight:getComputedStyle(el).minHeight}))));
    }
    const photoPage=await page.locator('.journey-step-1, .journey-step-2, .journey-step-6').count();
    if(width>650 && !photoPage) assert.ok(size.height<=size.viewport+1,JSON.stringify(size));
   };
   for (let step=0;step<2;step++) {
    assert.equal(await page.locator('.recovery-photo').count(),4);
    if (width >= 1024 && width / height >= 1.2) {
     const layout=await page.locator('.recovery-grid').evaluate(grid=>{
      const photo=grid.querySelector('.recovery-photo');
      const content=grid.closest('.journey-content');
      const rect=photo.getBoundingClientRect();
      return {columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,
       ratio:grid.getBoundingClientRect().width/content.getBoundingClientRect().width,
       photoWidth:rect.width,photoHeight:rect.height,background:getComputedStyle(photo).backgroundSize};
     });
     assert.equal(layout.columns,2,JSON.stringify(layout));
     assert.ok(layout.ratio>=0.98 && layout.photoWidth>=250,JSON.stringify(layout));
     assert.ok(Math.abs(layout.photoWidth-layout.photoHeight)<1,JSON.stringify(layout));
     assert.equal(layout.background,'400% 300%');
    }

    for(const card of await page.locator('[data-recovery-choice]').all()) await card.click();
    await check();
    if(width>=900) {
     const back=await page.locator('#recovery-back').boundingBox();
     const next=await page.locator('#recovery-next').boundingBox();
     assert.ok(back.x<next.x && Math.abs(back.y-next.y)<5);
     await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    }
    await page.locator('#recovery-next').evaluate(el=>el.click());
    await page.waitForFunction(()=>window.scrollY===0);
   }
   assert.equal(await page.locator('.journey-thumb').count(),8);
   await check(); await page.locator('[data-recovery-manual]').click();
   await page.locator('#recovery-custom').fill('36'); await page.locator('#recovery-next').click();
   await page.locator('#recovery-income').fill('30000'); await page.locator('#recovery-savings').fill('500000'); await page.locator('#recovery-protection').fill('0');
   await check(); await page.locator('#recovery-next').click(); await check();
   const text=await page.locator('main').innerText();
   for(const value of ['1,080,000','500,000','16.7 個月','19.3 個月','你願意用辛苦累積的儲備']) assert.ok(text.includes(value),value);
   await page.locator('#recovery-next').click(); await check();
   assert.equal(await page.locator('.recovery-photo').count(),4);
   const outcome=page.locator('[data-recovery-choice="outcomes"]').first(); await outcome.click(); assert.equal(await outcome.getAttribute('aria-pressed'),'true');
   await page.locator('#recovery-next').click(); await page.getByRole('heading',{name:'危疾保障可以有兩種模式'}).waitFor();
   await page.evaluate(()=>navigator.serviceWorker.ready); await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
   await page.context().setOffline(true); await page.reload();
   await page.locator('a[href="#/recovery"]').first().click(); await page.locator('.recovery-photo').first().waitFor();
   assert.equal(await page.evaluate(async()=> (await fetch('./assets/recovery-scenarios.png')).ok),true);
   await page.close(); console.log('PASS',width,height);
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
