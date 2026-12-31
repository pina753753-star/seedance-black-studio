'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {MODEL,prepare,quote}=require('../api/_lib/happywan-candidate');
const prompt='猫が歩く。\n「おかえり」 @image_1';
const base={model:MODEL,mode:'text_to_video',prompt,duration:5,resolution:'720p',aspect_ratio:'16:9',generate_audio:true};
const a='https://example.test/owned/a.png',b='https://example.test/owned/b.png';
const ownership={ownedImage:v=>[a,b].includes(v)};
test('text exact prompt, full ratio and price',()=>{
 const r=prepare(base);assert.equal(r.endpoint,MODEL+'/text-to-video');assert.deepEqual(r.payload,{prompt,duration:5,resolution:'720p',aspect_ratio:'16:9',generate_audio:true});assert.equal(r.credits,55);
});
test('all 44 integer durations keep public-price reserve',()=>{
 for(let d=2;d<=45;d++){const r=prepare({...base,duration:d});assert.equal(r.listUsd,d/10);assert.ok(r.credits*2.4+1e-7>=d/10*180*1.2+20);}
});
test('image frames and optional aspect ratio',()=>{
 const {aspect_ratio,...rest}=base;
 const r=prepare({...rest,mode:'image_to_video',first_frame_url:a,last_frame_url:b},ownership);
 assert.deepEqual(r.payload,{prompt,duration:5,resolution:'720p',generate_audio:true,image:a,last_image:b});
 assert.equal(r.endpoint,MODEL+'/image-to-video');
});
test('reference order and field name exactly preserved',()=>{
 const r=prepare({...base,mode:'reference_to_video',reference_urls:[b,a]},ownership);
 assert.deepEqual(r.payload.reference_images,[b,a]);assert.equal(r.payload.prompt,prompt);
 assert.equal(r.endpoint,MODEL+'/reference-to-video');
});
test('reference requires owned media',()=>{
 for(const refs of [[],[a,'https://example.test/other.png'],Array(10).fill(a),Array(2)]){
 assert.equal(prepare({...base,mode:'reference_to_video',reference_urls:refs},ownership).ok,false);}
 assert.equal(prepare({...base,mode:'reference_to_video',reference_urls:[a]}).ok,false);
});
test('no unsupported model or modes or input media',()=>{
 for(const overrides of [{model:'wrong'},{mode:'video_edit'},{mode:'video_extend'},{mode:'motion'},{resolution:'4k'},{duration:1},{duration:46},{duration:5.5},{generate_audio:'true'},{prompt:''},{aspect_ratio:'auto'},{reference_videos:[a]},{reference_audios:[a]}])assert.equal(prepare({...base,...overrides},ownership).ok,false);
});
test('image aspect differs from text',()=>{
 assert.equal(prepare({...base,aspect_ratio:'21:9'}).ok,true);
 assert.equal(prepare({...base,mode:'image_to_video',first_frame_url:a,aspect_ratio:'21:9'},ownership).ok,true);
});
const q={code:200,data:{model_id:MODEL+'/text-to-video',currency:'USD',price:0.5,discounted_price:0.4}};
const stub=out=>async (url,opts)=>{
 assert.equal(url,'https://api.wavespeed.ai/api/v3/model/price');assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error');
 assert.deepEqual(JSON.parse(opts.body),{model_id:MODEL+'/text-to-video',input:{prompt,duration:5,resolution:'720p',aspect_ratio:'16:9',generate_audio:true}});
 return {ok:true,json:async()=>out};
};
test('quote only uses read-only price endpoint and ignores promo discount',async()=>{
 const r=await quote(base,{apiKey:'synthetic',fetchImpl:stub(q)});assert.equal(r.ok,true);assert.equal(r.credits,55);
});
test('reject missing auth, wrong currency, wrong endpoint, lower stale list and adverse price',async()=>{
 assert.equal((await quote(base,{fetchImpl:()=>assert.fail('no network')})).ok,false);
 for(const change of [{currency:'JPY'},{model_id:'wrong'},{price:0.4,discounted_price:0.3},{price:0.6},{discounted_price:0.51},{price:NaN}])assert.equal((await quote(base,{apiKey:'synthetic',fetchImpl:stub({...q,data:{...q.data,...change}})})).ok,false);
});
test('unavailable quote fails closed',async()=>{
 assert.equal((await quote(base,{apiKey:'synthetic',fetchImpl:async()=>({ok:false})})).ok,false);
});

test('all resolutions use full undiscounted prices, for every allowed duration',()=>{
 for(const [resolution,cents,expected] of [['480p',5,35],['720p',10,55],['1080p',20,100]]){
  assert.equal(prepare({...base,resolution}).credits,expected);
  for(let duration=2;duration<=45;duration++){
   const r=prepare({...base,resolution,duration});
   assert.equal(r.listUsd,duration*cents/100);
   assert.ok(r.credits*2.4+1e-7>=r.listUsd*180*1.2+20);
  }
 }
});
