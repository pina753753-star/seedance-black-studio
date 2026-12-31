const { randomUUID } = require('node:crypto');
const { readSubscriptionAccess, taskRequiresWatermark } = require('./_lib/credit-access');
const { createClient } = require('@supabase/supabase-js');
const { requireConfirmedAuth } = require('./_lib/confirmed-auth.js');

const OPENROUTER_VIDEO_ENDPOINT = 'https://openrouter.ai/api/v1/videos';
const WAVESPEED_RESULT_BASE = 'https://api.wavespeed.ai/api/v3/predictions';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://jflpjsdjmlkmkqfahxwy.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || '';
const VIDEO_BUCKET = process.env.FLOWVID_VIDEO_BUCKET || 'reference-images';
const CREDIT_RATE = 110;
const {isRecoverableWaveSpeedModel:isSeedance26Model}=require('./_lib/happywan-policy');
const SEEDANCE26_MODES = Object.freeze({
  text_to_video: 'text-to-video', image_to_video: 'image-to-video', reference_to_video: 'reference-to-video'
});
function isSeedance26(task) { return isSeedance26Model(task?.model); }
function seedance26Tracking(task) {
  const id = task?.api_task_id;
  return isSeedance26(task) && task.api_provider === 'wavespeed' &&
    typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id) &&
    Object.hasOwn(SEEDANCE26_MODES, task.mode) &&
    task.polling_url === `${WAVESPEED_RESULT_BASE}/${id}/result`;
}
function seedance26ResultMatches(task, body) {
  return seedance26Tracking(task) && body?.code === 200 && body.data?.id === task.api_task_id &&
    body.data.model === task.model + '/' + SEEDANCE26_MODES[task.mode] &&
    (body.data.urls?.get === undefined || body.data.urls.get === task.polling_url);
}
function seedance26Output(body) {
  const outputs = body?.data?.outputs;
  if (!Array.isArray(outputs) || outputs.length !== 1 || typeof outputs[0] !== 'string') return null;
  try {
    const u = new URL(outputs[0]);
    return u.protocol === 'https:' && !u.username && !u.password && !isStatusEndpointUrl(outputs[0]) ? outputs[0] : null;
  } catch (_) { return null; }
}
function seedance26PublicVideo(url) {
  try {
    const u = new URL(url), expected = new URL(SUPABASE_URL);
    return u.protocol === 'https:' && u.origin === expected.origin &&
      u.pathname.startsWith('/storage/v1/object/public/' + VIDEO_BUCKET + '/') &&
      !u.pathname.includes('/watermark-inputs/') && !u.username && !u.password;
  } catch (_) { return false; }
}
function exactSeedance26Query(q, expectedTask) {
  return expectedTask ? q.eq('id', expectedTask.id).eq('user_id', expectedTask.user_id)
    .eq('model', expectedTask.model).eq('api_provider', 'wavespeed') : q;
}
function seedance26Waiting(task) {
  return {ok:true,done:false,jobStatus:'processing',jobId:task.api_task_id};
}
async function seedance26SavedResponse(db, task, requiresWatermark) {
  try {
    const result = await exactSeedance26Query(db.from('generation_tasks')
      .select('id,user_id,model,api_provider,api_task_id,polling_url,mode,status,settings,output_url,watermarked_url,credit_cost')
      .eq('api_task_id', task.api_task_id), task).maybeSingle();
    const row = result.data;
    if (result.error || !row || !seedance26Tracking(row) || row.settings?.watermark_required !== requiresWatermark) return {status:503,body:{ok:false,error:'state_unavailable'}};
    if (row.status === 'completed') {
      const saved = requiresWatermark ? row.watermarked_url : row.output_url;
      if (!seedance26PublicVideo(saved)) return {status:503,body:{ok:false,error:'artifact_unavailable'}};
      const check = await verifyPublicObject(saved);
      if (!check.ok) return {status:503,body:{ok:false,error:'artifact_unavailable'}};
      return {status:200,body:{ok:true,done:true,status:'completed',jobStatus:'completed',jobId:row.api_task_id,
        videoUrl:saved,finalCredits:row.credit_cost,estimatedCredits:row.credit_cost}};
    }
    if (['failed','expired','cancelled','canceled'].includes(row.status)) {
      const r = await db.rpc('seedance26_request_state',{p_user_id:row.user_id,p_request_id:null,p_task_id:row.id});
      if (r.error || r.data?.state !== 'failed') return {status:503,body:{ok:false,error:'state_unavailable'}};
      return {status:200,body:{ok:false,done:false,jobStatus:'failed',jobId:row.api_task_id,
        refunded:r.data.refunded===true,noCharge:r.data.noCharge===true,error:'generation_failed'}};
    }
    return {status:200,body:seedance26Waiting(row)};
  } catch (_) { return {status:503,body:{ok:false,error:'state_unavailable'}}; }
}
const RESULT_WAIT_MIN_MS = 5 * 60 * 1000;
const RESULT_WAIT_MIN_ATTEMPTS = 5;
const RESULT_ATTEMPT_MIN_INTERVAL_MS = 10 * 1000;

// Keeps only the status fields generate-prod.html's client-side `failed()`
// fallback reads (d.response?.status / d.response?.data?.status) and drops
// everything else — including any video URL OpenRouter's raw payload may
// carry (output_url, download links, etc.) — so a free-plan response never
// exposes the unwatermarked video outside of `videoUrl`.
function sanitizeOpenRouterDataForFreeUser(data) {
  if (!data || typeof data !== 'object') return null;
  const safe = { status: data.status ?? null };
  if (data.data && typeof data.data === 'object') {
    safe.data = { status: data.data.status ?? null };
  }
  return safe;
}

