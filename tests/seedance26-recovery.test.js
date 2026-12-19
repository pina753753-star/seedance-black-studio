const test = require('node:test');
const assert = require('node:assert/strict');
const {SEEDANCE_26_MODEL,prepareSeedance26} = require('../api/_lib/seedance26');
const {priceSeedance26Text,verifySeedance26TextCredits} = require('../api/_lib/seedance26-credit-quote');
const prompt = '風が吹く。\n「やった！」';
const base = {model:SEEDANCE_26_MODEL,prompt,duration:5,resolution:'720p',generate_audio:false};
const text = {...base,mode:'text_to_video',aspect_ratio:'9:16'};
const a = 'https://example.invalid/a.png', b = 'https://example.invalid/b.png';
test('text preserves dialogue and ratio and refuses stale 480p',()=>{
  assert.deepEqual(prepareSeedance26(text).payload,{prompt,duration:5,resolution:'720p',generate_audio:false,output_format:'mp4',aspect_ratio:'9:16'});
  assert.equal(prepareSeedance26({...text,resolution:'480p'}).ok,false);
});
test('image derives ratio and keeps first and last distinct',()=>{
  const image = {...base,mode:'image_to_video',first_frame_url:a,last_frame_url:b};
  const result = prepareSeedance26(image);
  assert.deepEqual([result.payload.image,result.payload.last_image],[a,b]);
  assert.equal(Object.hasOwn(result.payload,'aspect_ratio'),false);
  assert.equal(prepareSeedance26({...image,aspect_ratio:'9:16'}).ok,false);
});
test('reference keeps exact prompt, order and explicit ratio; excludes video',()=>{
  const refs = {...base,mode:'reference_to_video',prompt:'@Image 1\n@Image 2 の背景',aspect_ratio:'9:16',reference_urls:[b,a]};
  const r = prepareSeedance26(refs);
  assert.equal(r.payload.prompt,refs.prompt);
  assert.equal(r.payload.aspect_ratio,'9:16');
  assert.deepEqual(r.payload.reference_images,[b,a]);
  assert.equal(prepareSeedance26({...refs,reference_videos:[a]}).ok,false);
});
test('quote only; same inputs and strict confirmation',async()=>{
  let calls=0;
  const policy={fxSen:18000,netCreditMilliYen:2500,reserveBps:12000,maxCredits:500};
  const deps={apiKey:'mock',fetchImpl:async(u,o)=>{
    calls++;
    assert.equal(u,'https://api.wavespeed.ai/api/v3/model/price');
    assert.deepEqual(JSON.parse(o.body),prepareSeedance26(text).pricingInput);
    return {ok:true,json:async()=>({code:200,data:{model_id:prepareSeedance26(text).endpoint,currency:'USD',price:1.90,discounted_price:1.805}})};
  }};
  assert.equal((await priceSeedance26Text(text,null,deps)).ok,false);
  assert.equal((await verifySeedance26TextCredits(text,undefined,policy,deps)).ok,false);
  assert.equal(calls,0);
  assert.deepEqual(await priceSeedance26Text(text,policy,deps),{ok:true,credits:180});
  for (const c of [160,170]) assert.equal((await verifySeedance26TextCredits(text,c,policy,deps)).error,'seedance26_credit_cost_changed');
  assert.deepEqual(await verifySeedance26TextCredits(text,180,policy,deps),{ok:true,credits:180});
  assert.equal(calls,4);
});

