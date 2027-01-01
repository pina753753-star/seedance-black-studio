'use strict';

const OPENAI_MODERATION_ENDPOINT = 'https://api.openai.com/v1/moderations';
const OPENAI_MODERATION_MODEL = 'omni-moderation-latest';
const DEFAULT_TIMEOUT_MS = 10000;
const MAX_CONCURRENT_MODERATION_REQUESTS = 3;
const MAX_MODERATION_IMAGE_BYTES = 20 * 1024 * 1024;
const IMAGE_FETCH_TIMEOUT_MS = 8000;

function imageBytesDataUrl(bytes, declaredMime) {
  if(!Buffer.isBuffer(bytes)||bytes.length<12||bytes.length>MAX_MODERATION_IMAGE_BYTES)return null;
  let mime=null;
  if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)mime='image/jpeg';
  else if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))mime='image/png';
  else if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')mime='image/webp';
  return mime&&mime===String(declaredMime||'').toLowerCase().split(';')[0].trim()?'data:'+mime+';base64,'+bytes.toString('base64'):null;
}
function trustedPinaImage(url,origin,bucket){
  if(typeof url!=='string'||typeof origin!=='string'||!origin||typeof bucket!=='string'||!/^[A-Za-z0-9_.-]+$/.test(bucket))return false;
  try{
    const u=new URL(url), expected=new URL(origin);
    const prefix='/storage/v1/object/public/'+encodeURIComponent(bucket)+'/seedance/';
    if(u.protocol!=='https:'||expected.protocol!=='https:'||u.origin!==expected.origin||u.username||u.password||u.search||u.hash||!u.pathname.startsWith(prefix))return false;
    // The upload route creates immutable names using only these filename characters.
    const rest=u.pathname.slice(prefix.length), parts=rest.split('/');
    return parts.every(part=>part!=='.'&&part!=='..'&&/^[A-Za-z0-9_.-]+$/.test(part))&&/\.(?:png|jpe?g|webp)$/i.test(rest);
  }catch{return false;}
}
async function fetchTrustedPinaImage(url) {
  // Called only after exact origin/public bucket/path validation. No credentials,
  // redirects, arbitrary host fetch, unbounded downloads or file modifications.
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),IMAGE_FETCH_TIMEOUT_MS);
  let reader;
  try{
    const res=await fetch(url,{method:'GET',redirect:'error',signal:controller.signal});
    if(!res.ok)return {ok:false,errorCode:'reference_image_fetch_failed'};
    const size=Number(res.headers.get('content-length')||0);
    if(size>MAX_MODERATION_IMAGE_BYTES)return {ok:false,errorCode:'reference_image_invalid'};
    const mime=res.headers.get('content-type')||'';
    if(!/^image\/(?:jpeg|png|webp)(?:;|$)/i.test(mime))return {ok:false,errorCode:'reference_image_invalid'};
    if(!res.body?.getReader)return {ok:false,errorCode:'reference_image_fetch_failed'};
    reader=res.body.getReader();let total=0;const chunks=[];
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      total+=value.byteLength;
      if(total>MAX_MODERATION_IMAGE_BYTES){controller.abort();return {ok:false,errorCode:'reference_image_invalid'};}
      chunks.push(Buffer.from(value));
    }
    const dataUrl=imageBytesDataUrl(Buffer.concat(chunks,total),mime);
    return dataUrl?{ok:true,dataUrl}:{ok:false,errorCode:'reference_image_invalid'};
  }catch{return {ok:false,errorCode:'reference_image_fetch_failed'};}
  finally{clearTimeout(timer);controller.abort();if(reader)try{await reader.cancel()}catch{}}
}


