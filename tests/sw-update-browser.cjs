// Exercise a real service-worker update without a deployment.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
 let revision = 1;
 const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
 const root = process.cwd();
 const server = http.createServer((req,res) => {
   const requestPath = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   const file = path.resolve(root, '.' + (requestPath === '/' ? '/index.html' : requestPath));
   if (!file.startsWith(root + path.sep)) {res.writeHead(403);return res.end();}
   fs.readFile(file,(error,data) => {
     if (error) {res.writeHead(404);return res.end();}
     res.setHeader('content-type',types[path.extname(file)] || 'application/octet-stream');
     res.setHeader('cache-control','no-store');
     res.end(requestPath === '/sw.js' ? Buffer.concat([data,Buffer.from(`\n// simulated update ${revision}\n`)]) : data);
   });
 });
 await new Promise(resolve=>server.listen(8767,'127.0.0.1',resolve));
 const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || undefined});
 try {
   const page = await browser.newPage();
   await page.route('https://script.google.com/**',r=>r.abort());
   await page.addInitScript(()=>{
     localStorage.setItem('test-boots',String(Number(localStorage.getItem('test-boots')||0)+1));
     navigator.serviceWorker?.addEventListener('controllerchange',()=>localStorage.setItem('test-controller-change','yes'));
   });
   await page.goto('http://127.0.0.1:8767/#/recovery');
   await page.evaluate(()=>navigator.serviceWorker.ready);
   await page.waitForFunction(()=>navigator.serviceWorker.controller);
   await page.evaluate(()=>localStorage.setItem('test-customer-data','preserved'));
   // Ignore the initial installation event and detect the subsequent update.
   await page.evaluate(()=>localStorage.removeItem('test-controller-change'));
   revision = 2;
   await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready; await reg.update();});
   await page.waitForFunction(()=>localStorage.getItem('test-controller-change')==='yes',{timeout:30000});
   await page.waitForTimeout(1000);
   if (await page.evaluate(()=>localStorage.getItem('test-customer-data')) !== 'preserved') throw Error('update lost local data');
   const boots = Number(await page.evaluate(()=>localStorage.getItem('test-boots')));
   if (boots > 4) throw Error(`update reload loop: ${boots} boots`);
   console.log(`PWA updated, preserved local data, ${boots} page boots`);
 } finally {await browser.close(); await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
