'use strict';
const URL='https://api.wavespeed.ai/api/v3/webhook/secret';
const CACHE_MS=60_000;
const FAILURE_CACHE_MS=5_000;
const providerEnabled=env=>env.SEEDANCE26_WEBHOOK_SECRET_SOURCE==='provider'&&typeof env.WAVESPEED_API_KEY==='string'&&!!env.WAVESPEED_API_KEY.trim();
const configured=env=>typeof env.SEEDANCE26_WEBHOOK_SECRET==='string'&&env.SEEDANCE26_WEBHOOK_SECRET.startsWith('whsec_');
const sourceConfigured=env=>configured(env)||providerEnabled(env);
function validSecret(s){
 if(typeof s!=='string'||!/^whsec_[A-Za-z0-9+/]+={0,2}$/.test(s)||s.length>512)return false;
 const encoded=s.slice(6), raw=Buffer.from(encoded,'base64');
 return raw.length>=16&&raw.toString('base64')===encoded;
}
function parseSecret(body){
 if(body?.code!==200)return null;
 const value=typeof body.data==='string'?body.data:body.data?.secret??body.data?.webhook_secret;
 return validSecret(value)?value:null;
}
function createResolver({fetchImpl=fetch,now=Date.now}={}){
 // Only within this server process. Never return secrets to the client, log
 // them, persist them to disk, or reuse them for a different credential.
 let entry=null;
 return async function resolve(env){
  if(configured(env))return env.SEEDANCE26_WEBHOOK_SECRET;
  if(!providerEnabled(env))return null;
  const key=env.WAVESPEED_API_KEY.trim(), t=now();
  if(entry?.key===key && (entry.pending||entry.until>t))return entry.pending||entry.value;
  const current={key,until:0,value:null,pending:null};
  entry=current;
  current.pending=Promise.resolve().then(async()=>{
    let value=null;
    try{
      const response=await fetchImpl(URL,{method:'GET',redirect:'error',signal:AbortSignal.timeout(5000),headers:{Authorization:'Bearer '+key,Accept:'application/json'}});
      if(response.ok){
       const payload=await response.text();
       if(Buffer.byteLength(payload)<=8192)value=parseSecret(JSON.parse(payload));
      }
    }catch{/* fail closed; never log response, secret or key */}
    current.value=value;current.until=now()+(value?CACHE_MS:FAILURE_CACHE_MS);current.pending=null;
    return value;
  });
  return current.pending;
 };
}
const resolveWebhookSecret=createResolver();
module.exports={providerEnabled,sourceConfigured,validSecret,createResolver,resolveWebhookSecret};
