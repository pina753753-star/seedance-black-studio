'use strict';
const PERIODS=new Set([1,7,30]);
function createHandler({authenticate=req=>require('./_lib/confirmed-auth').requireConfirmedAuth(req),authorize=auth=>require('./admin-finance').authorizeAdmin(auth)}={}) {
  return async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({ok:false});}
    const days=Number(req.query?.days||7);if(!PERIODS.has(days))return res.status(400).json({ok:false,error:'invalid_period'});
    try {
      const auth=await authenticate(req);if(!auth.ok)return res.status(auth.status).json(auth.body);
      if(!(await authorize(auth)).ok)return res.status(403).json({ok:false});
      const {data,error}=await auth.supabase.rpc('pina_acquisition_summary',{p_days:days});
      if(error||!Array.isArray(data))return res.status(503).json({ok:false,error:'analytics_unavailable'});
      // Whitelist the aggregate columns, never relay arbitrary DB output.
      const sources=new Set(require('../acquisition.js').SOURCES);
      const fields=['visits','signups','confirmed','started','completed','buyers'];
      const rows=data.map(row=>({source:sources.has(row.source)?row.source:'unknown',...Object.fromEntries(fields.map(k=>[k,Number(row[k]||0)]))}));
      if(rows.some(row=>fields.some(k=>!Number.isSafeInteger(row[k])||row[k]<0)))return res.status(503).json({ok:false,error:'analytics_unavailable'});
      return res.status(200).json({ok:true,days,rows});
    } catch (_) {return res.status(503).json({ok:false,error:'analytics_unavailable'});}
  };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
