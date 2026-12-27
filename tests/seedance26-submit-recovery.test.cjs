'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const m=require('../api/_lib/seedance26-submit-recovery');
const endpoint='bytedance/seedance-2.6/text-to-video',input={prompt:'風が吹く。\n「やった！」',duration:5,resolution:'720p'};
const time=1797880000000, id='pred_abc123';
function attempt(overrides={}){const a=m.newAttempt({taskId:'task-1',userId:'user-1',endpoint,input,quotedCredits:180,quoteFingerprint:'a'.repeat(64),nowMs:time,...overrides});a.record=m.claimBeforePost(a.record);return a}
function result(x={}){return {code:200,data:{id,model:endpoint,input,urls:{get:'https://api.wavespeed.ai/api/v3/predictions/'+id+'/result'},status:'created',...x}}}
test('valid documented response: exact id and model, not arbitrary URL',()=>{assert.equal(m.classifySubmit({status:200,body:result()},endpoint).id,id);assert.equal(m.classifySubmit({status:200,body:result({urls:{get:'https://evil.test/x'}})},endpoint).kind,'unknown')});
test('disconnect, 502, missing id and malformed/foreign model remain unknown',()=>{for(const r of [{transportError:true},{status:502,body:{code:502,message:'bad gateway'}},{status:200,body:{code:200,data:{model:endpoint}}},{status:200,body:result({model:'other'})},{status:200,body:{id:'request-id'}}])assert.equal(m.classifySubmit(r,endpoint).kind,'unknown')});
test('documented explicit structured 4xx remains rejected; 429 and ambiguous error not assumed',()=>{for(const status of [400,401,403])assert.equal(m.classifySubmit({status,body:{code:status,message:'rejected',data:null}},endpoint).kind,'rejected');for(const status of [429,500])assert.equal(m.classifySubmit({status,body:{code:status,message:'error'}},endpoint).kind,'unknown');assert.equal(m.classifySubmit({status:400,body:{code:400,message:'rejected',data:{id}}},endpoint).kind,'unknown')});
test('a valid prediction id in an otherwise 5xx is still tracked, never retried',()=>assert.equal(m.classifySubmit({status:502,body:result()},endpoint).kind,'accepted'));
test('other models are not affected',()=>assert.equal(m.classifySubmit({status:502},'bytedance/seedance-2.5/text-to-video').kind,'not_applicable'));
const key=Buffer.alloc(32,7),secret='whsec_'+key.toString('base64');
function callback(a,{event={id,model:endpoint,input,status:'completed'},get=result(),token=a.token,now=time,headerId=id,signatureBad=false,rawChange=false}={}){
 const raw=Buffer.from(JSON.stringify(event));const ts=String(Math.floor(time/1000));let sig=crypto.createHmac('sha256',key).update(headerId+'.'+ts+'.').update(raw).digest('base64');if(signatureBad)sig=Buffer.alloc(32,8).toString('base64');
 return m.callbackEvidence({record:a.record,token,rawBody:rawChange?Buffer.concat([raw,Buffer.from(' ')]):raw,headers:{'webhook-id':headerId,'webhook-timestamp':ts,'webhook-signature':'v1,'+sig},secret,authoritativeResult:get,nowMs:now});
}
test('signed raw body + correct opaque token + direct GET exact id/model/input hash yields candidate',()=>{const a=attempt();assert.equal(callback(a).kind,'link_candidate');assert.equal(a.record.quotedCredits,180);assert.equal(a.record.quoteFingerprint,'a'.repeat(64));assert.notEqual(a.record.callbackTokenHash,a.token)});
test('same model/time with different customer token cannot be linked',()=>{const a=attempt(),b=attempt({taskId:'task-2',userId:'user-2'});assert.equal(callback(a,{token:b.token}).kind,'unproven')});
test('tampered raw bytes, bad signature, stale delivery and mismatching event/header fail closed',()=>{const a=attempt();for(const x of [{rawChange:true},{signatureBad:true},{now:time+300001},{headerId:'other'}])assert.equal(callback(a,x).kind,'unproven')});
test('authoritative GET different id, payload or model does not link',()=>{const a=attempt();for(const get of [result({id:'other'}),result({input:{...input,prompt:'違う'}}),result({model:'foreign'}),null])assert.equal(callback(a,{get}).kind,'unproven')});
test('reference order and multiline prompt alter input hash; object property order does not',()=>{assert.equal(m.hashInput({x:1,y:2}),m.hashInput({y:2,x:1}));assert.notEqual(m.hashInput({refs:['a','b']}),m.hashInput({refs:['b','a']}));assert.notEqual(m.hashInput(input),m.hashInput({...input,prompt:input.prompt.replace('\n',' ')}))});
test('existing different linked provider id conflicts rather than overwrite',()=>{const a=attempt();a.record.providerId='another-id';assert.equal(callback(a).kind,'conflict')});
test('unlinked attempt waits, then bounded customer refund due with provider settlement unknown',()=>{const a=attempt();assert.equal(m.recoveryPlan(a.record,time+m.CUSTOMER_RESOLUTION_MS-1).kind,'await_link_or_manual_review');const later=m.recoveryPlan(a.record,time+m.CUSTOMER_RESOLUTION_MS);assert.equal(later.kind,'customer_refund_due');assert.equal(later.providerCostState,'unknown');assert.equal(later.mustNotResubmit,true);assert.equal(m.claimBeforePost(a.record),null)});
test('existing accepted provider id always polls not submit; late callback after customer refund is audit only',()=>{const a=attempt();a.record.providerId=id;assert.equal(m.recoveryPlan(a.record,time+2*m.CUSTOMER_RESOLUTION_MS).kind,'poll');a.record.customerState='refunded';assert.equal(m.recoveryPlan(a.record,time).kind,'audit_only');assert.equal(callback(a).kind,'audit_only');assert.equal(m.claimBeforePost(a.record),null)});

