'use strict';
const { createHash } = require('node:crypto');
const { prepareSeedance26, SEEDANCE_26_MODEL, SEEDANCE_26_FLASH_MODEL, isSeedance26Model } = require('./seedance26');
const { priceSeedance26 } = require('./seedance26-credit-quote');
const { callbackOrigin } = require('./seedance26-submit-adapter');

function policyFromEnv(env) {
  const raw=env.SEEDANCE26_QUOTE_MAX_CREDITS;
  if (!/^\d{1,6}$/.test(raw ?? '')) return null;
  const maxCredits=Number(raw);
  return maxCredits>0&&maxCredits<=100000 ? {maxCredits} : null;
}

function canQuoteSeedance26(env, model=SEEDANCE_26_MODEL) {
  if(!isSeedance26Model(model))return false;
  if(model===SEEDANCE_26_FLASH_MODEL && env.SEEDANCE26_FLASH_QUOTE_ENABLED!=='true')return false;
  if (!env.WAVESPEED_API_KEY || !policyFromEnv(env)) return false;
  if (env.VERCEL_ENV === 'production') return env.SEEDANCE26_GENERATION_ENABLED === 'true';
  return env.VERCEL_ENV === 'preview' && env.SEEDANCE26_PREVIEW_QUOTE === 'true' && !!env.SEEDANCE26_PREVIEW_QUOTE_USER_ID;
}
function canStartSeedance26(env, userId, model=SEEDANCE_26_MODEL) {
  if(model===SEEDANCE_26_FLASH_MODEL && env.SEEDANCE26_FLASH_GENERATION_ENABLED!=='true')return false;
  // Production requires an independently verified release flag. Preview only
  // allows the designated confirmed account and remains unavailable by default.
  if(!canQuoteSeedance26(env,model)||!callbackOrigin(env))return false;
  if (env.VERCEL_ENV === 'production') return true;
  return env.VERCEL_ENV === 'preview' && env.SEEDANCE26_PREVIEW_GENERATION === 'true' &&
    typeof userId === 'string' && !!userId && userId === env.SEEDANCE26_PREVIEW_QUOTE_USER_ID;
}
const { isOwnedSeedance26Image } = require('./seedance26-owned-images');
const fields = new Set(['model','mode','prompt','duration','resolution','aspect_ratio','generate_audio',
  'estimated_credits','seedance26_quote_fingerprint','client_request_id','first_frame_url','last_frame_url','reference_urls']);
function prepareSeedance26Start(body, context) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(k=>!fields.has(k)) ||
      typeof body.prompt !== 'string' || body.prompt.length > 25000) {
    return {ok:false,error:'seedance26_unsupported_input'};
  }
  const {estimated_credits,seedance26_quote_fingerprint,client_request_id,...input} = body;
  if(client_request_id!==undefined&&(typeof client_request_id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(client_request_id)))return {ok:false,error:'seedance26_invalid_request_id'};
  const prepared = prepareSeedance26(input);
  if (!prepared.ok) return prepared;
  const images = [prepared.payload.image,prepared.payload.last_image,...(prepared.payload.reference_images || [])].filter(Boolean);
  if (images.some(url=>!isOwnedSeedance26Image(url,context))) return {ok:false,error:'seedance26_upload_required'};
  // Stale-ui integrity marker, not an authorization or a price approval:
  // the server always requotes and requires exact credit equality.
  const fingerprint = createHash('sha256').update(JSON.stringify(prepared.pricingInput)).digest('hex');
  return {...prepared,fingerprint,input};
}
async function resolveSeedance26StartPrice(request, body, env, quotePrice = priceSeedance26) {
  if (body.seedance26_quote_fingerprint !== request.fingerprint) return {ok:false,error:'seedance26_quote_stale',status:409};
  const quote = await quotePrice(request.input, policyFromEnv(env), {apiKey:env.WAVESPEED_API_KEY});
  if (!quote.ok) return {...quote,status:503};
  if (quote.credits !== body.estimated_credits) return {ok:false,error:'seedance26_credit_cost_changed',credits:quote.credits,status:409};
  return quote;
}
module.exports = { SEEDANCE_26_MODEL, SEEDANCE_26_FLASH_MODEL, isSeedance26Model, policyFromEnv, canQuoteSeedance26, canStartSeedance26, prepareSeedance26Start, prepareSeedance26TextStart:prepareSeedance26Start, resolveSeedance26StartPrice };
