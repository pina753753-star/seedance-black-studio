'use strict';

// USD list quote (not the current provider discount) -> Pina credits.
// Existing Pina reserve convention: plan FX 180, 20% variable reserve + JPY 20.
// JPY 2.40 net/credit budgets for the old 10%-off Ultimate plan, tax-exclusive
// sales and standard domestic Stripe Payments + Billing with tax on fees.
// This budgets cost and operating reserve, not a profit or exchange-rate guarantee.
const SEEDANCE26_PINA_PRICE_POLICY = Object.freeze({
  yenPerDollar: 180, reserveBps: 12000, fixedReserveYen: 20,
  netCreditMilliYen: 2400, stepCredits: 5
});

function calculatePinaSeedance26Credits(listPriceUsd) {
  if (!Number.isFinite(listPriceUsd) || listPriceUsd <= 0) {
    throw Object.assign(new RangeError('Invalid Seedance 2.6 USD list quote'), {code: 'seedance26_quote_invalid'});
  }
  const usdMicros = Math.ceil(listPriceUsd * 1e6);
  if (!Number.isSafeInteger(usdMicros)) {
    throw Object.assign(new RangeError('Seedance 2.6 USD quote exceeds precision'), {code: 'seedance26_quote_invalid'});
  }
  const {yenPerDollar, reserveBps, fixedReserveYen, netCreditMilliYen, stepCredits} = SEEDANCE26_PINA_PRICE_POLICY;
  // Integer units: denominator contains 10^6 USD micros, 10^4 bps, /10^3 milli-yen.
  const scale = 10000000n;
  const numerator = BigInt(usdMicros) * BigInt(yenPerDollar) * BigInt(reserveBps)
    + BigInt(fixedReserveYen) * scale * 1000n;
  const denominator = scale * BigInt(netCreditMilliYen) * BigInt(stepCredits);
  const credits = (numerator + denominator - 1n) / denominator * BigInt(stepCredits);
  if (credits > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw Object.assign(new RangeError('Seedance 2.6 credit quote exceeds precision'), {code: 'seedance26_quote_invalid'});
  }
  return Number(credits);
}

module.exports = { calculatePinaSeedance26Credits, SEEDANCE26_PINA_PRICE_POLICY };
