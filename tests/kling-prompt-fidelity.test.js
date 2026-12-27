'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { KLING45_MODEL, buildKling45Payload } = require('../api/_lib/kling45-preview');
const { KLING40_TEXT_MODEL, buildKling40TextPayload } = require('../api/_lib/kling40-text');
const { KLING40_REFERENCE_MODEL, buildKling40ReferencePayload } = require('../api/_lib/kling40-reference');
const { buildProviderPrompt } = require('../api/_lib/video-provider-prompt');

const page = process.env.PINA_GENERATE_HTML || path.join(__dirname, '..', 'generate-prod.html');
const source = fs.readFileSync(page, 'utf8');
const startFn = source.slice(source.indexOf('async function start(){'), source.indexOf('function restoreDraft(){'));
const helperAt = source.indexOf('function showKlingInputChanged(){');
const helper = helperAt < 0 ? '' : source.slice(helperAt, source.indexOf('function hideCreditStatus(){', helperAt));
const prompt = '赤い傘の人物が「またね」と言う。\nカメラは固定。音楽は入れない。';
const refPrompt = '@Image1 を人物、@Image2 を背景にする。\n人物は「またね」と言う。';
const first = 'https://example.com/start.png';
const refs = ['https://example.com/person.png', 'https://example.com/background.jpg'];

function createHarness(model, mode, initialPrompt = prompt) {
  let auth;
  const requests = [];
  const cards = [];
  const messages = [];
  const fields = {
    model: { value: model }, prompt: { value: initialPrompt },
    duration: { value: '5' }, resolution: { value: model === KLING45_MODEL ? '480p' : '720p' },
    aspect: { value: '9:16' }, create: { disabled: false },
    creditStatus: { style: {}, setAttribute() {}, set textContent(value) { messages.push(value); } }
  };
  const context = vm.createContext({
    ...{ KLING45_MODEL, KLING40_TEXT_MODEL }, $: id => fields[id], mode,
    imgAsset: { id: 'first', url: first, status: 'completed' }, urls: [...refs],
    sbLocked: false, kling45ViewOnly: false, kling40TextViewOnly: false,
    kling40ReferenceViewOnly: false, kling40ReferenceRates: {}, kling40TextRates: {},
    REFERENCE_AUDIO_UI_ENABLED: false, LEGACY_REFERENCE_DANCE_ENABLED: false,
    generationRequestInFlight: false, _activePtId: '',
    isKling40ReferenceModel: value => value === KLING40_REFERENCE_MODEL,
    isSeedance25Model: value => value === 'bytedance/seedance-2.5-standard',
    canUseSelectedSeedance25: () => true,
    validKling40ImageUrl: () => true, currentModeAssetList: () => [],
    persistDraft() {}, hideCreditStatus() {}, isComboBlocked: () => false,
    getToken: () => new Promise(resolve => { auth = resolve; }),
    updateCreditUi: () => { fields.create.disabled = false; return 100; },
    getBalance: async () => 1000,
    _ptInsertCard: card => cards.push(card), _ptShowAccepted() {},
    _ptStartPoll() {}, _ptUpdateCardId() {}, syncReferenceAudioUi() {},
    syncReferenceDanceUi() {}, loadPendingTasks() {}, clearAcceptedGenerationInputs() {},
    localStorage: { setItem() {} }, extractPollingUrl: () => '',
    fetch: async (url, options) => {
      assert.equal(url, '/api/seedance-start');
      requests.push(JSON.parse(options.body));
      return { ok: true, status: 200, json: async () => ({ jobId: 'mock-id' }) };
    }
  });
  const selector=source.slice(source.indexOf('const SEEDANCE26_MODEL='),source.indexOf('function seedance26Snapshot()'));
  vm.runInContext(selector + helper + startFn, context);
  return { fields, context, requests, cards, messages, proceed: () => auth('fake-user-token') };
}

for (const [label, change] of [
  ['edited Japanese prompt', h => { h.fields.prompt.value += ' ズームは禁止。'; }],
  ['replacement first frame', h => { h.context.imgAsset = { id: 'new', url: 'https://example.com/new.png', status: 'completed' }; }],
  ['changed mode and model', h => { h.context.mode = 'text_to_video'; h.fields.model.value = 'bytedance/seedance-2.5-standard'; }]
]) {
  test('Kling 4.5 refuses stale submission after ' + label, async () => {
    const h = createHarness(KLING45_MODEL, 'image_to_video');
    const pending = h.context.start();
    change(h);
    h.proceed();
    await pending;
    assert.equal(h.requests.length, 0);
    assert.equal(h.cards.length, 0);
    assert.equal(h.fields.create.disabled, false);
    assert.match(h.messages[0], /クレジットは消費されていません/);
  });
}

test('Kling 4.5 checks changes while balance lookup is pending, not only during auth', async () => {
  const h = createHarness(KLING45_MODEL, 'text_to_video');
  h.context.getBalance = async () => { h.fields.prompt.value += ' 背景は夜。'; return 1000; };
  const pending = h.context.start();
  h.proceed();
  await pending;
  assert.equal(h.requests.length, 0);
  assert.equal(h.cards.length, 0);
});

test('Kling 4.0 refuses to send a prompt with reordered references', async () => {
  const h = createHarness(KLING40_REFERENCE_MODEL, 'reference_to_video', refPrompt);
  const pending = h.context.start();
  h.context.urls.reverse();
  h.proceed();
  await pending;
  assert.equal(h.requests.length, 0);
  assert.equal(h.cards.length, 0);
});

for (const [model, mode, input] of [
  [KLING45_MODEL, 'text_to_video', prompt],
  [KLING45_MODEL, 'image_to_video', prompt],
  [KLING40_TEXT_MODEL, 'text_to_video', prompt],
  [KLING40_REFERENCE_MODEL, 'reference_to_video', refPrompt],
  ['bytedance/seedance-2.5-standard', 'text_to_video', prompt]
]) {
  test(mode + ': forwards confirmed prompt for ' + model, async () => {
    const h = createHarness(model, mode, input);
    const pending = h.context.start();
    h.proceed();
    await pending;
    assert.equal(h.requests.length, 1);
    assert.equal(h.requests[0].prompt, input);
    assert.equal(h.cards[0].prompt, input);
    const body = h.requests[0];
    if (model === KLING45_MODEL) {
      const providerPrompt = buildProviderPrompt({ model, prompt: body.prompt, generateAudio: true });
      const payload = buildKling45Payload({ prompt: providerPrompt, mode, firstFrameUrl: body.first_frame_url, duration: 5, resolution: '480p', aspectRatio: '9:16' });
      assert.equal(payload.prompt, input);
      if (mode === 'image_to_video') assert.equal(payload.image, first);
    }
    if (model === KLING40_TEXT_MODEL) {
      assert.equal(buildKling40TextPayload({ prompt: body.prompt, duration: 5, resolution: '720p', aspectRatio: '9:16' }).prompt, input);
    }
    if (model === KLING40_REFERENCE_MODEL) {
      const payload = buildKling40ReferencePayload({ prompt: body.prompt, images: body.reference_urls, duration: 5, resolution: '720p', aspectRatio: '9:16' });
      assert.equal(payload.prompt, input);
      assert.deepEqual(payload.images, refs);
    }
  });
}
