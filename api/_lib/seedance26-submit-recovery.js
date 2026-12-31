'use strict';
const { createHash, createHmac, randomBytes, timingSafeEqual }=require('node:crypto');
const {SEEDANCE_26_MODEL,SEEDANCE_26_FLASH_MODEL}=require('./seedance26');
const {MODEL:HAPPYWAN_MODEL}=require('./happywan-candidate');
const ENDPOINTS=new Set([SEEDANCE_26_MODEL,SEEDANCE_26_FLASH_MODEL,HAPPYWAN_MODEL].flatMap(model=>['text-to-video','image-to-video','reference-to-video'].map(m=>model+'/'+m)));
const CUSTOMER_RESOLUTION_MS=2*60*60*1000; // existing local orphan window; atomic refund still required
const RESULT_BASE='https://api.wavespeed.ai/api/v3/predictions/';
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
const validHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
function sha(s){return createHash('sha256').update(s).digest('hex')}
function canonical(v){
 if(v===null||typeof v==='string'||typeof v==='boolean')return JSON.stringify(v);
 if(typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 if(v&&Object.getPrototypeOf(v)===Object.prototype)return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
 throw new TypeError('unsupported input value');
}
const hashInput=input=>sha(canonical(input));
function sameHex(a,b){return validHash(a)&&validHash(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'))}
function resultUrl(id){return RESULT_BASE+encodeURIComponent(id)+'/result'}
function exactTracking(body,endpoint){
 if(!ENDPOINTS.has(endpoint)||!body||body.code!==200||!validId(body.data?.id)||body.data.model!==endpoint)return null;
 const id=body.data.id;
 if(body.data.urls?.get!==undefined&&body.data.urls.get!==resultUrl(id))return null;
 return {id,pollingUrl:resultUrl(id)};
}
// Operate only on the direct response from one authenticated submit.
// Never accept arbitrary top-level error ids, polling URLs or history matches.
function classifySubmit({status,body,transportError=false},endpoint){
 if(!ENDPOINTS.has(endpoint))return {kind:'not_applicable'};
 if(transportError)return {kind:'unknown',reason:'transport'};
 const tracking=exactTracking(body,endpoint);
 if(tracking)return {kind:'accepted',...tracking};
 // Restrict definite rejection to the documented typed 4xx error envelope,
 // with no prediction-like evidence. Unclear 429/other errors stay unknown.
 if([400,401,403].includes(status)&&body?.code===status&&
    typeof body.message==='string'&&body.message.trim()&&
    (body.data===null||body.data===undefined)&&!body.id&&!body.urls&&!body.polling_url&&!body.pollingUrl)
   return {kind:'rejected',reason:'explicit_4xx'};
 return {kind:'unknown',reason:status>=500?'upstream_5xx':'unusable_acknowledgement'};
}
// Server-only random callback correlation; store hash, never raw token, never log callback URL.
// This does not itself implement persistence; a committed unique row must exist BEFORE POST.
function newAttempt({taskId,userId,endpoint,input,quotedCredits,quoteFingerprint,nowMs=Date.now()}){
 if(!validId(taskId)||!validId(userId)||!ENDPOINTS.has(endpoint)||!Number.isSafeInteger(quotedCredits)||quotedCredits<=0||!validHash(quoteFingerprint)||!Number.isSafeInteger(nowMs))throw new Error('invalid attempt');
 const token=randomBytes(32).toString('hex');
 return {token,record:{taskId,userId,endpoint,inputHash:hashInput(input),quoteFingerprint,quotedCredits,startedAtMs:nowMs,callbackTokenHash:sha(token),state:'reserved_not_sent',providerId:null,providerCostState:'unknown',customerState:'reserved'}};
}
function validToken(record,token){return validHash(token)&&sameHex(record?.callbackTokenHash,sha(token))}
function signatureBytes(value){if(typeof value!=='string'||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))return null;const b=Buffer.from(value,'base64');return b.toString('base64')===value?b:null}
// Synthetic verifier for the documented Standard Webhooks HMAC protocol. In production use
// audited standardwebhooks library with raw-body validation and configured server secret.
function verifyCallback({rawBody,headers,secret,nowMs=Date.now()}){
 if(!Buffer.isBuffer(rawBody)||rawBody.length===0||rawBody.length>1024*1024)return null;
 const id=headers?.['webhook-id'], ts=headers?.['webhook-timestamp'], sig=headers?.['webhook-signature'];
 if(!validId(id)||typeof ts!=='string'||!/^\d{1,12}$/.test(ts)||typeof sig!=='string'||typeof secret!=='string'||!secret.startsWith('whsec_'))return null;
 const key=signatureBytes(secret.slice(6));if(!key||key.length<16||!Number.isSafeInteger(nowMs)||Math.abs(nowMs-Number(ts)*1000)>300000)return null;
 const expect=createHmac('sha256',key).update(id+'.'+ts+'.').update(rawBody).digest();
 if(!sig.split(' ').some(part=>{if(!part.startsWith('v1,'))return false;const b=signatureBytes(part.slice(3));return b&&b.length===expect.length&&timingSafeEqual(b,expect)}))return null;
 try{const event=JSON.parse(rawBody.toString('utf8'));return event&&event.id===id?event:null}catch{return null}
}
// A signed callback is a hint: caller must GET the exact id directly from the provider
// under its existing credential. Never select a history item by model or timestamp.
// Input hash is deliberately strict. Unknown normalization => manual review, not an automatic match.
function callbackEvidence({record,token,rawBody,headers,secret,authoritativeResult,nowMs=Date.now()}){
 if(!validToken(record,token)||!ENDPOINTS.has(record.endpoint)||record.state==='reserved_not_sent')return {kind:'unproven'};
 const event=verifyCallback({rawBody,headers,secret,nowMs});
 if(!event||event.model!==record.endpoint)return {kind:'unproven'};
 const t=exactTracking(authoritativeResult,record.endpoint);
 if(!t||event.id!==t.id)return {kind:'unproven'};
 try{if(!sameHex(record.inputHash,hashInput(event.input))||!sameHex(record.inputHash,hashInput(authoritativeResult.data.input)))return {kind:'unproven'}}catch{return {kind:'unproven'}}
 if(record.providerId&&record.providerId!==t.id)return {kind:'conflict'};
 if(record.customerState!=='reserved')return {kind:'audit_only',id:t.id};
 return {kind:'link_candidate',id:t.id,pollingUrl:t.pollingUrl}; // DB row lock + unique provider id required
}
// Pure planning, no implicit billing/refund or POST. A later confirmed refund is a distinct
// customer state; provider cost stays unknown, including as a late callback arrives.
function recoveryPlan(record,nowMs=Date.now()){
 if(!record||!ENDPOINTS.has(record.endpoint))return {kind:'not_applicable'};
 if(record.customerState!=='reserved')return {kind:'audit_only'};
 if(record.state==='reserved_not_sent')return {kind:'cancel_before_submit',providerCostState:'not_started',mustNotResubmit:true};
 if(validId(record.providerId))return {kind:'poll',id:record.providerId,pollingUrl:resultUrl(record.providerId)};
 if(!Number.isSafeInteger(record.startedAtMs)||!Number.isSafeInteger(nowMs)||nowMs<record.startedAtMs)return {kind:'manual_review'};
 return nowMs-record.startedAtMs>=CUSTOMER_RESOLUTION_MS
  ?{kind:'customer_refund_due',providerCostState:'unknown',mustNotResubmit:true}
  :{kind:'await_link_or_manual_review',providerCostState:'unknown',mustNotResubmit:true};
}
// The caller must atomically persist this state transition using a DB row lock/CAS,
// and send only if that CAS returns the winner. Refresh/retry cannot claim submitting again.
function claimBeforePost(record){
 if(record?.state!=='reserved_not_sent'||record.customerState!=='reserved'||!ENDPOINTS.has(record.endpoint))return null;
 return {...record,state:'submitting'};
}
module.exports={classifySubmit,newAttempt,callbackEvidence,recoveryPlan,claimBeforePost,CUSTOMER_RESOLUTION_MS,hashInput,verifyCallback,resultUrl};
