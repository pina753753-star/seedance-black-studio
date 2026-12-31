'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../generate-prod.html'),'utf8');
const by=(a,b)=>{let i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)};
const selected=by('const SEEDANCE26_MODEL=','function syncSeedance26Option()');
const notice=by('function seedance26QuoteErrorMessage(', "$('seedance26LastRemove').onclick");
const start=by('// 2.6 only: retain one opaque request id','function restoreDraft()');
function harness(resolution,responses,model='bytedance/seedance-2.6'){
 const els=Object.fromEntries(['model','prompt','duration','resolution','aspect','seedance26Audio','seedance26QuoteNotice','create','seedance26Controls','seedance26LastWrap','seedance26LastRemove','seedance26Hint','creditStatus'].map(id=>[id,{value:'',disabled:false,style:{display:'none'},textContent:'',scrollIntoView(){},setAttribute(){}}]));
 Object.assign(els.model,{value:model});Object.assign(els.prompt,{value:'風が吹く。\n「やった！」'});els.duration.value='5';els.resolution.value=resolution;els.aspect.value='9:16';els.seedance26Audio.checked=true;
 const calls=[];const $=id=>els[id];const no=()=>false,nop=()=>{};
 const store=new Map(), localStorage={get length(){return store.size},key:i=>[...store.keys()][i],getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const token='x.'+Buffer.from(JSON.stringify({sub:'00000000-0000-4000-8000-000000000001'})).toString('base64url')+'.x';
 const ctx=vm.createContext({$,mode:'text_to_video',sbLocked:false,urls:[],REFERENCE_AUDIO_UI_ENABLED:false,LEGACY_REFERENCE_DANCE_ENABLED:false,generationRequestInFlight:false,isKling40ReferenceModel:no,isSeedance25Model:no,KLING40_TEXT_MODEL:'k40',KLING45_MODEL:'k45',isComboBlocked:no,persistDraft:nop,hideCreditStatus:nop,getToken:async()=>token,getBalance:()=>{throw Error('generic balance read')},currentModeAssetList:()=>[],_ptInsertCard:nop,_ptRemove:nop,_ptFail:(...x)=>{throw Error('unexpected failure '+x)},_activePtId:'',syncReferenceAudioUi:nop,syncReferenceDanceUi:nop,showCreditShortage:()=>{throw Error('generic shortage shown')},
  localStorage,crypto:{randomUUID:require('node:crypto').randomUUID},atob:s=>Buffer.from(s,'base64').toString(),AbortController,URLSearchParams,document:{querySelector:()=>null},setTimeout:()=>1,clearTimeout:nop,setInterval:()=>1,clearInterval:nop,_ptSetNet:nop,
  fetch:async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body)});const r=url.includes('seedance26-request-state')?{ok:true,state:'closed'}:responses.shift();assert.ok(r);return{ok:!r.error&&r.status!==402,status:r.status||200,json:async()=>r}},
 });
 const actualBranch=by('    if(seedance26Selected()){\n      const quote=seedance26CurrentPrice();','    }else if(isKling40&&kling40ReferenceViewOnly)')+'}';
 vm.runInContext(selected+notice+'function updateCreditUi(){const btn=$("create");'+actualBranch+'return seedance26CurrentPrice()?.credits??null;}\n'+start,ctx);
 return {els,calls,click:async()=>{await vm.runInContext('start()',ctx);await new Promise(r=>setImmediate(r))},refresh:()=>vm.runInContext('updateCreditUi()',ctx)};
}
const failures=[
 ['free only','720p',403,'seedance26_credits_required','無料クレジットを使えません'],
 ['non-subscriber 1080p','1080p',403,'seedance26_subscription_required','クレジット購入だけでは利用できません'],
 ['non-subscriber 4K','4k',403,'seedance26_subscription_required','クレジット購入だけでは利用できません'],
 ['provider outage','720p',503,'seedance26_quote_unavailable','見積もりを確認できませんでした'],
 ['account restriction','720p',403,'seedance26_account_check_required','追加購入の前にご確認ください']
];
for(const [name,resolution,status,error,expected] of failures)test(name,async()=>{
 const h=harness(resolution,[{status,error}]);await h.click();
 assert.ok(h.els.seedance26QuoteNotice.textContent.includes(expected));assert.equal(h.calls.length,1);assert.match(h.calls[0].url,/quote/);
 assert.equal(h.els.resolution.value,resolution);assert.equal(h.els.create.disabled,false);
 h.els.prompt.value='変更';h.refresh();assert.equal(h.els.seedance26QuoteNotice.textContent,'');
});
test('180 quote, paid 100, then 200; re-quote only, explicit start, 402 unknown balance does not lie and permits retry',async()=>{
 const h=harness('720p',[{credits:180,eligiblePaidCredits:100,fingerprint:'a'.repeat(64)},{credits:180,eligiblePaidCredits:200,fingerprint:'b'.repeat(64)},{status:402,error:'insufficient',balance:400,required:180}]);
 await h.click();assert.match(h.els.seedance26QuoteNotice.textContent,/2.6に使える 100 cr／あと 80 cr/);assert.equal(h.els.create.textContent,'有料残高を再確認');
 await h.click();assert.equal(h.calls.length,2);assert.ok(h.calls.every(x=>x.url.includes('quote')));assert.equal(h.els.create.textContent,'作成する ✦ 180');
 await h.click();assert.equal(h.calls.length,4);assert.match(h.calls[3].url,/request-state/);assert.equal(h.calls[3].body.action,'close_if_unmapped');assert.equal(h.calls[2].body.seedance26_quote_fingerprint,'b'.repeat(64));assert.equal(h.calls[2].body.estimated_credits,180);
 assert.match(h.els.seedance26QuoteNotice.textContent,/利用できる有料クレジットを再確認/);assert.equal(h.els.create.disabled,false);
 assert.equal(h.els.create.textContent,'消費クレジットを確認');
});

test('Flash 480p UI obtains exact quote for Flash, then changing model cannot reuse it',async()=>{const h=harness('480p',[{credits:45,eligiblePaidCredits:100,fingerprint:'a'.repeat(64)}],'bytedance/seedance-2.6-flash');await h.click();assert.equal(h.calls[0].body.model,'bytedance/seedance-2.6-flash');assert.equal(h.calls[0].body.resolution,'480p');assert.match(h.els.create.textContent,/45/);h.els.model.value='bytedance/seedance-2.6';h.refresh();assert.ok(!h.els.create.textContent.includes('45'));});

test('owner quote uses eligible grant pool, confirms exact cost and preserves separate manual start',async()=>{
 const h=harness('720p',[{credits:180,ownerModelCredits:true,eligibleCredits:100,fingerprint:'a'.repeat(64)},{credits:180,ownerModelCredits:true,eligibleCredits:3628,fingerprint:'b'.repeat(64)},{status:402,error:'insufficient',balance:0,required:180}]);
 await h.click();assert.match(h.els.seedance26QuoteNotice.textContent,/運営者の利用可能残高/);assert.equal(h.els.create.textContent,'利用残高を再確認');assert.equal(h.calls.length,1);
 await h.click();assert.equal(h.els.create.textContent,'作成する ✦ 180');assert.equal(h.calls.length,2);
 await h.click();assert.equal(h.calls[2].body.estimated_credits,180);assert.equal(h.calls[2].body.seedance26_quote_fingerprint,'b'.repeat(64));assert.match(h.els.seedance26QuoteNotice.textContent,/利用できるクレジットを再確認/);
 assert.equal(h.calls.length,4);
});
