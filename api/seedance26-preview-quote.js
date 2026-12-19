'use strict';
const { priceSeedance26 } = require('./_lib/seedance26-credit-quote');

const { policyFromEnv, canQuoteSeedance26, canStartSeedance26, prepareSeedance26Start } = require('./_lib/seedance26-start-policy');

function createHandler({
  env = process.env,
  authenticate = req => require('./_lib/confirmed-auth').requireConfirmedAuth(req),
  quotePrice = priceSeedance26
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    if (!canQuoteSeedance26(env)) return res.status(404).json({ok:false,error:'not_found'});
    if (req.method !== 'POST') {
      res.setHeader('Allow','POST');
      return res.status(405).json({ok:false,error:'method_not_allowed'});
    }
    const auth = await authenticate(req);
    if (!auth.ok) return res.status(auth.status).json(auth.body);
    if (env.VERCEL_ENV === 'preview' && auth.user?.id !== env.SEEDANCE26_PREVIEW_QUOTE_USER_ID) return res.status(403).json({ok:false,error:'not_allowed'});
    let body;
    try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
    catch { return res.status(400).json({ok:false,error:'invalid_input'}); }
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        typeof body.prompt !== 'string' || body.prompt.length > 25000) {
      return res.status(400).json({ok:false,error:'invalid_input'});
    }
    const request = prepareSeedance26Start(body,{userId:auth.user.id,env});
    if (!request.ok || Object.hasOwn(body,'estimated_credits') || Object.hasOwn(body,'seedance26_quote_fingerprint'))
      return res.status(400).json({ok:false,error:request.error || 'invalid_input'});
    if (env.VERCEL_ENV === 'production') {
      const access=await require('./_lib/video-plan-entitlements').getSeedance25Entitlement(auth.supabase,auth.user.id,{paidOnly:true});
      if (!access.ok) return res.status(503).json({ok:false,error:'plan_check_unavailable'});
      if (!access.allowed||access.freeCreditAccess===true||request.payload.resolution!=='720p'&&!access.hasActiveSubscription) return res.status(403).json({ok:false,error:'seedance26_credits_required'});
    }
    const quoted = await quotePrice(request.input,policyFromEnv(env),{apiKey:env.WAVESPEED_API_KEY});
    if (quoted.ok) return res.status(200).json({ok:true,credits:quoted.credits,fingerprint:request.fingerprint,viewOnly:!canStartSeedance26(env,auth.user.id)});
    const status = ['seedance26_quote_unavailable','seedance26_quote_invalid','seedance26_credit_policy_missing'].includes(quoted.error) ? 503 : 400;
    return res.status(status).json({ok:false,error:quoted.error});
  };
}
module.exports = createHandler();
module.exports.createHandler = createHandler;
