'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const p=require('../api/_lib/seedream-character-pilot');
const {createHandler}=require('../api/seedream-character-pilot');
const OWNER='3c197773-27d6-45d1-9ef7-0278f7694425',ID='e7a3e7a9-13a4-4b5c-8910-1139c6431cd7';
const other='ecb7866a-5236-4d96-b24d-b1cb4ad88ac5';
const now=Date.parse('2026-12-31T10:25:00Z');
const env={SEEDREAM_CHARACTER_PILOT_ENABLED:'true',VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',SEEDREAM_CHARACTER_PILOT_OWNER_ID:OWNER,OPENROUTER_API_KEY:'fixture-not-real'};
const user={id:OWNER,email:'owner@example.invalid'},image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQImWNgAAIAAAUAAarVyFEAAAAASUVORK5CYII=';
const asset=p.dataUrlImage('data:image/png;base64,'+image);
const price={id:p.MODEL,endpoints:[{provider_slug:'seed',pricing:[{billable:'output_image',unit:'image',cost_usd:0.02}],supported_parameters:{resolution:{values:['1K']},output_format:{values:['jpeg']}}}]};
const body={requestId:ID,description:'架空の成人の掃除スタッフ3人',originalCharacters:true,confirmPilotCostUsd:0.02};
function mock({who=user,role='admin',responseCost=0.02,replyImage=image,changedPrice=false,marked=false,failOutput=false,denyControl=false,pilotControl=true,duplicate=false,failProvider=false}={}){
 const calls=[],rows=new Map();
 const db={from(table){
  if(table===p.CONTROL)return {select(){return{eq(){return{maybeSingle:async()=>({data:pilotControl?{owner_id:OWNER,enabled:true}:null})}}}}};
  if(table==='profiles')return {select(){return{eq(){return{maybeSingle:async()=>({data:{id:who.id,email:who.email,role}})}}}}};
  assert.equal(table,p.TABLE);
  return {
   insert:async row=>{calls.push('reserve');if(duplicate||rows.size)return {error:{code:'23505'}};rows.set(row.id,row);return {error:null}},
   update:update=>{const f={};return {eq(k,v){f[k]=v;return this},select(){return this},async single(){const r=rows.get(f.id);if(!r||r.user_id!==f.user_id||r.status!==f.status)return {error:{}};Object.assign(r,update);calls.push(update.status);return {data:{id:r.id}}}}},
   select(){const f={};return {eq(k,v){f[k]=v;return this},async maybeSingle(){const r=rows.get(f.id);return{data:r&&r.user_id===f.user_id?r:null}}}}
  }
 }};
 const deps={env,now:()=>now,auth:async()=>({ok:true,supabase:db,user:who}),control:async()=>({ok:!denyControl,status:503,body:{ok:false}}),
 moderateText:async()=>({ok:true,flagged:marked}),moderateImage:async()=>({ok:!failOutput,flagged:false,checkedImageCount:1}),
 fetcher:async(url,opt)=>{calls.push(url);if(url===p.PRICE_API)return {ok:true,json:async()=>changedPrice?{...price,endpoints:[]}:price};
  assert.equal(url,p.IMAGE_API);assert.equal(opt.method,'POST');const request=JSON.parse(opt.body);assert.equal(request.model,p.MODEL);assert.equal(request.n,1);assert.equal(request.response_format,'b64_json');assert.equal(request.resolution,'1K');assert.equal(request.input_references,undefined);
  if(failProvider)throw Error('network');
  return {ok:true,json:async()=>({data:[{b64_json:replyImage,media_type:'image/png'}],usage:{cost:responseCost}})};}
 };
 return {deps,db,calls,rows};
}
async function run(m,b=body,method='POST',override={}){
 const res={statusCode:0,setHeader(){},status(v){this.statusCode=v;return this},json(v){this.payload=v;return this}};
 await createHandler({...m.deps,...override})({method,body:b},res);return res;
}
test('feature disabled outside approved owner production, no network or auth calls',async()=>{
 for(const e of [{...env,SEEDREAM_CHARACTER_PILOT_ENABLED:'false'},{...env,VERCEL_ENV:'preview'},{...env,VERCEL_GIT_COMMIT_REF:'other'}]){
  const m=mock();const r=await run(m,body,'POST',{env:e});assert.equal(r.statusCode,503);assert.deepEqual(m.calls,[]);
 }
});
test('non-owner or non-admin denied',async()=>{
 for(const m of [mock({who:{...user,id:other}}),mock({role:'user'}),mock({pilotControl:false})]){
  const r=await run(m);assert.equal(r.statusCode,403);assert.deepEqual(m.calls,[]);
 }
});
test('GET only quotes exact existing video cost and never charges',async()=>{const m=mock(),r=await run(m,null,'GET');assert.equal(r.payload.videoCredits,285);assert.equal(r.payload.imageCostUsd,0.02);assert.deepEqual(m.calls,[])});
test('reject uploaded references, unconfirmed cost or fictional scope',async()=>{for(const b of [{...body,input_references:['https://example.invalid']},{...body,originalCharacters:false},{...body,confirmPilotCostUsd:0.01}]){
 const m=mock(),r=await run(m,b);assert.equal(r.statusCode,400);assert.deepEqual(m.calls,[]) }});
test('image generation only happens after exact live catalog price, reserve and safety',async()=>{
 const m=mock(),r=await run(m);assert.equal(r.statusCode,200);assert.equal(r.payload.asset.image,asset.dataUrl);
 assert.deepEqual(m.calls,[p.PRICE_API,'reserve',p.IMAGE_API,'ready']);
 assert.equal(m.rows.get(ID).sha256,asset.sha);
 assert.equal(m.rows.get(ID).actual_cost_usd,0.02);
 assert.equal(Object.hasOwn(m.rows.get(ID),'image'),false);
 const again=await run(m);assert.equal(again.statusCode,409);assert.equal(m.calls.filter(x=>x===p.IMAGE_API).length,1);
});
test('stop, safety and catalog mismatch never call paid image endpoint',async()=>{
 for(const m of [mock({marked:true}),mock({denyControl:true}),mock({changedPrice:true}),mock({duplicate:true})]){
  const r=await run(m);assert.notEqual(r.statusCode,200);assert.ok(!m.calls.includes(p.IMAGE_API));
 }
});
test('invalid output, safety failure, uncertain cost or network never return asset or retry',async()=>{
 for(const m of [mock({replyImage:'absent'}),mock({failOutput:true}),mock({responseCost:0.08}),mock({failProvider:true})]){
  const r=await run(m);assert.notEqual(r.statusCode,200);assert.equal(r.payload.asset,undefined);assert.equal(m.calls.filter(x=>x===p.IMAGE_API).length,1);assert.notEqual(m.rows.get(ID).status,'ready');
 }
});
test('video reference: exact original bytes, checked DB receipt, owner, time and supported model only',async()=>{
 const m=mock();await run(m);
 const b={model:'bytedance/seedance-2.0',mode:'reference_to_video',estimated_credits:285,character_pilot_asset:{id:ID,image:asset.dataUrl}};
 const r=await p.verifyVideoAsset(m.db,user,b,env,now);assert.equal(r.ok,true);assert.equal(r.asset.dataUrl,asset.dataUrl);
 for(const bad of [{...b,model:'bytedance/seedance-2.5'},{...b,reference_url:'https://a.invalid'},{...b,estimated_credits:undefined},{...b,character_pilot_asset:{id:ID,image:asset.dataUrl.replace('AAU','ABU')}}]){
  assert.equal((await p.verifyVideoAsset(m.db,user,bad,env,now)).ok,false);
 }
 assert.equal((await p.verifyVideoAsset(m.db,{...user,id:other},b,env,now)).ok,false);
 assert.equal((await p.verifyVideoAsset(m.db,user,b,env,now+p.TTL_MS)).ok,false);
 assert.deepEqual(await p.verifyVideoAsset(null,null,{model:b.model},{}),{ok:true,asset:null});
});
test('new asset has distinct safety check and existing video debit/start path remains in use',()=>{
 const s=fs.readFileSync('api/_lib/seedance-start.js','utf8');
 const v=s.indexOf('characterPilot.verifyVideoAsset'), safety=s.indexOf('await moderateGeneratedCharacterImage'), debit=s.indexOf('deduction = await checkAndDeduct'),send=s.indexOf('fetch(providerEndpoint');
 assert.ok(v>0&&v<safety&&safety<debit&&debit<send);
 assert.match(s,/if \(characterReference.asset\) payload.input_references=\[imageObject\(characterReference.asset.dataUrl\)\]/);
 assert.match(s,/moderateContent\(prompt/);
 assert.match(s,/refundCredits\(db, user.id, deduction, taskId\)/);
});

test('verified new image is really sent for image moderation, no raw image echoed in result',async()=>{
 const {moderateGeneratedCharacterImage,normalizeImageUrls}=require('../api/_lib/openai-moderation');
 const oldFetch=global.fetch,oldKey=process.env.OPENAI_API_KEY;
 let calls=0;
 try{
  process.env.OPENAI_API_KEY='fixture';
  global.fetch=async(url,opts)=>{calls++;assert.equal(url,'https://api.openai.com/v1/moderations');
   const q=JSON.parse(opts.body);assert.deepEqual(q.input,[{type:'image_url',image_url:{url:asset.dataUrl}}]);
   return new Response(JSON.stringify({results:[{flagged:false,categories:{},category_scores:{}}]}),{status:200});
  };
  assert.deepEqual(await moderateGeneratedCharacterImage(asset),{ok:true,flagged:false,checkedImageCount:1});
  assert.equal((await moderateGeneratedCharacterImage({...asset,sha:'different'})).ok,false);
  assert.deepEqual(normalizeImageUrls([asset.dataUrl,'https://fixture.invalid/a.png']),['https://fixture.invalid/a.png']);
  assert.equal(calls,1);
 }finally{global.fetch=oldFetch;if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;}
});
test('official image usage metadata is optional: confirmed preflight price and one-slot limit remain, missing actual cost is not shown as paid cost',async()=>{
 const m=mock({responseCost:null}),r=await run(m);assert.equal(r.statusCode,200);
 assert.equal(r.payload.costStatus,'pending_reconciliation');assert.equal(r.payload.imageCostUsd,null);
 assert.equal(m.rows.get(ID).actual_cost_usd,null);
 assert.equal((await run(m)).statusCode,409);assert.equal(m.calls.filter(x=>x===p.IMAGE_API).length,1);
});
