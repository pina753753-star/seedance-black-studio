'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {main}=require('../scripts/check-happywan-preview-pricing');
const env={VERCEL_ENV:'preview',VERCEL_GIT_REPO_ID:'1242448862',VERCEL_GIT_COMMIT_REF:'codex/happywan-preview',WAVESPEED_API_KEY:'fixture-only'};
test('HappyWan preview quote smoke skips other branches and refuses nonpreview or missing credentials',async()=>{
 assert.deepEqual(await main({...env,VERCEL_GIT_COMMIT_REF:'main'},()=>assert.fail()),{skipped:true});
 await assert.rejects(main({...env,VERCEL_ENV:'production'},()=>assert.fail()),/only on authorized preview/);
 await assert.rejects(main({...env,WAVESPEED_API_KEY:''},()=>assert.fail()),/key unavailable/);
});
test('HappyWan preview quote smoke compares 27 account prices, only price endpoint, synthetic image and prompt',async()=>{
 let count=0;
 const result=await main(env,async(url,options)=>{
  assert.equal(url,'https://api.wavespeed.ai/api/v3/model/price');assert.equal(options.method,'POST');assert.equal(options.headers.Authorization,'Bearer fixture-only');
  const {model_id,input}=JSON.parse(options.body);
  assert.match(model_id,/^alibaba\/happywan\/(text|image|reference)-to-video$/);
  assert.match(input.prompt,/paper boat/);assert.ok([2,5,45].includes(input.duration));
  const price=input.duration*({'480p':5,'720p':10,'1080p':20}[input.resolution])/100;
  count++;return {ok:true,json:async()=>({code:200,data:{model_id,currency:'USD',price,discounted_price:price*.95}})};
 });
 assert.equal(count,27);assert.deepEqual(result,{passed:27,total:27});
});
test('HappyWan smoke fails closed on provider denial',async()=>{
 await assert.rejects(main(env,async()=>({ok:false})),/HAPPYWAN_QUOTE_FAIL/);
});
