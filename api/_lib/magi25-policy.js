'use strict';
// MAGI-2.5 is independently gated. No production visibility or submission until
// the real account quote, commercial use permission and DB migration are verified.
const {createHash}=require('node:crypto');
const {MODEL,prepare,quote}=require('./magi25-candidate');
const {callbackOrigin}=require('./seedance26-submit-adapter');
const {isSeedance26Model}=require('./seedance26');
const isMagi25Model=model=>model===MODEL;
const isRecoverableWaveSpeedModel=model=>isMagi25Model(model)||isSeedance26Model(model);
const magi25OwnerPrefix=userId=>'seedance/magi-2-5/'+createHash('sha256').update(userId).digest('hex')+'/';
function ownedImage(value,{userId,env=process.env}={}){
 if(typeof value!=='string'||typeof userId!=='string'||!userId||!env.SUPABASE_URL)return false;
 try{const u=new URL(value),prefix='/storage/v1/object/public/'+encodeURIComponent(env.SUPABASE_REFERENCE_BUCKET||'reference-images')+'/'+magi25OwnerPrefix(userId);
 return u.protocol==='https:'&&u.origin===new URL(env.SUPABASE_URL).origin&&!u.username&&!u.password&&!u.search&&!u.hash&&
 u.pathname.startsWith(prefix)&&/^[a-z0-9_.-]+\.(?:png|jpe?g|webp)$/i.test(u.pathname.slice(prefix.length));}catch{return false;}
}
function canQuoteMagi25(env){
 if(!env.WAVESPEED_API_KEY)return false;
 if(env.VERCEL_ENV==='preview')return env.MAGI25_PREVIEW_QUOTE==='true'&&!!env.SEEDANCE26_PREVIEW_QUOTE_USER_ID;
 return env.VERCEL_ENV==='production'&&env.VERCEL_GIT_REPO_ID==='1242448862'&&env.VERCEL_GIT_COMMIT_REF==='main'&&env.MAGI25_GENERATION_ENABLED==='true'&&env.MAGI25_CONTRACT_VERIFIED==='true'&&env.MAGI25_COMMERCIAL_VERIFIED==='true'&&env.MAGI25_DB_READY==='true'&&!!callbackOrigin(env);
}
function canStartMagi25(env){return env.VERCEL_ENV==='production'&&canQuoteMagi25(env);}
function prepareMagi25Start(body,context){
 if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.prompt!=='string'||body.prompt.length>15000)return {ok:false,error:'magi25_unsupported_input'};
 const {estimated_credits,seedance26_quote_fingerprint,client_request_id,...input}=body;
 if(client_request_id!==undefined&&(typeof client_request_id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(client_request_id)))return {ok:false,error:'magi25_invalid_request_id'};
 const request=prepare(input,{ownedImage:value=>ownedImage(value,context)});
 if(!request.ok)return request;
 return {...request,input,fingerprint:createHash('sha256').update(JSON.stringify({model_id:request.endpoint,input:request.payload})).digest('hex')};
}
async function quoteMagi25(request,context,deps={}){
 return quote(request.input,{...deps,ownedImage:value=>ownedImage(value,context)});
}
async function resolveMagi25StartPrice(request,body,context,deps){
 if(body.seedance26_quote_fingerprint!==request.fingerprint)return {ok:false,error:'seedance26_quote_stale',status:409};
 const price=await quoteMagi25(request,context,deps);
 if(!price.ok)return {...price,status:503};
 if(body.estimated_credits!==price.credits)return {ok:false,error:'seedance26_credit_cost_changed',credits:price.credits,status:409};
 return price;
}
// The legacy subscription entitlement does not supply an eligible paid balance.
async function magi25PaidCredits(db,userId,access,now=Date.now()){
 if(access?.ok!==true||access.hasActiveSubscription!==true||access.accountStatus!=='active')return {ok:false,error:'seedance26_subscription_required'};
 try{
  const b=await db.from('credit_balances').select('subscription_credits,purchased_credits,subscription_expires_at,purchased_expires_at').eq('user_id',userId).maybeSingle();
  if(b.error||!b.data||!(Date.parse(b.data.subscription_expires_at)>now))return {ok:false,error:'plan_check_unavailable'};
  let credits=Math.max(0,Number(b.data.subscription_credits)||0);
  if(Number(b.data.purchased_credits)>0&&Date.parse(b.data.purchased_expires_at)>now){
   const [grant,held,risk]=await Promise.all([
    db.from('stripe_payment_ledger').select('id').eq('user_id',userId).eq('purchase_type','credit_pack').eq('grant_status','granted').limit(1).maybeSingle(),
    db.from('stripe_payment_ledger').select('id').eq('user_id',userId).in('grant_status',['held','reversed']).limit(1).maybeSingle(),
    db.from('payment_risk_events').select('id').eq('user_id',userId).in('status',['open','reviewing']).limit(1).maybeSingle()]);
   if(grant.error||held.error||risk.error)return {ok:false,error:'plan_check_unavailable'};
   if(grant.data&&!held.data&&!risk.data)credits+=Number(b.data.purchased_credits);
  }
  return Number.isSafeInteger(credits)&&credits>=0?{ok:true,credits}:{ok:false,error:'plan_check_unavailable'};
 }catch{return {ok:false,error:'plan_check_unavailable'};}
}
module.exports={magi25PaidCredits,MAGI25_MODEL:MODEL,isMagi25Model,isRecoverableWaveSpeedModel,magi25OwnerPrefix,ownedImage,canQuoteMagi25,canStartMagi25,prepareMagi25Start,quoteMagi25,resolveMagi25StartPrice};
