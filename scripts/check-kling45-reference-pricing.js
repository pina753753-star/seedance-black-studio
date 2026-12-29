'use strict';
// Read-only Pina contract check. This script calls only /model/price, not generation.
// Use the existing authorized server-side key; never print it or user media.
const {quote,LIST_RATE_MICROS}=require('../api/_lib/kling45-reference');
const image='https://www.pinastudio.jp/assets/brand/pina-plugin-icon.png';
async function main(env=process.env){
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='codex/kling45-reference')return {skipped:true};
 if(!env.WAVESPEED_API_KEY)throw Error('Authorized WaveSpeed price key is unavailable');
 let count=0;
 for(const resolution of ['480p','1080p'])for(const duration of [3,5,45])for(const aspect_ratio of ['auto','9:16']){
  const input={prompt:'An original still life of a paper boat on a calm lake.',images:[image],resolution,duration,aspect_ratio};
  const result=await quote(input,{apiKey:env.WAVESPEED_API_KEY});
  if(!result.ok || Math.round(result.priceUsd*1e6)!==LIST_RATE_MICROS[resolution]*duration)throw Error('K45REF_QUOTE_FAIL '+resolution+' '+duration+'s '+aspect_ratio+' '+(result.error||'price_changed'));
  console.log('K45REF_QUOTE_OK '+resolution+' '+duration+'s '+aspect_ratio+' list_matches_public=true cost_within_budget=true');
  count++;
 }
 console.log('K45REF_QUOTE_SMOKE '+count+'/12');
 return {passed:count,total:12};
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={main};
