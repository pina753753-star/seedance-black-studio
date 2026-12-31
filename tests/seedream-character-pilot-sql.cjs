'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
(async()=>{
 const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table public.profiles(id uuid primary key);insert into public.profiles values ('3c197773-27d6-45d1-9ef7-0278f7694425');");
  await db.exec(fs.readFileSync('docs/sql/seedream-character-pilot-draft.sql','utf8'));
  assert.equal((await db.query("select count(*)::int n from public.seedream_character_pilot_control")).rows[0].n,0);
  await db.exec("set role service_role;insert into public.seedream_character_pilot_control(control_key,owner_id) values('owner_pilot','3c197773-27d6-45d1-9ef7-0278f7694425')");
  assert.equal((await db.query("select enabled from public.seedream_character_pilot_control")).rows[0].enabled,false);
  await db.exec("update public.seedream_character_pilot_control set enabled=true");
  await db.exec("insert into public.seedream_character_pilot_requests(id,user_id,day_jst,status,expires_at) values('e7a3e7a9-13a4-4b5c-8910-1139c6431cd7','3c197773-27d6-45d1-9ef7-0278f7694425','2026-12-31','reserved',now()+interval '1 hour')");
  await assert.rejects(()=>db.exec("insert into public.seedream_character_pilot_requests(id,user_id,day_jst,status,expires_at) values('ecb7866a-5236-4d96-b24d-b1cb4ad88ac5','3c197773-27d6-45d1-9ef7-0278f7694425','2026-12-31','reserved',now()+interval '1 hour')"),/duplicate/);
  await assert.rejects(()=>db.exec("update public.seedream_character_pilot_requests set status='ready'"),/check constraint/);
  await db.exec("update public.seedream_character_pilot_requests set status='ready',sha256=repeat('a',64),media_type='image/jpeg',actual_cost_usd=0.02");
  assert.equal((await db.query('select status from public.seedream_character_pilot_requests')).rows[0].status,'ready');
  for(const role of ['anon','authenticated']){await db.exec('reset role;set role '+role);await assert.rejects(()=>db.exec('select * from public.seedream_character_pilot_control'),/permission denied/);await assert.rejects(()=>db.exec('update public.seedream_character_pilot_control set enabled=true'),/permission denied/);await assert.rejects(()=>db.exec('select * from public.seedream_character_pilot_requests'),/permission denied/);await assert.rejects(()=>db.exec("update public.seedream_character_pilot_requests set status='ready'"),/permission denied/)}
  console.log('SQL: owner/day uniqueness, ready provenance, service-role access, anon and authenticated read/write denied.');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exit(1)});
