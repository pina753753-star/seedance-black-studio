'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const usePostgres=process.env.PINA_LOCAL_POSTGRES_FIXTURE==='true';
let sqlClient;
const db=usePostgres?{query:(...args)=>sqlClient.query(...args),exec:sql=>sqlClient.query(sql),close:()=>sqlClient?.end()}:new(require('@electric-sql/pglite').PGlite)();
before(async()=>{
 if(usePostgres){
   if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REPOSITORY!=='pina753753-star/seedance-black-studio')throw Error('isolated runner only');
   sqlClient=new(require('pg').Client)({host:'127.0.0.1',port:5432,user:'postgres',password:'fixture_only',database:'pina_seedance26_fixture'});
   await sqlClient.connect();
   assert.equal((await sqlClient.query('select current_database() db')).rows[0].db,'pina_seedance26_fixture');
 }
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table public.profiles(id uuid primary key, plan text not null, account_status text not null);
 create table public.credit_balances(user_id uuid primary key,free_credits integer not null,subscription_credits integer not null,purchased_credits integer not null,subscription_expires_at timestamptz,purchased_expires_at timestamptz,updated_at timestamptz);
 create table public.generation_tasks(id uuid primary key,user_id uuid,model text,mode text not null,resolution text not null,status text not null,api_task_id text,polling_url text,api_provider text,created_at timestamptz not null default now(),credit_cost integer not null,error_message text,updated_at timestamptz,prompt text,duration_seconds integer,aspect_ratio text,finished_at timestamptz);
 create table public.credit_transactions(user_id uuid,amount integer,credit_type text,reason text,related_task_id uuid);
 create table public.stripe_payment_ledger(id bigint generated always as identity primary key,user_id uuid,grant_status text,charge_id text,payment_intent_id text,purchase_type text);
 create table public.payment_risk_events(user_id uuid,status text,charge_id text,payment_intent_id text);
 create unique index credit_transactions_generation_refund_unique on public.credit_transactions (related_task_id,reason,credit_type) where reason='generation_refund' and related_task_id is not null;`);
 await db.exec(fs.readFileSync('existing-fixtures.sql','utf8'));
 await db.exec(fs.readFileSync('../../supabase/migrations/20261219234500_seedance26_paid_only_generation.sql','utf8'));
 await db.exec(fs.readFileSync('../../docs/sql/kling45-reference-paid-only-atomic.sql','utf8'));
});
after(async()=>db.close());
const one=async(sql,args)=>(await db.query(sql,args)).rows[0];
async function fixture({sub=0,purchased=0,free=500,plan='standard',held=false,model='kwaivgi/kling-v4.5-preview',mode='reference_to_video',resolution='480p',duration=5,cost=75,subDays=1,purchaseDays=1}={}){
 const user=randomUUID(),task=randomUUID();
 await db.query('insert into public.profiles values($1,$2,\'active\')',[user,plan]);
 await db.query("insert into public.credit_balances values($1,$2,$3,$4,now()+$5 * interval '1 day',now()+$6 * interval '1 day',now())",[user,free,sub,purchased,subDays,purchaseDays]);
 await db.query("insert into public.generation_tasks(id,user_id,model,mode,resolution,status,api_provider,credit_cost,duration_seconds) values($1,$2,$3,$4,$5,'queued','openrouter',$6,$7)",[task,user,model,mode,resolution,cost,duration]);
 if(purchased)await db.query("insert into public.stripe_payment_ledger(user_id,grant_status,purchase_type) values($1,$2,'credit_pack')",[user,held?'held':'granted']);
 return {user,task,cost};
}
const debit=async(f,u=f.user,c=f.cost)=>(await one('select public.deduct_kling45_reference_paid_credits_atomic($1,$2,$3) r',[f.task,u,c])).r;
const bal=async f=>one('select free_credits,subscription_credits,purchased_credits from public.credit_balances where user_id=$1',[f.user]);
test('free-only funds never charge; expired or held paid credit cannot subsidize',async()=>{
 for(const opts of [{},{purchased:200,purchaseDays:-1},{purchased:200,held:true},{sub:200,subDays:-1}]){
  const f=await fixture(opts),before=await bal(f);
  assert.equal((await debit(f)).ok,false);assert.deepEqual(await bal(f),before);
 }
});
test('paid pools debit and replay once, never debit free, refund to exact pools',async()=>{
 const f=await fixture({sub:40,purchased:90});
 assert.equal((await debit(f)).code,'deducted');assert.equal((await debit(f)).code,'already_deducted');
 assert.deepEqual(await bal(f),{free_credits:500,subscription_credits:0,purchased_credits:55});
 const returned=(await one("select public.refund_generation_task_atomic($1,'fixture failure') r",[f.task])).r;
 assert.equal(returned.ok,true); assert.deepEqual(await bal(f),{free_credits:500,subscription_credits:40,purchased_credits:90});
 assert.equal((await one("select public.refund_generation_task_atomic($1,'fixture failure') r",[f.task])).r.code,'already_refunded');
});
test('paid-only RPC rejects wrong owner, model, mode, duration, price, and unsubscribed 1080p',async()=>{
 for(const opts of [{model:'bytedance/seedance-2.6'},{mode:'text_to_video'},{duration:46},{resolution:'720p'},{cost:76},{plan:'free',resolution:'1080p',cost:175}]){
  const f=await fixture({sub:500,purchased:500,...opts}),before=await bal(f);assert.equal((await debit(f)).ok,false);assert.deepEqual(await bal(f),before);
 }
 const f=await fixture({sub:500});assert.equal((await debit(f,randomUUID())).code,'task_owner_mismatch');
});
test('Seedance 2.6 existing RPC still refuses Kling, and no public caller can execute new debit',async()=>{
 const f=await fixture({sub:500});
 assert.equal((await one('select public.deduct_seedance26_paid_generation_credits_atomic($1,$2,$3) r',[f.task,f.user,f.cost])).r.ok,false);
 for(const role of ['anon','authenticated'])assert.equal((await one("select has_function_privilege($1,'public.deduct_kling45_reference_paid_credits_atomic(uuid,uuid,integer)','EXECUTE') allowed",[role])).allowed,false);
 assert.equal((await one("select has_function_privilege('service_role','public.deduct_kling45_reference_paid_credits_atomic(uuid,uuid,integer)','EXECUTE') allowed")).allowed,true);
});
