'use strict';
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
const h=fs.readFileSync('generate-prod.html','utf8');
const css=h.slice(h.indexOf('<style>\n#characterPilot'),h.indexOf('</style>',h.indexOf('<style>\n#characterPilot'))+8);
const panel=h.slice(h.indexOf('<section id="characterPilot"'),h.indexOf('<section class="card" id="mainCard">'));
const script=h.slice(h.indexOf("<script>\n(function(){\n'use strict';\nif(new URLSearchParams(location.search).get('character-pilot')"),h.indexOf('</body>'));
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQImWNgAAIAAAUAAarVyFEAAAAASUVORK5CYII=';
const asset={id:'e7a3e7a9-13a4-4b5c-8910-1139c6431cd7',image};
const fixture='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#000;color:#fff;font-family:Arial,sans-serif;margin:14px}</style>'+css+panel+
 '<script>window.FlowVidAuthGuard={getVerifiedToken:async()=>"fixture"};window.flowvidSupabaseClient=()=>({});</script>'+script;
(async()=>{
 const b=await chromium.launch({headless:true,...(process.env.PINA_USE_PLAYWRIGHT_CHROMIUM==='true'?{}:{executablePath:process.env.CHROMIUM_BIN||'/tmp/chromium'}),args:['--no-sandbox']});
 try{
  const page=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
  const calls=[];
  let allowed=false,videoResponse="cooldown";
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='https://fixture.invalid')return r.abort();
    if(u.pathname==='/generate-prod.html')return r.fulfill({contentType:'text/html',body:fixture});
    const method=r.request().method();calls.push([u.pathname,method,r.request().postDataJSON?.()]);
    if(u.pathname==='/api/seedream-character-pilot'&&method==='GET'){
      return r.fulfill({status:allowed?200:403,json:allowed?{ok:true,imageCostUsd:0.02,video:{model:'bytedance/seedance-2.0',mode:'reference_to_video',duration:15,resolution:'720p',aspect_ratio:'16:9'},videoCredits:285}:{ok:false,message:'運営者限定です。'}});
    }
    if(u.pathname==='/api/seedream-character-pilot'&&method==='POST'){
      assert.equal(r.request().postDataJSON().originalCharacters,true);assert.equal(r.request().postDataJSON().confirmPilotCostUsd,0.02);
      return r.fulfill({json:{ok:true,asset,expiresAt:new Date(Date.now()+3600000).toISOString()}});
    }
    if(u.pathname==='/api/seedance-start'&&method==='POST'){
      assert.deepEqual(r.request().postDataJSON().character_pilot_asset,asset);assert.equal(r.request().postDataJSON().estimated_credits,285);
      if(videoResponse==='cooldown')return r.fulfill({status:429,json:{ok:false,error:'generation_cooldown_active',message:'少し待ってください。',retryAfterSeconds:1}});
      if(videoResponse==='active')return r.fulfill({status:409,json:{ok:false,error:'generation_already_in_progress',message:'動画が生成中です。'}});
      if(videoResponse==='uncertain')return r.fulfill({status:502,json:{ok:false,error:'unknown',message:'結果を確認できません。'}});
      return r.fulfill({status:202,json:{ok:true,taskId:'fixture-job'}});
    }
    return r.abort();
  });
  await page.goto('https://fixture.invalid/generate-prod.html');assert.equal(await page.locator('#characterPilot').isVisible(),false);assert.equal(calls.length,0);
  await page.goto('https://fixture.invalid/generate-prod.html?character-pilot=1');await page.getByText('運営者限定です。',{exact:true}).waitFor();assert.equal(await page.locator('#characterPilot_imagePanel').isVisible(),false);
  allowed=true;calls.length=0;await page.reload();await page.locator('#characterPilot_imagePanel').waitFor();
  await page.locator('#characterPilot_description').fill('架空の成人清掃スタッフ3人。緑・紺・赤のエプロン。');
  assert.equal(await page.locator('#characterPilot_makeImage').isDisabled(),true);await page.locator('#characterPilot_original').check();
  await page.locator('#characterPilot_makeImage').click();await page.locator('#characterPilot_videoPanel').waitFor();
  assert.equal(await page.locator('#characterPilot_preview').getAttribute('src'),image);
  assert.equal(await page.locator('#characterPilot_makeVideo').isDisabled(),true);
  assert.equal(calls.filter(c=>c[1]==='POST').length,1);
  await page.locator('#characterPilot_videoPrompt').fill('大きなキッチンで大掃除し、最後にハイタッチ。');
  if(process.env.PINA_PILOT_SCREENSHOT)await page.screenshot({path:process.env.PINA_PILOT_SCREENSHOT,fullPage:true});
  const videoButton=page.locator('#characterPilot_makeVideo');
  await videoButton.click();await page.getByText(/少し待ってください/).waitFor();
  assert.equal(await videoButton.isDisabled(),true);
  await page.waitForFunction(()=>!document.getElementById('characterPilot_makeVideo').disabled,{},{timeout:3000});
  assert.equal(calls.filter(c=>c[1]==='POST').length,2);
  videoResponse='active';await videoButton.click();await page.getByText(/動画が生成中/).waitFor();
  assert.equal(await videoButton.isDisabled(),false);
  assert.equal(await page.locator('#characterPilot_preview').getAttribute('src'),image);
  videoResponse='accepted';await videoButton.click();await page.getByText(/受付完了/).waitFor({timeout:3000});
  assert.equal(calls.filter(c=>c[1]==='POST').length,4);assert.equal(await videoButton.isDisabled(),true);
  // An unknown provider result stays locked; no automatic resubmission.
  await page.reload();await page.locator('#characterPilot_imagePanel').waitFor();
  await page.locator('#characterPilot_description').fill('架空の成人清掃スタッフ');await page.locator('#characterPilot_original').check();await page.locator('#characterPilot_makeImage').click();
  await page.locator('#characterPilot_videoPanel').waitFor();await page.locator('#characterPilot_videoPrompt').fill('大掃除');
  videoResponse='uncertain';await videoButton.click();await page.getByText(/結果を確認できません/).waitFor();
  assert.equal(await videoButton.isDisabled(),true);assert.equal(calls.filter(c=>c[0]==='/api/seedance-start'&&c[1]==='POST').length,4);
  console.log('Owner browser scenarios passed: ordinary page, unauthorized, two explicit steps, cooldown and active manual retry, uncertain lock; network mocked entirely.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
