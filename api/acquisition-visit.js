'use strict';
// Coarse anonymous visit tallies. Not a unique-user metric or proof of an ad click.
const SOURCES = new Set(require('../acquisition.js').SOURCES);
function dbClient() {
  return require('./_lib/confirmed-auth').serviceClient();
}
function createHandler({makeDb=dbClient,env=process.env}={}) {
  return async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if (req.method!=='POST') {res.setHeader('Allow','POST');return res.status(405).json({ok:false});}
    // Preview and arbitrary host traffic must not pollute the production tallies.
    if (env.VERCEL_ENV!=='production') return res.status(204).end();
    if(req.headers?.['sec-gpc']==='1'||req.headers?.dnt==='1')return res.status(204).end();
    const host=String(req.headers?.host||'').toLowerCase();
    if (!['pinastudio.jp','www.pinastudio.jp'].includes(host) || req.headers?.origin!==`https://${host}` || (req.headers?.['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin')) return res.status(403).json({ok:false});
    if (!String(req.headers?.['content-type']||'').toLowerCase().startsWith('application/json')) return res.status(415).json({ok:false});
    let body;
    try { if(typeof req.body==='string' && req.body.length>200)return res.status(400).json({ok:false}); body=typeof req.body==='string'?JSON.parse(req.body):req.body; } catch (_) {return res.status(400).json({ok:false});}
    if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).length!==1 || !SOURCES.has(body.source)) return res.status(400).json({ok:false});
    try {
      const db=makeDb();if(!db)return res.status(503).json({ok:false});
      const {error}=await db.rpc('pina_record_acquisition_visit',{p_source:body.source});
      return error?res.status(503).json({ok:false}):res.status(204).end();
    } catch (_) {return res.status(503).json({ok:false});}
  };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
