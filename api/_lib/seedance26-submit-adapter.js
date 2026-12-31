'use strict';
const {newAttempt,classifySubmit}=require('./seedance26-submit-recovery');
const {sourceConfigured}=require('./seedance26-webhook-secret');

// Only explicit, same-deployment callback config can enable this candidate.
// Never take callback URLs from a request. Do not open protected Preview to callbacks.
function callbackOrigin(env) {
  if (env.SEEDANCE26_RECOVERY_ENABLED !== 'true' ||
      !sourceConfigured(env)) return null;
  if(env.VERCEL_ENV==='production')return 'https://www.pinastudio.jp';
  if(env.VERCEL_ENV==='preview'&&typeof env.VERCEL_URL==='string'&&/^[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL))return 'https://'+env.VERCEL_URL;
  return null;
}
const pending=(taskId)=>({status:202,body:{ok:true,taskId,submissionPending:true,message:'生成の受付状況を確認しています。再度生成せず、履歴で確認してください。'}});
const refunded=(taskId,creditCost)=>({status:502,body:{ok:false,taskId,error:'seedance26_provider_rejected',message:'生成が受け付けられなかったため、クレジットを返還しました。',refunded:true,creditRefunded:creditCost}});
async function rpc(db,name,args) {
  try{const r=await db.rpc(name,args);return r&&!r.error?r.data:null;}catch(_){return null;}
}
async function submitSeedance26({db,userId,taskId,request,creditCost,creditBalance,apiKey,env,fetchImpl=fetch,ownerCredits=false}) {
  const origin=callbackOrigin(env);
  if(!origin) return pending(taskId); // caller gates before debit; defensive
  const {record,token}=newAttempt({taskId,userId,endpoint:request.endpoint,input:request.payload,quotedCredits:creditCost,quoteFingerprint:request.fingerprint});
  const claim=await rpc(db,ownerCredits===true?'seedance26_claim_owner_submit':'seedance26_claim_submit',{p_task_id:taskId,p_user_id:userId,p_endpoint:record.endpoint,p_input_hash:record.inputHash,p_quote_hash:record.quoteFingerprint,p_callback_hash:record.callbackTokenHash,p_credits:creditCost});
  // Lost/duplicate claim must never send. If claim did not commit, ordinary
  // OpenRouter orphan handling can safely refund the never-sent task.
  if(claim?.ok!==true||claim.code!=='claimed')return pending(taskId);
  const callback=new URL('/api/seedance26-wavespeed-callback',origin);
  callback.searchParams.set('task_id',taskId);callback.searchParams.set('attempt_token',token);
  const endpoint='https://api.wavespeed.ai/api/v3/'+record.endpoint+'?standard_webhook='+encodeURIComponent(callback.toString());
  let response, body;
  try{
    response=await fetchImpl(endpoint,{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify(request.payload),redirect:'error'});
    body=JSON.parse(await response.text());
  }catch(_){return pending(taskId);} // deliberately no second submit and no raw-secret logs
  const outcome=classifySubmit({status:response.status,body},record.endpoint);
  if(outcome.kind==='accepted'){
    const args={p_task_id:taskId,p_endpoint:record.endpoint,p_input_hash:record.inputHash,p_callback_hash:record.callbackTokenHash,p_prediction_id:outcome.id};
    const linked=await rpc(db,'seedance26_link_submit',args);
    // no relaxation of task status, no browser use of unpersisted prediction ID
    if(linked?.ok!==true||linked.code!=='linked')return pending(taskId);
    return {status:202,body:{ok:true,taskId,provider:'wavespeed',model:request.endpoint.split('/').slice(0,-1).join('/'),jobId:outcome.id,pollingUrl:outcome.pollingUrl,jobStatus:body.data?.status||null,creditCost,creditBalance}};
  }
  if(outcome.kind==='rejected'){
    const result=await rpc(db,'seedance26_refund_unlinked',{p_task_id:taskId,p_definite_rejection:true});
    if(result?.ok===true&&['refunded','already_refunded'].includes(result.code))return refunded(taskId,creditCost);
  }
  return pending(taskId);
}
module.exports={callbackOrigin,submitSeedance26};
