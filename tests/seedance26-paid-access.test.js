'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { getSeedance25Entitlement } = require('../api/_lib/video-plan-entitlements');
function ctx({free=20,purchased=500,hasGrant=true,hold=false,expires='2100-01-01T00:00:00Z'}={}){
 const fixture={profiles:{plan:'free',account_status:'active'},credit_balances:{free_credits:free,purchased_credits:purchased,purchased_expires_at:expires}};
 return {from(table){
  let grantStatus;
  const op={select:()=>op,eq:(key,v)=>{if(key==='grant_status')grantStatus=v;return op;},in:()=>op,limit:()=>op,
   maybeSingle:async()=>({error:null,data:table==='stripe_payment_ledger'?(grantStatus==='granted'&&hasGrant||!grantStatus&&hold?{id:'ledger'}:null):fixture[table]||null})};
  return op;
 }};
}
test('2.6 720p accepts confirmed purchase even when free credits remain',async()=>{
 const access=await getSeedance25Entitlement(ctx(),'user',{paidOnly:true});
 assert.equal(access.allowed,true);assert.equal(access.hasPurchasedAccess,true);assert.equal(access.freeCreditAccess,undefined);
});
test('2.6 still rejects free only, expired purchase, no cash-backed ledger, and held purchase',async()=>{
 for(const input of [{purchased:0},{hasGrant:false},{expires:'2001-01-01T00:00:00Z'},{hold:true}]){
  const access=await getSeedance25Entitlement(ctx(input),'user',{paidOnly:true});
  assert.equal(access.allowed,false);
 }
});
test('default authorization for already-live models is unchanged',async()=>{
 const access=await getSeedance25Entitlement(ctx(),'user');
 assert.equal(access.allowed,true);assert.equal(access.freeCreditAccess,true);
});
test('720p exact quote reports eligible paid 100 and a shortfall of 50 despite 100 free',async()=>{
 const { createHandler }=require('../api/seedance26-preview-quote');
 const { SEEDANCE_26_MODEL }=require('../api/_lib/seedance26');
 const env={VERCEL_ENV:'production',SEEDANCE26_GENERATION_ENABLED:'true',SEEDANCE26_RECOVERY_ENABLED:'true',SEEDANCE26_WEBHOOK_SECRET:'whsec_fixture_only',SEEDANCE26_QUOTE_MAX_CREDITS:'4500',WAVESPEED_API_KEY:'test-only'};
 const db=ctx({free:100,purchased:100});
 const auth=async()=>({ok:true,user:{id:'user'},supabase:db});
 const handler=createHandler({env,authenticate:auth,quotePrice:async(i,p,d)=>{assert.equal(d.includeProviderQuote,false);return {ok:true,credits:150,providerQuote:{currency:'USD',listUsd:1.52,discountedUsd:1.368}}}});
 let body;
 const res={setHeader(){},status(code){assert.equal(code,200);return this;},json(data){body=data;}};
 await handler({method:'POST',body:{model:SEEDANCE_26_MODEL,mode:'text_to_video',prompt:'猫が歩く',duration:4,resolution:'720p',aspect_ratio:'9:16',generate_audio:false}},res);
 assert.equal(body.eligiblePaidCredits,100);
 assert.equal(body.providerQuote,undefined);
 assert.equal(body.credits-body.eligiblePaidCredits,50);
 assert.equal(body.viewOnly,false);
});
test('no spend: quote distinguishes free-only, subscription requirement, payment hold and outage',async()=>{
 const {createHandler}=require('../api/seedance26-preview-quote');
 const {SEEDANCE_26_MODEL}=require('../api/_lib/seedance26');
 const env={VERCEL_ENV:'production',SEEDANCE26_GENERATION_ENABLED:'true',SEEDANCE26_RECOVERY_ENABLED:'true',SEEDANCE26_WEBHOOK_SECRET:'whsec_fixture_only',SEEDANCE26_QUOTE_MAX_CREDITS:'4500',WAVESPEED_API_KEY:'test-only'};
 const inputs=[
  ['720p',{purchased:0},403,'seedance26_credits_required',0],
  ['1080p',{purchased:100},403,'seedance26_subscription_required',0],
  ['4k',{purchased:100},403,'seedance26_subscription_required',0],
  ['720p',{hold:true},403,'seedance26_account_check_required',0],
  ['720p',{purchased:100},503,'seedance26_quote_unavailable',1],
 ];
 for(const [resolution,fixture,status,error,count] of inputs){
  let calls=0,reply;
  const h=createHandler({env,authenticate:async()=>({ok:true,user:{id:'user'},supabase:ctx(fixture)}),quotePrice:async()=>{calls++;return {ok:false,error:'seedance26_quote_unavailable'}}});
  await h({method:'POST',body:{model:SEEDANCE_26_MODEL,mode:'text_to_video',prompt:'猫が歩く',duration:5,resolution,aspect_ratio:'9:16',generate_audio:false}},{setHeader(){},status(code){assert.equal(code,status);return this},json(data){reply=data}});
  assert.equal(reply.error,error);assert.equal(calls,count);
  assert.equal(reply.credits,undefined);assert.equal(reply.eligiblePaidCredits,undefined);
 }
});
