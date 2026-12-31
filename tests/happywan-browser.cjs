'use strict';
// All network requests intercepted; no production login, upload, charge or generation.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../generate-prod.html'),'utf8');
const model='alibaba/happywan',prompt='  猫が歩く。\n「おかえり」 @image_1  ';
const refBase='https://pina.test/storage/v1/object/public/reference-images/seedance/happywan/'+'a'.repeat(64)+'/';
(async()=>{
 const browser=await chromium.launch({...(process.env.PINA_USE_PLAYWRIGHT_CHROMIUM==='true'?{}:{executablePath:process.env.CHROMIUM_BIN||'/usr/bin/chromium'}),args:['--no-sandbox']});
 try{
 for(const fixture of [
   {mode:'text_to_video',sub:true,width:390,visible:true},
   {mode:'image_to_video',sub:true,width:390,visible:true},
   {mode:'reference_to_video',sub:true,width:1280,visible:true},
   {mode:'text_to_video',sub:false,width:390,visible:true},
   {mode:'text_to_video',sub:false,width:390,visible:true,owner:true},
   {mode:'text_to_video',sub:true,width:390,visible:false},
 ]){
  const {mode,sub,width,visible,owner=false}=fixture;
  const page=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
  const calls=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.FlowVidAuthGuard={getVerifiedToken:async()=> 'x.'+btoa(JSON.stringify({sub:'00000000-0000-4000-8000-000000000001'}))+'.x',requireSession:async()=>true,requireConfirmedUser:async()=>true}});
  await page.route('**/*',route=>{
   const u=new URL(route.request().url()),m=route.request().method();
   if(u.pathname==='/generate-prod.html')return route.fulfill({contentType:'text/html',body:html});
   if(u.pathname==='/api/credit-access')return route.fulfill({json:{ok:true,resolution1080:sub,ownerModelCredits:owner}});
   if(u.pathname==='/api/seedance-start'&&m==='GET')return route.fulfill({json:{seedance26:{visible:true},seedance26Flash:{visible:true},happywan:{visible,viewOnly:false}}});
   if(u.pathname==='/api/seedance26-preview-quote'){
    calls.push(['quote',route.request().postDataJSON()]);
    return route.fulfill({json:{ok:true,credits:55,...(owner?{ownerModelCredits:true,eligibleCredits:100}:{eligiblePaidCredits:100}),fingerprint:'a'.repeat(64),viewOnly:false}});
   }
   if(u.pathname==='/api/seedance-start'&&m==='POST'){calls.push(['start',route.request().postDataJSON()]);return route.fulfill({status:409,json:{ok:false,error:'seedance26_credit_cost_changed',message:'モック料金変更'}});}
   if(u.pathname==='/api/seedance26-request-state'){calls.push(['request-state',route.request().postDataJSON()]);return route.fulfill({json:{ok:true,state:'closed'}});}
   if(u.pathname.startsWith('/api/'))return route.fulfill({json:{ok:true,tasks:[]}});
   if(u.pathname==='/model-discovery.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(__dirname,'../model-discovery.js'))});
   if(u.pathname.endsWith('.js'))return route.fulfill({contentType:'application/javascript',body:''});
   return route.abort();
  });
  await page.goto('https://pina.test/generate-prod.html?mode='+mode);
  await page.waitForSelector('#model option[value="bytedance/seedance-2.6"]',{state:'attached',timeout:6000});
  if(!visible){assert.equal(await page.locator('#model option[value="'+model+'"]').count(),0);assert.equal(await page.locator('[data-featured-key="happywan"]').count(),0);assert.equal(calls.length,0);await page.close();console.log('PASS HappyWan disabled config');continue;}
  await page.waitForSelector('#model option[value="'+model+'"]',{state:'attached',timeout:6000});
  await page.locator('details.settings').filter({has:page.locator('#model')}).locator('summary').click();
  await page.selectOption('#model',model);
  assert.equal(await page.locator('#model').inputValue(),model);
  assert.equal(calls.length,0);
  await page.selectOption('#resolution','720p');
  for(const r of ['480p','720p'])assert.equal(await page.locator('#resolution option[value="'+r+'"]').isDisabled(),false);
  assert.equal(await page.locator('#resolution option[value="4k"]').count(),0);
  assert.equal(await page.locator('#duration option[value="45"]').count(),1);
  assert.equal(await page.locator('#duration option[value="46"]').count(),0);
  await page.selectOption('#duration','5');await page.fill('#prompt',prompt);
  if(mode==='image_to_video')await page.evaluate(values=>{imgAsset={id:'initial',status:'completed',url:values[0],file:null};seedance26LastAsset={id:'final',status:'completed',url:values[1],file:null};renderAssets();updateCreditUi()},[refBase+'a.png',refBase+'b.png']);
  if(mode==='reference_to_video')await page.evaluate(values=>{setAssetsFromUrls(values);renderAssets();updateCreditUi()},[refBase+'b.png',refBase+'a.png']);
  assert.match(await page.locator('#seedance26Policy').textContent(),/1080pは有効なサブスク/);
  if(owner)assert.match(await page.locator('#seedance26Policy').textContent(),/運営者限定/);
  if(!sub){assert.equal(await page.locator('#resolution option[value="1080p"]').isDisabled(),true);}
  else assert.equal(await page.locator('#resolution option[value="1080p"]').isDisabled(),false);
  if(!await page.locator('#create').isDisabled()){
   await page.locator('#create').click();
   await page.waitForFunction(sub=>document.querySelector('#seedance26QuoteNotice').textContent.includes('消費クレジット：55'),sub);
   assert.equal(calls.filter(x=>x[0]==='start').length,0);
   assert.equal(calls[0][1].model,model);assert.equal(calls[0][1].resolution,'720p');assert.equal(calls[0][1].prompt,prompt);
   if(mode==='image_to_video'){assert.equal(calls[0][1].first_frame_url,refBase+'a.png');assert.equal(calls[0][1].last_frame_url,refBase+'b.png');assert.equal(Object.hasOwn(calls[0][1],'aspect_ratio'),false);}
   if(mode==='reference_to_video')assert.deepEqual(calls[0][1].reference_urls,[refBase+'b.png',refBase+'a.png']);
   {
    assert.match(await page.locator('#create').textContent(),/作成する ✦ 55/);
    await page.locator('#create').click();
    await page.waitForFunction(()=>document.querySelector('#seedance26QuoteNotice').textContent.includes('生成前の確認'));
    const post=calls.find(x=>x[0]==='start')[1];assert.equal(post.estimated_credits,55);assert.equal(post.prompt,prompt);assert.equal(post.seedance26_quote_fingerprint,'a'.repeat(64));assert.ok(post.client_request_id);
    assert.equal(calls.filter(x=>x[0]==='start').length,1);
   }
  }else assert.equal(sub,false,'subscriber can quote');
  assert.equal(calls.filter(x=>x[0]==='start').length,1);
  await page.selectOption('#model','bytedance/seedance-2.0-fast');
  assert.equal(await page.locator('#resolution option[value="720p"]').isDisabled(),false);
  assert.equal(await page.locator('#resolution option[value="480p"]').isDisabled(),false);
  assert.deepEqual(errors,[]);
  await page.close();console.log('PASS HappyWan '+mode+' subscriber='+sub+' width='+width+' owner='+owner);
 }
 // Real pricing + homepage (scripts not needed for pricing other than model config).
 for(const visible of [true,false]){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const root=path.join(__dirname,'..');
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.pathname==='/'||u.pathname==='/pricing.html'){
     const file=u.pathname==='/'?'index.html':'pricing.html';
     return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(root,file),'utf8')});
   }
   if(u.pathname==='/model-discovery.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(root,'model-discovery.js'))});
   if(u.pathname==='/api/seedance-start')return route.fulfill({json:{seedance26:{visible:true},happywan:{visible,viewOnly:false}}});
   if(u.pathname.startsWith('/api/'))return route.fulfill({json:{ok:true}});
   if(u.pathname.endsWith('.js'))return route.fulfill({contentType:'application/javascript',body:''});
   return route.abort();
  });
  await page.goto('https://pina.test/');
  await page.waitForFunction(()=>document.querySelector('[data-discovery-status]')?.textContent.includes('4K'));
  const happywan=page.locator('[data-discovery-list] a[href*="featured=happywan"]');
  assert.equal(await happywan.count(),visible?1:0);
  await page.goto('https://pina.test/pricing.html');
  await page.waitForLoadState('networkidle');
  assert.equal(await page.locator('#happywanPricingNote').evaluate(e=>e.classList.contains('hidden')),!visible);
  await page.close();console.log('PASS homepage / pricing HappyWan visible='+visible);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
