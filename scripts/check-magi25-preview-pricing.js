'use strict';
// Explicitly authorized Preview branch only. Reads price endpoint, never submit.
const {MODEL,quote}=require('../api/_lib/magi25-candidate');
const image='https://www.pinastudio.jp/assets/brand/pina-plugin-icon.png';
async function main(env=process.env){
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='codex/magi25')return {skipped:true};
 if(!env.WAVESPEED_API_KEY)throw Error('Authorized WaveSpeed pricing key unavailable');
 let count=0;
 for(const mode of ['text_to_video','image_to_video','reference_to_video'])for(const duration of [4,5,30])for(const generate_audio of [true,false]){
  const input={model:MODEL,mode,prompt:'A paper boat on a calm lake.',duration,resolution:'1080p',generate_audio,
   ...(mode==='image_to_video'?{first_frame_url:image,last_frame_url:image}:{aspect_ratio:'9:16',...(mode==='reference_to_video'?{reference_urls:[image]}:{})})};
  const r=await quote(input,{apiKey:env.WAVESPEED_API_KEY,ownedImage:v=>v===image});
  if(!r.ok||Math.round(r.listUsd*1e6)!==duration*100000)throw Error('MAGI25_QUOTE_FAIL '+mode+' '+duration+'s '+(r.error||'price_changed'));
  count++;
 }
 console.log('MAGI25_QUOTE_SMOKE '+count+'/18 list_matches_public=true');
 return {passed:count,total:18};
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={main};
