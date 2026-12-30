'use strict';
// Run with an installed pinned @electric-sql/pglite (isolated fake database only).
const fs=require('node:fs');const assert=require('node:assert/strict');
async function openFixture(){
 if(process.env.PINA_LOCAL_POSTGRES_FIXTURE==='true'){const {Client}=require('pg');const client=new Client({host:'127.0.0.1',port:5432,user:'postgres',password:'fixture_only',database:'pina_acquisition_fixture',ssl:false});await client.connect();return{query:(...args)=>client.query(...args),exec:sql=>client.query(sql),close:()=>client.end()};}
 const {PGlite}=require('@electric-sql/pglite');return new PGlite();
}
(async()=>{const db=await openFixture();let checks=0;const equal=(a,b)=>{assert.deepEqual(a,b);checks++};
try{
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; grant usage on schema auth to service_role;
create table auth.users(id uuid primary key,created_at timestamptz,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
create table public.profiles(id uuid primary key,role text);
create table public.generation_tasks(user_id uuid,created_at timestamptz,api_task_id text,status text);
create table public.h3_live_jobs(user_id uuid,created_at timestamptz,provider_request_id text,status text);
create table public.stripe_payment_ledger(user_id uuid,created_at timestamptz,amount bigint,grant_status text,purchase_type text);
grant select on public.profiles,public.generation_tasks,public.h3_live_jobs,public.stripe_payment_ledger to service_role;`);
await db.exec(fs.readFileSync('supabase/migrations/20261230134558_pina_acquisition_analytics.sql','utf8'));
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const today=(await db.query("select ((now() at time zone 'Asia/Tokyo')::date::timestamp at time zone 'Asia/Tokyo') as start")).rows[0].start;
const midnight=new Date(today), old=new Date(midnight.getTime()-86400000*3), prior=new Date(midnight.getTime()-1), after=new Date(midnight.getTime()+1000);const present=new Date(Math.min(after.getTime(),Date.now()-100));
for(const [n,time,confirmed,source,role] of [[1,present,true,'instagram_paid','user'],[2,present,false,'instagram_paid','user'],[3,present,true,'google','user'],[4,present,true,'invalid@example.com','user'],[5,old,true,'google','user'],[6,present,true,'google','admin'],[7,prior,true,null,'user']]){
 await db.query('insert into auth.users values($1,$2,$3,$4)',[id(n),time,confirmed?time:null,source?{pina_acquisition_source_v1:source}:{}]);await db.query('insert into public.profiles values($1,$2)',[id(n),role]);}
for(const [n,status,key] of [[1,'completed','a'],[1,'completed','b'],[2,'draft',null],[3,'failed','c'],[5,'completed','d'],[6,'completed','e']])await db.query('insert into generation_tasks values($1,$2,$3,$4)',[id(n),present,key,status]);
await db.query('insert into h3_live_jobs values($1,$2,$3,$4)',[id(4),present,'h3','completed']);
for(const [n,amount,status,purchase] of [[1,500,'granted','credit_pack'],[1,2980,'granted','subscription'],[2,500,'held','credit_pack'],[3,500,'pending','credit_pack'],[3,0,'granted','credit_pack']])await db.query('insert into stripe_payment_ledger values($1,$2,$3,$4,$5)',[id(n),present,amount,status,purchase]);
// Restricted role cannot select auth.users but can call the limited summary.
await db.exec('set role service_role');
await db.query("select public.pina_record_acquisition_visit('instagram_paid')");await db.query("select public.pina_record_acquisition_visit('instagram_paid')");await db.query("select public.pina_record_acquisition_visit('google')");
const rows=(await db.query('select * from public.pina_acquisition_summary(1)')).rows;const get=s=>{let row=rows.find(x=>x.source===s);return Object.fromEntries(Object.entries(row).filter(([k])=>k!=='source').map(([k,v])=>[k,Number(v)]))};
equal(get('instagram_paid'),{visits:2,signups:2,confirmed:1,started:1,completed:1,buyers:1});equal(get('google'),{visits:1,signups:1,confirmed:1,started:1,completed:0,buyers:0});equal(get('unknown'),{visits:0,signups:1,confirmed:1,started:1,completed:1,buyers:0});equal(rows.length,14);
const week=(await db.query('select * from public.pina_acquisition_summary(7)')).rows;equal(Number(week.find(x=>x.source==='google').signups),2);equal(Number(week.find(x=>x.source==='unknown').signups),2);
async function denies(query){await assert.rejects(db.query(query));checks++;}
await denies('select * from auth.users');await denies("select public.pina_record_acquisition_visit('private@example.com')");await denies('select * from public.pina_acquisition_summary(365)');
await db.exec('reset role');await db.exec("update pina_acquisition_private.daily_visits set visits=100000 where source='google'");await db.exec('set role service_role');await db.query("select public.pina_record_acquisition_visit('google')");equal(Number((await db.query('select * from public.pina_acquisition_summary(1)')).rows.find(x=>x.source==='google').visits),100000);
for(const role of ['anon','authenticated']){await db.exec('reset role; set role '+role);await denies('select * from public.pina_acquisition_summary(1)');await denies("select public.pina_record_acquisition_visit('google')");await denies('select * from pina_acquisition_private.cohort_summary(1)');await denies('select * from pina_acquisition_private.daily_visits');}
await db.exec('reset role');equal((await db.query("select relrowsecurity from pg_class where oid='pina_acquisition_private.daily_visits'::regclass")).rows[0].relrowsecurity,true);
console.log('Acquisition DB checks passed:',checks);
}finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
