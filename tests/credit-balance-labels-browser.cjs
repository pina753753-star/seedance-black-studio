'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('generate-prod.html','utf8'),profile=fs.readFileSync('profile.html','utf8');
const pick=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PINA_USE_PLAYWRIGHT_CHROMIUM==='true'?{}:{executablePath:process.env.CHROMIUM_BIN||'/tmp/chromium'}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});await page.route('**/*',r=>r.abort());
  const style=html.match(/<style>[\s\S]*?<\/style>/)[0];
  const box=html.match(/<div id="creditStatus"[^>]*><\/div>/)[0];
  await page.setContent('<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+style+'<main class="wrap"><section class="card">'+box+'</section></main>');
  await page.evaluate(fn=>{Function('const $=id=>document.getElementById(id);'+fn+';showCreditShortage(225,0,true,3628);')()},pick(html,'function showCreditShortage(', '\nfunction showKlingInputChanged'));
  const card=page.locator('#creditStatus');assert.match(await card.innerText(),/総残高: 3,628 cr/);assert.match(await card.innerText(),/有料残高: 0 cr/);assert.match(await card.innerText(),/無料・運営付与/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(process.env.CREDIT_CLARITY_SCREENSHOT)await page.screenshot({path:process.env.CREDIT_CLARITY_SCREENSHOT});
  const profileStyle=profile.match(/<style>[\s\S]*?<\/style>/)[0];
  const profileCards=pick(profile,"<section class='panel'><div class='user'>","<section class='actions'");
  await page.setContent('<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+profileStyle+'<main class="wrap"><section class="dashboard">'+profileCards+'</section></main>');
  await page.evaluate(fn=>{Function('const $=id=>document.getElementById(id);'+fn+';setCredits({free_credits:3628,purchased_credits:0,subscription_credits:0});')()},pick(profile,'function setCredits(', '\nfunction showGuest'));
  assert.equal(await page.locator('#freeCredit').innerText(),'3628');assert.equal(await page.locator('#paidCredit').innerText(),'0');
  assert.equal(await page.locator('#creditAmount').innerText(),'3628');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log('Credit shortage and profile breakdown mobile cards verified without network.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
