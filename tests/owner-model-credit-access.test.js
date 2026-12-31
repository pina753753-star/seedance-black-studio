'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {ownerModelCreditAccess,OWNER_EMAIL,TABLE}=require('../api/_lib/owner-model-credit-access');
const user={id:'owner-fixture',email:OWNER_EMAIL};
const env={VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',SEEDANCE26_GENERATION_ENABLED:'true',SEEDANCE26_RECOVERY_ENABLED:'true',SEEDANCE26_WEBHOOK_SECRET:'whsec_fixture_only',SEEDANCE26_QUOTE_MAX_CREDITS:'4500',WAVESPEED_API_KEY:'test-only'};
function dbFixture({enabled=true,role='admin',email=OWNER_EMAIL,account='active',free=3628,controlOwner=user.id,err=false}={}){
 const calls=[];
 const rows={profiles:{id:user.id,email,role,account_status:account,plan:'premium'},credit_balances:{free_credits:free,subscription_credits:0,purchased_credits:0,subscription_expires_at:'2099-12-31T00:00:00Z'},[TABLE]:{owner_id:controlOwner,enabled}};
 return {calls,from(table){calls.push(table);const q={select(){return q},eq(){return q},maybeSingle:async()=>({data:rows[table],error:err?{}:null})};return q}};
}
test('only exact verified owner, active admin, enabled service-only control and production main',async()=>{
 const db=dbFixture();const result=await ownerModelCreditAccess(db,user,env);assert.deepEqual(result,{enabled:true,freeCredits:3628,eligibleCredits:3628});
 for(const fixture of [{enabled:false},{role:'user'},{email:'different'},{account:'risk_hold'},{controlOwner:'other'},{err:true}]){
  assert.equal((await ownerModelCreditAccess(dbFixture(fixture),user,env)).enabled,false);
 }
 for(const [u,e] of [[{...user,email:'other@example.invalid'},env],[user,{...env,VERCEL_ENV:'preview'}],[user,{...env,VERCEL_GIT_COMMIT_REF:'other'}]]){
  const d=dbFixture();assert.equal((await ownerModelCreditAccess(d,u,e)).enabled,false);assert.deepEqual(d.calls,[]);
 }
});
test('owner 2.6 quote includes operator-granted credits without claiming a paid balance',async()=>{
 const {createHandler}=require('../api/seedance26-preview-quote');let reply;
 const handler=createHandler({env,authenticate:async()=>({ok:true,user,supabase:dbFixture()}),quotePrice:async()=>({ok:true,credits:180})});
 await handler({method:'POST',body:{model:'bytedance/seedance-2.6',mode:'text_to_video',prompt:'猫が歩く',duration:5,resolution:'720p',aspect_ratio:'9:16',generate_audio:false}},
 {setHeader(){},status(code){assert.equal(code,200);return this},json(data){reply=data}});
 assert.equal(reply.ownerModelCredits,true);assert.equal(reply.eligibleCredits,3628);assert.equal(reply.eligiblePaidCredits,undefined);
});
test('owner claim route is selected by trusted server flag; ordinary claim stays paid-only',async()=>{
 const {submitSeedance26}=require('../api/_lib/seedance26-submit-adapter');
 const {prepareSeedance26Start}=require('../api/_lib/seedance26-start-policy');
 const request=prepareSeedance26Start({model:'bytedance/seedance-2.6',mode:'text_to_video',prompt:'猫が歩く',duration:5,resolution:'720p',aspect_ratio:'9:16',generate_audio:false},{env,userId:user.id});
 assert.equal(request.ok,true);
 for(const ownerCredits of [true,false]){
  const calls=[],db={rpc:async(name)=>{calls.push(name);return{data:{ok:false,code:'task_mismatch'}}}};
  const r=await submitSeedance26({db,userId:user.id,taskId:'00000000-0000-4000-8000-000000000001',request,creditCost:180,creditBalance:3448,apiKey:'fixture',env,ownerCredits,fetchImpl:async()=>{throw Error('must not send')}});
  assert.equal(r.body.submissionPending,true);
  assert.deepEqual(calls,[ownerCredits?'seedance26_claim_owner_submit':'seedance26_claim_submit']);
 }
});
