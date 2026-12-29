'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const sql=fs.readFileSync(require('node:path').join(__dirname,'../supabase/migrations/20261219234500_seedance26_paid_only_generation.sql'),'utf8');
test('paid RPC is isolated from legacy credit RPC and public roles',()=>{
 assert.equal((sql.match(/create or replace function/g)||[]).length,1);
 assert.match(sql,/public\.deduct_seedance26_paid_generation_credits_atomic/);
 assert.match(sql,/security definer\nset search_path = ''/);
 assert.match(sql,/from public, anon, authenticated;/);
 assert.match(sql,/integer\) to service_role;/);
});
test('same refund ledger reasons, free pool never debited or modified',()=>{
 assert.doesNotMatch(sql,/free_credits\s*=/);
 assert.doesNotMatch(sql,/-v_[a-z_]+, 'free', 'video_generation'/);
 assert.match(sql,/v_prior_free <> 0/);
 assert.match(sql,/-v_debit_sub, 'subscription', 'video_generation', p_task_id/);
 assert.match(sql,/-v_debit_purchase, 'purchased', 'video_generation', p_task_id/);
 assert.match(sql,/'from_free', 0/);
});
test('locks task and payment risk before balance, and all gates precede paid write',()=>{
 const lockTask=sql.indexOf('where id = p_task_id for update');
 const lockRisk=sql.indexOf('public.check_purchase_credit_access_locked');
 const lockBalance=sql.indexOf('where user_id = p_user_id for update');
 const write=sql.indexOf('update public.credit_balances');
 assert.ok(lockTask>0&&lockTask<lockRisk&&lockRisk<lockBalance&&lockBalance<write);
 assert.ok(sql.indexOf('v_sub + v_purchase < p_credit_cost')<write);
 assert.ok(sql.indexOf('v_balance.subscription_expires_at > now()')<write);
 assert.ok(sql.indexOf('v_balance.purchased_expires_at > now()')<write);
 assert.match(sql,/v_task\.resolution in \('1080p','4k'\)/);
});
