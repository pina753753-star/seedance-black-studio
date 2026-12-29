'use strict';
const { createHash } = require('node:crypto');
const { verifyCallback, callbackEvidence, resultUrl } = require('./_lib/seedance26-submit-recovery');
const { createClient } = require('@supabase/supabase-js');
const { sourceConfigured, resolveWebhookSecret } = require('./_lib/seedance26-webhook-secret');
const MAX_BODY = 1024 * 1024;
const TERMINAL = new Set(['completed','failed','cancelled','timeout','deleted']);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const TOKEN = /^[a-f0-9]{64}$/;
const hash = value => createHash('sha256').update(value).digest('hex');

// Never reserialize req.body: verification covers the original bytes.
async function readRaw(req) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.length;
    if (size > MAX_BODY) throw new Error('body_limit');
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}
function serviceClient(env) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(env.SUPABASE_URL || 'https://jflpjsdjmlkmkqfahxwy.supabase.co',
    env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}
async function rpc(db,name,args,signal) {
  const r=await db.rpc(name,args).abortSignal(signal);
  if(r.error) throw new Error('rpc_unavailable');
  return r.data;
}
function createHandler({env=process.env,client=serviceClient,fetchImpl=fetch,resolveSecret=resolveWebhookSecret}={}) {
  return async function handler(req,res) {
    const finish=(status)=>{res.status(status).end();};
    if(req.method!=='POST'){res.setHeader('Allow','POST');return finish(405);}
    res.setHeader('Cache-Control','no-store');
    // Keep recovery available for in-flight requests even if new submissions are disabled.
    let secret=env.SEEDANCE26_WEBHOOK_SECRET; const apiKey=env.WAVESPEED_API_KEY;
    if(!sourceConfigured(env)||!apiKey)return finish(503);
    let query;
    try{query=new URL(req.url,'https://www.pinastudio.jp').searchParams}catch{return finish(400);}
    const tasks=query.getAll('task_id'), tokens=query.getAll('attempt_token');
    if(tasks.length!==1||tokens.length!==1||!UUID.test(tasks[0])||!TOKEN.test(tokens[0]))return finish(400);
    const [taskId]=tasks,[token]=tokens;
    let raw;
    try{raw=await readRaw(req)}catch{return finish(400);}
    let event,record,db;
    if(typeof secret==='string'&&secret.startsWith('whsec_')){
      // Preserve the existing verify-before-database static-secret path.
      event=verifyCallback({rawBody:raw,headers:req.headers,secret});
      if(!event||!TERMINAL.has(event.status))return finish(400);
    }else{
      // Before a public callback can cause a provider secret lookup, require
      // well-formed fresh headers and the unguessable stored attempt token.
      const id=req.headers?.['webhook-id'],ts=req.headers?.['webhook-timestamp'],signature=req.headers?.['webhook-signature'];
      if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(id)||
        typeof ts!=='string'||!/^\d{1,12}$/.test(ts)||Math.abs(Date.now()-Number(ts)*1000)>300000||
        typeof signature!=='string'||signature.length>4096||!signature.split(' ').some(s=>/^v1,[A-Za-z0-9+/]+={0,2}$/.test(s)))return finish(400);
      try {
        db=client(env);if(!db)return finish(503);
        record=await rpc(db,'seedance26_callback_attempt',{p_task_id:taskId,p_callback_hash:hash(token)},AbortSignal.timeout(5000));
        if(!record||record.callbackTokenHash!==hash(token))return finish(404);
        secret=await resolveSecret(env);
        if(!secret)return finish(503);
        event=verifyCallback({rawBody:raw,headers:req.headers,secret});
        if(!event||!TERMINAL.has(event.status))return finish(400);
      }catch{return finish(503);}
    }
    // A valid signature does not prove this prediction belongs to this task.
    // Lookup uses only the exact task and hashed correlation token.
    const signal=AbortSignal.timeout(7500);
    try{
      db=db||client(env); if(!db)return finish(503);
      const callbackHash=hash(token);
      record=record||await rpc(db,'seedance26_callback_attempt',{p_task_id:taskId,p_callback_hash:callbackHash},signal);
      if(!record)return finish(404);
      if(record.endpoint!==event.model||record.callbackTokenHash!==callbackHash)return finish(409);
      // GET directly from the documented host; never follow callback-supplied URLs.
      const response=await fetchImpl(resultUrl(event.id),{method:'GET',redirect:'error',
        headers:{Authorization:'Bearer '+apiKey,Accept:'application/json'},signal});
      if(!response.ok)return finish(503);
      const result=await response.text();
      if(Buffer.byteLength(result)>MAX_BODY)return finish(503);
      let authoritative;
      try{authoritative=JSON.parse(result)}catch{return finish(503);}
      const evidence=callbackEvidence({record,token,rawBody:raw,headers:req.headers,secret,authoritativeResult:authoritative});
      if(!['link_candidate','audit_only'].includes(evidence.kind))return finish(409);
      const linked=await rpc(db,'seedance26_link_submit',{p_task_id:taskId,p_endpoint:record.endpoint,
        p_input_hash:record.inputHash,p_callback_hash:callbackHash,p_prediction_id:evidence.id},signal);
      if(linked?.ok===true&&['linked','audit_only'].includes(linked.code))return finish(204);
      return finish(linked?.code==='prediction_conflict'||linked?.code==='evidence_mismatch'?409:503);
    }catch{return finish(503);} // never log token, secret, payload, user data or provider response
  };
}
module.exports=createHandler();
module.exports.config={api:{bodyParser:false}};
module.exports.createHandler=createHandler;