test('only initial pre-send state can be claimed; crash before claim can cancel, after claim stays unknown',()=>{const a=m.newAttempt({taskId:'task-1',userId:'user-1',endpoint,input,quotedCredits:180,quoteFingerprint:'a'.repeat(64),nowMs:time});assert.equal(m.recoveryPlan(a.record,time).kind,'cancel_before_submit');assert.equal(callback(a).kind,'unproven');const claimed=m.claimBeforePost(a.record);assert.equal(claimed.state,'submitting');assert.equal(m.claimBeforePost(claimed),null);assert.equal(m.recoveryPlan(claimed,time).kind,'await_link_or_manual_review')});
test('in-memory CAS fixture: one POST, lost acknowledgement, refresh cannot duplicate, customer refund once; late evidence not charged',async()=>{
 const a=m.newAttempt({taskId:'task-1',userId:'user-1',endpoint,input,quotedCredits:180,quoteFingerprint:'a'.repeat(64),nowMs:time});
 let row=a.record,postCalls=0,paid=0,free=300,refunds=0;
 async function submit(){
  // Simulates the future database conditional claim. NOT a DB/concurrency proof.
  const claimed=m.claimBeforePost(row);if(!claimed)return 'blocked';
  row=claimed;postCalls++;await Promise.resolve();
  return m.classifySubmit({transportError:true},endpoint).kind;
 }
 assert.deepEqual(await Promise.all([submit(),submit(),submit()]),['unknown','blocked','blocked']);assert.equal(postCalls,1);
 assert.equal(m.recoveryPlan(row,time+1).kind,'await_link_or_manual_review');
 function resolve(){if(m.recoveryPlan(row,time+m.CUSTOMER_RESOLUTION_MS).kind!=='customer_refund_due')return;row={...row,customerState:'refunded'};paid+=row.quotedCredits;refunds++}
 resolve();resolve();assert.equal(refunds,1);assert.equal(paid,180);assert.equal(free,300);assert.equal(row.providerCostState,'unknown');assert.equal(await submit(),'blocked');
 assert.equal(callback({...a,record:row}).kind,'audit_only');
});
