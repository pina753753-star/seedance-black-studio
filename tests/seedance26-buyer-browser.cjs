'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../generate-prod.html'),'utf8');
(async()=>{
 const browser=await chromium.launch({...(process.env.PINA_USE_PLAYWRIGHT_CHROMIUM==='true'?{}:{executablePath:'/usr/bin/chromium'}),args:['--no-sandbox']});
 try{
 const fixtures=[
  {label:'owner real-scripts reference 15s 525cr',reference:true,resolution:'720p',responses:[{credits:525,ownerModelCredits:true,eligibleCredits:3403}],expect:'消費クレジット：525',owner:true,duration:'15'},
  {label:'owner accepted normal progress',reference:true,resolution:'720p',responses:[{credits:525,ownerModelCredits:true,eligibleCredits:3403}],expect:'消費クレジット：525',owner:true,duration:'15',accepted:true},
  {label:'free-only',resolution:'720p',responses:[{status:403,error:'seedance26_credits_required'}],expect:'無料クレジットを使えません'},
  {label:'1080p stale client eligibility',resolution:'1080p',responses:[{status:403,error:'seedance26_subscription_required'}],expect:'クレジット購入だけでは利用できません'},
  {label:'4K stale client eligibility',resolution:'4k',responses:[{status:403,error:'seedance26_subscription_required'}],expect:'クレジット購入だけでは利用できません'},
  {label:'unavailable quote',resolution:'720p',responses:[{status:503,error:'seedance26_quote_unavailable'}],expect:'見積もりを確認できませんでした'},
  {label:'account check',resolution:'720p',responses:[{status:403,error:'seedance26_account_check_required'}],expect:'追加購入の前にご確認ください'},
  {label:'Flash 480p quote-only preview',model:'bytedance/seedance-2.6-flash',resolution:'480p',responses:[{credits:45,eligiblePaidCredits:100,viewOnly:true}],expect:'消費クレジット：45',flash:true},
  {label:'mixed paid/free, re-quote before start',resolution:'720p',responses:[{credits:180,eligiblePaidCredits:100},{credits:180,eligiblePaidCredits:200}],expect:'2.6に使える 100 cr／あと 80 cr',short:true}
 ];
 for(const f of fixtures){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[],calls=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.FlowVidAuthGuard={getVerifiedToken:async()=> 'x.'+btoa(JSON.stringify({sub:'00000000-0000-4000-8000-000000000001'}))+'.x',requireSession:async()=>true,requireConfirmedUser:async()=>true}});
  if(f.reference)await page.addInitScript(()=>localStorage.setItem('flowvidGenerateDraft',JSON.stringify({mode:'reference_to_video',referenceUrls:['https://pina.test/storage/v1/object/public/reference-images/seedance/2-6/'+'a'.repeat(64)+'/fixture.png']})));
  await page.route('**/*',route=>{
   const u=new URL(route.request().url()),m=route.request().method();
   if(u.pathname==='/generate-prod.html')return route.fulfill({contentType:'text/html',body:html});
   if(u.pathname==='/api/credit-access')return route.fulfill({json:{ok:true,resolution1080:true,ownerModelCredits:f.owner===true}}); // simulate stale client eligibility; server authoritative
   if(u.pathname==='/api/seedance-start'&&m==='GET')return route.fulfill({json:{seedance26:{visible:true},seedance26Flash:{visible:true}}});
   if(u.pathname==='/api/seedance26-preview-quote'){
    const idx=calls.filter(x=>x[0]==='quote').length;calls.push(['quote',route.request().postDataJSON()]);
    const q=f.responses[idx];
    if(!q)return route.fulfill({status:500,json:{error:'unexpected'}});
    return route.fulfill({status:q.status||200,json:q.error?{ok:false,error:q.error}:{ok:true,credits:q.credits,eligiblePaidCredits:q.eligiblePaidCredits,ownerModelCredits:q.ownerModelCredits,eligibleCredits:q.eligibleCredits,fingerprint:'a'.repeat(64),viewOnly:q.viewOnly===true}});
   }
   if(u.pathname==='/api/seedance-start'&&m==='POST'){calls.push(['start',route.request().postDataJSON()]);return f.accepted?route.fulfill({status:202,json:{ok:true,taskId:'00000000-0000-4000-8000-000000000002',jobId:'fixturepred',pollingUrl:'https://api.wavespeed.ai/api/v3/predictions/fixturepred/result'}}):f.owner?route.fulfill({status:503,json:{ok:false,error:'content_safety_check_unavailable'}}):route.fulfill({status:402,json:{ok:false,required:180,balance:400}});}
   if(u.pathname==='/api/seedance26-request-state'){calls.push(['request-state',route.request().postDataJSON()]);return route.fulfill({json:{ok:true,state:'closed'}});}
   if(u.pathname.startsWith('/api/'))return route.fulfill({json:{ok:true}});
   if(['flowvid-open-inline.js','flowvid-history.js','dance-kling.js','model-discovery.js','flowvid-video-edit-vllo.js'].includes(path.basename(u.pathname)))return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(__dirname,'..',path.basename(u.pathname)),'utf8')});
   if(u.pathname.endsWith('.js'))return route.fulfill({contentType:'application/javascript',body:''});
   return route.abort();
  });
  await page.goto('https://pina.test/generate-prod.html?mode='+(f.reference?'reference_to_video':'text_to_video'));
  await page.waitForSelector('#model option[value="bytedance/seedance-2.6"]',{state:'attached'});
  await page.locator('details.settings').filter({has:page.locator('#model')}).locator('summary').click();
 await page.selectOption('#model',f.model||'bytedance/seedance-2.6');
  await page.waitForFunction(res=>{const opt=Array.from(document.querySelector('#resolution').options).find(o=>o.value===res);return opt&&!opt.disabled},f.resolution);
  await page.selectOption('#resolution',f.resolution);
  if(f.duration)await page.selectOption('#duration',f.duration);
  await page.selectOption('#aspect','9:16');
  await page.fill('#prompt','風が吹く。\n「やった！」');
  if(f.flash){assert.match(await page.locator('#seedance26Policy').textContent(),/480p・720pは対象/);assert.equal(await page.locator('#resolution option[value="4k"]').count(),0);}
  else if(f.owner)assert.equal(await page.locator('#seedance26Policy').textContent(),'');
  else assert.match(await page.locator('#seedance26Policy').textContent(),/1080p・4Kは有効なサブスク限定/);
  await page.waitForFunction(expected=>document.querySelector('#seedance26QuoteNotice').textContent.includes(expected),f.expect);
  assert.equal(calls.length,1);assert.equal(calls[0][1].resolution,f.resolution);assert.equal(calls[0][1].prompt,'風が吹く。\n「やった！」');
  if(f.owner){
    assert.equal(calls[0][1].mode,'reference_to_video');assert.equal(calls[0][1].reference_urls.length,1);assert.equal(calls[0][1].duration,15);
    await page.waitForTimeout(1100); // includes delayed legacy history callback and MutationObserver
    assert.equal(await page.locator('#create').textContent(),'作成する ✦ 525');assert.equal(await page.evaluate(()=>window.creditEstimate()),525);assert.equal(calls.filter(x=>x[0]==='start').length,0);
    await page.locator('#create').click();
    if(f.accepted){await page.waitForSelector('[data-ptask-id="00000000-0000-4000-8000-000000000002"]');assert.equal(await page.getByText('生成の受付を確認中です。',{exact:false}).count(),0);}
    else await page.waitForFunction(()=>document.querySelector('#creditStatus').textContent.includes('クレジットは消費されていません'));
    assert.equal(calls[1][0],'start');assert.equal(calls[1][1].estimated_credits,525);assert.equal(calls[1][1].model,'bytedance/seedance-2.6');
    if(!f.accepted){assert.equal(calls[2][0],'request-state');assert.equal(calls[2][1].action,'close_if_unmapped');assert.match(await page.locator('#creditStatus').textContent(),/安全確認サービス/);}
    else assert.equal(calls.filter(x=>x[0]==='start').length,1);
  }
  else if(f.flash){assert.equal(calls[0][1].model,f.model);assert.equal(await page.locator('#create').isDisabled(),true);assert.equal(calls.filter(x=>x[0]==='start').length,0);}
  else if(f.short){
   assert.match(await page.locator('#create').textContent(),/有料残高を再確認/);
   await page.locator('#create').click();
   await page.waitForFunction(()=>document.querySelector('#create').textContent.includes('作成する ✦ 180'));
   assert.equal(calls.length,2);assert.equal(calls[1][0],'quote');
   await page.locator('#create').click();
   await page.waitForFunction(()=>document.querySelector('#seedance26QuoteNotice').textContent.includes('利用できる有料クレジットを再確認'));
   await page.waitForFunction(()=>document.querySelector('#creditStatus').textContent.includes('利用できる有料クレジットを再確認'));
   assert.equal(calls.length,4);assert.equal(calls[2][0],'start');assert.equal(calls[3][0],'request-state');assert.equal(calls[3][1].action,'close_if_unmapped');
   assert.equal(calls[2][1].estimated_credits,180);assert.equal(calls[2][1].seedance26_quote_fingerprint,'a'.repeat(64));
   assert.doesNotMatch(await page.locator('#creditStatus').textContent(),/400/); // never show generic balance 400 as usable credit
  }else{
   assert.equal(await page.locator('#resolution').inputValue(),f.resolution);
   assert.equal(await page.locator('#create').textContent(),'再試行');
  }
  await page.fill('#prompt','新しい内容');
  assert.equal(await page.locator('#seedance26QuoteNotice').textContent(),'');
  assert.ok(!errors.length,errors.join('|'));
  await page.close();console.log('PASS '+f.label);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
