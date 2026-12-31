'use strict';
const {isMagi25Model,canQuoteMagi25,canStartMagi25,prepareMagi25Start,quoteMagi25,magi25PaidCredits}=require('./_lib/magi25-policy');
const { priceSeedance26 } = require('./_lib/seedance26-credit-quote');

const { policyFromEnv, canQuoteSeedance26, canStartSeedance26, prepareSeedance26Start } = require('./_lib/seedance26-start-policy');

function createHandler({
  env = process.env,
  authenticate = req => require('./_lib/confirmed-auth').requireConfirmedAuth(req),
  quotePrice = priceSeedance26,
  magiQuote = quoteMagi25
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    if (!canQuoteSeedance26(env) && !canQuoteMagi25(env)) return res.status(404).json({ok:false,error:'not_found'});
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
    const isMagi25=isMagi25Model(body.model);
    if(!(isMagi25?canQuoteMagi25(env):canQuoteSeedance26(env,body.model)))return res.status(404).json({ok:false,error:'not_found'});
    const request = (isMagi25?prepareMagi25Start:prepareSeedance26Start)(body,{userId:auth.user.id,env});
    if (!request.ok || Object.hasOwn(body,'estimated_credits') || Object.hasOwn(body,'seedance26_quote_fingerprint'))
      return res.status(400).json({ok:false,error:request.error || 'invalid_input'});
    let eligiblePaidCredits;
    if (env.VERCEL_ENV === 'production') {
      const access=await require('./_lib/video-plan-entitlements').getSeedance25Entitlement(auth.supabase,auth.user.id,{paidOnly:true});
      if (!access.ok) return res.status(503).json({ok:false,error:'plan_check_unavailable'});
      // Keep rejection reasons separate without weakening the entitlement.
      if (access.error === 'account_restricted' || access.error === 'payment_risk_hold')
        return res.status(403).json({ok:false,error:'seedance26_account_check_required'});
      if ((isMagi25||['1080p','4k'].includes(request.payload.resolution)) && !access.hasActiveSubscription)
        return res.status(403).json({ok:false,error:'seedance26_subscription_required'});
      if (!access.allowed || access.freeCreditAccess === true)
        return res.status(403).json({ok:false,error:'seedance26_credits_required'});
      // Only include a known eligible paid pool; never use the aggregate balance.
      if(isMagi25){const paid=await magi25PaidCredits(auth.supabase,auth.user.id,access);if(!paid.ok)return res.status(503).json(paid);eligiblePaidCredits=paid.credits;}
      else if (Number.isSafeInteger(access.eligiblePaidCredits) && access.eligiblePaidCredits >= 0) eligiblePaidCredits=access.eligiblePaidCredits;
    }
    // Only the confirmed, designated Preview owner can inspect the numerical provider quote.
    const includeProviderQuote = env.VERCEL_ENV === 'preview';
    const quoted = isMagi25?await magiQuote(request,{userId:auth.user.id,env},{apiKey:env.WAVESPEED_API_KEY}):await quotePrice(request.input,policyFromEnv(env),{apiKey:env.WAVESPEED_API_KEY,includeProviderQuote});
    if (quoted.ok) return res.status(200).json({ok:true,credits:quoted.credits,fingerprint:request.fingerprint,viewOnly:!(isMagi25?canStartMagi25(env):canStartSeedance26(env,auth.user.id,request.input.model)),...(eligiblePaidCredits===undefined?{}:{eligiblePaidCredits}),...(includeProviderQuote && quoted.providerQuote ? {providerQuote:quoted.providerQuote} : {})});
    const status = ['magi25_quote_unavailable','magi25_quote_invalid','magi25_quote_changed','seedance26_quote_unavailable','seedance26_quote_invalid','seedance26_credit_policy_missing'].includes(quoted.error) ? 503 : 400;
    return res.status(status).json({ok:false,error:quoted.error});
  };
}
module.exports = createHandler();
module.exports.createHandler = createHandler;
