'use strict';
const SEEDANCE_26_MODEL = 'bytedance/seedance-2.6';
const endpoints = Object.freeze({
  text_to_video: SEEDANCE_26_MODEL + '/text-to-video',
  image_to_video: SEEDANCE_26_MODEL + '/image-to-video',
  reference_to_video: SEEDANCE_26_MODEL + '/reference-to-video'
});
const rates = Object.freeze({ '720p': 38, '1080p': 95, '4k': 152 });
const ratios = Object.freeze(['16:9', '9:16', '4:3', '3:4', '1:1', '21:9']);
const base = ['model', 'mode', 'prompt', 'resolution', 'duration', 'aspect_ratio', 'generate_audio'];
const deny = error => ({ok:false,error});
const https = value => {
  if (typeof value !== 'string' || value.trim() !== value) return false;
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.hash; }
  catch { return false; }
};
function prepareSeedance26(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      input.model !== SEEDANCE_26_MODEL || !Object.hasOwn(endpoints,input.mode)) return deny('seedance26_mode');
  const {mode,prompt,resolution,duration,aspect_ratio,generate_audio} = input;
  const fields = mode === 'image_to_video' ? ['first_frame_url','last_frame_url'] : mode === 'reference_to_video' ? ['reference_urls'] : [];
  if (Object.keys(input).some(x => !base.includes(x) && !fields.includes(x))) return deny('seedance26_unsupported_input');
  if (typeof prompt !== 'string' || !prompt.trim()) return deny('seedance26_prompt');
  if (!Number.isInteger(duration) || duration < 4 || duration > 30 || !Object.hasOwn(rates,resolution) ||
      typeof generate_audio !== 'boolean' ||
      (mode === 'image_to_video' ? Object.hasOwn(input,'aspect_ratio') : !ratios.includes(aspect_ratio))) return deny('seedance26_options');
  const payload = {prompt,duration,resolution,generate_audio,output_format:'mp4'};
  if (mode === 'image_to_video') {
    if (!https(input.first_frame_url) || (Object.hasOwn(input,'last_frame_url') && !https(input.last_frame_url))) return deny('seedance26_frames');
    payload.image = input.first_frame_url;
    if (Object.hasOwn(input,'last_frame_url')) payload.last_image = input.last_frame_url;
  } else {
    payload.aspect_ratio = aspect_ratio;
    if (mode === 'reference_to_video') {
      const refs = input.reference_urls;
      if (!Array.isArray(refs) || refs.length < 1 || refs.length > 9 || Array.from(refs).some(x => !https(x))) return deny('seedance26_references');
      // The caller must verify owned uploads. HTTPS validation alone is not authorization.
      payload.reference_images = [...refs];
    }
  }
  const endpoint = endpoints[mode];
  return {ok:true,endpoint,payload,pricingInput:{model_id:endpoint,input:payload},listPriceUsdCents:rates[resolution]*duration};
}
module.exports = {SEEDANCE_26_MODEL,prepareSeedance26};
