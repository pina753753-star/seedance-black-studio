'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {SEEDANCE_26_MODEL:standard,SEEDANCE_26_FLASH_MODEL:flash,prepareSeedance26}=require('../api/_lib/seedance26');
const {canQuoteSeedance26,canStartSeedance26,prepareSeedance26Start,resolveSeedance26StartPrice}=require('../api/_lib/seedance26-start-policy');
const {priceSeedance26}=require('../api/_lib/seedance26-credit-quote');
const {classifySubmit}=require('../api/_lib/seedance26-submit-recovery');
const {createHandler}=require('../api/seedance26-preview-quote');
const base={model:flash,prompt:'猫が踊る。\n「こんにちは！」',mode:'text_to_video',duration:5,resolution:'480p',aspect_ratio:'9:16',generate_audio:false};
const env={VERCEL_ENV:'preview',SEEDANCE26_PREVIEW_QUOTE:'true',SEEDANCE26_PREVIEW_QUOTE_USER_ID:'owner',SEEDANCE26_PREVIEW_GENERATION:'true',SEEDANCE26_RECOVERY_ENABLED:'true',SEEDANCE26_WEBHOOK_SECRET:'whsec_fixture',VERCEL_URL:'pina-preview.vercel.app',SEEDANCE26_QUOTE_MAX_CREDITS:'4500',WAVESPEED_API_KEY:'test-only'};
const deps=(price,wrong=false)=>({apiKey:'test-only',fetchImpl:async (url,opts)=>{assert.equal(url,'https://api.wavespeed.ai/api/v3/model/price');const req=JSON.parse(opts.body);assert.ok(req.model_id.startsWith(flash+'/'));return{ok:true,json:async()=>({code:200,data:{model_id:wrong?standard+'/text-to-video':req.model_id,currency:'USD',price,discounted_price:price*0.9}})}}});
test('Flash independently gated; standard gate unchanged',()=>{
 assert.equal(canQuoteSeedance26(env,standard),true);assert.equal(canQuoteSeedance26(env,flash),false);
 const q={...env,SEEDANCE26_FLASH_QUOTE_ENABLED:'true'};assert.equal(canQuoteSeedance26(q,flash),true);assert.equal(canStartSeedance26(q,'owner',flash),false);
 const g={...q,SEEDANCE26_FLASH_GENERATION_ENABLED:'true'};assert.equal(canStartSeedance26(g,'owner',flash),true);assert.equal(canStartSeedance26(g,'other',flash),false);
});
test('standard never accepts 480 / Flash never accepts 4K',()=>{
 assert.equal(prepareSeedance26({...base,model:standard}).ok,false);assert.equal(prepareSeedance26({...base,resolution:'4k'}).ok,false);
 assert.equal(prepareSeedance26({...base,reference_videos:['x']}).ok,false);
});
const policy={maxCredits:4500};
for(const mode of ['text_to_video','image_to_video','reference_to_video']){
 test('Flash exact '+mode+' 81 combinations',async()=>{
  for(const [resolution,rate] of Object.entries({'480p':8,'720p':16,'1080p':32}))for(let duration=4;duration<=30;duration++){
   const i={...base,mode,resolution,duration};
   if(mode==='image_to_video'){delete i.aspect_ratio;i.first_frame_url='https://example.com/a.png';i.last_frame_url='https://example.com/b.png'}
   if(mode==='reference_to_video')i.reference_urls=['https://example.com/b.png','https://example.com/a.png'];
   const p=prepareSeedance26(i);assert.equal(p.endpoint,flash+'/'+mode.replaceAll('_','-'));
   assert.equal(p.payload.prompt,base.prompt);
   if(mode==='reference_to_video')assert.deepEqual(p.payload.reference_images,i.reference_urls);
   if(mode==='image_to_video')assert.equal(p.payload.last_image,i.last_frame_url);
   const expected=Math.ceil((216*rate*duration+2000)/1200)*5;
   assert.deepEqual(await priceSeedance26(i,policy,deps(rate*duration/100)),{ok:true,credits:expected});
  }
 });
}
test('Flash stale/bad model quote and normal-to-flash old fingerprint do not authorize start',async()=>{
 assert.equal((await priceSeedance26({...base,duration:30},policy,deps(.4))).ok,false);
 assert.equal((await priceSeedance26(base,policy,deps(.4,true))).ok,false);
 const a=prepareSeedance26Start({...base,resolution:'720p'}, {userId:'owner',env});
 const b=prepareSeedance26Start({...base,model:standard,resolution:'720p'}, {userId:'owner',env});
 assert.notEqual(a.fingerprint,b.fingerprint);
 assert.equal((await resolveSeedance26StartPrice(a,{seedance26_quote_fingerprint:b.fingerprint},env,()=>{throw Error('no provider')})).status,409);
});
test('provider model identity cannot be substituted',()=>{
 const output={code:200,data:{id:'abc',model:flash+'/text-to-video'}};
 assert.equal(classifySubmit({status:200,body:output},flash+'/text-to-video').kind,'accepted');
 assert.equal(classifySubmit({status:200,body:output},standard+'/text-to-video').kind,'unknown');
});
test('preview quote API refuses Flash flag off, quotes 480 only for designated owner, does not start',async()=>{
 async function call(e,user){let status,response,calls=0;const h=createHandler({env:e,authenticate:async()=>({ok:true,user:{id:user}}),quotePrice:async(i)=>{calls++;assert.equal(i.model,flash);return{ok:true,credits:45}}});await h({method:'POST',body:base},{setHeader(){},status(n){status=n;return this},json(v){response=v}});return{status,response,calls}}
 assert.equal((await call(env,'owner')).status,404);
 const q={...env,SEEDANCE26_FLASH_QUOTE_ENABLED:'true'};
 assert.equal((await call(q,'other')).status,403);
 const ok=await call(q,'owner');assert.equal(ok.status,200);assert.equal(ok.response.credits,45);assert.equal(ok.response.viewOnly,true);assert.equal(ok.calls,1);
});
