'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../generate-prod.html'),'utf8');
const model='kwaivgi/kling-v4.5-preview';
const fixtureRoot='https://pina.test/storage/v1/object/public/reference-images/seedance/kling45-reference/'+'a'.repeat(64)+'/';
const refs=[fixtureRoot+'a.png',fixtureRoot+'b.jpg'];
(async()=>{
 const browser=await chromium.launch({...(process.env.PINA_USE_PLAYWRIGHT_CHROMIUM==='true'?{}:{executablePath:'/usr/bin/chromium'}),args:['--no-sandbox']});
 try{
  for(const [viewOnly,sub] of [[false,true],[false,false],[true,false]]){
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   const calls=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{window.FlowVidAuthGuard={getVerifiedToken:async()=> 'x.'+btoa(JSON.stringify({sub:'00000000-0000-4000-8000-000000000001'}))+'.x',requireSession:async()=>true,requireConfirmedUser:async()=>true}});
   await page.route('**/*',route=>{
    const u=new URL(route.request().url()),m=route.request().method();
    if(u.pathname==='/generate-prod.html') return route.fulfill({contentType:'text/html',body:html});
    if(u.pathname==='/api/credit-access')return route.fulfill({json:{ok:true,resolution1080:sub}});
    if(u.pathname==='/api/seedance-start'&&m==='GET')return route.fulfill({json:{kling45:{creditsPerSecond:{'480p':15,'1080p':35}},kling45Reference:{creditsPerSecond:{'480p':15,'1080p':35},viewOnly}}});
    if(u.pathname==='/api/seedance-start'&&m==='POST'){calls.push(route.request().postDataJSON());return route.fulfill({status:502,json:{ok:false,message:'モック失敗',refunded:true}});}
    if(u.pathname.startsWith('/api/'))return route.fulfill({json:{ok:true,tasks:[]}});
    if(u.pathname.endsWith('.js'))return route.fulfill({contentType:'application/javascript',body:''});
    return route.abort();
   });
   await page.goto('https://pina.test/generate-prod.html?mode=reference_to_video');
   await page.waitForSelector('#model option[value="'+model+'"]',{state:'attached',timeout:5000});
   await page.locator('details.settings').filter({has:page.locator('#model')}).locator('summary').click();
   await page.selectOption('#model',model);
   await page.selectOption('#resolution','480p');
   await page.selectOption('#aspect','auto');
   await page.selectOption('#duration','5');
   await page.fill('#prompt','  @Image1 が @Image2 を見る。\n「またね」  ');
   // Inject synthetic, already-validated owner URLs only into local UI mock.
   await page.evaluate(()=>{setAssetsFromUrls(['https://pina.test/old.png']);renderAssets()});
   assert.equal(await page.locator('#create').isDisabled(),true);
   await page.evaluate(values=>{setAssetsFromUrls(values);renderAssets()},refs);
   assert.match(await page.locator('#kling45Notice').textContent(),/冒頭に参考画像のコラージュ/);
   assert.equal(await page.locator('#resolution option[value="720p"]').isDisabled(),true);
   assert.equal(await page.locator('#resolution option[value="1080p"]').isDisabled(),!sub&&!viewOnly);
   assert.equal(await page.locator('#duration option[value="45"]').count(),1);
   assert.equal(await page.locator('#create').isDisabled(),viewOnly);
   assert.match(await page.locator('#create').textContent(),/75/);
   if(!viewOnly){
    await page.locator('#create').click();
    await page.waitForFunction(()=>document.querySelector('#create')&&!document.querySelector('#create').disabled);
    assert.equal(calls.length,1);
    assert.equal(calls[0].prompt,'  @Image1 が @Image2 を見る。\n「またね」  ');
    assert.deepEqual(calls[0].reference_urls,refs);
    assert.equal(calls[0].estimated_credits,75);
    assert.equal(calls[0].aspect_ratio,'auto');
   }else assert.equal(calls.length,0);
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS mobile: preview='+viewOnly+' subscriber='+sub);
  }
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