function validWatermarkUrl(url) {
  const value = String(url || '').trim();
  if (!/^https:\/\//i.test(value)) return '';
  if (/\.(mp4|mov|webm)(\?|$)/i.test(value)) return value;
  if (/\/storage\/v1\/object\/public\//i.test(value)) return value;
  return '';
}

// ---- cost-based credit settlement ----

function extractCostUsd(data) {
  if (!data || typeof data !== 'object') return null;
  for (const key of ['cost', 'cost_usd', 'total_cost']) {
    const v = Number(data[key]);
    if (Number.isFinite(v) && v > 0) return v;
  }
  if (data.usage && typeof data.usage === 'object') {
    for (const key of ['cost', 'total_cost', 'cost_usd']) {
      const v = Number(data.usage[key]);
      if (Number.isFinite(v) && v > 0) return v;
    }
  }
  for (const key of ['response', 'data']) {
    if (data[key] && typeof data[key] === 'object') {
      const found = extractCostUsd(data[key]);
      if (found) return found;
    }
  }
  return null;
}

// Refund delta back to the pools it was originally consumed from, in reverse
// consumption order (purchased → free → subscription).
// Only video_generation transactions with negative amounts are used to reconstruct
// the original breakdown; any other reason is excluded.
// If the breakdown cannot be determined, the balance is left unchanged.
async function creditDeltaRefund(db, userId, taskId, amount) {
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) return;

  // Reconstruct original consumption breakdown from credit_transactions
  const { data: origTx, error: txError } = await db
    .from('credit_transactions')
    .select('credit_type,amount')
    .eq('related_task_id', taskId)
    .eq('reason', 'video_generation');

  if (txError || !origTx || origTx.length === 0) {
    console.warn('[seedance-status] credit_delta_refund_skipped', {
      taskId,
      reason: 'usage_breakdown_unavailable'
    });
    return;
  }

  // Accumulate per-pool consumption (negative amounts only)
  let usedSub = 0, usedFree = 0, usedPurchased = 0;
  for (const tx of origTx) {
    const a = Number(tx.amount || 0);
    if (!Number.isFinite(a) || a >= 0) continue; // skip non-negative rows
    const abs = Math.abs(a);
    if (tx.credit_type === 'subscription') usedSub      += abs;
    else if (tx.credit_type === 'free')    usedFree     += abs;
    else if (tx.credit_type === 'purchased') usedPurchased += abs;
  }

  const usedTotal = usedSub + usedFree + usedPurchased;
  if (usedTotal === 0) {
    console.warn('[seedance-status] credit_delta_refund_skipped', {
      taskId,
      reason: 'usage_breakdown_unavailable'
    });
    return;
  }

  // Guard: refund must not exceed what was originally consumed
  if (amount > usedTotal) {
    console.warn('[seedance-status] credit_delta_refund_skipped', {
      taskId,
      reason: 'usage_breakdown_unavailable'
    });
    return;
  }

  // Distribute refund in reverse consumption order: purchased → free → subscription
  let remaining = amount;
  const refundPurchased    = Math.min(remaining, usedPurchased); remaining -= refundPurchased;
  const refundFree         = Math.min(remaining, usedFree);      remaining -= refundFree;
  const refundSubscription = Math.min(remaining, usedSub);       remaining -= refundSubscription;

  // Integrity check: remaining must be 0 after distribution
  if (remaining !== 0) {
    console.warn('[seedance-status] credit_delta_refund_skipped', {
      taskId,
      reason: 'usage_breakdown_unavailable'
    });
    return;
  }

  // Read current balance
  const { data: bal, error: balError } = await db
    .from('credit_balances')
    .select('subscription_credits,free_credits,purchased_credits')
    .eq('user_id', userId)
    .maybeSingle();
  if (balError || !bal) {
    console.warn('[seedance-status] credit_delta_refund_skipped', {
      taskId,
      reason: 'usage_breakdown_unavailable'
    });
    return;
  }

  // Capture read values for optimistic lock WHERE conditions
  const currentSubscription = Number(bal.subscription_credits || 0);
  const currentFree         = Number(bal.free_credits         || 0);
  const currentPurchased    = Number(bal.purchased_credits    || 0);

  // Build update payload — only touch pools that receive a refund
  const updateFields = { updated_at: new Date().toISOString() };
  if (refundSubscription > 0) updateFields.subscription_credits = currentSubscription + refundSubscription;
  if (refundFree         > 0) updateFields.free_credits          = currentFree         + refundFree;
  if (refundPurchased    > 0) updateFields.purchased_credits     = currentPurchased    + refundPurchased;

  // Optimistic lock: WHERE includes all three read values so a concurrent change
  // causes 0 rows to be matched, preventing double-update.
  const { data: updateResult, error: updateError } = await db
    .from('credit_balances')
    .update(updateFields)
    .eq('user_id', userId)
    .eq('subscription_credits', currentSubscription)
    .eq('free_credits',         currentFree)
    .eq('purchased_credits',    currentPurchased)
    .select('user_id');

  if (updateError || !Array.isArray(updateResult) || updateResult.length !== 1) {
    console.warn('[seedance-status] credit_delta_refund_skipped', {
      taskId,
      reason: 'concurrent_balance_update'
    });
    return;
  }

  // Record per-pool refund transactions — only after confirmed balance update
  const txRows = [];
  if (refundSubscription > 0) txRows.push({ user_id: userId, amount: refundSubscription, credit_type: 'subscription', reason: 'cost_based_refund', related_task_id: taskId });
  if (refundFree         > 0) txRows.push({ user_id: userId, amount: refundFree,         credit_type: 'free',         reason: 'cost_based_refund', related_task_id: taskId });
  if (refundPurchased    > 0) txRows.push({ user_id: userId, amount: refundPurchased,     credit_type: 'purchased',    reason: 'cost_based_refund', related_task_id: taskId });
  if (txRows.length) {
    const { error: insertError } = await db.from('credit_transactions').insert(txRows);
    if (insertError) {
      console.warn('[seedance-status] credit_delta_refund_ledger_failed', { taskId });
    }
  }
}

// Charge additional delta. Returns shortfall (0 if fully charged).
async function creditDeltaCharge(db, userId, taskId, amount) {
  if (amount <= 0) return 0;
  try {
    const { data: bal } = await db.from('credit_balances')
      .select('free_credits,subscription_credits,purchased_credits')
      .eq('user_id', userId).maybeSingle();
    if (!bal) return amount;

    const sub = Number(bal.subscription_credits || 0);
    const free = Number(bal.free_credits || 0);
    const purch = Number(bal.purchased_credits || 0);
    const available = sub + free + purch;
    const charge = Math.min(amount, available);
    const shortfall = amount - charge;

    if (charge > 0) {
      let rem = charge;
      const fromSub = Math.min(rem, sub); rem -= fromSub;
      const fromFree = Math.min(rem, free); rem -= fromFree;
      const fromPurch = Math.min(rem, purch);
      await db.from('credit_balances').update({
        subscription_credits: sub - fromSub,
        free_credits: free - fromFree,
        purchased_credits: purch - fromPurch,
        updated_at: new Date().toISOString()
      }).eq('user_id', userId);
      const txRows = [];
      if (fromSub > 0) txRows.push({ user_id: userId, amount: -fromSub, credit_type: 'subscription', reason: 'cost_based_adjustment', related_task_id: taskId });
      if (fromFree > 0) txRows.push({ user_id: userId, amount: -fromFree, credit_type: 'free', reason: 'cost_based_adjustment', related_task_id: taskId });
      if (fromPurch > 0) txRows.push({ user_id: userId, amount: -fromPurch, credit_type: 'purchased', reason: 'cost_based_adjustment', related_task_id: taskId });
      if (txRows.length) await db.from('credit_transactions').insert(txRows);
    }
    if (shortfall > 0) {
      // Log shortfall; do NOT go negative
      await db.from('credit_transactions').insert({
        user_id: userId, amount: -shortfall, credit_type: 'purchased',
        reason: 'cost_based_shortfall', related_task_id: taskId
      }).catch(() => {});
    }
    return shortfall;
  } catch (_) {
    return amount;
  }
}

// Atomically claims the completed task, settles the credit delta, and
// writes credit metadata to generation_tasks.settings.credit_settlement.
async function processFinalCredits(db, resolvedJobId, costUsd, videoUrl, watermarkedUrl = null, expectedTask = null) {
  if (expectedTask && (!seedance26Tracking(expectedTask) || typeof expectedTask.settings?.watermark_required !== 'boolean' ||
    (expectedTask.settings.watermark_required && !watermarkedUrl) || !seedance26PublicVideo(watermarkedUrl || videoUrl))) return null;
  if (!db || !resolvedJobId) return null;
  try {
    const { data: task } = await exactSeedance26Query(db
      .from('generation_tasks')
      .select('id,user_id,credit_cost,status,prompt,mode,settings')
      .eq('api_task_id', resolvedJobId)
      .in('status', ['queued', 'processing']), expectedTask)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!task) return null;

    // Remove result_wait from settings on successful completion (only if present)
    const settingsUpdate = task.settings && typeof task.settings === 'object' && !Array.isArray(task.settings) && 'result_wait' in task.settings
      ? { settings: (({ result_wait, ...rest }) => rest)(task.settings) }
      : {};

    // Atomic claim — only matches non-terminal states so concurrent polls cannot
    // both succeed: the second caller finds status='completed' and gets 0 rows.
    const { data: claimed } = await db
      .from('generation_tasks')
      .update({ status: 'completed', output_url: watermarkedUrl || videoUrl, ...(watermarkedUrl ? { watermarked_url: watermarkedUrl } : {}), ...settingsUpdate, updated_at: new Date().toISOString() })
      .eq('id', task.id)
      .in('status', ['queued', 'processing'])
      .select('id');
    if (!claimed || claimed.length === 0) return null;

    const estimatedCredits = Number(task.credit_cost || 0);
    const finalCredits = estimatedCredits;
    const delta = 0;
    const shortfall = 0;

    const taskPrompt = String(task.prompt || '').trim();
    const creditMeta = {
      estimated_credits: estimatedCredits,
      final_credits: finalCredits,
      cost_usd: costUsd ?? null,
      credit_rate: CREDIT_RATE,
      pricing_mode: 'fixed_displayed_price',
      shortfall: 0,
      settled_at: new Date().toISOString()
    };
    if (taskPrompt) creditMeta.prompt = taskPrompt;

    // Persist credit settlement metadata to generation_tasks.settings.credit_settlement.
    // Failure is non-fatal: log a warning and keep the successful settlement response intact.
    try {
      const settingsBase = settingsUpdate.settings !== undefined
        ? settingsUpdate.settings
        : (task.settings && typeof task.settings === 'object' && !Array.isArray(task.settings) ? task.settings : {});
      const newSettings = {
        ...settingsBase,
        credit_settlement: { ...(settingsBase.credit_settlement || {}), ...creditMeta }
      };
      const { error: settingsDbErr } = await db.from('generation_tasks').update({ settings: newSettings, updated_at: new Date().toISOString() })
        .eq('id', task.id);
      if (settingsDbErr) {
        console.warn('[seedance-status] credit_settlement_settings_save_failed', { jobId: resolvedJobId, error: settingsDbErr.message || String(settingsDbErr) });
      }
    } catch (settingsErr) {
      console.warn('[seedance-status] credit_settlement_settings_save_failed', { jobId: resolvedJobId, error: settingsErr?.message });
    }

    return { estimatedCredits, finalCredits, costUsd, delta, shortfall, userId: task.user_id };
  } catch (_) {
    return null;
  }
}

