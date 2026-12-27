'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const after=require('../api/_lib/seedance26-credit-quote');
const modes=['text_to_video','image_to_video','reference_to_video'];
const rates={'720p':38,'1080p':95,'4k':152};
const policy={maxCredits:100000};
const input=(mode,res,d)=>({model:'bytedance/seedance-2.6',mode,prompt:'雨上がり。\n「おはよう」@Image1',resolution:res,duration:d,generate_audio:false,...(mode==='image_to_video'?{first_frame_url:'https://example.com/start.png',last_frame_url:'https://example.com/end.png'}:{aspect_ratio:'9:16'}),...(mode==='reference_to_video'?{reference_urls:['https://example.com/b.png','https://example.com/a.png']}: {})});
const deps=(i,price,discount=0.9)=>({apiKey:'mock-not-a-key',fetchImpl:async (url,opts)=>{
 const q=JSON.parse(opts.body); assert.equal(url,'https://api.wavespeed.ai/api/v3/model/price');
 assert.equal(q.model_id,'bytedance/seedance-2.6/'+i.mode.replaceAll('_','-'));
 assert.equal(q.input.duration,i.duration); assert.equal(q.input.resolution,i.resolution); assert.equal(q.input.prompt,i.prompt);
 if(i.mode==='reference_to_video')assert.deepEqual(q.input.reference_images,i.reference_urls);
 if(i.mode==='image_to_video'){assert.equal(q.input.image,i.first_frame_url);assert.equal(q.input.last_image,i.last_frame_url);}
 return {ok:true,json:async()=>({code:200,data:{model_id:q.model_id,currency:'USD',price,discounted_price:price*discount}})};
}});
test('rejects 30s 720p when default 5s quote returned',async()=>{
 const i=input('text_to_video','720p',30);
 assert.deepEqual(await after.priceSeedance26(i,policy,deps(i,1.9)),{ok:false,error:'seedance26_quote_invalid'});
});
for(const mode of modes) {
 test(mode+' all 81 valid configurations plus start-time confirmation',async()=>{
  for(const [res,rate] of Object.entries(rates)) for(let duration=4;duration<=30;duration++){
   const i=input(mode,res,duration), dollars=rate*duration/100;
   const expected=Math.ceil((216*rate*duration+2000)/1200)*5;
   assert.deepEqual(await after.priceSeedance26(i,policy,deps(i,dollars,.9)),{ok:true,credits:expected});
   assert.deepEqual(await after.verifySeedance26Credits(i,expected,policy,deps(i,dollars,.95)),{ok:true,credits:expected});
  }
 });
 test(mode+' rejects stale list in estimate and start, not merely discounts',async()=>{
  const i=input(mode,'4k',30); const fail={ok:false,error:'seedance26_quote_invalid'};
  assert.deepEqual(await after.priceSeedance26(i,policy,deps(i,7.6)),fail);
  assert.deepEqual(await after.verifySeedance26Credits(i,695,policy,deps(i,7.6)),fail);
  assert.deepEqual(await after.priceSeedance26(i,policy,deps(i,45.6,0)),{ok:true,credits:4115});
 });
}
test('higher supplier quote is recomputed; same-old confirmation fails and cap holds',async()=>{
 const i=input('text_to_video','720p',5);
 const value=await after.priceSeedance26(i,policy,deps(i,2));assert.deepEqual(value,{ok:true,credits:190});
 assert.deepEqual(await after.verifySeedance26Credits(i,180,policy,deps(i,2)),{ok:false,error:'seedance26_credit_cost_changed',credits:190});
 assert.deepEqual(await after.priceSeedance26(i,{maxCredits:185},deps(i,2)),{ok:false,error:'seedance26_quote_above_limit'});
});

test('authorized preview diagnostics contains only numeric exact provider pricing',async()=>{
 const i=input('text_to_video','720p',5);
 const q=await after.priceSeedance26(i,policy,{...deps(i,1.9,.9),includeProviderQuote:true});
 assert.deepEqual(q,{ok:true,credits:180,providerQuote:{model:'bytedance/seedance-2.6/text-to-video',currency:'USD',listUsd:1.9,discountedUsd:1.71}});
});
