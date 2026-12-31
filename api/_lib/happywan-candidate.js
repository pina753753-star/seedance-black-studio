'use strict';
// Request schema and read-only pricing. Never submits a generation.
// Verified WaveSpeed public schema 2026-12-31. Live Pina quote and license gate remain.
const {calculatePinaSeedance26Credits: creditsForUsd} = require('./seedance26-pina-price');
const MODEL = 'alibaba/happywan';
const ENDPOINTS = Object.freeze({
  text_to_video: MODEL + '/text-to-video',
  image_to_video: MODEL + '/image-to-video',
  reference_to_video: MODEL + '/reference-to-video'
});
const RATIOS = ['16:9','9:16','1:1','4:3','3:4','21:9'];
const deny = error => ({ok:false,error});
function prepare(input, {ownedImage = () => false} = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      input.model !== MODEL || !Object.hasOwn(ENDPOINTS,input.mode)) return deny('happywan_mode');
  const {mode,prompt,duration,resolution,aspect_ratio,generate_audio} = input;
  const fields = ['model','mode','prompt','duration','resolution','aspect_ratio','generate_audio'];
  if(mode==='image_to_video') fields.push('first_frame_url','last_frame_url');
  if(mode==='reference_to_video') fields.push('reference_urls');
  if(Object.keys(input).some(key=>!fields.includes(key))) return deny('happywan_unsupported_input');
  if(typeof prompt!=='string' || !prompt.trim() || !['480p','720p','1080p'].includes(resolution) ||
     !Number.isInteger(duration) || duration<2 || duration>45 || typeof generate_audio!=='boolean') return deny('happywan_options');
  const payload={prompt,duration,resolution,generate_audio};
  const isOwned = value => {
    try {
      const url = new URL(value);
      return typeof value==='string' && value.trim()===value && url.protocol==='https:' &&
        !url.username && !url.password && !url.hash && ownedImage(value)===true;
    } catch {return false;}
  };
  if(mode==='image_to_video') {
    if(!isOwned(input.first_frame_url) || (Object.hasOwn(input,'last_frame_url')&&!isOwned(input.last_frame_url))) return deny('happywan_frames');
    if(aspect_ratio!==undefined && !RATIOS.includes(aspect_ratio)) return deny('happywan_aspect');
    payload.image=input.first_frame_url;
    if(Object.hasOwn(input,'last_frame_url')) payload.last_image=input.last_frame_url;
    if(aspect_ratio!==undefined) payload.aspect_ratio=aspect_ratio;
  } else {
    if(!RATIOS.includes(aspect_ratio)) return deny('happywan_aspect');
    payload.aspect_ratio=aspect_ratio;
    if(mode==='reference_to_video') {
      // Pina's existing upload/UI maximum is intentionally 9, not provider maximum 50.
      const images=input.reference_urls;
      if(!Array.isArray(images)||images.length<1||images.length>9||Array.from(images).some(v=>!isOwned(v))) return deny('happywan_references');
      payload.reference_images=[...images];
    }
  }
  const endpoint=ENDPOINTS[mode],listUsd=duration*({'480p':5,'720p':10,'1080p':20}[resolution])/100;
  return {ok:true,endpoint,payload,listUsd,credits:creditsForUsd(listUsd)};
}
async function quote(input,{ownedImage,apiKey,fetchImpl=globalThis.fetch}={}) {
  const prepared=prepare(input,{ownedImage});
  if(!prepared.ok)return prepared;
  if(typeof apiKey!=='string'||!apiKey.trim())return deny('happywan_quote_unavailable');
  try {
    const response=await fetchImpl('https://api.wavespeed.ai/api/v3/model/price',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+apiKey.trim(),'Content-Type':'application/json'},
      body:JSON.stringify({model_id:prepared.endpoint,input:prepared.payload})
    });
    if(!response.ok)return deny('happywan_quote_unavailable');
    const result=await response.json(),q=result?.data;
    if(result?.code!==200||q?.model_id!==prepared.endpoint||q.currency!=='USD'||
       !Number.isFinite(q.price)||!Number.isFinite(q.discounted_price)||
       q.discounted_price<0||q.discounted_price>q.price||
       Math.round(q.price*1e6)<Math.round(prepared.listUsd*1e6))return deny('happywan_quote_invalid');
    if(creditsForUsd(q.price)>prepared.credits)return deny('happywan_quote_changed');
    return {ok:true,endpoint:prepared.endpoint,credits:prepared.credits,listUsd:q.price,providerQuote:{model:q.model_id,currency:'USD',listUsd:q.price,discountedUsd:q.discounted_price}};
  } catch {return deny('happywan_quote_unavailable');}
}
module.exports={MODEL,ENDPOINTS,prepare,quote};