// ---- end cost-based settlement ----

function dbClient() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
}

function isStatusEndpointUrl(url) {
  const value = String(url || '');
  return /^https:\/\/openrouter\.ai\/api\/v1\/videos\/[^/?#]+\/?(?:[?#].*)?$/i.test(value)
    || /^https:\/\/api\.wavespeed\.ai\/api\/v3\/predictions\/[^/?#]+\/result\/?(?:[?#].*)?$/i.test(value);
}

function isOpenRouterContentUrl(url) {
  return /^https?:\/\/openrouter\.ai\/api\/v1\/videos\/[^/?#]+\/content(?:\?|$)/i.test(String(url || ''));
}

function findVideoUrl(value, keyName = '') {
  if (!value) return null;

  if (typeof value === 'string') {
    const url = value.trim();
    if (!/^https?:\/\//i.test(url)) return null;

    if (/\.(mp4|mov|webm)(\?|$)/i.test(url)) return url;
    if (isOpenRouterContentUrl(url)) return url;

    const keyLooksLikeVideo = /(videoUrl|video_url|output_url|download_url|file_url|asset_url|signed_url|signed_urls|unsigned_url|unsigned_urls|play_url|url)$/i.test(keyName || '');
    const urlLooksDownloadable = /(download|output|storage|cdn|signed|play|file|asset|content\?index=)/i.test(url);

    if (isStatusEndpointUrl(url) && !/\.(mp4|mov|webm)(\?|$)/i.test(url)) return null;
    if (keyLooksLikeVideo && urlLooksDownloadable) return url;

    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findVideoUrl(item, keyName);
      if (found) return found;
    }
    return null;
  }

  if (typeof value === 'object') {
    const priorityKeys = ['videoUrl', 'video_url', 'output_url', 'download_url', 'file_url', 'asset_url', 'signed_url', 'signed_urls', 'unsigned_url', 'unsigned_urls', 'play_url'];
    for (const key of priorityKeys) {
      const found = findVideoUrl(value[key], key);
      if (found) return found;
    }
    for (const key of Object.keys(value)) {
      const found = findVideoUrl(value[key], key);
      if (found) return found;
    }
  }

  return null;
}

function normalizeStatus(data) {
  return String(data?.status || data?.data?.status || data?.response?.status || data?.result?.status || '').toLowerCase();
}

function isCompletedStatus(status, provider = 'openrouter') {
  if (provider === 'wavespeed') return String(status || '').toLowerCase() === 'completed';
  return ['completed', 'complete', 'succeeded', 'success', 'done'].includes(String(status || '').toLowerCase());
}

function isFailedStatus(status, provider = 'openrouter') {
  if (provider === 'wavespeed') return ['failed', 'cancelled', 'timeout'].includes(String(status || '').toLowerCase());
  return ['failed', 'error', 'cancelled', 'canceled'].includes(String(status || '').toLowerCase());
}

// Looks up the active task and delegates the entire failure/refund transition to
// the database RPC. Its row lock and unique refund ledger make repeated polls
// and concurrent failure handlers idempotent.
async function processRefundIfNeeded(db, jobId, jobStatus, errorMessage, expectedTask = null) {
  if (expectedTask && !seedance26Tracking(expectedTask)) return {confirmed:false,refunded:false};
  if (!db || !jobId || jobStatus !== 'failed') return { confirmed: false, refunded: false };

  // Find the task — only eligible if still in a non-terminal state
  const { data: task } = await exactSeedance26Query(db
    .from('generation_tasks')
    .select('id,api_provider,api_task_id')
    .eq('api_task_id', jobId)
    .in('status', ['queued', 'processing']), expectedTask)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!task) return { confirmed: false, refunded: false };
  const { data, error } = await db.rpc('refund_generation_task_atomic', {
    p_task_id: task.id,
    p_error_message: String(errorMessage || 'generation failed').slice(0, 500)
  });
  if (error || data?.ok !== true) {
    console.error('[seedance-status] atomic refund failed:', error?.message || data?.code || 'unknown', 'taskId:', task.id);
    return { confirmed: false, refunded: false };
  }

  // Best-effort: record the provider's actual per-generation cost after the
  // refund is confirmed. This is purely informational (generation_tasks.
  // actual_cost_usd/actual_cost_checked_at, added by migration
  // 20260828020000) and must never affect the refund result above — any
  // failure here is logged and swallowed.
  try {
    const actualCost = await fetchActualProviderCost({
      provider: task.api_provider,
      providerJobId: task.api_task_id
    });
    const { error: costUpdateError } = await db
      .from('generation_tasks')
      .update({ actual_cost_usd: actualCost, actual_cost_checked_at: new Date().toISOString() })
      .eq('id', task.id);
    if (costUpdateError) {
      console.error('[seedance-status] actual cost update failed (non-fatal):', costUpdateError.message, 'taskId:', task.id);
    }
  } catch (costLookupError) {
    console.error('[seedance-status] actual cost lookup failed (non-fatal):', costLookupError?.message, 'taskId:', task.id);
  }

  return {
    confirmed: ['refunded', 'already_refunded', 'no_charge_found'].includes(data.code),
    refunded: ['refunded', 'already_refunded'].includes(data.code),
    code: data.code
  };
}

const ACTUAL_COST_FETCH_TIMEOUT_MS = 5000;

// Runs fetch(url) and res.json() as a single unit, guaranteed to settle
// within timeoutMs of being called — covering BOTH connection/header receipt
// AND response-body parsing, not just the initial fetch() call. Two
// independent mechanisms enforce this:
//   1. An AbortController whose signal is passed to fetch(); aborting cancels
//      an in-flight request or in-progress body read.
//   2. A hard backstop timer that resolves this function with null at
//      timeoutMs regardless of whether the abort above actually interrupted
//      the underlying request — so even a runtime/library that does not
//      propagate abort to body consumption cannot make this run longer than
//      timeoutMs.
// Resolves with the parsed JSON on a 2xx response, or null on any timeout,
// network error, non-2xx status, or JSON parse failure. Never throws.
async function fetchJsonWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  let resolveBackstop;
  const backstop = new Promise((resolve) => { resolveBackstop = resolve; });
  const timer = setTimeout(() => {
    controller.abort();
    resolveBackstop(null);
  }, timeoutMs);

  const run = (async () => {
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      if (!res.ok) return null;
      return await res.json().catch(() => null);
    } catch (_) {
      // Includes AbortError from the timeout above.
      return null;
    }
  })();

  try {
    return await Promise.race([run, backstop]);
  } finally {
    clearTimeout(timer);
  }
}

