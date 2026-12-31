'use strict';
const {PGlite}=require('@electric-sql/pglite'),assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
const db=new PGlite(),owner=randomUUID(),other=randomUUID();
const one=async(sql,args=[])=>(await db.query(sql,args)).rows[0];
const balance=async u=>(await one('select free_credits from public.credit_balances where user_id=$1',[u])).free_credits;
const debit=async(t,u,c)=>(await one('select public.deduct_owner_model_credits_atomic($1,$2,$3) r',[t,u,c])).r;
const hash='a'.repeat(64),quote='b'.repeat(64),callback='c'.repeat(64);
const claim=async(t,u,c,normal=false,endpoint='bytedance/seedance-2.6/text-to-video')=>(await one('select public.'+(normal?'seedance26_claim_submit':'seedance26_claim_owner_submit')+'($1,$2,$3,$4,$5,$6,$7) r',[t,u,endpoint,hash,quote,require('node:crypto').createHash('sha256').update(t).digest('hex'),c])).r;
async function task(u,model,mode,c,res='720p',secs=5,marked=true){
 const id=randomUUID();
 await db.query('insert into public.generation_tasks(id,user_id,model,mode,resolution,status,api_provider,credit_cost,settings,duration_seconds) values($1,$2,$3,$4,$5,\'queued\',\'openrouter\',$6,$7,$8)',[id,u,model,mode,res,c,{owner_model_credit_access:marked,free_credit_access:true,purchase_access_required:false},secs]);
 return id;
}
(async()=>{
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create table public.profiles(id uuid primary key,plan text,account_status text,email text,role text);
 create table public.credit_balances(user_id uuid primary key,free_credits integer not null,subscription_credits integer not null,purchased_credits integer not null,subscription_expires_at timestamptz,purchased_expires_at timestamptz,updated_at timestamptz);
 create table public.generation_tasks(id uuid primary key default gen_random_uuid(),user_id uuid,model text,mode text,resolution text,status text,api_task_id text,polling_url text,api_provider text,created_at timestamptz default now(),credit_cost integer,error_message text,updated_at timestamptz,prompt text,duration_seconds integer,aspect_ratio text,finished_at timestamptz,settings jsonb);
 create table public.credit_transactions(user_id uuid,amount integer,credit_type text,reason text,related_task_id uuid);
 create unique index credit_transactions_generation_refund_unique on public.credit_transactions(related_task_id,reason,credit_type) where reason='generation_refund' and related_task_id is not null;
 create table public.stripe_payment_ledger(id bigint generated always as identity primary key,user_id uuid,grant_status text,charge_id text,payment_intent_id text,purchase_type text);
 create table public.payment_risk_events(user_id uuid,status text,charge_id text,payment_intent_id text);
 grant select,insert,update,delete on all tables in schema public to service_role;`);
 for(const f of ['tests/seedance26-integration/existing-fixtures.sql','tests/seedance26-integration/existing-reserve.sql','docs/sql/free-credit-access-atomic.sql','supabase/migrations/20261219234500_seedance26_paid_only_generation.sql','supabase/migrations/20261226080000_seedance26_request_recovery.sql','docs/sql/owner-model-credit-draft.sql','docs/sql/happywan-paid-recovery-draft.sql','docs/sql/happywan-owner-credit-draft.sql'])await db.exec(fs.readFileSync(f,'utf8'));
 await db.query("insert into public.profiles values($1,'premium','active','hinaran53@gmail.com','admin'),($2,'premium','active','other@example.invalid','admin')",[owner,other]);
 for(const u of [owner,other])await db.query("insert into public.credit_balances values($1,3628,0,0,'2099-12-31',null,now())",[u]);
 const kling=await task(owner,'kwaivgi/kling-v4.5-preview','reference_to_video',225,'480p',15);
 assert.equal((await debit(kling,owner,225)).ok,false);assert.equal(await balance(owner),3628);
 await db.query("insert into public.owner_model_credit_control values('owner_model_credit',$1,true,now())",[owner]);
 const outside=await task(other,'kwaivgi/kling-v4.5-preview','reference_to_video',225,'480p',15);
 assert.equal((await debit(outside,other,225)).ok,false);
 assert.equal(await balance(other),3628);
 const unmarked=await task(owner,'kwaivgi/kling-v4.5-preview','reference_to_video',225,'480p',15,false);
 assert.equal((await debit(unmarked,owner,225)).ok,false);
 const wrong=await task(owner,'kwaivgi/kling-v4.5-preview','reference_to_video',224,'480p',15);
 assert.equal((await debit(wrong,owner,224)).ok,false);
 assert.equal((await debit(kling,owner,225)).from_free,225);assert.equal(await balance(owner),3403);
 assert.equal((await debit(kling,owner,225)).code,'already_deducted');assert.equal(await balance(owner),3403);
 assert.equal((await one('select public.refund_generation_task_atomic($1) r',[kling])).r.code,'refunded');
 assert.equal((await one('select public.refund_generation_task_atomic($1) r',[kling])).r.code,'already_refunded');
 assert.equal(await balance(owner),3628);
 const seed=await task(owner,'bytedance/seedance-2.6','text_to_video',180);
 assert.equal((await debit(seed,owner,180)).from_free,180);
 assert.equal((await claim(seed,owner,180,true)).code,'paid_debit_not_proven');
 assert.equal((await claim(seed,owner,180)).code,'claimed');assert.equal((await claim(seed,owner,180)).code,'already_claimed');
 assert.equal((await one('select public.seedance26_refund_unlinked($1,true) r',[seed])).r.code,'refunded');
 assert.equal(await balance(owner),3628);
 // HappyWan extends the same checked owner path, after both deployment drafts.
 const model='alibaba/happywan',endpoint=model+'/text-to-video';
 const happy=await task(owner,model,'text_to_video',55);
 assert.equal((await debit(happy,owner,55)).from_free,55);
 assert.equal((await debit(happy,owner,55)).code,'already_deducted');
 assert.equal((await claim(happy,owner,55,true,endpoint)).code,'paid_debit_not_proven');
 assert.equal((await claim(happy,owner,55,false,endpoint)).code,'claimed');
 assert.equal((await claim(happy,owner,55,false,endpoint)).code,'already_claimed');
 assert.equal((await one('select public.seedance26_refund_unlinked($1,true) r',[happy])).r.code,'refunded');
 assert.equal(await balance(owner),3628);
 for(const [u,mode,c,res,secs,marked] of [[other,'text_to_video',55,'720p',5,true],[owner,'video_edit',55,'720p',5,true],[owner,'text_to_video',50,'720p',5,true],[owner,'text_to_video',55,'720p',1,true],[owner,'text_to_video',55,'720p',46,true],[owner,'text_to_video',55,'4k',5,true],[owner,'text_to_video',55,'720p',5,false]]){
  const bad=await task(u,model,mode,c,res,secs,marked);
  assert.equal((await debit(bad,u,c)).ok,false);assert.equal((await claim(bad,u,c,false,endpoint)).ok,false);
 }
 await db.query("update public.credit_balances set subscription_expires_at='2000-01-01' where user_id=$1",[owner]);
 const high=await task(owner,model,'text_to_video',100,'1080p');
 assert.equal((await debit(high,owner,100)).ok,false);assert.equal((await claim(high,owner,100,false,endpoint)).ok,false);
 await db.query("update public.credit_balances set subscription_expires_at='2099-12-31' where user_id=$1",[owner]);
 assert.equal((await debit(high,owner,100)).from_free,100);
 assert.equal((await claim(high,owner,100,false,endpoint)).code,'claimed');
 assert.equal((await one('select public.seedance26_refund_unlinked($1,true) r',[high])).r.code,'refunded');
 assert.equal(await balance(owner),3628);
 // Change of owner authorization rejects before any new debit and claim.
 const revoked=await task(owner,'bytedance/seedance-2.6','text_to_video',180);
 await db.exec("update public.owner_model_credit_control set enabled=false");
 assert.equal((await debit(revoked,owner,180)).ok,false);
 assert.equal((await claim(revoked,owner,180)).ok,false);
 assert.equal(await balance(owner),3628);
 for(const role of ['anon','authenticated']){
  assert.equal((await one("select has_function_privilege($1,'public.deduct_owner_model_credits_atomic(uuid,uuid,integer)','EXECUTE') ok",[role])).ok,false);
  assert.equal((await one("select has_function_privilege($1,'public.seedance26_claim_owner_submit(uuid,uuid,text,text,text,text,integer)','EXECUTE') ok",[role])).ok,false);
  assert.equal((await one("select has_table_privilege($1,'public.owner_model_credit_control','SELECT,INSERT,UPDATE,DELETE') ok",[role])).ok,false);
 }
 console.log('HappyWan owner gate/price/resolution/refund and original owner-only database gate, 4.5 free debit/refund, 2.6 single claim/refund, public denial and disabled gate verified.');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exit(1)});