const {createHandler} = require('../api/seedance26-preview-quote');
test('preview route authenticates and restricts owner, never enabled on production', async()=>{
 const env = { VERCEL_ENV:'preview',SEEDANCE26_PREVIEW_QUOTE:'true',SEEDANCE26_PREVIEW_QUOTE_USER_ID:'owner',WAVESPEED_API_KEY:'mock-only',SEEDANCE26_QUOTE_FX_SEN:'18000',SEEDANCE26_QUOTE_NET_CREDIT_MILLI_YEN:'2500',SEEDANCE26_QUOTE_RESERVE_BPS:'12000',SEEDANCE26_QUOTE_MAX_CREDITS:'500' };
 let calls=0;
 const quotePrice = async (body,p,d)=> {
  calls++;
  assert.deepEqual(body,text);
  assert.equal(p.maxCredits,500);
  assert.equal(d.apiKey,'mock-only');
  return {ok:true,credits:180};
 };
 const call = async (env,auth,body=text)=>{
  const result = {headers:{}};
  const res={setHeader(k,v){result.headers[k]=v;},status(x){result.status=x;return this;},json(x){result.body=x;}};
  await createHandler({env,authenticate:async()=>auth,quotePrice})({method:'POST',body},res);
  return result;
 };
 assert.equal((await call({...env,VERCEL_ENV:'production'},{})).status,404);
 assert.equal((await call(env,{ok:false,status:401,body:{ok:false}})).status,401);
 assert.equal((await call(env,{ok:true,user:{id:'other'}})).status,403);
 assert.equal((await call(env,{ok:true,user:{id:'owner'}},{...text,mode:'image_to_video'})).status,400);
 assert.equal(calls,0);
 const valid = await call(env,{ok:true,user:{id:'owner'}});
 assert.equal(valid.body.ok,true); assert.equal(valid.body.credits,180); assert.equal(valid.body.viewOnly,true); assert.match(valid.body.fingerprint,/^[0-9a-f]{64}$/);
 assert.equal(valid.headers['Cache-Control'],'private, no-store');
 assert.equal(calls,1);
});

