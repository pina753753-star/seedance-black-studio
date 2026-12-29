'use strict';

// Central capability registry for video generation models.
//
// Safety rules:
// - Only entries with enabledForGeneration=true may be accepted by production code.
// - candidate models remain disabled until their live OpenRouter metadata, pricing,
//   request shape, and a no-credit request preview have been reviewed.
// - null means unverified and MUST NOT be interpreted as supported.

const { KLING45_MODEL, KLING45_ENDPOINTS } = require('./kling45-preview');

const { KLING40_REFERENCE_MODEL, KLING40_REFERENCE_ENDPOINTS } = require('./kling40-reference');

const { KLING40_TEXT_MODEL, KLING40_TEXT_ENDPOINTS } = require('./kling40-text');

const MODEL_STATUS = Object.freeze({
  ACTIVE: 'active',
  CANDIDATE: 'candidate',
  NOT_FOUND_IN_OFFICIAL_SNAPSHOT: 'not_found_in_official_snapshot'
});

const VIDEO_MODELS = Object.freeze({
  [KLING40_TEXT_MODEL]: Object.freeze({
    id: KLING40_TEXT_MODEL,
    displayName: 'Kling 4.0',
    provider: 'wavespeed',
    providerModels: KLING40_TEXT_ENDPOINTS,
    status: MODEL_STATUS.ACTIVE,
    enabledForGeneration: true,
    metadataConfidence: 'provider_documented_flag_required',
    durations: Object.freeze({ min: 3, max: 30, integerOnly: true }),
    resolutions: Object.freeze(['720p', '1080p']),
    aspectRatios: Object.freeze(['9:16', '16:9', '1:1', '21:9']),
    modes: Object.freeze(['text_to_video']),
    generateAudio: Object.freeze({ supported: true, currentDefault: true, canDisable: false }),
    pricingProfile: 'kling40_text_v1',
    notes: Object.freeze(['Text only; attachments, HDR and 4K are not enabled.'])
  }),

  [KLING40_REFERENCE_MODEL]: Object.freeze({
    id: KLING40_REFERENCE_MODEL,
    displayName: 'Kling 4.0',
    provider: 'wavespeed',
    providerModels: KLING40_REFERENCE_ENDPOINTS,
    status: MODEL_STATUS.ACTIVE,
    enabledForGeneration: true,
    metadataConfidence: 'provider_documented_flag_required',
    durations: Object.freeze({ min: 3, max: 30, integerOnly: true }),
    resolutions: Object.freeze(['720p', '1080p']),
    aspectRatios: Object.freeze(['9:16', '16:9', '1:1', '21:9', 'auto']),
    modes: Object.freeze(['reference_to_video']),
    generateAudio: Object.freeze({ supported: true, currentDefault: true, canDisable: false }),
    pricingProfile: 'kling40_image_reference_v1',
    notes: Object.freeze(['Image references only; video, voice, HDR and 4K are not enabled.'])
  }),

  [KLING45_MODEL]: Object.freeze({
    id: KLING45_MODEL,
    displayName: 'Kling 4.5 Preview',
    provider: 'wavespeed',
    providerModels: KLING45_ENDPOINTS,
    status: MODEL_STATUS.ACTIVE,
    enabledForGeneration: true,
    metadataConfidence: 'provider_documented_preview_flag_required',
    durations: Object.freeze({ min: 3, max: 45, integerOnly: true }),
    resolutions: Object.freeze(['480p', '1080p']),
    aspectRatios: Object.freeze(['9:16', '16:9', '1:1', '4:3', '3:4', '21:9', 'auto']),
    modes: Object.freeze(['text_to_video', 'image_to_video', 'reference_to_video']),
    unsupportedCombinations: Object.freeze([
      Object.freeze({ mode: 'text_to_video', aspectRatio: 'auto' }),
      Object.freeze({ mode: 'image_to_video', aspectRatio: 'auto' })
    ]),
    generateAudio: Object.freeze({ supported: true, currentDefault: true, canDisable: false }),
    pricingProfile: 'kling45_wave_preview_v1',
    notes: Object.freeze(['480p is Draft Mode; draft-to-video is not integrated.'])
  }),

  'bytedance/seedance-2.0': Object.freeze({
    id: 'bytedance/seedance-2.0',
    displayName: 'Seedance 2.0',
    provider: 'openrouter',
    status: MODEL_STATUS.ACTIVE,
    enabledForGeneration: true,
    metadataConfidence: 'production_verified',
    durations: Object.freeze({ min: 1, max: 15, integerOnly: true }),
    resolutions: Object.freeze(['480p', '720p', '1080p']),
    aspectRatios: Object.freeze(['9:16', '16:9', '1:1', '4:3', '3:4']),
    modes: Object.freeze(['text_to_video', 'image_to_video', 'reference_to_video', 'storyboard']),
    generateAudio: Object.freeze({ supported: true, currentDefault: true }),
    pricingProfile: 'seedance_standard_v1',
    notes: Object.freeze([])
  }),

  'bytedance/seedance-2.0-fast': Object.freeze({
    id: 'bytedance/seedance-2.0-fast',
    displayName: 'Seedance 2.0 Fast',
    provider: 'openrouter',
    status: MODEL_STATUS.ACTIVE,
    enabledForGeneration: true,
    metadataConfidence: 'production_verified',
    durations: Object.freeze({ min: 4, max: 15, integerOnly: true }),
    resolutions: Object.freeze(['480p', '720p']),
    aspectRatios: Object.freeze(['9:16', '16:9', '1:1', '4:3', '3:4']),
    modes: Object.freeze(['text_to_video', 'image_to_video', 'reference_to_video', 'storyboard']),
    generateAudio: Object.freeze({ supported: true, currentDefault: true }),
    pricingProfile: 'seedance_fast_v1',
    unsupportedCombinations: Object.freeze([
      Object.freeze({ mode: 'reference_to_video', resolution: '1080p' })
    ]),
    notes: Object.freeze(['OpenRouter supports Fast at 480p/720p only; 1080p is rejected before charging.'])
  }),

  'bytedance/seedance-2.0-lite': Object.freeze({
    id: 'bytedance/seedance-2.0-lite',
    displayName: 'Seedance 2.0 Lite',
    provider: 'openrouter',
    status: MODEL_STATUS.ACTIVE,
    enabledForGeneration: true,
    metadataConfidence: 'production_verified',
    durations: Object.freeze({ min: 1, max: 15, integerOnly: true }),
    resolutions: Object.freeze(['480p', '720p', '1080p']),
    aspectRatios: Object.freeze(['9:16', '16:9', '1:1', '4:3', '3:4']),
    modes: Object.freeze(['text_to_video', 'image_to_video', 'reference_to_video', 'storyboard']),
    generateAudio: Object.freeze({ supported: true, currentDefault: true }),
    pricingProfile: 'seedance_lite_v1',
    unsupportedCombinations: Object.freeze([
      Object.freeze({ mode: 'reference_to_video', resolution: '1080p' })
    ]),
    notes: Object.freeze(['Reference-to-video at 1080p is blocked by the existing production flow.'])
  }),

  // Keep the legacy ID assigned to the Turbo path. Existing drafts and tasks
  // already store this value for WaveSpeed Turbo, so reusing it for the
  // standard endpoint would silently change their selected model.
  'bytedance/seedance-2.5': Object.freeze({
    id: 'bytedance/seedance-2.5',
    canonicalSlug: 'bytedance/seedance-2.5/text-to-video-turbo',
    displayName: 'Seedance 2.5 Turbo',
    provider: 'wavespeed',
    providerModels: Object.freeze({
      text: 'bytedance/seedance-2.5/text-to-video-turbo',
      image: 'bytedance/seedance-2.5/image-to-video-turbo',
      motion: 'bytedance/seedance-2.5/motion-control'
    }),
    status: MODEL_STATUS.ACTIVE,
    enabledForGeneration: true,
    metadataConfidence: 'live_wavespeed_model_schema_2026-10-15',
    durations: Object.freeze({ type: 'integer_range', min: 4, max: 30, integerOnly: true }),
    resolutions: Object.freeze(['720p', '1080p']),
    aspectRatios: Object.freeze(['16:9', '4:3', '1:1', '3:4', '9:16', '21:9']),
    modes: Object.freeze(['text_to_video', 'image_to_video', 'reference_to_video', 'storyboard']),
    frameImages: Object.freeze(['first_frame', 'last_frame']),
    inputReferences: Object.freeze(['image_url', 'audio_url', 'video_url']),
    inputReferenceLimit: 50,
    generateAudio: Object.freeze({ supported: true, currentDefault: true }),
    seed: Object.freeze({ supported: true }),
    pricingProfile: 'seedance_2_5_v1',
    notes: Object.freeze([
      'WaveSpeed Turbo schema was verified on 2026-08-29.',
      'WaveSpeed Motion Control schema was verified on 2026-10-15.',
      'The legacy Pina model ID is intentionally retained for existing Turbo drafts and tasks.',
      'Video and audio references are recorded as capabilities but are not exposed by the normal generation UI.',
      'AI video editing remains a separate application flow and is not enabled by this model entry.'
    ])
  }),

  'bytedance/seedance-2.5-standard': Object.freeze({
    id: 'bytedance/seedance-2.5-standard',
    canonicalSlug: 'bytedance/seedance-2.5/text-to-video',
    displayName: 'Seedance 2.5',
    provider: 'wavespeed',
    providerModels: Object.freeze({
      text: 'bytedance/seedance-2.5/text-to-video',
      image: 'bytedance/seedance-2.5/image-to-video'
    }),
    status: MODEL_STATUS.ACTIVE,
    enabledForGeneration: true,
    metadataConfidence: 'live_wavespeed_model_schema_2026-08-29',
    durations: Object.freeze({ type: 'integer_range', min: 4, max: 30, integerOnly: true }),
    resolutions: Object.freeze(['480p', '720p']),
    aspectRatios: Object.freeze(['16:9', '4:3', '1:1', '3:4', '9:16', '21:9']),
    modes: Object.freeze(['text_to_video', 'image_to_video', 'reference_to_video', 'storyboard']),
    frameImages: Object.freeze(['first_frame', 'last_frame']),
    inputReferences: Object.freeze(['image_url', 'audio_url', 'video_url']),
    inputReferenceLimit: 50,
    generateAudio: Object.freeze({ supported: true, currentDefault: true }),
    seed: Object.freeze({ supported: true }),
    pricingProfile: 'seedance_2_5_v1',
    notes: Object.freeze([
      'WaveSpeed standard schema was verified on 2026-08-29.',
      'This ID is separate from the legacy Turbo ID so tasks and history never mix the two variants.',
      'Pina limits the standard variant to 480p/720p until separate 1080p pricing is approved.',
      'AI video editing remains a separate application flow and is not enabled by this model entry.'
    ])
  }),

  'kwaivgi/kling-v3.0-pro': Object.freeze({
    id: 'kwaivgi/kling-v3.0-pro',
    canonicalSlug: 'kwaivgi/kling-v3.0-pro-20260429',
    displayName: 'Kling v3.0 Pro',
    provider: 'openrouter',
    status: MODEL_STATUS.CANDIDATE,
    enabledForGeneration: false,
    metadataConfidence: 'live_openrouter_video_models_api',
    durations: Object.freeze({ type: 'integer_range', min: 3, max: 15, integerOnly: true }),
    resolutions: Object.freeze(['720p']),
    aspectRatios: Object.freeze(['16:9', '9:16', '1:1']),
    sizes: Object.freeze(['1280x720', '720x1280', '720x720']),
    modes: Object.freeze(['text_to_video', 'image_to_video']),
    frameImages: Object.freeze(['first_frame', 'last_frame']),
    inputReferences: null,
    generateAudio: Object.freeze({ supported: true, currentDefault: null }),
    seed: Object.freeze({ supported: false }),
    allowedPassthroughParameters: Object.freeze(['negative_prompt', 'cfg_scale']),
    pricingSkus: Object.freeze({
      durationSeconds: '0.112',
      durationSecondsWithAudio: '0.168',
      textToVideoDurationSeconds480p: '0.112',
      textToVideoDurationSeconds720p: '0.112',
      imageToVideoDurationSeconds720p: '0.112',
      textToVideoDurationSeconds1080p: '0.112',
      imageToVideoDurationSeconds1080p: '0.112'
    }),
    pricingProfile: null,
    notes: Object.freeze([
      'Metadata was retrieved from the authenticated OpenRouter video models API on 2026-07-14.',
      'Only 720p is enabled in the capability definition because supported_resolutions contains only 720p.',
      '480p and 1080p pricing SKU keys do not override the supported_resolutions capability field.',
      'Reference-to-video is unverified because no formal input-reference capability field was returned.',
      'Pricing values are metadata only and are not connected to credit calculation.'
    ])
  }),

  'openai/sora-2-pro': Object.freeze({
    id: 'openai/sora-2-pro',
    canonicalSlug: 'openai/sora-2-pro-20260320',
    displayName: 'Sora 2 Pro',
    provider: 'openrouter',
    status: MODEL_STATUS.CANDIDATE,
    enabledForGeneration: false,
    metadataConfidence: 'live_openrouter_video_models_api',
    durations: Object.freeze({ type: 'discrete', values: Object.freeze([4, 8, 12, 16, 20]) }),
    resolutions: Object.freeze(['720p', '1080p']),
    aspectRatios: Object.freeze(['16:9', '9:16']),
    sizes: Object.freeze(['1280x720', '1080x1920', '1920x1080', '720x1280']),
    modes: Object.freeze(['text_to_video']),
    frameImages: null,
    inputReferences: null,
    generateAudio: Object.freeze({ supported: true, currentDefault: null }),
    seed: Object.freeze({ supported: false }),
    allowedPassthroughParameters: Object.freeze(['quality', 'style']),
    pricingSkus: Object.freeze({
      durationSeconds720p: '0.30',
      durationSeconds1024p: '0.50',
      durationSeconds1080p: '0.50'
    }),
    pricingProfile: null,
    notes: Object.freeze([
      'Metadata was retrieved from the authenticated OpenRouter video models API on 2026-07-14.',
      'Duration support is discrete: 4, 8, 12, 16, or 20 seconds.',
      'The existing global 1-15 integer validation must not be used for this model.',
      '1024p appears in pricing metadata but not in supported_resolutions, so it is not enabled.',
      'Image-to-video and reference-to-video remain unverified.',
      'Pricing values are metadata only and are not connected to credit calculation.',
      'Before enabling this model, credit pricing must be redesigned because long high-resolution jobs such as 20s at 1080p can greatly exceed the current 400-credit cap.'
    ])
  }),

  'x-ai/grok-imagine-video': Object.freeze({
    id: 'x-ai/grok-imagine-video',
    canonicalSlug: 'x-ai/grok-imagine-video-20260512',
    displayName: 'Grok Imagine Video',
    provider: 'openrouter',
    status: MODEL_STATUS.CANDIDATE,
    enabledForGeneration: false,
    metadataConfidence: 'live_openrouter_video_models_api',
    durations: Object.freeze({ type: 'integer_range', min: 1, max: 15, integerOnly: true }),
    fps: 24,
    resolutions: Object.freeze(['480p', '720p']),
    aspectRatios: Object.freeze(['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3']),
    sizes: Object.freeze([
      '854x480', '1280x720', '480x854', '720x1280', '480x480', '720x720',
      '640x480', '960x720', '480x640', '720x960', '720x480', '1080x720',
      '480x720', '720x1080'
    ]),
    modes: Object.freeze(['text_to_video', 'image_to_video']),
    frameImages: Object.freeze(['first_frame']),
    inputReferences: null,
    generateAudio: null,
    seed: null,
    allowedPassthroughParameters: Object.freeze([]),
    pricingSkus: Object.freeze({
      centsPerImageInput: '0.2',
      centsPerVideoOutputSecond480p: '5',
      centsPerVideoOutputSecond720p: '7'
    }),
    pricingProfile: null,
    notes: Object.freeze([
      'Metadata was retrieved from the authenticated OpenRouter video models API on 2026-07-14.',
      'The model officially exists in the OpenRouter video models API.',
      'The description mentions reference-conditioned generation, but no formal input-reference capability field was returned.',
      'Reference-to-video therefore remains disabled and inputReferences remains null.',
      'Audio support was not supplied as a confirmed boolean and remains null.',
      'Pricing values are metadata only and are not connected to credit calculation.'
    ])
  })
});

const ACTIVE_MODEL_IDS = Object.freeze(
  Object.values(VIDEO_MODELS)
    .filter((model) => model.enabledForGeneration === true)
    .map((model) => model.id)
);

function getVideoModel(modelId) {
  return VIDEO_MODELS[String(modelId || '').trim()] || null;
}

function isGenerationEnabledModel(modelId) {
  const model = getVideoModel(modelId);
  return Boolean(model && model.enabledForGeneration === true);
}

module.exports = {
  MODEL_STATUS,
  VIDEO_MODELS,
  ACTIVE_MODEL_IDS,
  getVideoModel,
  isGenerationEnabledModel
};
