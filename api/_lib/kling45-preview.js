'use strict';

const KLING45_MODEL = 'kwaivgi/kling-v4.5-preview';
const KLING45_ENDPOINTS = Object.freeze({
  text: KLING45_MODEL + '/text-to-video',
  image: KLING45_MODEL + '/image-to-video',
  reference: KLING45_MODEL + '/reference-to-video'
});
// Proposed rollout-only prices, based on WaveSpeed's published $0.066/$0.246 per second.
// Price map is served by the generation endpoint, not duplicated in the browser.
const KLING45_CREDITS_PER_SECOND = Object.freeze({ '480p': 15, '1080p': 35 });
function kling45UiPreview(env = process.env) {
  return env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'codex/kling45-preview';
}
function kling45Enabled(env = process.env) {
  if (kling45UiPreview(env) || !String(env.WAVESPEED_API_KEY || '').trim()) return false;
  // Explicit project settings still win, including an emergency off switch.
  const flag = String(env.KLING45_PREVIEW_ENABLED || '').trim();
  if (flag) return flag === 'true';
  // Only turn on the feature in Pina Studio's authorized Git production release.
  return env.VERCEL_ENV === 'production'
    && env.VERCEL_GIT_REPO_ID === '1242448862'
    && env.VERCEL_GIT_COMMIT_REF === 'main';
}
function kling45Credits(duration, resolution) {
  const rate = KLING45_CREDITS_PER_SECOND[resolution];
  if (!Number.isInteger(duration) || duration < 3 || duration > 45 || typeof rate !== 'number') {
    throw new RangeError('Invalid Kling 4.5 duration or resolution');
  }
  return rate * duration;
}
function buildKling45Payload({ prompt, duration, resolution, mode, aspectRatio, firstFrameUrl }) {
  const base = { prompt, duration, resolution };
  return mode === 'image_to_video' ? { ...base, image: firstFrameUrl } : { ...base, aspect_ratio: aspectRatio };
}
module.exports = { KLING45_MODEL, KLING45_ENDPOINTS, KLING45_CREDITS_PER_SECOND, kling45Enabled, kling45UiPreview, kling45Credits, buildKling45Payload };