const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const policyModule = require('../api/_lib/seedance26-start-policy');
const coreCode = fs.readFileSync(path.join(__dirname,'../api/_lib/seedance-start.js'),'utf8');
function mockCore({changed=false, gate=true, stopped=false, confirmed=180, providerOk=false, input=text, active=true}={}) {
 const observed=[];
 const env={VERCEL_ENV:'preview',SEEDANCE26_PREVIEW_QUOTE:'true',SEEDANCE26_PREVIEW_GENERATION:gate?'true':'false',SEEDANCE26_PREVIEW_QUOTE_USER_ID:'owner',WAVESPEED_API_KEY:'mock',SEEDANCE26_QUOTE_FX_SEN:'18000',SEEDANCE26_QUOTE_NET_CREDIT_MILLI_YEN:'2500',SEEDANCE26_QUOTE_RESERVE_BPS:'12000',SEEDANCE26_QUOTE_MAX_CREDITS:'500'};
 env.SUPABASE_URL='https://test.supabase.co';
 const fingerprint=policyModule.prepareSeedance26Start(input,{userId:'owner',env}).fingerprint;
 const body={...input,prompt:changed?'別の文章':input.prompt,estimated_credits:confirmed,seedance26_quote_fingerprint:fingerprint};
 const m={exports:{}};
 const db={
  from(table){
   const q={eq:()=>q,in:()=>q,is:()=>q,select:()=>q,
     update(v){observed.push(['update',v]);return q;},maybeSingle:async()=>({data:{purchased_credits:1000}}),
     then(resolve){resolve({data:[{id:'task'}]});}};
   return q;
  },
  rpc:async(name,args)=>{
   observed.push([name,args]);
   switch(name){
    case 'reserve_generation_task':return {data:{task_id:'task'}};
    case 'deduct_generation_credits_atomic':throw new Error('Legacy debit is unsafe for Seedance 2.6');
    case 'deduct_seedance26_paid_generation_credits_atomic':return {data:{ok:true,deducted:180,from_purchased:180}};
    case 'refund_generation_task_atomic':return {data:{ok:true,code:'refunded'}};
    default:throw new Error('unexpected RPC '+name);
   }
  }
 };
 let controlChecks=0;
 const auth=async()=>({ok:true,user:{id:'owner'},supabase:db});
 const deps={
  './seedance26-start-policy':{...policyModule,resolveSeedance26StartPrice:(req,body,env)=>policyModule.resolveSeedance26StartPrice(req,body,env,async(input)=>{
   observed.push(['quote',input]); return {ok:true,credits:180};
  })},
  './confirmed-auth.js':{requireConfirmedAuth:auth},
  './video-model-validation.js':{DEFAULT_MODEL:'old',validateVideoGenerationOptions:()=>{throw new Error('Unexpected legacy validation')}},
  './video-pricing.js':{calculateVideoCreditCost:()=>{throw new Error('Unexpected legacy pricing')}},
  './generation-control.js':{checkGenerationControl:async()=>{
   return ++controlChecks===3 && stopped ? {ok:false,status:503,body:{ok:false,error:'stopped'}} : {ok:true};
  }},
  './reference-dance.js':{klingDance:{KLING_DANCE_METHOD:'motion',parseKlingDanceMethod:()=>''}},
  './video-plan-entitlements.js':{getSeedance25Entitlement:async()=>({ok:true,allowed:true,plan:'premium',hasActiveSubscription:active})},
  './reference-audio.js':{normalizeReferenceAudioPaths:()=>({ok:true,paths:[]}),createReferenceAudioSignedUrls:async()=>({ok:true,urls:[]})},
  './openai-moderation.js':{moderateContent:async(p,images)=>{observed.push(['moderation',p,images]);return{};}},
  './moderation-decision.js':{resolveModerationDecision:async()=>({ok:true,allow:true})},
  './video-provider-prompt.js':{buildProviderPrompt:()=> 'rewrite should not reach provider'}
 };
 vm.runInNewContext(coreCode,{module:m,require:id=>deps[id]||{},process:{env},console:{log(){},warn(){},error(){}},fetch:async(u,o)=>{
   observed.push(['send',u,JSON.parse(o.body)]);
   return providerOk ? {ok:true,status:200,text:async()=>JSON.stringify({data:{id:'provider-job'}})}
     : {ok:false,status:400,text:async()=>JSON.stringify({error:{code:'InvalidParameter'}})};
 }});
 const result={};
 const res={status(s){result.status=s;return this;},json(v){result.body=v;},setHeader(){}};
 return {observed,result,run:()=>m.exports({method:'POST',body},res)};
}
test('actual start handler does not quote or mutate for disabled or stale prompt',async()=>{
 for(const args of [{gate:false},{changed:true}]){
  const h=mockCore(args);await h.run();
  assert.ok([409,503].includes(h.result.status));
  assert.equal(h.observed.length,0);
 }
});
test('actual start handler reprices before reservation and refuses credit mismatch',async()=>{
 const h=mockCore({confirmed:160});await h.run();
 assert.equal(h.result.status,409);
 assert.deepEqual(h.observed.map(x=>x[0]),['quote']);
});
test('actual start handler preserves exact request, uses common debit, and refunds failure once',async()=>{
 const h=mockCore();await h.run();
 assert.equal(h.result.status,502);
 assert.equal(h.result.body.creditRefunded,180);
 const sent=h.observed.find(x=>x[0]==='send');
 assert.equal(sent[1],'https://api.wavespeed.ai/api/v3/bytedance/seedance-2.6/text-to-video');
 assert.deepEqual(sent[2],prepareSeedance26(text).payload);
 const reserved=h.observed.find(x=>x[0]==='reserve_generation_task');
 assert.equal(reserved[1].p_prompt,text.prompt);
 assert.equal(reserved[1].p_model,SEEDANCE_26_MODEL);
 assert.ok(h.observed.find(x=>x[0]==='deduct_seedance26_paid_generation_credits_atomic'));
 assert.equal(h.observed.filter(x=>x[0]==='refund_generation_task_atomic').length,1);
});
test('actual start handler respects emergency stop and restores debit without a send',async()=>{
 const h=mockCore({stopped:true});await h.run();
 assert.equal(h.result.status,503);
 assert.equal(h.result.body.creditRefunded,180);
 assert.equal(h.observed.filter(x=>x[0]==='send').length,0);
 assert.equal(h.observed.filter(x=>x[0]==='refund_generation_task_atomic').length,1);
});

test('actual start handler saves provider job and polling URI for existing status flow', async()=>{
 const h=mockCore({providerOk:true});await h.run();
 assert.equal(h.result.status,202);
 assert.equal(h.result.body.jobId,'provider-job');
 assert.equal(h.result.body.taskId,'task');
 assert.equal(h.result.body.creditCost,180);
 const tracked=h.observed.find(x=>x[0]==='update' && x[1].status==='processing');
 assert.equal(tracked[1].api_task_id,'provider-job');
 assert.equal(tracked[1].api_provider,'wavespeed');
 assert.equal(tracked[1].polling_url,'https://api.wavespeed.ai/api/v3/predictions/provider-job/result');
 assert.equal(h.observed.filter(x=>x[0]==='send').length,1);
 assert.equal(h.observed.filter(x=>x[0]==='refund_generation_task_atomic').length,0);
});