// Fetches the provider's actual per-generation cost (USD) for a failed task,
// for record-keeping only (generation_tasks.actual_cost_usd). Never throws;
// returns null when the provider, job id, or API key is missing, or when the
// provider request/parsing fails. This is a best-effort side lookup and must
// never block or fail the refund it runs alongside: fetchJsonWithTimeout
// guarantees the whole network round trip — connection AND JSON body
// parsing — completes within ACTUAL_COST_FETCH_TIMEOUT_MS, never
// indefinitely. Confirmed 2026-08-28 against real responses: OpenRouter's
// shape is { data: { total_cost, ... } }; WaveSpeed's shape is
// { data: { items: [ { price, ... } ] } }.
async function fetchActualProviderCost({ provider, providerJobId }) {
  if (!providerJobId) return null;

  if (provider === 'openrouter') {
    const apiKey = process.env.OPENROUTER_API_KEY || '';
    if (!apiKey) return null;
    const json = await fetchJsonWithTimeout(
      `https://openrouter.ai/api/v1/generation?id=${encodeURIComponent(providerJobId)}`,
      { headers: { Authorization: `Bearer ${apiKey}` } },
      ACTUAL_COST_FETCH_TIMEOUT_MS
    );
    const cost = json?.data?.total_cost;
    return typeof cost === 'number' ? cost : null;
  }

  if (provider === 'wavespeed') {
    // Confirmed 2026-08-28 against a real WaveSpeed response: the
    // per-prediction `price` field lives at data.items[0].price, e.g.
    // { code: 200, data: { items: [ { billing_type, price, prediction: {...} } ] } }.
    const apiKey = process.env.WAVESPEED_API_KEY || '';
    if (!apiKey) return null;
    const json = await fetchJsonWithTimeout(
      'https://api.wavespeed.ai/api/v3/billings/search',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prediction_uuids: [providerJobId] })
      },
      ACTUAL_COST_FETCH_TIMEOUT_MS
    );
    const row = Array.isArray(json?.data?.items) ? json.data.items[0] : null;
    const price = row?.price;
    return typeof price === 'number' ? price : null;
  }

  return null;
}

// ---- result-wait grace period helpers ----

function isResultWaitExpired(wait) {
  if (!wait || !wait.started_at) return false;
  const startedMs = new Date(wait.started_at).getTime();
  if (!Number.isFinite(startedMs)) return false;
  const elapsed = Date.now() - startedMs;
  const attempts = Number(wait.attempts);
  if (!Number.isFinite(attempts) || !Number.isInteger(attempts) || attempts < 0) return false;
  return elapsed >= RESULT_WAIT_MIN_MS && attempts >= RESULT_WAIT_MIN_ATTEMPTS;
}

