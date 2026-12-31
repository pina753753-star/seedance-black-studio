'use strict';
const assert=require('node:assert/strict'), {test, before, after}=require('node:test');
const fs=require('node:fs'), {randomUUID}=require('node:crypto');
const usePostgres=process.env.PINA_LOCAL_POSTGRES_FIXTURE==='true';
let sqlClient;
const localConnection={host:'127.0.0.1',port:5432,user:'postgres',password:'fixture_only',database:'pina_seedance26_fixture'};
const db=usePostgres ? {
 query:(...args)=>sqlClient.query(...args), exec:sql=>sqlClient.query(sql), close:()=>sqlClient?.end()
} : new (require('@electric-sql/pglite').PGlite)();
before(async()=>{
 if(usePostgres){
  // No database URL is accepted and no app credentials are used. Only the
  // ephemeral GitHub runner service at loopback is supported.
  if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REPOSITORY!=='pina753753-star/seedance-black-studio')throw Error('isolated runner only');
  sqlClient=new (require('pg').Client)(localConnection);await sqlClient.connect();
  const {rows}=await sqlClient.query('select current_database() db');
  assert.equal(rows[0].db,localConnection.database);
 }
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create table public.profiles(id uuid primary key, plan text not null, account_status text not null);
 create table public.credit_balances(user_id uuid primary key,free_credits integer not null,subscription_credits integer not null,purchased_credits integer not null,subscription_expires_at timestamptz,purchased_expires_at timestamptz,updated_at timestamptz);
 create table public.generation_tasks(id uuid primary key,user_id uuid,model text,mode text not null,resolution text not null,status text not null,api_task_id text,polling_url text,api_provider text,created_at timestamptz not null default now(),credit_cost integer not null,error_message text,updated_at timestamptz);
 create table public.credit_transactions(user_id uuid,amount integer,credit_type text,reason text,related_task_id uuid);
 create table public.stripe_payment_ledger(id bigint generated always as identity primary key,user_id uuid,grant_status text,charge_id text,payment_intent_id text,purchase_type text);
 create table public.payment_risk_events(user_id uuid,status text,charge_id text,payment_intent_id text);
 create unique index credit_transactions_generation_refund_unique on public.credit_transactions (related_task_id,reason,credit_type) where reason='generation_refund' and related_task_id is not null;`);
 await db.exec("alter table public.generation_tasks alter column id set default gen_random_uuid(); alter table public.generation_tasks add column prompt text,add column duration_seconds integer,add column aspect_ratio text,add column finished_at timestamptz;");
 await db.exec(fs.readFileSync('existing-fixtures.sql','utf8'));
 await db.exec(fs.readFileSync('existing-reserve.sql','utf8'));
 await db.exec(fs.readFileSync('../../supabase/migrations/20261219234500_seedance26_paid_only_generation.sql','utf8'));
 await db.exec(fs.readFileSync('../../supabase/migrations/20261226080000_seedance26_request_recovery.sql','utf8'));
 await db.exec(fs.readFileSync('../../docs/sql/happywan-paid-recovery-draft.sql','utf8'));
});
after(async()=>db.close());
const one=async(sql,params=[])=>(await db.query(sql,params)).rows[0];
async function fixture({sub=0,purchase=0,free=500,subDays=1,purchaseDays=1,plan='standard',resolution='720p',status='active',hold=false,mode='text_to_video',model='bytedance/seedance-2.6',provider='openrouter'}={}){
 const user=randomUUID(),task=randomUUID();
 await db.query('insert into public.profiles values($1,$2,$3)',[user,plan,status]);
 await db.query("insert into public.credit_balances values ($1,$2,$3,$4,now()+($5 * interval '1 day'),now()+($6 * interval '1 day'),now())",[user,free,sub,purchase,subDays,purchaseDays]);
 await db.query("insert into public.generation_tasks(id,user_id,model,mode,resolution,status,api_task_id,api_provider,credit_cost) values($1,$2,$3,$4,$5,'queued',null,$6,180)",[task,user,model,mode,resolution,provider]);
 if(purchase>0) await db.query("insert into public.stripe_payment_ledger(user_id,grant_status,purchase_type) values($1,$2,'credit_pack')",[user,hold?'held':'granted']);
 return {user,task};
}
const debit=async(f,c=180,u=f.user)=>(await one('select public.deduct_seedance26_paid_generation_credits_atomic($1,$2,$3) as result',[f.task,u,c])).result;
const balance=async(f)=>(await one('select free_credits,subscription_credits,purchased_credits from public.credit_balances where user_id=$1',[f.user]));
const rows=async(f)=>(await db.query('select credit_type,amount from public.credit_transactions where related_task_id=$1 order by credit_type',[f.task])).rows;
const ep='bytedance/seedance-2.6/text-to-video',input='a'.repeat(64),quote='b'.repeat(64);
const token=()=>require('node:crypto').randomBytes(32).toString('hex');
const claim=async(f,{u=f.user,e=ep,i=input,q=quote,h=f.hash??(f.hash=token()),c=180}={})=>(await one('select public.seedance26_claim_submit($1,$2,$3,$4,$5,$6,$7) r',[f.task,u,e,i,q,h,c])).r;
const link=async(f,id='pred-'+randomUUID(),{e=ep,i=input,h=f.hash}={})=>(await one('select public.seedance26_link_submit($1,$2,$3,$4,$5) r',[f.task,e,i,h,id])).r;
const refund=async(f,reject=false)=>(await one('select public.seedance26_refund_unlinked($1,$2) r',[f.task,reject])).r;
const attempt=async(f)=>await one('select * from seedance26_recovery.attempts where task_id=$1',[f.task]);
const task=async(f)=>await one('select status,api_task_id,api_provider,polling_url from public.generation_tasks where id=$1',[f.task]);
const age=async(f,hours=3)=>db.query("update seedance26_recovery.attempts set claimed_at=clock_timestamp()-($2 * interval '1 hour') where task_id=$1",[f.task,hours]);
async function paid(){const f=await fixture({sub:90,purchase:260,free:123});f.before=await balance(f);assert.equal((await debit(f)).code,'deducted');return f}
test('no paid debit, wrong owner, wrong endpoint and legacy models cannot claim',async()=>{
 const f=await fixture({sub:200});assert.equal((await claim(f)).code,'paid_debit_not_proven');
 const g=await paid();assert.equal((await claim(g,{u:randomUUID()})).code,'task_mismatch');
 assert.equal((await claim(g,{e:'bytedance/seedance-2.6/image-to-video'})).code,'claim_mismatch');
 const l=await fixture({sub:200,model:'legacy'});assert.equal((await claim(l)).code,'task_mismatch');
 assert.equal(await attempt(g),undefined);assert.equal((await task(g)).api_provider,'openrouter');
});
test('one committed claim; lost response does not authorize another POST',async()=>{
 const f=await paid();assert.equal((await claim(f)).code,'claimed');assert.equal((await claim(f)).code,'already_claimed');
 assert.equal((await claim(f,{h:token()})).code,'already_claimed');assert.equal((await task(f)).api_provider,'wavespeed');
 assert.deepEqual(await balance(f),{free_credits:123,subscription_credits:0,purchased_credits:170});
});
test('wrong hash/endpoint cannot link; exact proven link and duplicate are idempotent',async()=>{
 const f=await paid(); await claim(f);const id='pred-'+randomUUID();
 for(const opts of [{i:'c'.repeat(64)},{h:token()},{e:'wrong'}]) assert.equal((await link(f,id,opts)).code,'evidence_mismatch');
 assert.equal((await link(f,id)).code,'linked');assert.equal((await link(f,id)).code,'linked');
 assert.equal((await link(f,'different')).code,'prediction_conflict');
 assert.equal((await task(f)).api_task_id,id);assert.equal((await task(f)).status,'processing');
 assert.equal((await task(f)).polling_url,'https://api.wavespeed.ai/api/v3/predictions/'+id+'/result');
 await age(f);assert.equal((await refund(f)).code,'already_linked');
});
test('provider ID never associates two 2.6 attempts',async()=>{
 const f=await paid(),g=await paid();await claim(f);await claim(g);
 const id='pred-'+randomUUID();assert.equal((await link(f,id)).code,'linked');assert.equal((await link(g,id)).code,'prediction_conflict');
 assert.equal((await task(g)).api_task_id,null);assert.equal((await attempt(g)).prediction_id,null);
});
test('unlinked claim waits, then exact once-only paid refund; late proven ID is audit only',async()=>{
 const f=await paid();await claim(f);assert.equal((await refund(f)).code,'not_due');
 await age(f);assert.equal((await refund(f)).supplier_state,'unknown');assert.equal((await refund(f)).code,'already_refunded');
 assert.deepEqual(await balance(f),f.before);assert.equal((await task(f)).status,'failed');
 const id='pred-'+randomUUID();assert.equal((await link(f,id)).code,'audit_only');assert.equal((await attempt(f)).prediction_id,id);
 assert.equal((await task(f)).api_task_id,null);assert.equal((await task(f)).status,'failed');
 assert.deepEqual(await balance(f),f.before);
 const rs=(await db.query("select credit_type,amount from public.credit_transactions where related_task_id=$1 and reason='generation_refund' order by credit_type",[f.task])).rows;
 assert.deepEqual(rs,[{credit_type:'purchased',amount:90},{credit_type:'subscription',amount:90}]);
});
test('definitive rejection refunds immediately but cannot override accepted tracking',async()=>{
 const f=await paid();await claim(f);assert.equal((await refund(f,true)).supplier_state,'rejected');assert.deepEqual(await balance(f),f.before);
 const g=await paid();await claim(g);await link(g);assert.equal((await refund(g,true)).code,'already_linked');
});
test('even a legacy terminal update or refund cannot be resurrected by linking',async()=>{
 const f=await paid();await claim(f);await db.query("select public.refund_generation_task_atomic($1,'legacy synthetic refund')",[f.task]);
 assert.equal((await link(f)).code,'audit_only');assert.deepEqual(await balance(f),f.before);assert.equal((await task(f)).status,'failed');
});
test('due selector is bounded, stable order, excludes recent, linked, refunded',async()=>{
 const f=await paid(),g=await paid(),h=await paid();for(const x of [f,g,h])await claim(x);
 await age(f,10);await age(g,9);await age(h,8);await link(h);
 const selected=(await db.query('select * from public.seedance26_due_unlinked(2)')).rows.map(x=>x.task_id);
 assert.deepEqual(selected,[f.task,g.task]);await refund(f);
 const next=(await db.query('select * from public.seedance26_due_unlinked(1)')).rows.map(x=>x.task_id);
 assert.deepEqual(next,[]); // leased item rotates out until retry_after
 await db.query("update seedance26_recovery.attempts set reconcile_after=clock_timestamp()-interval '1 second' where task_id=$1",[g.task]);
 assert.deepEqual((await db.query('select * from public.seedance26_due_unlinked(1)')).rows.map(x=>x.task_id),[g.task]);
});
test('private schema/table and functions not reachable from client roles',async()=>{
 for(const fn of ['seedance26_claim_submit(uuid,uuid,text,text,text,text,integer)','seedance26_link_submit(uuid,text,text,text,text)','seedance26_refund_unlinked(uuid,boolean)','seedance26_due_unlinked(integer)','seedance26_due_preclaim(integer)','seedance26_refund_preclaim(uuid)']){
 const p=await one("select has_function_privilege('anon',$1,'execute') a,has_function_privilege('authenticated',$1,'execute') b,has_function_privilege('service_role',$1,'execute') c",['public.'+fn]);assert.deepEqual(p,{a:false,b:false,c:true});
 }
 const p=await one("select has_schema_privilege('anon','seedance26_recovery','usage') a,has_schema_privilege('authenticated','seedance26_recovery','usage') b,has_table_privilege('service_role','seedance26_recovery.attempts','select') c");
 assert.deepEqual(p,{a:false,b:false,c:false});
});
test('failure in refund rolls back attempt state; later retry remains possible',async()=>{
 const f=await paid();await claim(f);await age(f);
 const b=await one('select * from public.credit_balances where user_id=$1',[f.user]);await db.query('delete from public.credit_balances where user_id=$1',[f.user]);
 await assert.rejects(refund(f),/balance_not_found/);
 assert.equal((await attempt(f)).customer_refunded_at,null);assert.equal((await task(f)).status,'queued');
 await db.query('insert into public.credit_balances values($1,$2,$3,$4,$5,$6,$7)',[b.user_id,b.free_credits,b.subscription_credits,b.purchased_credits,b.subscription_expires_at,b.purchased_expires_at,b.updated_at]);
 assert.equal((await refund(f)).code,'refunded');assert.deepEqual(await balance(f),f.before);
});
test('late verified acceptance after explicit rejection invalidates supplier-rejected assumption, does not charge',async()=>{
 const f=await paid();await claim(f);await refund(f,true);assert.equal((await attempt(f)).supplier_state,'rejected');
 assert.equal((await link(f)).code,'audit_only');assert.equal((await attempt(f)).supplier_state,'unknown');
 assert.equal((await task(f)).status,'failed');assert.deepEqual(await balance(f),f.before);
});
const preclaim=async f=>(await one('select public.seedance26_refund_preclaim($1) r',[f.task])).r;
const oldTask=async(f,h=3)=>db.query("update public.generation_tasks set created_at=clock_timestamp()-($2 * interval '1 hour') where id=$1",[f.task,h]);
test('stale preclaim is refunded exactly once; no-charge abandoned row safely closes',async()=>{
 const f=await paid();assert.equal((await preclaim(f)).code,'not_due');await oldTask(f);
 assert.equal((await preclaim(f)).supplier_state,'not_started');assert.deepEqual(await balance(f),f.before);
 assert.equal((await preclaim(f)).code,'already_terminal');assert.equal((await claim(f)).code,'claim_mismatch');assert.deepEqual(await balance(f),f.before);
 const g=await fixture({sub:200});await oldTask(g);assert.equal((await preclaim(g)).code,'no_charge_found');assert.equal((await task(g)).status,'failed');assert.deepEqual(await rows(g),[]);
});
test('preclaim cleanup after a claim, even if stale snapshot, cannot refund accepted or unknown submission',async()=>{
 const f=await paid();assert.equal((await claim(f)).code,'claimed');await oldTask(f);
 assert.equal((await preclaim(f)).code,'already_claimed');assert.equal((await task(f)).status,'queued');
 await link(f);assert.equal((await preclaim(f)).code,'already_claimed');
 assert.equal((await task(f)).status,'processing');
});
test('preclaim selector excludes other models and claimed/recent rows; failing leased item rotates out',async()=>{
 const f=await paid(),g=await paid(),h=await paid(),j=await fixture({sub:250,model:'legacy'});await claim(h);
 await oldTask(f,10);await oldTask(g,9);await oldTask(h,11);await oldTask(j,12);
 const sel=async()=>(await db.query('select * from public.seedance26_due_preclaim(1)')).rows.map(x=>x.task_id);
 assert.deepEqual(await sel(),[f.task]); // leave failed attempt unprocessed to simulate crash
 assert.deepEqual(await sel(),[g.task]);assert.deepEqual(await sel(),[]);
 await db.query("update seedance26_recovery.preclaim_leases set retry_after=clock_timestamp()-interval '1 second' where task_id=$1",[f.task]);
 assert.deepEqual(await sel(),[f.task]);
 assert.equal((await preclaim(f)).code,'refunded');assert.deepEqual(await balance(f),f.before);
 assert.equal((await task(j)).status,'queued');
});
test('paid stale but not yet claimed cannot POST even before cron refund',async()=>{
 const f=await paid();await oldTask(f);
 assert.equal((await claim(f)).code,'claim_mismatch');assert.equal(await attempt(f),undefined);
 assert.equal((await preclaim(f)).code,'refunded');assert.deepEqual(await balance(f),f.before);
});
test('lease table stays private; task deletion does not leave preclaim lease',async()=>{
 const p=await one("select has_table_privilege('anon','seedance26_recovery.preclaim_leases','select') a,has_table_privilege('authenticated','seedance26_recovery.preclaim_leases','select') b,has_table_privilege('service_role','seedance26_recovery.preclaim_leases','select') c");assert.deepEqual(p,{a:false,b:false,c:false});
 const f=await fixture({sub:200});await oldTask(f,15);await db.query('select * from public.seedance26_due_preclaim(1)');
 await db.query('delete from public.generation_tasks where id=$1',[f.task]);assert.equal(await one('select * from seedance26_recovery.preclaim_leases where task_id=$1',[f.task]),undefined);
});

// Run actual callback entry point, exact SQL lookup/link, and raw signature checks
// with injected in-memory DB and mock provider GET. No real provider network.
const {Readable}=require('node:stream');
const crypto=require('node:crypto');
const Module=require('node:module'),load=Module._load;
let createHandler;
try{
 Module._load=function(name,...args){if(name==='@supabase/supabase-js')return {createClient(){throw Error('real DB forbidden')}};return load.call(this,name,...args)};
 ({createHandler}=require('../../api/seedance26-wavespeed-callback'));
}finally{Module._load=load}
const helper=require('../../api/_lib/seedance26-submit-recovery');
const whSecret='whsec_'+Buffer.alloc(32,17).toString('base64');
const payload={prompt:'日本語のセリフ\n「こんにちは」',duration:5,resolution:'720p'};
const whHash=helper.hashInput(payload);
const makeToken=()=>crypto.randomBytes(32).toString('hex');
const tokHash=x=>crypto.createHash('sha256').update(x).digest('hex');
const rpcCalls=[];
const dbAdapter={rpc(name,args){
 rpcCalls.push(name);
 return {async abortSignal(signal) {
   if(signal.aborted)throw Error('timeout');
   try{
     const names=Object.keys(args);
     const sql='select public.'+name+'('+names.map((key,i)=>key+'=> $'+(i+1)).join(',')+') as r';
     return {data:(await one(sql,Object.values(args))).r,error:null};
   }catch(error){return {data:null,error};}
 }};
}};
function signed(event,{secret=whSecret,ts=Math.floor(Date.now()/1000),raw}={}){
 raw=raw||Buffer.from(JSON.stringify(event));
 const digest=crypto.createHmac('sha256',Buffer.from(secret.slice(6),'base64')).update(event.id+'.'+ts+'.').update(raw).digest('base64');
 return {raw,headers:{'webhook-id':event.id,'webhook-timestamp':String(ts),'webhook-signature':'v1,'+digest}};
}
async function call(f,t,event,opts={}){
 const sig=signed(event,opts.sign||{}), req=Readable.from(opts.raw? [opts.raw]:[sig.raw]);
 Object.assign(req,{method:opts.method||'POST',url:opts.url||'/api/seedance26-wavespeed-callback?task_id='+f.task+'&attempt_token='+t,headers:opts.headers||sig.headers});
 let status; const res={status(n){status=n;return this},end(){},setHeader(){}};
 const requests=[];
 const authoritative=opts.authoritative||{code:200,data:{id:event.id,model:event.model,input:event.input,urls:{get:'https://api.wavespeed.ai/api/v3/predictions/'+event.id+'/result'}}};
 const handler=createHandler({env:{...(opts.dynamic?{SEEDANCE26_WEBHOOK_SECRET_SOURCE:'provider'}:{SEEDANCE26_WEBHOOK_SECRET:whSecret}),WAVESPEED_API_KEY:'test-only',SEEDANCE26_RECOVERY_ENABLED:'false'},client:()=>dbAdapter,
 ...(opts.dynamic?{resolveSecret:opts.resolveSecret||(()=>Promise.resolve(whSecret))}:{}),
 fetchImpl:async(url,init)=>{requests.push({url,method:init.method,redirect:init.redirect});if(opts.networkFailure)throw Error('timeout');return {ok:!opts.providerFailure,text:async()=>JSON.stringify(authoritative)}}});
 await handler(req,res); return {status,requests};
}
async function webhookFixture(){
 const f=await paid(), t=makeToken(); await claim(f,{i:whHash,h:tokHash(t)});
 return {f,t,event:{id:'pred-'+randomUUID(),model:ep,input:payload,status:'completed'}};
}
test('callback lookup is service-role only and exact hash/task scoped',async()=>{
 const {f,t}=await webhookFixture();
 const get=(task,hash)=>one('select public.seedance26_callback_attempt($1,$2) as r',[task,hash]);
 assert.equal((await get(f.task,tokHash(t))).r.endpoint,ep);
 assert.equal((await get(f.task,tokHash(makeToken()))).r,null);
 assert.equal((await get(randomUUID(),tokHash(t))).r,null);
 for(const role of ['anon','authenticated','public']) {
   if(role==='public')continue;
   assert.equal((await one("select has_function_privilege($1,'public.seedance26_callback_attempt(uuid,text)','EXECUTE') as ok",[role])).ok,false);
 }
 assert.equal((await one("select has_function_privilege('service_role','public.seedance26_callback_attempt(uuid,text)','EXECUTE') as ok")).ok,true);
});
test('signed callback with exact independent GET links once, duplicate stays linked, no debit/refund',async()=>{
 const {f,t,event}=await webhookFixture();
 const before=await balance(f), a=await call(f,t,event), b=await call(f,t,event);
 assert.equal(a.status,204);assert.equal(b.status,204);
 assert.deepEqual(a.requests,[{url:'https://api.wavespeed.ai/api/v3/predictions/'+event.id+'/result',method:'GET',redirect:'error'}]);
 assert.equal((await task(f)).api_task_id,event.id);
 assert.deepEqual(await balance(f),before);assert.equal((await rows(f)).length,2);
});
test('forged body, stale signature, missing token, duplicate query, wrong method do not access DB or provider',async()=>{
 const {f,t,event}=await webhookFixture(), count=rpcCalls.length;
 const cases=[
  {raw:Buffer.from(JSON.stringify({...event,input:{...payload,prompt:'different'}}))},
  {sign:{ts:Math.floor(Date.now()/1000)-301}},
  {sign:{secret:'whsec_'+Buffer.alloc(32,9).toString('base64')}},
  {url:'/api/seedance26-wavespeed-callback?task_id='+f.task},
  {url:'/api/seedance26-wavespeed-callback?task_id='+f.task+'&attempt_token='+t+'&attempt_token='+t},
  {method:'GET'}
 ];
 for(const opts of cases){const r=await call(f,t,event,opts);assert.ok([400,405].includes(r.status));assert.equal(r.requests.length,0);}
 assert.equal(rpcCalls.length,count);assert.equal((await task(f)).api_task_id,null);
});
test('wrong hash or different signed model cannot trigger GET',async()=>{
 const {f,t,event}=await webhookFixture();
 const bad=await call(f,makeToken(),event);
 assert.equal(bad.status,404);assert.equal(bad.requests.length,0);
 const wrong=await call(f,t,{...event,model:'something-else'});
 assert.equal(wrong.status,409);assert.equal(wrong.requests.length,0);
});
test('signed callback plus mismatching independent input or id cannot link; URL cannot steer GET',async()=>{
 const {f,t,event}=await webhookFixture();
 for(const authority of [
 {code:200,data:{id:event.id,model:ep,input:{...payload,prompt:'new'}}},
 {code:200,data:{id:'different',model:ep,input:payload}},
 {code:200,data:{id:event.id,model:ep,input:payload,urls:{get:'https://evil.invalid'}}}
 ]){const r=await call(f,t,{...event,urls:{get:'https://evil.invalid'}},{authoritative:authority});assert.equal(r.status,409);assert.equal(r.requests[0].url,'https://api.wavespeed.ai/api/v3/predictions/'+event.id+'/result');}
 assert.equal((await task(f)).api_task_id,null);
});
test('provider timeout or unsuccessful GET is retriable without duplicate POST/charge',async()=>{
 const {f,t,event}=await webhookFixture(), before=await balance(f);
 for(const opts of [{networkFailure:true},{providerFailure:true}]){
  const r=await call(f,t,event,opts);assert.equal(r.status,503);assert.equal(r.requests[0].method,'GET');
 }
 assert.equal((await task(f)).api_task_id,null);assert.deepEqual(await balance(f),before);
 assert.equal((await call(f,t,event)).status,204);
});
test('late verified callback after refund only records audit evidence; no resurrection',async()=>{
 const {f,t,event}=await webhookFixture();await age(f);
 assert.equal((await refund(f)).code,'refunded');
 const result=await call(f,t,event);
 assert.equal(result.status,204);assert.equal((await task(f)).status,'failed');
 assert.equal((await task(f)).api_task_id,null);assert.equal((await attempt(f)).prediction_id,event.id);
 assert.deepEqual(await balance(f),f.before);
});
const reserve=(u,r)=>one('select public.seedance26_reserve_request($1,$2,$3,$4,$5,$6,$7,$8) r',[u,r,'text_to_video','猫が歩く','720p',5,'9:16',180]).then(x=>x.r);
const state=(u,r,t=null)=>one('select public.seedance26_request_state($1,$2,$3) r',[u,r,t]).then(x=>x.r);
const close=(u,r)=>one('select public.seedance26_close_unmapped_request($1,$2) r',[u,r]).then(x=>x.r);
async function account(){const u=randomUUID();await db.query("insert into public.profiles values($1,'standard','active')",[u]);return u;}
test('original reserve is reused; reservation is discoverable exactly once and owner scoped',async()=>{
 const u=await account(),other=await account(),r=randomUUID();
 assert.deepEqual(await state(u,r),{state:'unknown'});
 const reserved=await reserve(u,r);assert.ok(reserved.task_id);
 assert.deepEqual(await state(u,r),{state:'pending',taskId:reserved.task_id});
 assert.deepEqual(await state(other,r),{state:'unknown'});
 assert.deepEqual(await state(other,null,reserved.task_id),{state:'unknown'});
 const dup=await reserve(u,r);assert.equal(dup.rejection_reason,'request_replayed');assert.equal(dup.task_id,reserved.task_id);
 const otherRequest=await reserve(u,randomUUID());assert.equal(otherRequest.rejection_reason,'active_generation');
 assert.equal((await one('select count(*)::int n from public.generation_tasks where user_id=$1',[u])).n,1);
 assert.equal((await one('select count(*)::int n from public.credit_transactions where user_id=$1',[u])).n,0);
});
test('close wins before reservation, same request cannot submit; separate request works',async()=>{
 const u=await account(),r=randomUUID();
 assert.deepEqual(await close(u,r),{state:'closed'});assert.deepEqual(await close(u,r),{state:'closed'});
 assert.equal((await reserve(u,r)).rejection_reason,'request_closed');
 assert.equal((await one('select count(*)::int n from public.generation_tasks where user_id=$1',[u])).n,0);
 assert.ok((await reserve(u,randomUUID())).task_id);
});
test('reserve wins before close; close does not cancel or release task',async()=>{
 const u=await account(),r=randomUUID(),t=(await reserve(u,r)).task_id;
 assert.deepEqual(await close(u,r),{state:'pending',taskId:t});
 assert.equal((await task({task:t})).status,'queued');
});
test('existing cooldown survives wrapper and request cannot replay after terminal',async()=>{
 const u=await account(),r=randomUUID(),t=(await reserve(u,r)).task_id;
 await db.query("update generation_tasks set status='failed',finished_at=now() where id=$1",[t]);
 assert.deepEqual(await state(u,r),{state:'failed',taskId:t,refunded:false,noCharge:true});
 assert.equal((await reserve(u,r)).rejection_reason,'request_replayed');
 assert.equal((await reserve(u,randomUUID())).rejection_reason,'cooldown_active');
});
test('linked task status exposes exact identifier, false tracking remains pending',async()=>{
 const u=await account(),r=randomUUID(),t=(await reserve(u,r)).task_id, id='pred-'+randomUUID();
 await db.query("update generation_tasks set api_provider='wavespeed',api_task_id=$2,polling_url='https://evil.invalid' where id=$1",[t,id]);
 assert.deepEqual(await state(u,r),{state:'pending',taskId:t});
 await db.query("update generation_tasks set polling_url=$2,status='processing' where id=$1",[t,'https://api.wavespeed.ai/api/v3/predictions/'+id+'/result']);
 assert.deepEqual(await state(u,r),{state:'linked',taskId:t,jobId:id});
 await db.query("update generation_tasks set status='completed' where id=$1",[t]);
 assert.deepEqual(await state(u,null,t),{state:'linked',taskId:t,jobId:id});
});
test('failed task exact once-only refund based on ledger; unconfirmed amount not called refunded',async()=>{
 const f=await paid();const id=f.task;
 await db.query("update generation_tasks set status='failed' where id=$1",[id]);
 assert.deepEqual(await state(f.user,null,id),{state:'failed',taskId:id,refunded:false,noCharge:false});
 await db.query("insert into credit_transactions(user_id,amount,credit_type,reason,related_task_id) values($1,90,'subscription','generation_refund',$2),($1,90,'purchased','generation_refund',$2)",[f.user,id]);
 assert.deepEqual(await state(f.user,null,id),{state:'failed',taskId:id,refunded:true,noCharge:false});
});
test('request table private and all three functions service-only',async()=>{
 for(const fn of ['seedance26_reserve_request(uuid,uuid,text,text,text,integer,text,integer,text)','seedance26_request_state(uuid,uuid,uuid)','seedance26_close_unmapped_request(uuid,uuid)']){
   for(const role of ['anon','authenticated'])assert.equal((await one("select has_function_privilege($1,$2,'EXECUTE') ok",[role,'public.'+fn])).ok,false);
   assert.equal((await one("select has_function_privilege('service_role',$1,'EXECUTE') ok",['public.'+fn])).ok,true);
 }
 assert.equal((await one("select has_table_privilege('authenticated','seedance26_recovery.requests','SELECT') ok")).ok,false);
});
const reqHandler=require('../../api/seedance26-request-state').createHandler;
async function endpoint(user,method,query,body){
 const handler=reqHandler({authenticate:async()=>user?{ok:true,user:{id:user},supabase:{rpc:async(n,a)=>({
   data:(await one('select public.'+n+'('+Object.keys(a).map((key,i)=>key+'=> $'+(i+1)).join(',')+') r',Object.values(a))).r,error:null
 })}}:{ok:false,status:401,body:{error:'Unauthorized'}}});
 let result,status;
 const res={status(n){status=n;return this},json(d){result=d},setHeader(){}};
 await handler({method,query,body},res);
 return {status,result};
}
test('actual authenticated request-state route: own request only, no ambiguous or unapproved action',async()=>{
 const u=await account(),other=await account(),r=randomUUID(),t=(await reserve(u,r)).task_id;
 assert.equal((await endpoint(null,'GET',{request_id:r})).status,401);
 assert.equal((await endpoint(u,'GET',{request_id:r,task_id:t})).status,400);
 assert.equal((await endpoint(u,'GET',{request_id:'x'})).status,400);
 assert.deepEqual((await endpoint(other,'GET',{request_id:r})).result,{ok:true,state:'unknown'});
 assert.deepEqual((await endpoint(u,'GET',{request_id:r})).result,{ok:true,state:'pending',taskId:t});
 assert.equal((await endpoint(u,'POST',null,{action:'cancel',request_id:r})).status,400);
 assert.deepEqual((await endpoint(u,'POST',null,{action:'close_if_unmapped',request_id:r})).result,{ok:true,state:'pending',taskId:t});
});
test('deleted reserved task is retired, never misreported as no charge and never replayed',async()=>{
 const u=await account(),r=randomUUID(),t=(await reserve(u,r)).task_id;
 await db.query('delete from generation_tasks where id=$1',[t]);
 assert.deepEqual(await state(u,r),{state:'retired'});
 assert.deepEqual(await close(u,r),{state:'retired'});
 assert.equal((await reserve(u,r)).rejection_reason,'request_replayed');
});

test('Flash paid-only 480p, exact endpoint and refund; normal 480 and Flash 4K reject',async()=>{
 const model='bytedance/seedance-2.6-flash',e=model+'/text-to-video';
 const f=await fixture({model,resolution:'480p',plan:'free',purchase:200,free:500});const orig=await balance(f);
 assert.equal((await debit(f)).code,'deducted');assert.equal((await balance(f)).free_credits,500);
 assert.equal((await claim(f,{e:ep})).code,'claim_mismatch');
 assert.equal((await claim(f,{e})).code,'claimed');
 assert.equal((await refund(f,true)).code,'refunded');assert.deepEqual(await balance(f),orig);
 assert.equal((await debit(await fixture({model,resolution:'4k',sub:200}))).code,'task_not_chargeable');
 assert.equal((await debit(await fixture({resolution:'480p',sub:200}))).code,'task_not_chargeable');
});
test('Flash reserve wrapper writes actual model, not standard',async()=>{
 const f=await fixture({purchase:200});
 await db.query('delete from public.generation_tasks where id=$1',[f.task]);
 const r=(await one('select public.seedance26_reserve_request($1,$2,$3,$4,$5,$6,$7,$8,$9) r',[f.user,randomUUID(),'text_to_video','猫','480p',5,'9:16',45,'bytedance/seedance-2.6-flash'])).r;
 assert.ok(r.task_id);
 assert.equal((await one('select model from public.generation_tasks where id=$1',[r.task_id])).model,'bytedance/seedance-2.6-flash');
});

if(usePostgres) test('independent PostgreSQL sessions serialize duplicate debit, claim and refund',async()=>{
 const f=await fixture({sub:90,purchase:260,free:123});const before=await balance(f);
 const Client=require('pg').Client,other=new Client(localConnection);await other.connect();
 const r=async(client,sql,params)=>(await client.query(sql,params)).rows[0].r;
 try {
  const debitSQL='select public.deduct_seedance26_paid_generation_credits_atomic($1,$2,$3) r';
  let results=await Promise.all([r(sqlClient,debitSQL,[f.task,f.user,180]),r(other,debitSQL,[f.task,f.user,180])]);
  assert.deepEqual(results.map(x=>x.code).sort(),['already_deducted','deducted']);
  assert.deepEqual(await balance(f),{free_credits:123,subscription_credits:0,purchased_credits:170});
  assert.equal((await rows(f)).length,2);
  const hash=token(),claimSQL='select public.seedance26_claim_submit($1,$2,$3,$4,$5,$6,$7) r';
  const params=[f.task,f.user,ep,input,quote,hash,180];
  results=await Promise.all([r(sqlClient,claimSQL,params),r(other,claimSQL,params)]);
  assert.deepEqual(results.map(x=>x.code).sort(),['already_claimed','claimed']);
  await age(f);
  const refundSQL='select public.seedance26_refund_unlinked($1,$2) r';
  results=await Promise.all([r(sqlClient,refundSQL,[f.task,false]),r(other,refundSQL,[f.task,false])]);
  assert.deepEqual(results.map(x=>x.code).sort(),['already_refunded','refunded']);
  assert.deepEqual(await balance(f),before);
  assert.equal((await rows(f)).length,4);
 }finally{await other.end();}
});

test('provider-secret callback: no secret fetch for wrong attempt; signed exact callback remains idempotent',async()=>{
 const {f,t,event}=await webhookFixture();let secrets=0;
 const opts={dynamic:true,resolveSecret:async()=>{secrets++;return whSecret}};
 assert.equal((await call(f,makeToken(),event,opts)).status,404);assert.equal(secrets,0);
 assert.equal((await call(f,t,event,{...opts,sign:{ts:1}})).status,400);assert.equal(secrets,0);
 assert.equal((await call(f,t,event,{...opts,resolveSecret:async()=>null})).status,503);
 assert.equal((await call(f,t,event,{...opts,raw:Buffer.from('{}')})).status,400);
 assert.equal((await task(f)).api_task_id,null);
 assert.equal((await call(f,t,event,opts)).status,204);assert.equal((await call(f,t,event,opts)).status,204);
 assert.equal((await task(f)).api_task_id,event.id);
});
test('HappyWan subscriber debit uses paid pools, never free; claim/link/refund strict and replay-safe',async()=>{
 const model='alibaba/happywan',e=model+'/image-to-video';
 const f=await fixture({model,resolution:'1080p',mode:'image_to_video',sub:100,purchase:100,free:500});
 await db.query('update generation_tasks set duration_seconds=5 where id=$1',[f.task]);
 const before=await balance(f);
 assert.equal((await debit(f)).code,'deducted');assert.equal((await debit(f)).code,'already_deducted');
 assert.equal((await balance(f)).free_credits,500);
 assert.equal((await claim(f,{e:ep})).code,'claim_mismatch');assert.equal((await claim(f,{e})).code,'claimed');assert.equal((await claim(f,{e})).code,'already_claimed');
 assert.equal((await refund(f,true)).code,'refunded');assert.equal((await refund(f,true)).code,'already_refunded');assert.deepEqual(await balance(f),before);
 assert.equal((await link(f,'pred-'+randomUUID(),{e})).code,'audit_only');assert.equal((await task(f)).status,'failed');
});
test('HappyWan requires supported resolution and duration, subscription for 1080p, and no free-only debit',async()=>{
 for(const opts of [{resolution:'4k',sub:300},{resolution:'1080p',plan:'free',purchase:300},{resolution:'1080p',free:500},{resolution:'1080p',sub:300,subDays:-1,purchase:300}]){
  const f=await fixture({model:'alibaba/happywan',...opts});await db.query('update generation_tasks set duration_seconds=5 where id=$1',[f.task]);
  assert.equal((await debit(f)).ok,false);assert.equal((await rows(f)).length,0);
 }
 for(const duration of [1,46,null]){
  const f=await fixture({model:'alibaba/happywan',resolution:'1080p',sub:300});await db.query('update generation_tasks set duration_seconds=$2 where id=$1',[f.task,duration]);assert.equal((await debit(f)).code,'task_not_chargeable');
 }
});
test('HappyWan reserve stores correct model and resolution, denies invalid modes, checks owner request',async()=>{
 const u=await account(),r=randomUUID(),model='alibaba/happywan';
 const reserveMagi=(res='1080p',mode='reference_to_video',dur=5)=>
  one('select public.seedance26_reserve_request($1,$2,$3,$4,$5,$6,$7,$8,$9) r',[u,r,mode,'猫',res,dur,'9:16',55,model]).then(x=>x.r);
 assert.equal((await reserveMagi('4k')).rejection_reason,'invalid_model_options');
 assert.equal((await reserveMagi('1080p','video_edit')).rejection_reason,'invalid_model_options');
 const t=(await reserveMagi()).task_id;assert.ok(t);assert.equal((await one('select model from generation_tasks where id=$1',[t])).model,model);
 assert.deepEqual(await state(u,r),{state:'pending',taskId:t});assert.equal((await reserveMagi()).rejection_reason,'request_replayed');
 assert.deepEqual(await state(randomUUID(),r),{state:'unknown'});
});
test('HappyWan 480p and 720p permit verified purchase credits without subscription and no free debit',async()=>{
 for(const resolution of ['480p','720p']){
  const f=await fixture({model:'alibaba/happywan',resolution,plan:'free',purchase:300,free:999});
  await db.query('update generation_tasks set duration_seconds=45 where id=$1',[f.task]);
  assert.equal((await debit(f)).code,'deducted');
  assert.deepEqual(await balance(f),{free_credits:999,subscription_credits:0,purchased_credits:120});
 }
});
