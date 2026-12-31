const coreHandler = require('./_lib/seedance-start.js');
const { isRecoverableWaveSpeedModel:isSeedance26Model } = require('./_lib/happywan-policy');

const { KLING45_MODEL } = require('./_lib/kling45-preview');

const { KLING40_REFERENCE_MODEL } = require('./_lib/kling40-reference');

const { KLING40_TEXT_MODEL } = require('./_lib/kling40-text');

const DEFAULT_MODEL = 'bytedance/seedance-2.0';
const FAST_MODEL = 'bytedance/seedance-2.0-fast';
const LEGACY_LITE_MODEL = 'bytedance/seedance-2.0-lite';
const SEEDANCE_25_MODEL = 'bytedance/seedance-2.5';
const SEEDANCE_25_STANDARD_MODEL = 'bytedance/seedance-2.5-standard';
const ALLOWED_MODELS = new Set([DEFAULT_MODEL, FAST_MODEL, SEEDANCE_25_MODEL, SEEDANCE_25_STANDARD_MODEL, KLING45_MODEL, KLING40_REFERENCE_MODEL, KLING40_TEXT_MODEL]);

function jsonBody(req) {
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body || '{}'); } catch (_) { return {}; }
  }
  return req.body || {};
}

function normalizeModel(value) {
  const requested = String(value || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const migrated = requested === LEGACY_LITE_MODEL ? FAST_MODEL : requested;
  return ALLOWED_MODELS.has(migrated) ? migrated : null;
}

// 2026-08-14: 参照画像入力を持つリクエストを一律503にしていたTEST_BYPASS_USER_ID
// 限定のベータ提供ゲートを解除した(api/upload-reference-image.js参照)。
// 参照画像に対するモデレーション(sexual/minors等)は、この後coreHandler
// (api/_lib/seedance-start.js)側の既存チェックがそのまま引き続き行う。
function createHandler(coreHandler) {
return async function handler(req, res) {
  if (req.method !== 'POST') return coreHandler(req, res);

  const body = jsonBody(req);
  // The 2.6 pilot is deliberately not advertised in the legacy allowed-model list.
  const model = isSeedance26Model(body.model) ? body.model : normalizeModel(body.model);
  if (!model) {
    return res.status(400).json({
      ok: false,
      error: 'unsupported_model',
      message: '対応していない動画モデルです。',
      allowedModels: Array.from(ALLOWED_MODELS)
    });
  }

  req.body = {
    ...body,
    model
  };

  return coreHandler(req, res);
};

}
module.exports = createHandler(coreHandler);
module.exports.createHandler = createHandler;