const {seedance26OwnerPrefix} = require('../api/_lib/seedance26-owned-images');
const owned=(name='fixture.png',user='owner')=>'https://test.supabase.co/storage/v1/object/public/reference-images/'+seedance26OwnerPrefix(user)+name;
test('actual keyframe start at 1080p prices two owner-approved frames, never sends a ratio',async()=>{
 const input={...base,resolution:'1080p',mode:'image_to_video',first_frame_url:owned('start.png'),last_frame_url:owned('end.png')};
 const h=mockCore({input,providerOk:true});await h.run();
 assert.equal(h.result.status,202);
 const send=h.observed.find(x=>x[0]==='send');
 assert.equal(send[1],'https://api.wavespeed.ai/api/v3/bytedance/seedance-2.6/image-to-video');
 assert.deepEqual(send[2],prepareSeedance26(input).payload);
 assert.equal(Object.hasOwn(send[2],'aspect_ratio'),false);
 const seen=h.observed.find(x=>x[0]==='moderation');
 assert.deepEqual(Array.from(seen[2]),[input.first_frame_url,input.last_frame_url]);
});
test('actual 4K still reference start checks subscription and keeps reference order',async()=>{
 const input={...base,resolution:'4k',mode:'reference_to_video',aspect_ratio:'9:16',reference_urls:[owned('b.png'),owned('a.png')]};
 const h=mockCore({input,providerOk:true});await h.run();
 assert.equal(h.result.status,202);
 const send=h.observed.find(x=>x[0]==='send');
 assert.equal(send[1],'https://api.wavespeed.ai/api/v3/bytedance/seedance-2.6/reference-to-video');
 assert.deepEqual(send[2].reference_images,input.reference_urls);
 assert.equal(send[2].resolution,'4k');
 const restricted=mockCore({input,active:false,providerOk:true});await restricted.run();
 assert.equal(restricted.result.status,403);
 assert.equal(restricted.observed.length,0);
});
test('media accepts only this owner’s approved static upload path',()=>{
 const env={SUPABASE_URL:'https://test.supabase.co'};
 for(const bad of [owned('safe.png','other'),owned('safe.png')+'?token=fake','https://other.invalid/image.png',owned('safe.png')+'/nested.png']){
  const input={...base,mode:'image_to_video',first_frame_url:bad};
  assert.deepEqual(policyModule.prepareSeedance26Start(input,{userId:'owner',env}),{ok:false,error:'seedance26_upload_required'});
 }
});
test('actual UI snapshot distinguishes text, inherited aspect keyframe, and ordered refs',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../generate-prod.html'),'utf8');
 const portion=html.slice(html.indexOf('function seedance26Snapshot()'),html.indexOf('function seedance26CurrentPrice()'));
 const resolved={duration:{value:'5'},resolution:{value:'4k'},prompt:{value:prompt},seedance26Audio:{checked:false},aspect:{value:'9:16'}};
 const refs=[owned('b.png'),owned('a.png')];
 const ctx={seedance26Selected:()=>true,sbLocked:false,SEEDANCE26_MODEL:SEEDANCE_26_MODEL,$:k=>resolved[k],mode:'text_to_video',
   imgAsset:{status:'completed',url:refs[0]},seedance26LastAsset:{status:'completed',url:refs[1]},urls:refs,currentModeAssetList:()=>[]};
 vm.createContext(ctx);
 vm.runInContext(portion,ctx);
 const plain=()=>JSON.parse(JSON.stringify(ctx.seedance26Snapshot()));
 assert.equal(plain().aspect_ratio,'9:16');
 assert.equal(Object.hasOwn(plain(),'first_frame_url'),false);
 ctx.mode='image_to_video';
 assert.deepEqual([plain().first_frame_url,plain().last_frame_url],refs);
 assert.equal(Object.hasOwn(plain(),'aspect_ratio'),false);
 ctx.mode='reference_to_video';assert.deepEqual(plain().reference_urls,refs);
 resolved.resolution.value='480p';assert.equal(ctx.seedance26Snapshot(),null);
 assert.equal((html.match(/fetch\('\/api\/seedance26-preview-quote'/g)||[]).length,1);
});