function normalizeImageUrls(imageUrls) {
  return [...new Set((Array.isArray(imageUrls) ? imageUrls : [])
    .map((url) => String(url || '').trim())
    .filter((url) => /^https:\/\//i.test(url)))];
}

function inferAppliedInputTypesFromRequest(input) {
  const types = new Set();
  for (const item of Array.isArray(input) ? input : []) {
    if (item?.type === 'text') types.add('text');
    if (item?.type === 'image_url') types.add('image');
  }
  return [...types];
}

function flaggedCategories(result) {
  const categories = result?.categories;
  if (!categories || typeof categories !== 'object') return [];
  return Object.entries(categories)
    .filter(([, flagged]) => flagged === true)
    .map(([category]) => category);
}

function mergeMaxScores(target, source) {
  if (!source || typeof source !== 'object') return;
  for (const [category, rawScore] of Object.entries(source)) {
    const score = Number(rawScore);
    if (!Number.isFinite(score)) continue;
    target[category] = Math.max(Number(target[category] || 0), score);
  }
}

function mergeAppliedInputTypes(target, source) {
  if (!source || typeof source !== 'object') return;
  for (const [category, rawTypes] of Object.entries(source)) {
    if (!target[category]) target[category] = new Set();
    for (const type of Array.isArray(rawTypes) ? rawTypes : []) {
      const normalized = String(type || '').trim();
      if (normalized) target[category].add(normalized);
    }
  }
}

function serializeAppliedInputTypes(value) {
  const result = {};
  for (const [category, types] of Object.entries(value || {})) {
    result[category] = [...types];
  }
  return result;
}

function safeErrorDetail(response, data, inlineImage=false) {
  const error = data?.error && typeof data.error === 'object' ? data.error : {};
  return {
    httpStatus: response.status,
    type: typeof error.type === 'string' ? error.type : null,
    code: typeof error.code === 'string' ? error.code : null,
    message: inlineImage ? 'inline image moderation request failed (details withheld)' : (typeof error.message === 'string' ? error.message.slice(0, 100) : null),
    requestId: response.headers.get('x-request-id') || response.headers.get('request-id') || null
  };
}

function buildInputBatches(text, urls) {
  const batches = [];
  if (text) {
    batches.push({
      input: [{ type: 'text', text }],
      imageUrl: null,
      imageIndex: null
    });
  }
  urls.forEach((url, imageIndex) => {
    batches.push({
      input: [{ type: 'image_url', image_url: { url } }],
      imageUrl: url,
      imageIndex
    });
  });
  return batches;
}

async function runSingleModerationRequest(batch, apiKey, timeoutMs) {
  const input = batch.input;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(OPENAI_MODERATION_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ model: OPENAI_MODERATION_MODEL, input }),
      signal: controller.signal
    });

    const raw = await response.text();
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch (_) {
      return { ok: false, flagged: false, errorCode: 'invalid_json', httpStatus: response.status };
    }

    if (!response.ok) {
      const errorDetail = safeErrorDetail(response, data, input.some(item=>item?.image_url?.url?.startsWith('data:')));
      console.error('[openai-moderation] HTTP error:', errorDetail);
      return {
        ok: false,
        flagged: false,
        errorCode: 'openai_http_error',
        httpStatus: response.status,
        errorDetail
      };
    }

    if (!data || !Array.isArray(data.results) || data.results.length === 0) {
      return { ok: false, flagged: false, errorCode: 'invalid_response' };
    }

    const categories = new Set();
    const categoryScores = {};
    const categoryAppliedInputTypes = {};
    const inferredInputTypes = inferAppliedInputTypesFromRequest(input);
    let flagged = false;

    for (const result of data.results) {
      if (!result || typeof result.flagged !== 'boolean') {
        return { ok: false, flagged: false, errorCode: 'invalid_response' };
      }
      if (result.flagged) flagged = true;
      for (const category of flaggedCategories(result)) {
        categories.add(category);
        mergeAppliedInputTypes(categoryAppliedInputTypes, {
          [category]: inferredInputTypes
        });
      }
      mergeMaxScores(categoryScores, result.category_scores);
    }

    const violenceFlagged = categories.has('violence');
    return {
      ok: true,
      flagged,
      categories: [...categories],
      categoryScores,
      categoryAppliedInputTypes: serializeAppliedInputTypes(categoryAppliedInputTypes),
      checkedInputCount: input.length,
      checkedImageCount: batch.imageUrl ? 1 : 0,
      flaggedImageUrls: violenceFlagged && batch.imageUrl ? [batch.imageUrl] : [],
      flaggedImageIndexes: violenceFlagged && Number.isInteger(batch.imageIndex)
        ? [batch.imageIndex]
        : []
    };
  } catch (error) {
    return {
      ok: false,
      flagged: false,
      errorCode: error?.name === 'AbortError' ? 'timeout' : 'network_error'
    };
  } finally {
    clearTimeout(timeout);
  }
}

