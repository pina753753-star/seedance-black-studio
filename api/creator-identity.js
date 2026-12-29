'use strict';
const RESERVED = new Set(['admin','administrator','support','official','pina','pinastudio','pina_studio','system','moderator','root','api','www','login','logout','profile','community','settings','help','billing']);
function normalizeUsername(value) {
  if (typeof value !== 'string' || value.length > 80) return null;
  const name = value.trim().replace(/^@/, '').toLowerCase();
  return /^[a-z0-9][a-z0-9_]{2,23}$/.test(name) && !RESERVED.has(name) ? name : null;
}
function createHandler({ authenticate = (req) => require('./_lib/confirmed-auth').requireConfirmedAuth(req) } = {}) {
  return async function handler(req,res) {
    res.setHeader('Cache-Control','private, no-store');
    if (!['GET','POST'].includes(req.method)) {
      res.setHeader('Allow','GET, POST');
      return res.status(405).json({ok:false,error:'method_not_allowed'});
    }
    try {
      const auth=await authenticate(req);
      if (!auth.ok) return res.status(auth.status).json(auth.body);
      const db=auth.supabase, uid=auth.user.id;
      const {data:profile,error:profileError}=await db.from('profiles').select('account_status').eq('id',uid).maybeSingle();
      if(profileError||!profile)return res.status(503).json({ok:false,error:'profile_unavailable'});
      if(profile.account_status!=='active')return res.status(403).json({ok:false,error:'account_restricted'});
      if(req.method==='GET'){
        const {data,error}=await db.from('creator_handles').select('username').eq('user_id',uid).maybeSingle();
        if(error)return res.status(503).json({ok:false,error:'identity_unavailable'});
        return res.status(200).json({ok:true,userId:uid,username:data?.username||null});
      }
      let body;
      try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch(_){return res.status(400).json({ok:false,error:'invalid_username'})}
      if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='username'))return res.status(400).json({ok:false,error:'invalid_username'});
      const username=normalizeUsername(body.username);
      if(!username)return res.status(400).json({ok:false,error:'invalid_username'});
      const {data,error}=await db.from('creator_handles').upsert({user_id:uid,username,updated_at:new Date().toISOString()},{onConflict:'user_id'}).select('username').single();
      if(error?.code==='23505')return res.status(409).json({ok:false,error:'username_taken'});
      if(error||data?.username!==username)return res.status(503).json({ok:false,error:'identity_unavailable'});
      return res.status(200).json({ok:true,userId:uid,username:data.username});
    }catch(_){return res.status(503).json({ok:false,error:'identity_unavailable'});}
  };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
module.exports.normalizeUsername=normalizeUsername;
