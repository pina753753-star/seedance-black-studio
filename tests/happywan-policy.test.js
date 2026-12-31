'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const p=require('../api/_lib/happywan-policy');
const env={VERCEL_ENV:'production',VERCEL_GIT_REPO_ID:'1242448862',VERCEL_GIT_COMMIT_REF:'main',HAPPYWAN_GENERATION_ENABLED:'true',HAPPYWAN_CONTRACT_VERIFIED:'true',HAPPYWAN_COMMERCIAL_VERIFIED:'true',HAPPYWAN_DB_READY:'true',SEEDANCE26_RECOVERY_ENABLED:'true',SEEDANCE26_WEBHOOK_SECRET:'whsec_'+Buffer.alloc(32,4).toString('base64'),WAVESPEED_API_KEY:'synthetic',SUPABASE_URL:'https://test.supabase.co'};
const input={model:p.HAPPYWAN_MODEL,prompt:'  日本語\n「こんにちは」  ',mode:'text_to_video',duration:5,resolution:'1080p',aspect_ratio:'9:16',generate_audio:false};
test('independent explicit production flags + origin mandatory; no preview generation',()=>{
 assert.equal(p.canStarthappywan(env),true);
 for(const key of ['HAPPYWAN_GENERATION_ENABLED','HAPPYWAN_CONTRACT_VERIFIED','HAPPYWAN_COMMERCIAL_VERIFIED','HAPPYWAN_DB_READY','VERCEL_GIT_REPO_ID','VERCEL_GIT_COMMIT_REF','SEEDANCE26_RECOVERY_ENABLED','WAVESPEED_API_KEY','SEEDANCE26_WEBHOOK_SECRET']){
    assert.equal(p.canStarthappywan({...env,[key]:undefined}),false,key);
 }
 assert.equal(p.canStarthappywan({...env,VERCEL_ENV:'preview',HAPPYWAN_PREVIEW_QUOTE:'true',SEEDANCE26_PREVIEW_QUOTE_USER_ID:'owner'}),false);
 assert.equal(p.canQuotehappywan({VERCEL_ENV:'preview',HAPPYWAN_PREVIEW_QUOTE:'true',SEEDANCE26_PREVIEW_QUOTE_USER_ID:'owner',WAVESPEED_API_KEY:'mock'}),true);
});
test('HappyWan owned media distinct from 2.6 and from another owner; quote fingerprint changes with prompt and order',()=>{
 const prefix=p.happywanOwnerPrefix('owner'),base=env.SUPABASE_URL+'/storage/v1/object/public/reference-images/';
 const ctx={env,userId:'owner'},a=base+prefix+'a.png',b=base+prefix+'b.webp';
 for(const url of [a+'?x=1',a+'#x',base+p.happywanOwnerPrefix('other')+'a.png',base+'seedance/2-6/'+prefix.split('/')[2]+'/a.png','http://'+a.slice(8)])assert.equal(p.ownedImage(url,ctx),false);
 const x={...input,mode:'reference_to_video',reference_urls:[a,b]},y={...x,reference_urls:[b,a]};
 const first=p.preparehappywanStart(x,ctx);assert.equal(first.ok,true);assert.notEqual(first.fingerprint,p.preparehappywanStart(y,ctx).fingerprint);assert.notEqual(first.fingerprint,p.preparehappywanStart({...x,prompt:'別の内容'},ctx).fingerprint);
 assert.deepEqual(first.payload.reference_images,[a,b]);assert.equal(first.payload.prompt,input.prompt);
});
test('quote API requires confirmed designated preview account; actual handler only quotes, no generation',async()=>{
 const {createHandler}=require('../api/seedance26-preview-quote');
 const preview={VERCEL_ENV:'preview',HAPPYWAN_PREVIEW_QUOTE:'true',SEEDANCE26_PREVIEW_QUOTE_USER_ID:'owner',WAVESPEED_API_KEY:'synthetic'};
 let calls=0;
 async function call(user,body=input,e=preview){
  const out={};
  await createHandler({env:e,authenticate:async()=>user?{ok:true,user:{id:user}}:{ok:false,status:401,body:{ok:false}},happywanQuote:async(req)=>{calls++;assert.equal(req.endpoint,p.HAPPYWAN_MODEL+'/text-to-video');return {ok:true,credits:55,providerQuote:{currency:'USD',listUsd:0.5}};}})({method:'POST',body},{setHeader(){},status(n){out.status=n;return this},json(b){out.body=b}});
  return out;
 }
 assert.equal((await call('owner',input,{...preview,HAPPYWAN_PREVIEW_QUOTE:'false'})).status,404);
 assert.equal((await call(null)).status,401);
 assert.equal((await call('other')).status,403);
 assert.equal((await call('owner',{...input,resolution:'4k'})).status,400);
 assert.equal(calls,0);
 const q=await call('owner');assert.equal(q.status,200);assert.equal(q.body.viewOnly,true);assert.equal(q.body.credits,55);assert.equal(calls,1);
});
test('active subscription and eligible paid pools only; purchase hold excluded',async()=>{
 const balance={subscription_credits:100,purchased_credits:40,subscription_expires_at:new Date(Date.now()+60000).toISOString(),purchased_expires_at:new Date(Date.now()+60000).toISOString(),free_credits:500};
 const access={ok:true,accountStatus:'active',hasActiveSubscription:true};
 function db(hold){return{from(table){let inUsed=false;const q={select:()=>q,eq:()=>q,in:()=>{inUsed=true;return q},limit:()=>q,maybeSingle:async()=>({data:table==='credit_balances'?balance:table==='stripe_payment_ledger'?(inUsed?(hold?{id:2}:null):{id:1}):null})};return q}}}
 assert.deepEqual(await p.happywanPaidCredits(db(false),'owner',access),{ok:true,credits:140});
 assert.deepEqual(await p.happywanPaidCredits(db(true),'owner',access),{ok:true,credits:100});
 assert.equal((await p.happywanPaidCredits(db(false),'owner',{...access,hasActiveSubscription:false})).credits,40);
});
test('production quote grants owner balance only for enabled exact admin and still requires live flags and subscription for HD',async()=>{
 const {createHandler}=require('../api/seedance26-preview-quote');
 let quotes=0,reads=0;
 async function call({email='hinaran53@gmail.com',role='admin',enabled=true,live=true,resolution='720p',sub=false}={}){
  const user={id:'owner',email};
  const db={from(table){reads++;const q={select:()=>q,eq:()=>q,in:()=>q,limit:()=>q,maybeSingle:async()=>({data:table==='owner_model_credit_control'?{owner_id:'owner',enabled}:table==='profiles'?{id:'owner',email,role,account_status:'active',plan:sub?'premium':'free'}:table==='credit_balances'?{free_credits:3628,subscription_credits:0,purchased_credits:0,subscription_expires_at:sub?'2099-01-01':null}:null})};return q;}};
  const out={};await createHandler({env:{...env,HAPPYWAN_GENERATION_ENABLED:live?'true':'false'},authenticate:async()=>({ok:true,user,supabase:db}),happywanQuote:async()=>{quotes++;return{ok:true,credits:resolution==='1080p'?100:55};}})({method:'POST',body:{...input,resolution}},{setHeader(){},status(n){out.status=n;return this},json(b){out.body=b}});
  return out;
 }
 assert.equal((await call({live:false})).status,404);assert.equal(reads,0);assert.equal(quotes,0);
 for(const options of [{email:'other@example.invalid'},{role:'user'},{enabled:false},{resolution:'1080p'}])assert.equal((await call(options)).status,403);
 assert.equal(quotes,0);
 const q=await call();assert.equal(q.status,200);assert.equal(q.body.ownerModelCredits,true);assert.equal(q.body.eligibleCredits,3628);assert.equal(q.body.viewOnly,false);
 const high=await call({resolution:'1080p',sub:true});assert.equal(high.status,200);assert.equal(high.body.credits,100);
});
