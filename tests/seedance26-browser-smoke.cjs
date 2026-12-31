'use strict';
const { chromium }=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({...(process.env.PINA_USE_PLAYWRIGHT_CHROMIUM==='true'?{}:{executablePath:'/usr/bin/chromium'}),args:['--no-sandbox']});
 try {
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[], calls=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.FlowVidAuthGuard={getVerifiedToken:async()=> 'x.'+btoa(JSON.stringify({sub:'00000000-0000-4000-8000-000000000001'}))+'.x',requireSession:async()=>true,requireConfirmedUser:async()=>true};
 });
 const html=fs.readFileSync(path.join(__dirname,'../generate-prod.html'),'utf8');
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()), method=route.request().method();
  if(u.pathname==='/generate-prod.html')return route.fulfill({status:200,contentType:'text/html',body:html});
  if(u.pathname==='/api/seedance-start'&&method==='GET')return route.fulfill({json:{seedance26:{visible:true}}});
  if(u.pathname==='/api/seedance26-preview-quote'){
   const body=route.request().postDataJSON();calls.push(['quote',body]);
   return route.fulfill({json:{ok:true,credits:180,fingerprint:'a'.repeat(64),viewOnly:false}});
  }
  if(u.pathname==='/api/seedance-start'&&method==='POST'){
   calls.push(['start',route.request().postDataJSON()]);
   return route.fulfill({status:502,json:{ok:false,message:'mock failure',refunded:true}});
  }
  if(u.pathname==='/api/seedance26-request-state')return route.fulfill({json:{ok:true,state:'failed',taskId:'00000000-0000-4000-8000-000000000002',refunded:true,noCharge:false}});
  if(u.pathname.startsWith('/api/'))return route.fulfill({json:{ok:true}});
  if(['flowvid-open-inline.js','flowvid-history.js','dance-kling.js','model-discovery.js','flowvid-video-edit-vllo.js'].includes(path.basename(u.pathname)))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(__dirname,'..',path.basename(u.pathname)),'utf8')});
  if(u.pathname.endsWith('.js'))return route.fulfill({contentType:'application/javascript',body:''});
  return route.abort();
 });
 await page.goto('https://pina.test/generate-prod.html?mode=text_to_video');
 await page.waitForSelector('#model option[value="bytedance/seedance-2.6"]',{state:'attached',timeout:2500}).catch(e=>{throw new Error(e.message+' | '+errors.join('|'))});
 await page.locator('details.settings').filter({has:page.locator('#model')}).locator('summary').click();
 await page.selectOption('#model','bytedance/seedance-2.6');
 await page.selectOption('#resolution','720p');
 await page.selectOption('#aspect','9:16');
 assert.equal(calls.length,0);
 await page.fill('#prompt','風が吹く。\n「やった！」');
 await page.waitForFunction(()=>document.querySelector('#create').textContent.includes('180'));
 assert.equal(calls.length,1);
 assert.equal(calls[0][1].aspect_ratio,'9:16');
 assert.equal(calls[0][1].prompt,'風が吹く。\n「やった！」');
 await page.locator('#create').click({timeout:3500});
 await page.getByText('クレジットは自動返金されました。',{exact:false}).waitFor({timeout:8000});
 assert.equal(calls.length,2);
 assert.equal(calls[1][1].seedance26_quote_fingerprint,'a'.repeat(64));
 assert.equal(calls[1][1].estimated_credits,180);
 assert.ok(!errors.length, errors.join('|'));
 console.log('Mobile viewport: automatic read-only quote and explicit generation, exact multiline payload, no network outside mock.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