// Only retry an unavailable transmission; NEVER retry a policy decision to seek a different result.
function isTransientModerationFailure(result){
  return result?.ok===false&&(['timeout','network_error'].includes(result.errorCode)||
    (result.errorCode==='openai_http_error'&&((result.httpStatus===429&&!['insufficient_quota','billing_hard_limit_reached'].includes(result.errorDetail?.code))||result.httpStatus>=500&&result.httpStatus<600)));
}
async function runBatchesWithConcurrencyLimit(batches, apiKey, timeoutMs, limit, options={}) {
  const results = new Array(batches.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < batches.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      let batch=batches[currentIndex];
      // The provider's independent image downloader was the confirmed failure point.
      // For our exact public storage paths, pass the identical bytes directly.
      // Other URLs keep the original moderator path; never fetch those on our server.
      if(batch.imageUrl&&trustedPinaImage(batch.imageUrl,options.trustedImageOrigin,options.trustedImageBucket)){
        const direct=await fetchTrustedPinaImage(batch.imageUrl);
        if(direct.ok)batch={...batch,input:[{type:'image_url',image_url:{url:direct.dataUrl}}]};
        else if(direct.errorCode==='reference_image_invalid'){
          results[currentIndex]={ok:false,flagged:false,errorCode:direct.errorCode};continue;
        } // a temporary local GET error uses the original URL for the same full moderation
      }
      const first=await runSingleModerationRequest(batch,apiKey,timeoutMs);
      if(options.retryTransient===true&&isTransientModerationFailure(first)){
        // Give the upstream a short recovery interval before exactly one retry of identical input.
        await new Promise(resolve=>setTimeout(resolve,500));
        results[currentIndex]=await runSingleModerationRequest(batch,apiKey,timeoutMs);
      }else results[currentIndex]=first;
    }
  }

  const workerCount = Math.min(limit, batches.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

async function moderateContent(prompt, imageUrls, options = {}) {
  const apiKey = process.env.OPENAI_API_KEY || '';
  if (!apiKey) return { ok: false, flagged: false, errorCode: 'missing_api_key' };

  const text = String(prompt || '').trim();
  const urls = normalizeImageUrls(imageUrls);
  const batches = buildInputBatches(text, urls);
  if (batches.length === 0) {
    return { ok: false, flagged: false, errorCode: 'empty_input' };
  }

  const timeoutMs = Number.isFinite(Number(options.timeoutMs))
    ? Math.max(1000, Number(options.timeoutMs))
    : DEFAULT_TIMEOUT_MS;
  const concurrency = Number.isFinite(Number(options.maxConcurrentRequests))
    ? Math.max(1, Math.floor(Number(options.maxConcurrentRequests)))
    : MAX_CONCURRENT_MODERATION_REQUESTS;

  const results = await runBatchesWithConcurrencyLimit(
    batches,
    apiKey,
    timeoutMs,
    concurrency,
    options
  );
  const failed = results.find((result) => !result.ok);
  if (failed) return failed;

  const categories = new Set();
  const categoryScores = {};
  const categoryAppliedInputTypes = {};
  const flaggedImageUrls = new Set();
  const flaggedImageIndexes = new Set();
  let flagged = false;
  let checkedInputCount = 0;
  let checkedImageCount = 0;

  for (const result of results) {
    if (result.flagged) flagged = true;
    for (const category of result.categories || []) categories.add(category);
    mergeMaxScores(categoryScores, result.categoryScores);
    mergeAppliedInputTypes(categoryAppliedInputTypes, result.categoryAppliedInputTypes);
    for (const url of result.flaggedImageUrls || []) flaggedImageUrls.add(url);
    for (const index of result.flaggedImageIndexes || []) flaggedImageIndexes.add(index);
    checkedInputCount += result.checkedInputCount || 0;
    checkedImageCount += result.checkedImageCount || 0;
  }

  return {
    ok: true,
    flagged,
    categories: [...categories],
    categoryScores,
    categoryAppliedInputTypes: serializeAppliedInputTypes(categoryAppliedInputTypes),
    checkedInputCount,
    checkedImageCount,
    // Keep the complete, already-moderated reference set available to the
    // secondary fictional-action review. A safe character sheet still carries
    // context that is relevant when only the prompt text triggered violence.
    reviewImageUrls: urls,
    flaggedImageUrls: [...flaggedImageUrls],
    flaggedImageIndexes: [...flaggedImageIndexes].sort((a, b) => a - b)
  };
}

// For a reference upload the authenticated server has already downloaded the exact
// bytes it will promote. Send those unchanged bytes, never a signed storage URL.
async function moderateReferenceImageBytes(bytes,mime) {
  const apiKey=process.env.OPENAI_API_KEY||'';
  if(!apiKey)return {ok:false,flagged:false,errorCode:'missing_api_key'};
  const dataUrl=imageBytesDataUrl(bytes,mime);
  if(!dataUrl)return {ok:false,flagged:false,errorCode:'reference_image_invalid'};
  const batch={input:[{type:'image_url',image_url:{url:dataUrl}}],imageUrl:'verified-upload',imageIndex:0};
  const results=await runBatchesWithConcurrencyLimit([batch],apiKey,DEFAULT_TIMEOUT_MS,1,{retryTransient:true});
  return results[0];
}

// Only the server-verified, newly generated image is passed to this helper.
async function moderateGeneratedCharacterImage(image) {
  const key=process.env.OPENAI_API_KEY || '';
  const verified=require('./seedream-character-pilot').dataUrlImage(image?.dataUrl);
  if(!key||!verified||verified.sha!==image.sha)return {ok:false,flagged:false,errorCode:'unverified_character_image'};
  const result=await runSingleModerationRequest({
    input:[{type:'image_url',image_url:{url:verified.dataUrl}}],imageUrl:verified.dataUrl,imageIndex:0
  },key,DEFAULT_TIMEOUT_MS);
  // Fail closed and do not echo generated image data in diagnostics or errors.
  return {ok:result.ok===true,flagged:result.flagged===true,checkedImageCount:result.checkedImageCount||0};
}

module.exports = {
  moderateGeneratedCharacterImage,
  moderateReferenceImageBytes,
  imageBytesDataUrl,
  trustedPinaImage,
  moderateContent,
  normalizeImageUrls
};
