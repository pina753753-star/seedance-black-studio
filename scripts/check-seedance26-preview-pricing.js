'use strict';
// A branch-scoped, read-only WaveSpeed pricing smoke test in the authorized
// Vercel Preview environment. Never calls inference, mutates data or emits keys.
// It is not a substitute for the authenticated browser and database tests.
const { priceSeedance26 } = require('../api/_lib/seedance26-credit-quote');
const { canQuoteSeedance26, policyFromEnv } = require('../api/_lib/seedance26-start-policy');
const { SEEDANCE_26_MODEL, SEEDANCE_26_FLASH_MODEL } = require('../api/_lib/seedance26');
const branch = 'codex/seedance26-standard-preview';
const sample = 'https://www.pinastudio.jp/assets/brand/pina-plugin-icon.png';
const modes = ['text_to_video','image_to_video','reference_to_video'];
const variants = [
  [SEEDANCE_26_MODEL, {'720p':38,'1080p':95,'4k':152}],
  [SEEDANCE_26_FLASH_MODEL, {'480p':8,'720p':16,'1080p':32}]
];
async function main(env = process.env, price = priceSeedance26, report = console.log) {
  if (env.VERCEL_ENV !== 'preview' || env.VERCEL_GIT_COMMIT_REF !== branch) return {skipped:true};
  if (!variants.every(([model])=>canQuoteSeedance26(env,model)) ||
      env.SEEDANCE26_PREVIEW_GENERATION !== 'false' ||
      env.SEEDANCE26_GENERATION_ENABLED !== 'false' ||
      env.SEEDANCE26_FLASH_GENERATION_ENABLED !== 'false') throw Error('seedance26_preview_config_not_read_only');
  const cases = [];
  for (const [model,rates] of variants) for (const mode of modes) for (const [resolution,rate] of Object.entries(rates)) {
    for (const duration of [4,5,30]) {
      const input = {model,mode,resolution,duration,generate_audio:duration===5,prompt:'A static abstract geometric shape in soft light.',
        ...(mode==='image_to_video' ? {first_frame_url:sample,last_frame_url:sample} : {aspect_ratio:'16:9'}),
        ...(mode==='reference_to_video' ? {reference_urls:[sample]} : {})};
      cases.push({input,expectedList:rate*duration/100});
    }
  }
  let next=0, passed=0;
  async function worker() {
    while (next<cases.length) {
      const {input,expectedList}=cases[next++];
      const label=[input.model,input.mode,input.resolution,input.duration,input.generate_audio?'audio':'silent'].join(' ');
      const result=await price(input,policyFromEnv(env),{apiKey:env.WAVESPEED_API_KEY,includeProviderQuote:true});
      const q=result?.providerQuote;
      if(!result?.ok || q?.model!==input.model+'/'+input.mode.replaceAll('_','-') || q?.currency!=='USD' ||
        !Number.isFinite(q.listUsd)||Math.abs(q.listUsd-expectedList)>0.000001 ||
        !Number.isFinite(q.discountedUsd)||q.discountedUsd<0||q.discountedUsd>q.listUsd ||
        !Number.isSafeInteger(result.credits)||result.credits<=0) {
        report('SEEDANCE26_QUOTE_FAIL '+label+' '+(result?.error==='seedance26_quote_unavailable'?'unavailable':'invalid_or_price_changed'));
        continue;
      }
      passed++;
      // The repository is public. The approved price bounds are checked here,
      // but private account discounts and quote payloads never enter build logs.
      report('SEEDANCE26_QUOTE_OK '+label+' list_matches_public=true effective_within_list=true');
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  report('SEEDANCE26_QUOTE_SMOKE '+passed+'/'+cases.length);
  if(passed!==cases.length)throw Error('seedance26_preview_quote_smoke_failed');
  return {passed,total:cases.length};
}
if(require.main===module)main().catch(()=>{console.error('SEEDANCE26_QUOTE_SMOKE_FAILED');process.exitCode=1;});
module.exports={main};
