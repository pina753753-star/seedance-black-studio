'use strict';
const {chromium}=require('playwright');
const http=require('node:http');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const cfg={seedance26:{visible:true},seedance26Flash:{visible:true},kling45:{viewOnly:false,creditsPerSecond:{'480p':15,'1080p':35}},kling45Reference:{viewOnly:false,creditsPerSecond:{'480p':15,'1080p':35}},kling40Text:{viewOnly:false,creditsPerSecond:{'720p':20,'1080p':30}},kling40Reference:{viewOnly:false,creditsPerSecond:{'720p':25,'1080p':35}}};
const models=['bytedance/seedance-2.6','bytedance/seedance-2.6-flash','kwaivgi/kling-v4.5-preview','kwaivgi/kling-v4.0/text-to-video','kwaivgi/kling-v4.0/reference-to-video'];
const names=['Seedance 2.6','Seedance 2.6 Flash','Kling 4.5 Preview','Kling 4.0','Kling 4.0'];
(async()=>{
 const home=fs.readFileSync('index.html','utf8').replace(/<script\b(?![^>]*model-discovery\.js)[^>]*>[\s\S]*?<\/script>/gi,'');
 const pricing=fs.readFileSync('pricing.html','utf8').replace(/<script\b[^>]*src=[^>]*><\/script>/gi,'');
 const realGen=fs.readFileSync('generate-prod.html','utf8');
 const section=realGen.match(/<div class="field" data-pina-model-generator>[\s\S]*?<\/div>/)[0];
 const style=realGen.match(/<style>[\s\S]*?<\/style>/)[0];
 const header=realGen.match(/<header class="top">[\s\S]*?<\/header>/)[0];
 const tabs=realGen.match(/<div class="tabs">[\s\S]*?<\/div>/)[0];
 const prompt=realGen.match(/<div class="prompt"><textarea id="prompt"[\s\S]*?<\/div>/)[0];
 const gen=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">${style}</head><body><main class="wrap">${header}${tabs}<section class="card" id="mainCard">${prompt}<details class="settings"><summary>設定</summary><div class="settingsBody">${section}<div class="field"><label>画質</label><select id="resolution"><option>720p</option><option>480p</option></select></div><div class="field"><label>秒数</label><select id="duration"><option>8</option><option>5</option></select></div><div class="field"><label>縦横比</label><select id="aspect"><option>16:9</option><option>9:16</option></select></div></div></details><button class="create" id="create">作成する</button></section></main><script src="/model-discovery.js"></script><script>
 window.flowvidGenerationMode=new URL(location.href).searchParams.get('mode')||'text_to_video';window.changeCount=0;document.getElementById('danceTab').hidden=false;
 const select=document.getElementById('model'),models=${JSON.stringify(models)},names=${JSON.stringify(names)};
 models.forEach((m,i)=>select.add(new Option(names[i],m)));
 document.getElementById('prompt').value='下書きを維持';select.onchange=()=>window.changeCount++;
 document.getElementById('create').onclick=()=>{throw Error('automatic generation must never run')};
 for(const b of document.querySelectorAll('.tabs button[data-mode]'))b.onclick=()=>{window.flowvidGenerationMode=b.dataset.mode;document.querySelectorAll('.tabs button').forEach(t=>t.classList.toggle('on',t===b));document.getElementById('mainCard').style.display=['dance','storyboard','video_edit'].includes(b.dataset.mode)?'none':'block'};
 window.PinaModelDiscovery.bindGenerator();window.PinaModelDiscovery.setAvailability(${JSON.stringify(cfg)});window.PinaModelDiscovery.applyPendingIntent();
 </script></body></html>`;
 let disabled=false;
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.setHeader('content-type','text/html;charset=utf-8');return res.end(home)}
  if(url.pathname==='/pricing.html'){res.setHeader('content-type','text/html;charset=utf-8');return res.end(pricing)}
  if(url.pathname==='/api/stripe-checkout'&&req.method==='GET'){res.setHeader('content-type','application/json');return res.end('{}')}
  if(url.pathname==='/generate-prod.html'){res.setHeader('content-type','text/html;charset=utf-8');return res.end(gen)}
  if(url.pathname==='/api/seedance-start'){res.setHeader('content-type','application/json');return res.end(JSON.stringify(disabled?{seedance26:{visible:false},seedance26Flash:{visible:false}}:cfg))}
  const files={'/model-discovery.js':'application/javascript','/assets/brand/model-discovery.css':'text/css','/assets/brand/model-discovery-seedance26.webp':'image/webp','/assets/brand/pina-logo-header-full.png':'image/png','/assets/brand/credit-banner-film.webp':'image/webp'};
  if(files[url.pathname]){res.setHeader('content-type',files[url.pathname]);return res.end(fs.readFileSync(url.pathname.slice(1)))}
  res.statusCode=404;res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const address='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.PINA_USE_PLAYWRIGHT_CHROMIUM==='true'?{}:{executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium'}),args:['--no-sandbox']});
  let count=0;
  for(const width of [320,390,1280]){
   const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:2});
   const postRequests=[];
   await page.route('**/*',route=>{if(route.request().method()!=='GET'){postRequests.push(route.request().url());return route.abort();}return route.request().url().startsWith(address)?route.continue():route.abort();});
   await page.goto(address);await page.locator('.pina-discovery-feature h2').waitFor();
   assert.equal(await page.locator('.pina-discovery-feature h2').innerText(),'Seedance 2.6');
   assert.equal(await page.locator('.pina-discovery-model').count(),8);
   assert.ok(await page.locator('.credit-photo').evaluate(e=>e.complete&&e.naturalWidth>0));
   await page.screenshot({path:`/tmp/pina-credit-route-home-${width}.png`});
   await page.locator('.credit-banner').click();
   await page.waitForURL('**/pricing.html#credit');
   await page.locator('#creditView:not(.hidden)').waitFor();
   assert.equal(await page.locator('#subscriptionView').isVisible(),false);
   assert.equal(await page.locator('#creditTab.active').count(),1);
   assert.equal(await page.locator('#packs .pack').count(),5);
   assert.match(await page.locator('#packs .pack').first().innerText(),/100 credits[\s\S]*¥500/);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('pina_featured_model_v1')),null);
   assert.equal(postRequests.length,0,'opening credit pricing must never issue purchase or generation POST');
   await page.screenshot({path:`/tmp/pina-credit-route-pricing-${width}.png`});
   // Keep legacy starter URLs supported; the new banner no longer starts this route.
   await page.goto(address+'/generate-prod.html?mode=text_to_video&featured=seedance20fast&starter=1');
   await page.waitForFunction(()=>document.getElementById('model').value==='bytedance/seedance-2.0-fast');
   assert.equal(await page.locator('#resolution').inputValue(),'480p');
   assert.equal(await page.locator('#duration').inputValue(),'5');
   assert.equal(await page.locator('#aspect').inputValue(),'9:16');
   assert.equal(await page.locator('#prompt').inputValue(),'下書きを維持');
   assert.equal(await page.locator('#model').count(),1);
   assert.equal(await page.locator('.pina-discovery-gen-banner,.pina-discovery-chip').count(),0);
   assert.equal(await page.locator('details').getAttribute('open'),null);
   assert.equal(await page.locator('details.settings #model').count(),1);
   assert.equal(await page.locator('#model').isVisible(),false);
   const promptBounds=await page.locator('#prompt').boundingBox();
   assert.ok(promptBounds.y<350,'input must be within the first phone viewport');
   // Only the fixture is rendered with an empty prompt and the verified starter estimate for the UI review.
   const estimate=require('../api/_lib/video-pricing').seedance20Right480Credits('bytedance/seedance-2.0-fast','480p','text_to_video',5,'9:16');
   await page.evaluate(credits=>{document.getElementById('prompt').value='';document.getElementById('create').textContent='作成する ✦ '+credits;},estimate);
   await page.screenshot({path:`/tmp/pina-settings-generator-${width}.png`});
   await page.goto(address);await page.locator('.pina-discovery-feature h2').waitFor();
   await page.locator('.pina-discovery-cta').click();
   await page.waitForFunction(()=>document.getElementById('model').value==='bytedance/seedance-2.6');
   assert.equal(await page.locator('#prompt').inputValue(),'下書きを維持');
   assert.equal(await page.evaluate(()=>window.changeCount),1);
   assert.equal(await page.locator('#resolution').inputValue(),'720p');
   assert.equal(await page.locator('#duration').inputValue(),'8');
   assert.equal(await page.locator('#aspect').inputValue(),'16:9');
   assert.equal(await page.locator('details.settings').getAttribute('open'),'');
   await page.locator('#model').selectOption('kwaivgi/kling-v4.5-preview');
   assert.equal(await page.locator('#model').inputValue(),'kwaivgi/kling-v4.5-preview');
   assert.equal(await page.locator('#prompt').inputValue(),'下書きを維持');
   await page.locator('#referenceTab').click();
   await page.locator('#model').selectOption('kwaivgi/kling-v4.0/reference-to-video');
   assert.equal(await page.locator('#model').inputValue(),'kwaivgi/kling-v4.0/reference-to-video');
   assert.equal(postRequests.length,0);
   count++;await page.close();
  }
  disabled=true;
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(address);await page.waitForFunction(()=>document.querySelector('[data-discovery-status]').textContent.includes('モデルごとの画質'));
  assert.equal(await page.locator('.pina-discovery-feature').count(),0);
  assert.equal(await page.locator('.pina-discovery-model').count(),4);
  assert.equal(await page.locator('.credit-banner').count(),1);
  count++;await page.close();
  console.log('Compact generator browser scenarios passed:',count);
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
