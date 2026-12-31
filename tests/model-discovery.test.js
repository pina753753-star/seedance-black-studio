'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {catalog,liveCatalog,modelIdForMode,launchUrl,validRates,storeIntent,pendingIntent,captureUrlIntent}=require('../model-discovery');
const open={seedance26:{visible:true},seedance26Flash:{visible:true},kling45:{viewOnly:false,creditsPerSecond:{'480p':15,'1080p':35}},kling45Reference:{viewOnly:false,creditsPerSecond:{'480p':15,'1080p':35}},kling40Text:{viewOnly:false,creditsPerSecond:{'720p':20,'1080p':30}},kling40Reference:{viewOnly:false,creditsPerSecond:{'720p':25,'1080p':35}}};const get=k=>catalog.find(m=>m.key===k);
test('all published models visible using actual public config',()=>assert.deepEqual(liveCatalog(open).map(m=>m.key),['seedance26','seedance26flash','kling45','kling40','seedance25','seedance25turbo','seedance20','seedance20fast']));
test('unknown, disabled and view-only recent models are not advertised',()=>{assert.equal(liveCatalog(null).length,4);assert.equal(liveCatalog({seedance26:{visible:false},seedance26Flash:{visible:'true'},kling45:{viewOnly:true,creditsPerSecond:{'480p':15,'1080p':35}}}).length,4)});
test('malformed price/config does not enable card',()=>{assert.equal(validRates({viewOnly:false,creditsPerSecond:{'480p':0,'1080p':35}},['480p','1080p'],45),false);assert.equal(validRates({viewOnly:undefined,creditsPerSecond:{'480p':15,'1080p':35}},['480p','1080p'],45),false);});
test('reference-only Kling available in reference mode without substituting text',()=>{const c={kling45Reference:open.kling45Reference,kling40Reference:open.kling40Reference};assert.equal(modelIdForMode(get('kling45'),'text_to_video',c),null);assert.equal(modelIdForMode(get('kling45'),'reference_to_video',c),'kwaivgi/kling-v4.5-preview');assert.equal(modelIdForMode(get('kling40'),'reference_to_video',c),'kwaivgi/kling-v4.0/reference-to-video');assert.match(launchUrl(get('kling45'),c),/mode=reference_to_video/);});
test('unsupported modes do not switch model or select disabled options',()=>{for(const m of catalog){assert.equal(modelIdForMode(m,'dance',open),null);assert.equal(modelIdForMode(m,'video_edit',open),null)}assert.equal(modelIdForMode(get('kling40'),'image_to_video',open),null)});
test('homepage direct links select explicit supported model and mode only',()=>{assert.equal(launchUrl(get('seedance26'),open),'./generate-prod.html?mode=text_to_video&featured=seedance26');assert.equal(modelIdForMode(get('seedance26'),'image_to_video',open),'bytedance/seedance-2.6');});
test('featured intent contains only allowlisted model; private query ignored',()=>{const storage=new Map();let newUrl;const win={location:{href:'https://pinastudio.jp/generate-prod.html?mode=text_to_video&featured=seedance26'},history:{replaceState:(a,b,url)=>{newUrl=url}},sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)}};captureUrlIntent(win);assert.equal(pendingIntent(win),'seedance26');assert.equal(newUrl.searchParams.get('featured'),null);assert.equal(newUrl.searchParams.get('mode'),'text_to_video');storeIntent(win,'javascript:alert(1)');assert.equal(pendingIntent(win),'seedance26');win.location.href='https://pinastudio.jp/generate-prod.html?featured=unknown';captureUrlIntent(win);assert.equal(pendingIntent(win),'seedance26');});
test('expired or malformed pending model is ignored',()=>{const win={sessionStorage:{getItem:()=>JSON.stringify({key:'seedance26',expires:Date.now()-1})}};assert.equal(pendingIntent(win),null);win.sessionStorage.getItem=()=>'{';assert.equal(pendingIntent(win),null)});
test('model discovery cannot invoke generation or payment endpoints and hooks into existing controls',()=>{const s=fs.readFileSync('model-discovery.js','utf8');assert.ok(!s.includes('/api/stripe'));assert.ok(!s.includes('flowvidCreateHandler'));assert.ok(!s.includes('generationStart'));assert.match(s,/select.dispatchEvent\(new win.Event\('change'/);const gen=fs.readFileSync('generate-prod.html','utf8');assert.match(gen,/window\.PinaModelDiscovery\?\.setAvailability\(configs\)/);assert.match(gen,/hasPendingIntent\(\) && await getToken\(\)/);assert.match(gen,/\$\('create'\)\.onclick=guardedStart/)});

test('starter banner price matches unchanged checkout pack and existing 480p credit formula',()=>{
 const {seedance20Right480Credits}=require('../api/_lib/video-pricing');
 assert.equal(seedance20Right480Credits('bytedance/seedance-2.0-fast','480p','text_to_video',5,'9:16'),20);
 assert.match(fs.readFileSync('api/stripe-checkout.js','utf8'),/credits_100:\s*\{ name: '100 credits',\s*amount: 500,\s*credits: 100/);
 assert.match(fs.readFileSync('index.html','utf8'),/Seedance 2.0 Fast（480p・5秒）20クレジット／100円相当/);
});
test('starter return is fixed, scoped, expires, and does not affect other model clicks',()=>{
 const {starterDestination,pendingStarter}=require('../model-discovery');
 const store=new Map(),win={sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},history:{replaceState(){}},location:{href:'https://pinastudio.jp/generate-prod.html?mode=text_to_video&featured=seedance20fast&starter=1'}};
 captureUrlIntent(win);assert.equal(pendingStarter(win),true);assert.equal(starterDestination(win),'./generate-prod.html?mode=text_to_video&featured=seedance20fast&starter=1');
 storeIntent(win,'seedance26',true);assert.equal(starterDestination(win),null);
 win.location.href='https://pinastudio.jp/generate-prod.html?mode=image_to_video&featured=seedance20fast&starter=1';captureUrlIntent(win);assert.equal(starterDestination(win),null);
 storeIntent(win,'seedance20fast',true);const key='pina_featured_model_v1';store.set(key,JSON.stringify({key:'seedance20fast',starter:true,expires:Date.now()-1}));assert.equal(starterDestination(win),null);
});
test('starter login return never supersedes authorized MCP return and keeps confirmed-user checks',()=>{
 const html=fs.readFileSync('login.html','utf8');
 assert.match(html,/normalLoginDestination==='\.\/profile\.html'\?\(window\.PinaModelDiscovery\?\.starterDestination\(\)\|\|normalLoginDestination\):normalLoginDestination/);
 assert.match(html,/guard\.requireConfirmedUser\(client\)/);
 assert.match(html,/if\(!confirmedUser\)return;/);
 assert.match(html,/emailRedirectTo:'https:\/\/www\.pinastudio\.jp\/profile\.html'/);
});

test('generator has one native model selector inside settings after input, without promotional UI',()=>{
 const gen=fs.readFileSync('generate-prod.html','utf8');
 assert.equal((gen.match(/id="model"/g)||[]).length,1);
 const start=gen.indexOf('id="mainCard"'),settings=gen.indexOf('<details class="settings">'),select=gen.indexOf('id="model"'),prompt=gen.indexOf('id="prompt"');
 assert.ok(start<prompt&&prompt<settings&&settings<select&&select<gen.indexOf('</details>',settings));
 assert.match(gen,/<div class="field" data-pina-model-generator><label for="model">モデル<\/label><select id="model">/);
 assert.doesNotMatch(gen,/data-discovery-gen-spotlight|data-discovery-gen-list|class="pina-discovery-generator"/);
 assert.match(fs.readFileSync('index.html','utf8'),/data-pina-model-home/);
});

test('credit purchase offer goes to the existing credit tab and never sets a generation intent',()=>{
 const home=fs.readFileSync('index.html','utf8');
 assert.match(home,/<a class="credit-banner" href="\.\/pricing\.html#credit"[^>]*>/);
 assert.match(home,/<span class="credit-cta">クレジットを購入 →<\/span>/);
 assert.doesNotMatch(home,/data-pina-starter/);
 const pricing=fs.readFileSync('pricing.html','utf8');
 assert.match(pricing,/location\.hash==='#credit'\)\{setBilling\('monthly',false\);setView\(true,false\)/);
 assert.match(pricing,/id:'credits_100',label:'100 credits',price:'¥500'/);
});