// Read-modify-write settings.result_wait for a queued/processing task.
// Returns structured state: { state: 'ok'|'not_found'|'db_error'|'stale', taskId?, wait? }
// Only increments attempts and last_attempt_at when ≥10 s have passed (prevents rapid-fire inflation).
// When < 10 s since last attempt: returns current wait state without any DB write.
async function recordResultWait(db, resolvedJobId, reason) {
  if (!db || !resolvedJobId) return { state: 'not_found' };

  const { data: task, error: selectError } = await db
    .from('generation_tasks')
    .select('id,settings')
    .eq('api_task_id', resolvedJobId)
    .in('status', ['queued', 'processing'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (selectError) return { state: 'db_error' };
  if (!task) return { state: 'not_found' };

  const now = new Date().toISOString();
  const existingSettings = task.settings && typeof task.settings === 'object' && !Array.isArray(task.settings)
    ? task.settings : {};
  const existingWait = existingSettings.result_wait && typeof existingSettings.result_wait === 'object' && !Array.isArray(existingSettings.result_wait)
    ? existingSettings.result_wait : {};

  const startedAt = existingWait.started_at || now;
  const lastAttemptAt = existingWait.last_attempt_at || null;
  const msSinceLast = lastAttemptAt ? (Date.now() - new Date(lastAttemptAt).getTime()) : Infinity;
  const currentAttempts = Number(existingWait.attempts || 0);

  if (msSinceLast < RESULT_ATTEMPT_MIN_INTERVAL_MS) {
    // Too soon — return current state without any DB write
    return { state: 'ok', taskId: task.id, wait: existingWait };
  }

  const newAttempts = currentAttempts + 1;
  const newWait = {
    started_at: startedAt,
    attempts: newAttempts,
    last_attempt_at: now,
    last_error: String(reason || 'unknown').slice(0, 100)
  };

  const newSettings = { ...existingSettings, result_wait: newWait };
  const { data: updated, error: updateError } = await db
    .from('generation_tasks')
    .update({ settings: newSettings, updated_at: now })
    .eq('id', task.id)
    .in('status', ['queued', 'processing'])
    .select('id');

  if (updateError) return { state: 'db_error' };
  if (!updated || updated.length === 0) return { state: 'stale', taskId: task.id, wait: existingWait };

  return { state: 'ok', taskId: task.id, wait: newWait };
}

// Same read-modify-write grace-period pattern as recordResultWait, but tracks
// retries of the free-plan watermark step (settings.watermark_wait) instead of
// the "no video URL yet" wait. Kept separate so the two grace periods never
// share state or interfere with each other's attempt counters.
async function recordWatermarkWait(db, resolvedJobId, reason, expectedTask = null) {
  if (expectedTask && !seedance26Tracking(expectedTask)) return {state:'not_found'};
  if (!db || !resolvedJobId) return { state: 'not_found' };

  const { data: task, error: selectError } = await exactSeedance26Query(db
    .from('generation_tasks')
    .select('id,settings')
    .eq('api_task_id', resolvedJobId)
    .in('status', ['queued', 'processing']), expectedTask)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (selectError) return { state: 'db_error' };
  if (!task) return { state: 'not_found' };

  const now = new Date().toISOString();
  const existingSettings = task.settings && typeof task.settings === 'object' && !Array.isArray(task.settings)
    ? task.settings : {};
  const existingWait = existingSettings.watermark_wait && typeof existingSettings.watermark_wait === 'object' && !Array.isArray(existingSettings.watermark_wait)
    ? existingSettings.watermark_wait : {};

  const startedAt = existingWait.started_at || now;
  const lastAttemptAt = existingWait.last_attempt_at || null;
  const msSinceLast = lastAttemptAt ? (Date.now() - new Date(lastAttemptAt).getTime()) : Infinity;
  const currentAttempts = Number(existingWait.attempts || 0);

  if (msSinceLast < RESULT_ATTEMPT_MIN_INTERVAL_MS) {
    return { state: 'ok', taskId: task.id, wait: existingWait };
  }

  const newAttempts = currentAttempts + 1;
  const newWait = {
    started_at: startedAt,
    attempts: newAttempts,
    last_attempt_at: now,
    last_error: String(reason || 'unknown').slice(0, 100)
  };

  const newSettings = { ...existingSettings, watermark_wait: newWait };
  const { data: updated, error: updateError } = await db
    .from('generation_tasks')
    .update({ settings: newSettings, updated_at: now })
    .eq('id', task.id)
    .in('status', ['queued', 'processing'])
    .select('id');

  if (updateError) return { state: 'db_error' };
  if (!updated || updated.length === 0) return { state: 'stale', taskId: task.id, wait: existingWait };

  return { state: 'ok', taskId: task.id, wait: newWait };
}

// ---- end result-wait grace period helpers ----

function extFromContentType(contentType) {
  const type = String(contentType || '').toLowerCase();
  if (type.includes('webm')) return 'webm';
  if (type.includes('quicktime') || type.includes('mov')) return 'mov';
  return 'mp4';
}

function isSupabasePublicUrl(url) {
  return /^https?:\/\//i.test(String(url || '')) && String(url || '').includes('/storage/v1/object/public/');
}

function isOpenRouterUrl(url) {
  return /^https?:\/\//i.test(String(url || '')) && String(url || '').includes('openrouter.ai');
}

function effectiveJobId({ jobId, pollingUrl, rawVideoUrl }) {
  if (jobId) return jobId;

  for (const url of [pollingUrl, rawVideoUrl]) {
    try {
      if (!url || !/^https?:\/\//i.test(url)) continue;
      const parsed = new URL(url);
      const queryId = parsed.searchParams.get('id') || parsed.searchParams.get('jobId') || parsed.searchParams.get('job_id');
      if (queryId) return String(queryId).trim();

      const pathParts = parsed.pathname.split('/').filter(Boolean);
      const pathId = pathParts[pathParts.length - 1];
      if (parsed.hostname === 'api.wavespeed.ai') {
        const predictionIndex = pathParts.indexOf('predictions');
        if (predictionIndex >= 0 && pathParts[predictionIndex + 1]) return pathParts[predictionIndex + 1];
      }
      if (pathId && !/^(download|output|video|file|public|content|result)$/i.test(pathId)) return pathId;
    } catch (_) {
      // Ignore malformed URLs and fall back below.
    }
  }

  return `video-${Date.now()}`;
}

function openRouterContentUrl(id) {
  const clean = String(id || '').trim();
  if (!clean) return null;
  return `${OPENROUTER_VIDEO_ENDPOINT}/${encodeURIComponent(clean)}/content`;
}

async function verifyPublicObject(publicUrl) {
  try {
    // Try HEAD first to avoid downloading the full video body
    const headRes = await fetch(publicUrl, { method: 'HEAD' });
    const headContentType = headRes.headers.get('content-type') || '';
    const headContentLength = Number(headRes.headers.get('content-length') || 0);
    if (headRes.ok && /video|octet-stream/i.test(headContentType) && headContentLength >= 1024) {
      return { ok: true, status: headRes.status, contentType: headContentType, bytes: headContentLength, checkMethod: 'HEAD', sampledBytes: 0 };
    }

    // HEAD insufficient — fall back to Range GET, headers only (no body reading)
    const rangeRes = await fetch(publicUrl, { method: 'GET', headers: { Range: 'bytes=0-1023' } });
    const contentType = rangeRes.headers.get('content-type') || '';

    // Discard body immediately without reading
    await rangeRes.body?.cancel().catch(() => {});

    // Parse total file size: prefer Content-Range (206), fall back to Content-Length (200)
    const contentRange = rangeRes.headers.get('content-range') || '';
    const totalMatch = contentRange.match(/\/(\d+)$/);
    const totalBytes = totalMatch ? Number(totalMatch[1]) : Number(rangeRes.headers.get('content-length') || 0);

    if (!rangeRes.ok && rangeRes.status !== 206) {
      return { ok: false, status: rangeRes.status, contentType, bytes: totalBytes, error: 'public-url-not-readable', checkMethod: 'RANGE', sampledBytes: 0 };
    }
    if (!totalBytes) {
      return { ok: false, status: rangeRes.status, contentType, bytes: 0, error: 'stored-file-size-unknown', checkMethod: 'RANGE', sampledBytes: 0 };
    }
    if (totalBytes < 1024) {
      return { ok: false, status: rangeRes.status, contentType, bytes: totalBytes, error: 'stored-file-too-small', checkMethod: 'RANGE', sampledBytes: 0 };
    }
    if (!/video|octet-stream/i.test(contentType)) {
      return { ok: false, status: rangeRes.status, contentType, bytes: totalBytes, error: 'stored-file-is-not-video', checkMethod: 'RANGE', sampledBytes: 0 };
    }

    return { ok: true, status: rangeRes.status, contentType, bytes: totalBytes, checkMethod: 'RANGE', sampledBytes: 0 };
  } catch (error) {
    return { ok: false, error: error?.message || String(error) };
  }
}

// Restore legacy completed outputs on an explicit owned status request. Never
// charge/refund again, and never return the old raw source during finishing.
async function finishLegacyWatermark(db, task) {
  if (!isSupabasePublicUrl(task.output_url || '')) return { ok: false };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(`${process.env.WATERMARK_SERVER_URL}/watermark`, {
      method: 'POST', redirect: 'error', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.WATERMARK_SECRET || ''}` },
      body: JSON.stringify({ videoUrl: task.output_url, jobId: task.api_task_id })
    });
    if (!response.ok) return { ok: false };
    const data = await response.json();
    const url = validWatermarkUrl(data?.watermarkedUrl || '');
    if (!url) return { ok: false };
    const saved = await db.from('generation_tasks').update({
      watermarked_url: url,
      output_url: url,
      settings: { ...(task.settings || {}), watermark_required: true },
      updated_at: new Date().toISOString()
    }).eq('id', task.id).eq('user_id', task.user_id).eq('status', 'completed').select('id');
    if (saved.error || !Array.isArray(saved.data) || saved.data.length !== 1) return { ok: false };
    return { ok: true, url };
  } catch (_) { return { ok: false }; }
  finally { clearTimeout(timer); }
}

async function cleanupWatermarkInput(storage) {
  if (!storage?.path?.startsWith('watermark-inputs/')) return;
  try { await dbClient()?.storage.from(VIDEO_BUCKET).remove([storage.path]); } catch (_) {}
}

async function persistVideo({ jobId, videoUrl, apiKey, ephemeralRaw = false }) {
  if (!videoUrl) {
    return { ok: false, videoUrl, error: 'No video URL found yet' };
  }

  if (isStatusEndpointUrl(videoUrl)) {
    return { ok: false, videoUrl, error: 'OpenRouter status URL is not a downloadable video yet' };
  }

  if (isSupabasePublicUrl(videoUrl)) {
    const publicCheck = await verifyPublicObject(videoUrl);
    return publicCheck.ok
      ? { ok: true, videoUrl, skipped: true, reason: 'already-persistent', publicCheck }
      : { ok: false, videoUrl, error: 'Existing public URL is not readable as video', publicCheck };
  }

  const db = dbClient();
  if (!db) return { ok: false, videoUrl, error: 'Missing Supabase key' };

  const headers = isOpenRouterUrl(videoUrl) ? { Authorization: `Bearer ${apiKey}` } : {};
  const upstream = await fetch(videoUrl, { method: 'GET', headers });
  const contentType = upstream.headers.get('content-type') || '';

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => '');
    return { ok: false, videoUrl, error: `Video download failed: ${upstream.status}`, contentType, details: text.slice(0, 500) };
  }

  const buffer = Buffer.from(await upstream.arrayBuffer());
  if (buffer.length < 1024 || !/video|octet-stream/i.test(contentType)) {
    return { ok: false, videoUrl, error: 'Downloaded file is not a valid video', contentType, bytes: buffer.length, preview: buffer.toString('utf8', 0, Math.min(buffer.length, 300)) };
  }

  const ext = extFromContentType(contentType);
  const safeJobId = String(jobId || Date.now()).replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 120);
  const path = ephemeralRaw ? `watermark-inputs/${randomUUID()}.${ext}` : `generated-videos/${safeJobId}.${ext}`;

  const upload = await db.storage.from(VIDEO_BUCKET).upload(path, buffer, { contentType, cacheControl: ephemeralRaw ? '0' : '31536000', upsert: !ephemeralRaw });
  if (upload.error) return { ok: false, videoUrl, error: upload.error.message, bucket: VIDEO_BUCKET, path };

  const { data } = db.storage.from(VIDEO_BUCKET).getPublicUrl(path);
  const publicUrl = data?.publicUrl || videoUrl;
  const publicCheck = await verifyPublicObject(publicUrl);
  if (!publicCheck.ok) {
    if (ephemeralRaw) await cleanupWatermarkInput({ path });
    return { ok: false, error: 'Uploaded object is not publicly readable as video', publicCheck };
  }

  return { ok: true, videoUrl: publicUrl, originalUrl: videoUrl, bucket: VIDEO_BUCKET, path, contentType, bytes: buffer.length, publicCheck };
}

// ── Storyboard image analysis (routed from /api/storyboard via vercel.json) ──

const STORYBOARD_SYSTEM_PROMPT = `あなたは絵コンテ解析の専門家です。
アップロードされた絵コンテ画像を解析し、各カットの情報をJSON形式で返してください。

返すJSONの形式：
{
  "cuts": [
    {
      "cut_number": 1,
      "duration": 5,
      "prompt": "Seedance 2.0向けの英語プロンプト",
      "camera": "カメラワークの説明",
      "content": "カットの内容説明"
    }
  ],
  "total_cuts": 9,
  "style": "映像スタイルの説明"
}

promptフィールドは必ずSeedance 2.0で高品質な動画が生成できる英語プロンプトにしてください。
JSONのみ返してください。前後の説明文は不要です。`;

async function handleStoryboard(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  const apiKey = process.env.OPENROUTER_API_KEY || '';
  if (!apiKey) return res.status(500).json({ ok: false, error: 'OPENROUTER_API_KEY is not configured.' });
  const body = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body || '{}'); } catch(_) { return {}; } })() : (req.body || {});
  const { image, mediaType = 'image/jpeg' } = body;
  if (!image) return res.status(400).json({ ok: false, error: 'image (base64) is required.' });
  const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (!allowed.includes(mediaType)) return res.status(400).json({ ok: false, error: `mediaType must be one of: ${allowed.join(', ')}` });
  let response, data;
  try {
    response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'anthropic/claude-sonnet-4-5', max_tokens: 2000, messages: [
        { role: 'system', content: STORYBOARD_SYSTEM_PROMPT },
        { role: 'user', content: [
          { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + image } },
          { type: 'text', text: '上記の絵コンテ画像を解析してください。' }
        ]}
      ]})
    });
    const rawText = await response.text();
    try { data = JSON.parse(rawText); } catch(_) { data = { error: rawText.slice(0, 300) }; }
  } catch (err) {
    return res.status(502).json({ ok: false, error: `network error: ${err?.message || String(err)}` });
  }
  if (!response.ok) return res.status(502).json({ ok: false, error: `OpenRouter error ${response.status}: ${JSON.stringify(data).slice(0,300)}` });
  const text = String(data?.choices?.[0]?.message?.content ?? '');
  let parsed;
  try {
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    const jsonText = jsonMatch ? jsonMatch[1].trim() : text.trim();
    parsed = JSON.parse(jsonText);
  } catch (_) {
    try {
      const objMatch = text.match(/\{[\s\S]*\}/);
      if (!objMatch) throw new Error('no JSON found');
      parsed = JSON.parse(objMatch[0]);
    } catch (_2) {
      return res.status(502).json({ ok: false, error: 'JSONパース失敗', raw: text.slice(0, 500) });
    }
  }
  return res.status(200).json({ ok: true, result: parsed });
}

function createHandler(authenticate = requireConfirmedAuth) {
return async function handler(req, res) {
  if (req.query._r === 'sb') {
    return res.status(410).json({
      ok: false,
      error: 'storyboard_endpoint_retired',
      message: 'この絵コンテ解析機能は新しい方式へ移行しました。'
    });
  }

  const auth = await authenticate(req);
  if (!auth.ok) {
    return res.status(auth.status).json(auth.body);
  }

  const jobId = String(req.query.id || req.query.jobId || '').trim();
  const pollingUrl = String(req.query.pollingUrl || req.query.polling_url || '').trim();

  if (!jobId && !pollingUrl) {
    return res.status(400).json({
      ok: false,
      error: 'id or pollingUrl query parameter is required',
      example: '/api/seedance-status?id=video_job_id'
    });
  }

  if (pollingUrl && !isStatusEndpointUrl(pollingUrl)) {
    return res.status(400).json({
      ok: false,
      error: 'invalid_polling_url',
      message: '状態確認URLが不正です。'
    });
  }

  const pollingJobId = pollingUrl
    ? effectiveJobId({ jobId: '', pollingUrl, rawVideoUrl: null })
    : '';
  if (jobId && pollingJobId && jobId !== pollingJobId) {
    return res.status(400).json({
      ok: false,
      error: 'job_id_mismatch',
      message: '生成IDと状態確認URLが一致しません。'
    });
  }

  const requestedJobId = jobId || pollingJobId;
  const ownershipDb = auth.supabase || dbClient();
  if (!ownershipDb) {
    return res.status(500).json({ ok: false, error: 'Missing Supabase configuration' });
  }

  let ownedTask = null;
  let ownershipError = null;

  if (requestedJobId) {
    const result = await ownershipDb
      .from('generation_tasks')
      .select('id,user_id,model,mode,credit_cost,api_task_id,polling_url,api_provider,settings,status,output_url,watermarked_url')
      .eq('user_id', auth.user.id)
      .eq('api_task_id', requestedJobId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    ownedTask = result.data || null;
    ownershipError = result.error || null;
  }

  if (!ownedTask && !ownershipError && pollingUrl) {
    const result = await ownershipDb
      .from('generation_tasks')
      .select('id,user_id,model,mode,credit_cost,api_task_id,polling_url,api_provider,settings,status,output_url,watermarked_url')
      .eq('user_id', auth.user.id)
      .eq('polling_url', pollingUrl)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    ownedTask = result.data || null;
    ownershipError = result.error || null;
  }

  if (ownershipError) {
    console.error('[seedance-status] ownership lookup failed:', ownershipError.message);
    return res.status(500).json({ ok: false, error: 'generation_task_lookup_failed' });
  }

  if (!ownedTask) {
    return res.status(404).json({
      ok: false,
      error: 'generation_task_not_found',
      message: 'この生成タスクを確認できません。'
    });
  }

  const outputAccess = typeof ownedTask.settings?.watermark_required === 'boolean'
    ? null : await readSubscriptionAccess(ownershipDb, auth.user.id);
  const requiresWatermark = taskRequiresWatermark(ownedTask, outputAccess);
  const target26 = isSeedance26(ownedTask) ? ownedTask : null;
  if (target26 && (!seedance26Tracking(target26) || typeof target26.settings?.watermark_required !== 'boolean')) return res.status(503).json({ok:false,error:'state_unavailable'});
  if (target26 && !['queued','processing'].includes(ownedTask.status)) {
    const result = await seedance26SavedResponse(ownershipDb, target26, requiresWatermark);
    return res.status(result.status).json(result.body);
  }
  if (ownedTask.status === 'completed') {
    const savedUrl = requiresWatermark ? validWatermarkUrl(ownedTask.watermarked_url || '')
      : (ownedTask.output_url || ownedTask.watermarked_url || '');
    if (!savedUrl && requiresWatermark) {
      const finish = await finishLegacyWatermark(ownershipDb, ownedTask);
      if (!finish.ok) return res.status(503).json({ ok: false, error: 'watermark_finish_required', message: '透かしの仕上げを完了できませんでした。時間をおいて再試行してください。クレジットは消費していません。' });
      return res.status(200).json({ ok: true, done: true, status: 'completed', videoUrl: finish.url, jobId: ownedTask.api_task_id });
    }
    if (!savedUrl) return res.status(503).json({ ok: false, error: 'artifact_unavailable' });
    return res.status(200).json({ ok: true, done: true, status: 'completed', videoUrl: savedUrl, jobId: ownedTask.api_task_id });
  }

  const provider = ownedTask.api_provider === 'wavespeed' ? 'wavespeed' : 'openrouter';
  const apiKey = provider === 'wavespeed'
    ? (process.env.WAVESPEED_API_KEY || '')
    : (process.env.OPENROUTER_API_KEY || '');
  if (!apiKey) {
    return res.status(500).json({
      ok: false,
      error: provider === 'wavespeed' ? 'Missing WAVESPEED_API_KEY' : 'Missing OPENROUTER_API_KEY'
    });
  }

  const statusUrl = ownedTask.polling_url || pollingUrl || (provider === 'wavespeed'
    ? `${WAVESPEED_RESULT_BASE}/${encodeURIComponent(requestedJobId)}/result`
    : `${OPENROUTER_VIDEO_ENDPOINT}/${encodeURIComponent(requestedJobId)}`);
  if (!isStatusEndpointUrl(statusUrl)) {
    return res.status(400).json({
      ok: false,
      error: 'invalid_status_url',
      message: '状態確認URLが不正です。'
    });
  }

  try {
    const response = await fetch(statusUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        ...(provider === 'openrouter' ? {
          'HTTP-Referer': 'https://flowvid-studio.vercel.app',
          'X-Title': 'FlowVid Studio'
        } : {})
      }
    });

    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }

    if (target26 && (!response.ok || !seedance26ResultMatches(target26, data))) {
      return res.status(200).json(seedance26Waiting(target26));
    }
    const jobStatus = target26 ? String(data.data.status || '').toLowerCase() : normalizeStatus(data);
    const foundVideoUrl = target26
      ? (isCompletedStatus(jobStatus, 'wavespeed') ? seedance26Output(data) : null)
      : findVideoUrl(data);
    const resolvedJobId = effectiveJobId({ jobId, pollingUrl, rawVideoUrl: foundVideoUrl });
    const fallbackContentUrl = provider === 'openrouter' && !foundVideoUrl && isCompletedStatus(jobStatus, provider)
      ? openRouterContentUrl(resolvedJobId)
      : null;
    const rawVideoUrl = foundVideoUrl || fallbackContentUrl;
    let videoUrl = null;
    let storage = null;

    // Before hitting OpenRouter content URL, check if a Supabase-hosted video already exists in DB
    if (isCompletedStatus(jobStatus, provider)) {
      const dbCheck = dbClient();
      if (dbCheck) {
        const { data: task } = await exactSeedance26Query(dbCheck.from('generation_tasks').select('output_url').eq('api_task_id', resolvedJobId), target26).maybeSingle();
        if (task?.output_url && isSupabasePublicUrl(task.output_url)) {
          const publicCheck = await verifyPublicObject(task.output_url);
          if (publicCheck.ok) {
            videoUrl = task.output_url;
            storage = { ok: true, videoUrl: task.output_url, skipped: true, reason: 'already-persistent-db', source: 'generation_tasks.output_url', publicCheck };
          }
        }
      }
    }

    if (!videoUrl && rawVideoUrl) {
      storage = await persistVideo({ jobId: resolvedJobId, videoUrl: rawVideoUrl, apiKey, ephemeralRaw: requiresWatermark });
      if (storage?.ok && storage.videoUrl) videoUrl = storage.videoUrl;
    }

    // ---- Recoverable-failure grace period ----
    // Applies when: status endpoint returned 404, OR OpenRouter says completed but no video URL
    // yet available. We track wait state in generation_tasks.settings.result_wait and only
    // trigger a refund after both 5 min elapsed AND 5 failed attempts.
    if (provider === 'openrouter' && !videoUrl && (isCompletedStatus(jobStatus, provider) || response.status === 404)) {
      const waitReason = response.status === 404 ? 'status-404' : 'completed-no-url';
      const dbWait = dbClient();
      let waitResult = { state: 'db_error' };
      if (dbWait) waitResult = await recordResultWait(dbWait, resolvedJobId, waitReason).catch(() => ({ state: 'db_error' }));

      if (waitResult.state === 'db_error' || waitResult.state === 'stale') {
        // DB unreachable or task status changed under us — don't refund, keep client polling
        return res.status(200).json({
          ok: true,
          done: false,
          jobStatus: 'processing',
          resultPending: true,
          jobId: resolvedJobId,
          originalJobId: jobId,
          pollingUrl,
          statusUrl,
          checkedAt: new Date().toISOString()
        });
      }

      if (waitResult.state === 'ok') {
        if (!isResultWaitExpired(waitResult.wait)) {
          // Still within grace period — return HTTP 200 so client keeps polling.
          // This prevents a 404 status code from causing the client to stop immediately.
          return res.status(200).json({
            ok: true,
            done: false,
            jobStatus: 'processing',
            resultPending: true,
            jobId: resolvedJobId,
            originalJobId: jobId,
            pollingUrl,
            statusUrl,
            checkedAt: new Date().toISOString()
          });
        }

        // Grace period expired: final re-check by task ID before committing to a refund
        const dbFinal = dbClient();
        let finalCheckOk = false;
        if (dbFinal) {
          const { data: tFinal, error: finalSelectError } = await dbFinal
            .from('generation_tasks')
            .select('id,status,output_url,settings')
            .eq('id', waitResult.taskId)
            .maybeSingle();

          if (finalSelectError || !tFinal) {
            // DB error or task gone — can't confirm expiry, keep client polling
            return res.status(200).json({
              ok: true,
              done: false,
              jobStatus: 'processing',
              resultPending: true,
              jobId: resolvedJobId,
              originalJobId: jobId,
              pollingUrl,
              statusUrl,
              checkedAt: new Date().toISOString()
            });
          }

          // Re-check DB output_url first
          if (tFinal.output_url && isSupabasePublicUrl(tFinal.output_url)) {
            const pc = await verifyPublicObject(tFinal.output_url);
            if (pc.ok) {
              videoUrl = tFinal.output_url;
              storage = { ok: true, videoUrl, skipped: true, reason: 'recovered-on-expiry-db' };
              finalCheckOk = true;
            }
          }

          // Re-check OpenRouter content URL if DB check did not recover
          if (!videoUrl) {
            const expiredContentUrl = openRouterContentUrl(resolvedJobId);
            if (expiredContentUrl) {
              const expiredStorage = await persistVideo({ jobId: resolvedJobId, videoUrl: expiredContentUrl, apiKey });
              if (expiredStorage?.ok && expiredStorage.videoUrl) {
                videoUrl = expiredStorage.videoUrl;
                storage = expiredStorage;
                finalCheckOk = true;
              }
            }
          }
        }

        if (!finalCheckOk) {
          // All re-checks failed — attempt refund
          await processRefundIfNeeded(dbClient(), resolvedJobId, 'failed', `${waitReason}-timeout`).catch(() => {});

          // Verify refund was committed before returning a failure response
          const dbVerify = dbClient();
          if (dbVerify) {
            const { data: taskAfter, error: verifyError } = await dbVerify
              .from('generation_tasks')
              .select('id,status')
              .eq('id', waitResult.taskId)
              .maybeSingle();

            if (!verifyError && taskAfter?.status === 'failed') {
              return res.status(200).json({
                ok: false,
                done: false,
                jobStatus: 'failed',
                resultPending: false,
                error: 'video_result_unavailable_after_wait',
                jobId: resolvedJobId,
                originalJobId: jobId,
                pollingUrl,
                statusUrl,
                checkedAt: new Date().toISOString()
              });
            }
          }
          // DB verify error or status not yet 'failed' — keep client polling
          return res.status(200).json({
            ok: true,
            done: false,
            jobStatus: 'processing',
            resultPending: true,
            jobId: resolvedJobId,
            originalJobId: jobId,
            pollingUrl,
            statusUrl,
            checkedAt: new Date().toISOString()
          });
        }
        // If videoUrl was recovered above, fall through to normal done=true path
      }
      // state === 'not_found': no matching queued/processing task
      // For 404: fall through to res.status(404) response (invalid jobId behavior maintained)
      // For completed-no-url: fall through to done=false response
    }
    // ---- End recoverable-failure grace period ----

    const done = Boolean(videoUrl) && (!target26 || seedance26PublicVideo(videoUrl) || requiresWatermark);

    // Settle final credits on successful completion (once, via atomic task claim).
    // For free-plan users, completion is now gated behind a successful watermark
    // (see below) — this variable is only assigned directly here for paid users
    // and for the free-user watermark-success sub-path.
    const costUsd = provider === 'openrouter' ? extractCostUsd(data) : null;
    let finalCreditsResult = null;
    let responseVideoUrl = videoUrl;
    let watermarkFailure = null;
    // Hoisted so the response-sanitization step below (which strips raw,
    // unwatermarked video URLs from non-videoUrl fields) knows the plan even
    // though it's only determined inside the done-branch.
    const isFreeUser = requiresWatermark;

    if (done) {
      if (!isFreeUser) {
        // Paid path: unchanged — complete immediately, no watermark attempt.
        finalCreditsResult = await processFinalCredits(dbClient(), resolvedJobId, costUsd, videoUrl, null, target26).catch(() => null);
      } else {
        // Free path: attempt watermark BEFORE marking the task completed.
        let wmSuccessUrl = null;
        let wmError = null;
        try {
          const wmUrl = `${process.env.WATERMARK_SERVER_URL}/watermark`;
          const wmRes = await fetch(wmUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${process.env.WATERMARK_SECRET || ''}`
            },
            body: JSON.stringify({ videoUrl, jobId: resolvedJobId })
          });
          if (wmRes.ok) {
            const wmData = await wmRes.json();
            const validWmUrl = validWatermarkUrl(wmData?.watermarkedUrl || '');
            if (validWmUrl) {
              wmSuccessUrl = validWmUrl;
            } else {
              wmError = 'invalid_watermark_url';
              console.log('[watermark] invalid watermarkedUrl rejected:', String(wmData?.watermarkedUrl || '').slice(0, 200));
            }
          } else {
            const wmErrText = await wmRes.text().catch(() => '');
            wmError = `wm_http_${wmRes.status}`;
            console.log('[watermark] error response:', wmRes.status, wmErrText.slice(0, 300));
          }
        } catch (wmErr) {
          wmError = wmErr?.message || String(wmErr);
          console.log('[watermark] caught error:', wmError);
        }

        await cleanupWatermarkInput(storage);

        if (wmSuccessUrl) {
          responseVideoUrl = wmSuccessUrl;
          finalCreditsResult = await processFinalCredits(dbClient(), resolvedJobId, costUsd, videoUrl, wmSuccessUrl, target26).catch(() => null);
          if (!finalCreditsResult) {
            if (target26) { const result=await seedance26SavedResponse(ownershipDb,target26,requiresWatermark); return res.status(result.status).json(result.body); }
            // Another poll/refund or an unavailable DB must never fall back
            // to the unwatermarked source. Re-read the owned task next poll.
            return res.status(200).json({ ok: true, done: false, jobStatus: 'processing', jobId: resolvedJobId, watermarkPending: true });
          }
          if (finalCreditsResult) {
            const dbWm = dbClient();
            if (dbWm && !target26) {
              await dbWm.from('generation_tasks').update(
                { watermarked_url: wmSuccessUrl, updated_at: new Date().toISOString() }
              ).eq('api_task_id', resolvedJobId);
            }
            responseVideoUrl = wmSuccessUrl;
          }
        } else {
          // Watermark failed — reuse the recoverable-failure grace-period pattern
          // (separate settings.watermark_wait counter) before giving up and refunding.
          const dbWmWait = dbClient();
          let waitResult = { state: 'db_error' };
          if (dbWmWait) waitResult = await recordWatermarkWait(dbWmWait, resolvedJobId, wmError, target26).catch(() => ({ state: 'db_error' }));

          if (waitResult.state === 'ok' && isResultWaitExpired(waitResult.wait)) {
            await processRefundIfNeeded(dbClient(), resolvedJobId, 'failed', `watermark-failed:${String(wmError).slice(0, 150)}`, target26).catch(() => {});
            let refunded = false;
            const dbVerify = dbClient();
            if (dbVerify) {
              const { data: taskAfter } = await dbVerify
                .from('generation_tasks')
                .select('id,status')
                .eq('id', waitResult.taskId)
                .maybeSingle();
              refunded = taskAfter?.status === 'failed';
            }
            // message describes only the failure reason — refund confirmation is
            // conveyed separately via `refunded`, matching the existing client-side
            // _ptFail() pattern where the refund paragraph is rendered from that
            // boolean rather than embedded in the error message text.
            watermarkFailure = { message: '動画の仕上げ処理に失敗しました。', refunded };
          } else {
            // Still within grace period (or DB unreachable) — keep client polling,
            // do not mark completed and do not expose the raw (unwatermarked) video.
            return res.status(200).json({
              ok: true,
              done: false,
              jobStatus: 'processing',
              resultPending: true,
              jobId: resolvedJobId,
              originalJobId: jobId,
              pollingUrl,
              statusUrl,
              checkedAt: new Date().toISOString()
            });
          }
        }
      }
    }

    if (watermarkFailure && target26) { const result=await seedance26SavedResponse(ownershipDb,target26,requiresWatermark); return res.status(result.status).json(result.body); }
    if (watermarkFailure) {
      return res.status(200).json({
        ok: false,
        done: false,
        jobStatus: 'failed',
        resultPending: false,
        error: 'watermark_failed',
        message: watermarkFailure.message,
        refunded: watermarkFailure.refunded,
        jobId: resolvedJobId,
        originalJobId: jobId,
        pollingUrl,
        statusUrl,
        checkedAt: new Date().toISOString()
      });
    }

    // Detect late completion: video found but task was already refunded (status='failed')
    if (done && finalCreditsResult === null) {
      try {
        const dbLate = dbClient();
        if (dbLate) {
          const { data: taskLate } = await dbLate
            .from('generation_tasks')
            .select('id,status')
            .eq('api_task_id', resolvedJobId)
            .maybeSingle();
          if (taskLate?.status === 'failed') {
            console.warn('[seedance-status] late_completed_after_refund', {
              jobId: resolvedJobId,
              taskId: taskLate.id
            });
          }
        }
      } catch (_) {}
    }

    // Refund credits on explicit terminal failure (failed/error/cancelled from OpenRouter).
    // HTTP 404 is now handled by the recoverable-failure grace period block above,
    // which delays refunds until both 5 min elapsed AND 5 failed attempts.
    let terminalFailureRefund = null;
    if (response.ok && isFailedStatus(jobStatus, provider) && !done) {
      const orErrorMsg = (data && typeof data === 'object') ? (data.error || data.message || JSON.stringify(data).slice(0, 200)) : String(data || '').slice(0, 200);
      terminalFailureRefund = await processRefundIfNeeded(dbClient(), resolvedJobId, 'failed', orErrorMsg, target26)
        .catch(() => ({ confirmed: false, refunded: false }));
    }

    // For free-plan users on completion, strip the raw (unwatermarked) video URL
    // from every field except `videoUrl` (which by this point already holds the
    // watermarked URL — completion is gated on watermark success for free users,
    // see above). `storage`/`response` are diagnostic fields not read by the
    // client (generate-prod.html only reads videoUrl/jobStatus/status/response.status/
    // response.data.status), so only the status fields the client's `failed()`
    // helper depends on are preserved; everything else, including any URL, is
    // dropped. Paid-plan responses are returned exactly as before.
    if (target26) { const result=await seedance26SavedResponse(ownershipDb,target26,requiresWatermark); return res.status(result.status).json(result.body); }
    const responseStorage = storage ? { ...storage, rawVideoUrl, usedFallbackContentUrl: Boolean(fallbackContentUrl) } : null;
    const responseData = data;
    const shouldMaskRawUrls = isFreeUser;
    const safeStorage = shouldMaskRawUrls ? null : responseStorage;
    const safeResponseData = shouldMaskRawUrls ? sanitizeOpenRouterDataForFreeUser(data) : responseData;

    return res.status(response.ok ? 200 : response.status).json({
      ok: response.ok,
      status: response.status,
      provider,
      jobId: resolvedJobId,
      originalJobId: jobId,
      pollingUrl,
      statusUrl,
      jobStatus,
      done,
      ...(terminalFailureRefund ? { refunded: terminalFailureRefund.refunded, refundConfirmed: terminalFailureRefund.confirmed } : {}),
      videoUrl: responseVideoUrl,
      costUsd: costUsd ?? null,
      finalCredits: finalCreditsResult?.finalCredits ?? null,
      estimatedCredits: finalCreditsResult?.estimatedCredits ?? null,
      storage: safeStorage,
      response: safeResponseData,
      checkedAt: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: (requiresWatermark || target26) ? 'status_lookup_failed' : (error?.message || 'Unknown error'), statusUrl, checkedAt: new Date().toISOString() });
  }
};

// Internal server-only reuse for the authenticated status route and the
// CRON_SECRET-protected WaveSpeed reconciliation route. These helpers never
// expose credentials to the browser.
}
module.exports = createHandler();
module.exports.createHandler = createHandler;

module.exports._reconcileHelpers = {
  seedance26Tracking, seedance26ResultMatches, seedance26Output, seedance26PublicVideo,
  cleanupWatermarkInput,
  finishLegacyWatermark,
  findVideoUrl,
  normalizeStatus,
  isCompletedStatus,
  isFailedStatus,
  persistVideo,
  processFinalCredits,
  processRefundIfNeeded,
  recordWatermarkWait,
  isResultWaitExpired,
  validWatermarkUrl,
  fetchJsonWithTimeout,
  fetchActualProviderCost,
  ACTUAL_COST_FETCH_TIMEOUT_MS
};
