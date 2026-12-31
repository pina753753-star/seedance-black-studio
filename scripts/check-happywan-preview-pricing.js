'use strict';
// Preview-only read-only account pricing check: no submission, upload, DB, or credits.
const {MODEL,ENDPOINTS,quote,prepare}=require('../api/_lib/happywan-candidate');
const image='https://www.pinastudio.jp/assets/brand/pina-plugin-icon.png';
async function main(env=process.env,fetchImpl=globalThis.fetch){
 if(env.VERCEL_GIT_COMMIT_REF!=='codex/happywan-preview')return {skipped:true};
 if(env.VERCEL_ENV!=='preview' || env.VERCEL_GIT_REPO_ID!=='1242448862')throw Error('HappyWan check must run only on authorized preview branch');
 if(!env.WAVESPEED_API_KEY)throw Error('HappyWan authorized pricing key unavailable');
 let count=0;
 for(const mode of Object.keys(ENDPOINTS))for(const resolution of ['480p','720p','1080p'])for(const duration of [2,5,45]){
   const input={model:MODEL,mode,prompt:'An original still life of a paper boat on a calm lake.',duration,resolution,aspect_ratio:'16:9',generate_audio:duration!==2};
   if(mode==='image_to_video')input.first_frame_url=image;
   if(mode==='reference_to_video')input.reference_urls=[image];
   const ownedImage=url=>url===image;
   const expected=prepare(input,{ownedImage}),result=await quote(input,{ownedImage,apiKey:env.WAVESPEED_API_KEY,fetchImpl});
   if(!expected.ok||!result.ok||Math.round(result.listUsd*1e6)!==Math.round(expected.listUsd*1e6)||result.credits!==expected.credits)throw Error('HAPPYWAN_QUOTE_FAIL '+mode+' '+resolution+' '+duration+'s '+(result.error||'list_price_changed'));
   console.log('HAPPYWAN_QUOTE_OK '+mode+' '+resolution+' '+duration+'s list_matches_public=true cost_within_budget=true');
   count++;
 }
 console.log('HAPPYWAN_QUOTE_SMOKE '+count+'/27');
 return {passed:count,total:27};
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1});
module.exports={main};
