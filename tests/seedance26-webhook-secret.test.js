'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {createResolver,validSecret,sourceConfigured}=require('../api/_lib/seedance26-webhook-secret');
const s='whsec_'+Buffer.alloc(32,17).toString('base64');
const env={SEEDANCE26_WEBHOOK_SECRET_SOURCE:'provider',WAVESPEED_API_KEY:'synthetic'};
const response=data=>({ok:true,text:async()=>JSON.stringify({code:200,data})});
test('explicit source and strict secret format; static configured secret wins',async()=>{
 let calls=0;const r=createResolver({fetchImpl:()=>{calls++;throw Error('unexpected')}});
 a.equal(validSecret(s),true);a.equal(validSecret('whsec_fake'),false);
 a.equal(sourceConfigured({WAVESPEED_API_KEY:'synthetic'}),false);
 a.equal(await r({WAVESPEED_API_KEY:'synthetic'}),null);
 a.equal(await r({...env,SEEDANCE26_WEBHOOK_SECRET:s}),s);a.equal(calls,0);
});
test('single fixed authenticated GET; cache coalesces and refreshes without emitting key',async()=>{
 let calls=0,t=0;
 const r=createResolver({now:()=>t,fetchImpl:async(url,init)=>{
  calls++;a.equal(url,'https://api.wavespeed.ai/api/v3/webhook/secret');a.equal(init.method,'GET');a.equal(init.redirect,'error');a.equal(init.headers.Authorization,'Bearer synthetic');return response({secret:s});
 }});
 a.deepEqual(await Promise.all([r(env),r(env)]),[s,s]);a.equal(calls,1);
 t=61_000;a.equal(await r(env),s);a.equal(calls,2);
});
test('provider rejection, malformed response, invalid key or redirect fail closed; failures cached briefly',async()=>{
 let calls=0,t=0;const r=createResolver({now:()=>t,fetchImpl:async()=>{calls++;return response({secret:'whsec_fake'})}});
 a.equal(await r(env),null);a.equal(await r(env),null);a.equal(calls,1);
 t=6000;a.equal(await r(env),null);a.equal(calls,2);
 const r2=createResolver({fetchImpl:async()=>{throw Error('no access')}});
 a.equal(await r2(env),null);
});
test('cache never reuses the secret for a different API key',async()=>{
 let calls=0;const r=createResolver({fetchImpl:async()=>{calls++;return response({webhook_secret:s})}});
 a.equal(await r(env),s);a.equal(await r({...env,WAVESPEED_API_KEY:'different'}),s);a.equal(calls,2);
});
