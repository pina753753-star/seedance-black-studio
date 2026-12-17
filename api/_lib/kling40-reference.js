'use strict';

const KLING40_REFERENCE_MODEL = 'kwaivgi/kling-v4.0/reference-to-video';
const KLING40_REFERENCE_ENDPOINTS = Object.freeze({ reference: KLING40_REFERENCE_MODEL });
// Pilot estimate, image-only SDR. Undiscounted WaveSpeed $0.157/$0.235 per second;
// 180 JPY/USD, 20% provider buffer + 20 JPY, conservative net 2.44 JPY/credit.
// Not a promise of margin; keep explicit false available as the production kill switch.
const KLING40_REFERENCE_RATES = Object.freeze({ '720p': 20, '1080p': 30 });
const MAX_REFERENCE_IMAGES = 9; // Existing Pina upload UI's limit.
function kling40ReferencePreview(env) {
  return env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'codex/kling40-reference';
}
function kling40ReferenceEnabled(env) {
  if (kling40ReferencePreview(env) || !String(env.WAVESPEED_API_KEY || '').trim()) return false;
  const flag = String(env.KLING40_REFERENCE_ENABLED || '').trim();
  if (flag) return flag === 'true';
  // Same release scope as Kling 4.5. Do not activate in fork or branch deploys.
  return env.VERCEL_ENV === 'production' && env.VERCEL_GIT_REPO_ID === '1242448862'
    && env.VERCEL_GIT_COMMIT_REF === 'main';
}
function kling40ReferenceCredits(duration, resolution) {
  const rate = KLING40_REFERENCE_RATES[resolution];
  if (!Number.isInteger(duration) || duration < 3 || duration > 30 || typeof rate !== 'number') {
    throw new RangeError('Invalid Kling 4.0 duration or resolution');
  }
  return rate * duration;
}
function validateKling40ReferenceImages(body, storageOrigin, bucket) {
  if (['reference_video_asset_id','reference_video_url','reference_video_urls','videos','audios',
    'reference_audio_paths','dance_method','ui_origin','first_frame_url','last_frame_url',
    'frame_images','input_references','referenceUrls','images','keep_original_sound','dynamic_range'
  ].some(key => Object.hasOwn(body, key)) || body.generate_audio === false) {
    return { ok: false, error: 'kling40_reference_unsupported', message: 'Kling 4.0はこの画面では画像リファレンスのみ、音声付きで対応しています。' };
  }
  const images = body.reference_urls;
  if (!Array.isArray(images) || images.length < 1 || images.length > MAX_REFERENCE_IMAGES
      || (body.reference_url !== undefined && body.reference_url !== images[0])) {
    return { ok: false, error: 'kling40_reference_required', message: '参考画像を1〜9枚添付してください。' };
  }
  const prefix = '/storage/v1/object/public/' + encodeURIComponent(bucket) + '/seedance/';
  let valid = false;
  try {
    const origin = new URL(storageOrigin).origin;
    valid = new Set(images).size === images.length && images.every(value => {
      if (typeof value !== 'string' || value !== value.trim()) return false;
      const url = new URL(value);
      return url.protocol === 'https:' && url.origin === origin && !url.username && !url.password
        && !url.search && !url.hash && url.pathname.startsWith(prefix)
        && /^[A-Za-z0-9._-]+\.(?:jpe?g|png)$/i.test(url.pathname.slice(prefix.length));
    });
  } catch (_) {}
  if (!valid) return { ok: false, error: 'kling40_reference_invalid_image', message: '参考画像はPina StudioからJPG・PNGで添付してください。' };
  return { ok: true, images };
}
function buildKling40ReferencePayload({ prompt, images, duration, resolution, aspectRatio }) {
  return { prompt, images, duration, resolution, aspect_ratio: aspectRatio, dynamic_range: 'sdr' };
}

module.exports = { KLING40_REFERENCE_MODEL, KLING40_REFERENCE_ENDPOINTS, KLING40_REFERENCE_RATES,
  kling40ReferencePreview, kling40ReferenceEnabled, kling40ReferenceCredits, validateKling40ReferenceImages, buildKling40ReferencePayload };
