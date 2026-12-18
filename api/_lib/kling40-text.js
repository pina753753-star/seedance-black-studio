'use strict';

const { KLING40_REFERENCE_RATES, kling40ReferenceCredits } = require('./kling40-reference');

const KLING40_TEXT_MODEL = 'kwaivgi/kling-v4.0/text-to-video';
const KLING40_TEXT_ENDPOINTS = Object.freeze({ text: KLING40_TEXT_MODEL });
// WaveSpeed's undiscounted SDR text rates match image-only Reference.
const KLING40_TEXT_RATES = KLING40_REFERENCE_RATES;
const kling40TextCredits = kling40ReferenceCredits;

function kling40TextPreview(env) {
  return env.VERCEL_ENV === 'preview' && env.VERCEL_GIT_COMMIT_REF === 'codex/kling40-text';
}
function kling40TextEnabled(env) {
  if (kling40TextPreview(env) || !String(env.WAVESPEED_API_KEY || '').trim()) return false;
  const flag = String(env.KLING40_TEXT_ENABLED || '').trim();
  if (flag && flag !== 'true') return false;
  return env.VERCEL_ENV === 'production' && env.VERCEL_GIT_REPO_ID === '1242448862'
    && env.VERCEL_GIT_COMMIT_REF === 'main';
}

function validateKling40TextInput(body) {
  if (['reference_url', 'reference_urls', 'referenceUrls', 'images', 'image', 'image_url',
    'first_frame_url', 'last_frame_url', 'frame_images', 'input_references',
    'reference_video_asset_id', 'reference_video_url', 'reference_video_urls', 'videos', 'video', 'video_url',
    'reference_audio_paths', 'reference_audio_sync_mode', 'audios', 'audio_url', 'audio',
    'dance_method', 'ui_origin', 'dynamic_range', 'keep_original_sound'
  ].some(key => Object.hasOwn(body, key)) || (Object.hasOwn(body, 'generate_audio') && body.generate_audio !== true)) {
    return { ok: false, error: 'kling40_text_unsupported', message: 'Kling 4.0のテキスト生成は添付なし・音声付き・SDRに対応しています。' };
  }
  return { ok: true };
}

function buildKling40TextPayload({ prompt, duration, resolution, aspectRatio }) {
  return { prompt, duration, resolution, aspect_ratio: aspectRatio, dynamic_range: 'sdr' };
}

module.exports = { KLING40_TEXT_MODEL, KLING40_TEXT_ENDPOINTS, KLING40_TEXT_RATES,
  kling40TextCredits, kling40TextPreview, kling40TextEnabled, validateKling40TextInput, buildKling40TextPayload };
