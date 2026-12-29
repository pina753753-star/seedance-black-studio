'use strict';

const { createHash } = require('node:crypto');
const { KLING45_MODEL, kling45Credits, kling45Enabled } = require('./kling45-preview');
const { calculatePinaSeedance26Credits } = require('./seedance26-pina-price');
const ENDPOINT = KLING45_MODEL + '/reference-to-video';
const LIST_RATE_MICROS = Object.freeze({ '480p': 66000, '1080p': 246000 });
const ASPECTS = Object.freeze(['auto','16:9','9:16','1:1','4:3','3:4','21:9']);
const preview = env => env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'codex/kling45-reference';
function enabled(env = process.env) {
  const flag=String(env.KLING45_REFERENCE_ENABLED || '').trim();
  return !preview(env) && kling45Enabled(env) && (!flag || flag === 'true')
    && env.VERCEL_ENV === 'production' && env.VERCEL_GIT_REPO_ID === '1242448862' && env.VERCEL_GIT_COMMIT_REF === 'main';
}
function ownerPrefix(userId) {
  return typeof userId === 'string' && userId ? 'seedance/kling45-reference/' + createHash('sha256').update(userId).digest('hex') + '/' : null;
}
function ownedImage(value, { userId, storageOrigin, bucket='reference-images' }={}) {
  try {
    const owner = ownerPrefix(userId);
    if (!owner || typeof value !== 'string' || value.trim() !== value) return false;
    const url = new URL(value), prefix = '/storage/v1/object/public/' + encodeURIComponent(bucket) + '/' + owner;
    return url.protocol === 'https:' && url.origin === new URL(storageOrigin).origin && !url.username && !url.password
      && !url.search && !url.hash && url.pathname.startsWith(prefix)
      && /^[A-Za-z0-9._-]+\.(?:jpe?g|png)$/i.test(url.pathname.slice(prefix.length));
  } catch { return false; }
}
const deny = (error, message) => ({ok:false,error,message});
function validate(body, context) {
  const allowed = new Set(['model','mode','prompt','duration','duration_seconds','resolution','aspect_ratio','aspectRatio','generate_audio','reference_url','reference_urls','estimated_credits']);
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !allowed.has(key))
    || body.generate_audio !== true || body.model !== KLING45_MODEL || body.mode !== 'reference_to_video') {
    return deny('kling45_reference_unsupported','Kling 4.5のリファレンスは画像のみ、音声付きで対応しています。');
  }
  const images = body.reference_urls;
  if (!Array.isArray(images) || images.length < 1 || images.length > 9 || new Set(images).size !== images.length
      || (body.reference_url !== undefined && body.reference_url !== images[0])) {
    return deny('kling45_reference_required','参考画像を1〜9枚添付してください。');
  }
  if (!Array.from(images).every(value => ownedImage(value,context))) return deny('kling45_reference_invalid_image','Kling 4.5を選択してから参考画像をJPG・PNGで添付してください。');
  return {ok:true,images:[...images]};
}
function payload({prompt,images,duration,resolution,aspectRatio}) {
  if (typeof prompt !== 'string' || !prompt.trim() || !ASPECTS.includes(aspectRatio)
    || !Array.isArray(images) || images.length<1 || images.length>9) throw new RangeError('Invalid Kling 4.5 reference payload');
  kling45Credits(duration,resolution);
  return {prompt,images:[...images],duration,resolution,aspect_ratio:aspectRatio};
}
// Only a price request; never submit generation here. Reject wrong model,
// missing currency/discount, a misleadingly low list quote or any increase
// beyond Pina's conservative reserve. Never price using a promotional discount.
async function quote(input,{apiKey,fetchImpl=globalThis.fetch}={}) {
  if (typeof apiKey !== 'string' || !apiKey.trim()) return deny('kling45_reference_quote_unavailable','見積もりを確認できません。');
  try {
    const response=await fetchImpl('https://api.wavespeed.ai/api/v3/model/price',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+apiKey.trim(),'Content-Type':'application/json'},
      body:JSON.stringify({model_id:ENDPOINT,input})
    });
    if(!response.ok) return deny('kling45_reference_quote_unavailable','見積もりを確認できません。');
    const r=await response.json(),q=r?.data;
    const minimum=LIST_RATE_MICROS[input.resolution]*input.duration;
    if(r?.code!==200 || q?.model_id!==ENDPOINT || q.currency!=='USD' || !Number.isFinite(q.price)
      || !Number.isFinite(q.discounted_price) || q.discounted_price<0 || q.discounted_price>q.price
      || !Number.isSafeInteger(minimum) || Math.round(q.price*1e6)<minimum) {
      return deny('kling45_reference_quote_invalid','見積もりを確認できません。');
    }
    const credits=kling45Credits(input.duration,input.resolution);
    if(calculatePinaSeedance26Credits(q.price)>credits) return deny('kling45_reference_quote_changed','料金が変更されました。生成は開始していません。');
    return {ok:true,credits,priceUsd:q.price};
  } catch { return deny('kling45_reference_quote_unavailable','見積もりを確認できません。'); }
}
module.exports={ENDPOINT,LIST_RATE_MICROS,ASPECTS,preview,enabled,ownerPrefix,ownedImage,validate,payload,quote};
