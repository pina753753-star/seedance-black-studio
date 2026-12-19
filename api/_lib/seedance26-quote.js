'use strict';
const {prepareSeedance26} = require('./seedance26');
async function quoteSeedance26(input,{apiKey,fetchImpl=globalThis.fetch}={}) {
  const request = prepareSeedance26(input);
  if (!request.ok) return request;
  const unavailable = {ok:false,error:'seedance26_quote_unavailable'};
  if (typeof apiKey !== 'string' || !apiKey.trim()) return unavailable;
  try {
    const r = await fetchImpl('https://api.wavespeed.ai/api/v3/model/price',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+apiKey.trim(),'Content-Type':'application/json'},
      body:JSON.stringify(request.pricingInput)
    });
    if (!r.ok) return unavailable;
    const result = await r.json(), q = result?.data;
    if (result?.code !== 200 || q?.model_id !== request.endpoint || q.currency !== 'USD' ||
        !Number.isFinite(q.price) || !Number.isFinite(q.discounted_price) ||
        q.price <= 0 || q.discounted_price < 0 || q.discounted_price > q.price) return {ok:false,error:'seedance26_quote_invalid'};
    return {ok:true,model:q.model_id,usd:q.discounted_price,listUsd:q.price};
  } catch { return unavailable; }
}
module.exports = {quoteSeedance26};
