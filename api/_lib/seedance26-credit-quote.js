'use strict';
const {quoteSeedance26} = require('./seedance26-quote');
const {calculatePinaSeedance26Credits}=require('./seedance26-pina-price');
const deny = error => ({ok:false,error});
const positive = x => Number.isSafeInteger(x) && x > 0;
async function priceSeedance26(input,policy,deps) {
  const {maxCredits} = policy || {};
  if (!positive(maxCredits) || maxCredits > 100000) return deny('seedance26_credit_policy_missing');
  const quote = await quoteSeedance26(input,deps);
  if (!quote.ok) return quote;
  let credits;
  try { credits=calculatePinaSeedance26Credits(quote.listUsd); }
  catch (_) { return deny('seedance26_quote_invalid'); }
  if (credits > maxCredits) return deny('seedance26_quote_above_limit');
  return {ok:true,credits,...(deps?.includeProviderQuote === true ? {providerQuote:{model:quote.model,currency:'USD',listUsd:quote.listUsd,discountedUsd:quote.usd}} : {})};
}
async function verifySeedance26Credits(input,confirmedCredits,policy,deps) {
  if (!positive(confirmedCredits)) return deny('seedance26_confirmation_missing');
  const current = await priceSeedance26(input,policy,deps);
  if (!current.ok) return current;
  return current.credits !== confirmedCredits
    ? {ok:false,error:'seedance26_credit_cost_changed',credits:current.credits}
    : current;
}
module.exports = {priceSeedance26,verifySeedance26Credits,priceSeedance26Text:priceSeedance26,verifySeedance26TextCredits:verifySeedance26Credits};
