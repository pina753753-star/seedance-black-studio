'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test'),{randomUUID}=require('node:crypto');
const html=fs.readFileSync('../../generate-prod.html','utf8');
const src=html.slice(html.indexOf('// 2.6 only: retain one opaque request id'),html.indexOf('function restoreDraft()'));
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',t='00000000-0000-4000-8000-000000000003';
const token=id=>'x.'+Buffer.from(JSON.stringify({sub:id})).toString('base64url')+'.x';
const result=(status,d)=>({ok:status>=200&&status<300,status,json:async()=>d});
const flush=()=>new Promise(r=>setImmediate(r));
function local(){const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),map:m}}
function harness({storage=local(),model='bytedance/seedance-2.6',owner=a,reply=async()=>result(200,{ok:true,state:'unknown'}),startReply=async()=>result(202,{ok:true,submissionPending:true})}={}){
 const cards=new Map(),elements=new Map(),calls=[],fail=[],poll=[],removed=[],timer=new Map();let seq=0;
 const elem=()=>({style:{},children:[],value:'',disabled:false,setAttribute(){},appendChild(x){this.children.push(x)},querySelector(){return null}});
 const $=id=>{if(!elements.has(id))elements.set(id,elem());return elements.get(id)};
 $('model').value=model;$('prompt').value='猫が歩く\n「こんにちは」';$('aspect').value='9:16';$('duration').value='5';$('resolution').value='720p';
 const snapshot={model,mode:'text_to_video',prompt:$('prompt').value,duration:5,resolution:'720p',aspect_ratio:'9:16',generate_audio:false};
 const quote={credits:180,fingerprint:'a'.repeat(64),eligiblePaidCredits:300};
 let currentOwner=owner;
 const c={console,URLSearchParams,AbortController,atob:s=>Buffer.from(s,'base64').toString(),crypto:{randomUUID},localStorage:storage,
  $,
  document:{querySelector(sel){const id=sel.match(/data-ptask-id="([^"]+)"/)?.[1];return cards.get(id)||null},createElement:elem},
  setInterval(fn){const id=++seq;timer.set(id,fn);return id},clearInterval(id){timer.delete(id)},setTimeout(){return ++seq},clearTimeout(){},
  fetch:async(url,init={})=>{calls.push({url,init});return url==='/api/seedance-start'?startReply(url,init):reply(url,init)},
  getToken:async()=>token(currentOwner),
  _ptInsertCard(x){const f=elem();cards.set(x.id,{querySelector:()=>f})},
  _ptRemove(id){cards.delete(id);removed.push(id)},
  _ptUpdateCardId(old,id){if(cards.has(old)){cards.set(id,cards.get(old));cards.delete(old)}},
  _ptProgressStop(){},_ptSetNet(){},_ptShowAccepted(){},_ptStartPoll(x){poll.push(x)},
  _ptFail(...args){fail.push(args)},_activePtId:'',
  seedance26Selected:()=>$('model').value==='bytedance/seedance-2.6',
  seedance26Snapshot:()=>snapshot,seedance26CurrentPrice:()=>quote,seedance26QuoteErrorMessage:()=> '設定をご確認ください。',
  setSeedance26QuoteNotice(){},seedance26Price:null,seedance26QuoteLoading:false,seedance26LastAsset:null,
  isKling40ReferenceModel:()=>false,isSeedance25Model:()=>false,KLING40_TEXT_MODEL:'k4t',KLING45_MODEL:'k45',
  REFERENCE_AUDIO_UI_ENABLED:false,LEGACY_REFERENCE_DANCE_ENABLED:false,audioAsset:null,referenceDanceAsset:null,mode:'text_to_video',sbLocked:false,
  generationRequestInFlight:false,persistDraft(){},hideCreditStatus(){},isComboBlocked:()=>false,
  updateCreditUi(){ $('create').disabled=false;return 180;},getBalance:async()=>1000,urls:[],currentModeAssetList:()=>[],
  syncReferenceAudioUi(){},syncReferenceDanceUi(){},clearAcceptedGenerationInputs(){},loadPendingTasks(){},showCreditShortage(){},showCreditCostChanged(){},showKlingInputChanged(){},extractJobId:()=>'',extractPollingUrl:()=>'',location:{href:''}};
 vm.createContext(c);vm.runInContext(src,c);
 return {c,calls,fail,poll,cards,storage,timer,removed,setOwner:x=>currentOwner=x,start:()=>vm.runInContext('start()',c),restore:()=>vm.runInContext('s26RestoreRequest('+JSON.stringify(token(currentOwner))+')',c),tick:async()=>{for(const fn of [...timer.values()])await fn();await flush()}};
}
test('actual start 202 pending persists opaque id before submission; no false failure or retry; linked exact state resumes',async()=>{
 let state='unknown';const h=harness({reply:async()=>result(200,state==='linked'?{ok:true,state,taskId:t,jobId:'pred123'}:{ok:true,state})});
 await h.start();await flush();const post=h.calls.find(x=>x.url==='/api/seedance-start');
 const body=JSON.parse(post.init.body);assert.match(body.client_request_id,/^[0-9a-f-]{36}$/);assert.equal(body.prompt,'猫が歩く\n「こんにちは」');assert.equal(body.generate_audio,false);
 assert.ok(h.storage.map.has('flowvidSeedance26Request:'+a+':'+body.client_request_id));assert.equal(h.fail.length,0);assert.equal(h.poll.length,0);
 await h.start();await flush();assert.equal(h.calls.filter(x=>x.url==='/api/seedance-start').length,1);
 state='linked';await h.tick();assert.equal(h.poll[0].polling_url,'https://api.wavespeed.ai/api/v3/predictions/pred123/result');assert.equal(h.storage.length,0);assert.equal(h.fail.length,0);
});
test('network response lost, restore fresh page with same account and exact request id, no second submit',async()=>{
 const h=harness({startReply:async()=>{throw Error('disconnected')}});await h.start();await flush();
 const id=JSON.parse(h.calls[0].init.body).client_request_id;
 assert.equal(h.fail.length,0);assert.equal(h.storage.length,1);
 const reload=harness({storage:h.storage,reply:async()=>result(200,{ok:true,state:'pending',taskId:t})});reload.restore();await flush();
 assert.ok(reload.calls[0].url.includes('request_id='+id));assert.equal(reload.calls.filter(x=>x.url==='/api/seedance-start').length,0);assert.ok(reload.cards.has(t));
 const stranger=harness({storage:h.storage,owner:b});stranger.restore();await flush();assert.equal(stranger.calls.length,0);
});
test('known refusal closes exact unmapped request, existing reservation never assumed closed',async()=>{
 const h=harness({startReply:async()=>result(402,{ok:false,error:'insufficient_credits'}),reply:async(url,init)=>{assert.equal(init.method,'POST');assert.equal(JSON.parse(init.body).action,'close_if_unmapped');return result(200,{ok:true,state:'closed'})}});
 await h.start();await flush();assert.equal(h.storage.length,0);assert.equal(h.fail.length,0);
 const reserved=harness({startReply:async()=>result(409,{ok:false,error:'conflict'}),reply:async()=>result(200,{ok:true,state:'pending',taskId:t})});
 await reserved.start();await flush();assert.equal(reserved.storage.length,1);assert.equal(reserved.fail.length,0);assert.ok(reserved.cards.has(t));
});
test('network status errors keep pending; terminal verified refund or no-charge ends exact marker',async()=>{
 let reply=result(503,{ok:false});const h=harness({reply:async()=>reply});await h.start();await flush();assert.equal(h.storage.length,1);assert.equal(h.fail.length,0);
 reply=result(200,{ok:true,state:'failed',taskId:t,refunded:true,noCharge:false});await h.tick();assert.equal(h.storage.length,0);assert.equal(h.fail[0][2],true);
});
test('direct linked receipt normal path and legacy non-2.6 unchanged',async()=>{
 const h=harness({startReply:async()=>result(202,{ok:true,taskId:t,jobId:'pred55',pollingUrl:'https://api.wavespeed.ai/api/v3/predictions/pred55/result'})});
 await h.start();await flush();assert.equal([...h.storage.map.keys()].filter(k=>k.startsWith('flowvidSeedance26Request:')).length,0);assert.equal(h.poll[0].api_task_id,'pred55');assert.equal(h.calls.length,1);
 const old=harness({model:'bytedance/seedance-2.5',startReply:async()=>result(202,{ok:true,taskId:t,jobId:'old',pollingUrl:'https://old/status'})});
 await old.start();await flush();assert.equal(old.storage.getItem('flowvidLastSeedanceJobId'),'old');assert.equal(JSON.parse(old.calls[0].init.body).client_request_id,undefined);assert.equal(old.poll[0].api_task_id,'old');assert.equal(old.fail.length,0);
});
test('storage unavailable fails before generation POST',async()=>{
 const bad=local();bad.setItem=()=>{throw Error('denied')};const h=harness({storage:bad});await h.start();await flush();assert.equal(h.calls.length,0);
});
test('deleted previous task is not shown as never charged',async()=>{
 const h=harness({reply:async()=>result(200,{ok:true,state:'retired'})});
 await h.start();await flush();assert.equal(h.storage.length,0);assert.equal(h.fail.length,0);
 assert.match(h.c.$('creditStatus').textContent,/受付済み/);assert.doesNotMatch(h.c.$('creditStatus').textContent,/消費されていません/);
});
