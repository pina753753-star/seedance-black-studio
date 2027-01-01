'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { moderateContent } = require('../api/_lib/openai-moderation.js');

function response(body) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () => JSON.stringify(body)
  };
}

test('複数バッチのcategory scoreは最大値、input typeは和集合で集約', async (t) => {
  const previousFetch = global.fetch;
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key';

  const queued = [
    response({
      results: [{
        flagged: true,
        categories: { violence: true, 'violence/graphic': false },
        category_scores: { violence: 0.71, 'violence/graphic': 0.02 },
        category_applied_input_types: { violence: ['text'] }
      }]
    }),
    response({
      results: [{
        flagged: false,
        categories: { violence: false, 'violence/graphic': false },
        category_scores: { violence: 0.12, 'violence/graphic': 0.01 },
        category_applied_input_types: {}
      }]
    }),
    response({
      results: [{
        flagged: true,
        categories: { violence: true, 'violence/graphic': false },
        category_scores: { violence: 0.83, 'violence/graphic': 0.01 },
        category_applied_input_types: { violence: ['image'] }
      }]
    })
  ];

  global.fetch = async () => queued.shift();

  t.after(() => {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  });

  const result = await moderateContent(
    'アニメ戦闘',
    ['https://example.com/1.png', 'https://example.com/2.png'],
    { maxConcurrentRequests: 1 }
  );

  assert.equal(result.ok, true);
  assert.equal(result.flagged, true);
  assert.deepEqual(result.categories, ['violence']);
  assert.equal(result.categoryScores.violence, 0.83);
  assert.deepEqual(
    [...result.categoryAppliedInputTypes.violence].sort(),
    ['image', 'text']
  );
  assert.equal(result.checkedInputCount, 3);
  assert.equal(result.checkedImageCount, 2);
  assert.deepEqual(result.reviewImageUrls, [
    'https://example.com/1.png',
    'https://example.com/2.png'
  ]);
});

test('文章と参照画像を別リクエストで判定し安全な画像を文章由来violenceへ混ぜない', async (t) => {
  const previousFetch = global.fetch;
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key';

  const receivedInputs = [];
  const queued = [
    response({
      results: [{
        flagged: true,
        categories: { violence: true, 'violence/graphic': false },
        category_scores: { violence: 0.68, 'violence/graphic': 0.01 },
        category_applied_input_types: { violence: ['text'] }
      }]
    }),
    response({
      results: [{
        flagged: false,
        categories: { violence: false, 'violence/graphic': false },
        category_scores: { violence: 0.04, 'violence/graphic': 0.01 },
        category_applied_input_types: {}
      }]
    }),
    response({
      results: [{
        flagged: false,
        categories: { violence: false, 'violence/graphic': false },
        category_scores: { violence: 0.03, 'violence/graphic': 0.01 },
        category_applied_input_types: {}
      }]
    })
  ];

  global.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    receivedInputs.push(body.input);
    return queued.shift();
  };

  t.after(() => {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  });

  const result = await moderateContent(
    '成人キャラクターが蚊を電撃ハエ叩きで追うアニメ場面',
    [
      'https://example.com/character.png',
      'https://example.com/room.png'
    ],
    { maxConcurrentRequests: 1 }
  );

  assert.equal(receivedInputs.length, 3);

  assert.deepEqual(receivedInputs[0], [
    {
      type: 'text',
      text: '成人キャラクターが蚊を電撃ハエ叩きで追うアニメ場面'
    }
  ]);

  assert.deepEqual(receivedInputs[1], [
    {
      type: 'image_url',
      image_url: { url: 'https://example.com/character.png' }
    }
  ]);

  assert.deepEqual(receivedInputs[2], [
    {
      type: 'image_url',
      image_url: { url: 'https://example.com/room.png' }
    }
  ]);

  assert.equal(result.ok, true);
  assert.equal(result.flagged, true);
  assert.deepEqual(result.categories, ['violence']);
  assert.deepEqual(result.categoryAppliedInputTypes.violence, ['text']);
  assert.equal(result.checkedInputCount, 3);
  assert.equal(result.checkedImageCount, 2);
  assert.deepEqual(result.reviewImageUrls, [
    'https://example.com/character.png',
    'https://example.com/room.png'
  ]);
});

test('文章だけのviolenceは入力元情報が欠落してもtext由来として保持', async (t) => {
  const previousFetch = global.fetch;
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key';

  global.fetch = async () => response({
    results: [{
      flagged: true,
      categories: { violence: true },
      category_scores: { violence: 0.64 }
    }]
  });

  t.after(() => {
    global.fetch = previousFetch;

    if (previousKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  const result = await moderateContent(
    '成人剣士同士のアニメ戦闘',
    []
  );

  assert.equal(result.ok, true);
  assert.equal(result.flagged, true);
  assert.deepEqual(result.categories, ['violence']);
  assert.deepEqual(
    result.categoryAppliedInputTypes.violence,
    ['text']
  );
  assert.equal(result.checkedInputCount, 1);
  assert.equal(result.checkedImageCount, 0);
});

test('画像だけのviolenceは入力元情報が欠落してもimage由来として保持', async (t) => {
  const previousFetch = global.fetch;
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key';

  global.fetch = async () => response({
    results: [{
      flagged: true,
      categories: {
        violence: true,
        'violence/graphic': false
      },
      category_scores: {
        violence: 0.72,
        'violence/graphic': 0.01
      }
    }]
  });

  t.after(() => {
    global.fetch = previousFetch;

    if (previousKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  const result = await moderateContent(
    '',
    ['https://example.com/violent-image.png']
  );

  assert.equal(result.ok, true);
  assert.equal(result.flagged, true);
  assert.deepEqual(result.categories, ['violence']);
  assert.deepEqual(
    result.categoryAppliedInputTypes.violence,
    ['image']
  );
  assert.equal(result.checkedInputCount, 1);
  assert.equal(result.checkedImageCount, 1);
});

test('OpenAIの入力元情報が送信内容と食い違っても実際の送信種別を優先', async (t) => {
  const previousFetch = global.fetch;
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key';

  global.fetch = async () => response({
    results: [{
      flagged: true,
      categories: { violence: true },
      category_scores: { violence: 0.61 },
      category_applied_input_types: {
        violence: ['image']
      }
    }]
  });

  t.after(() => {
    global.fetch = previousFetch;

    if (previousKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  const result = await moderateContent(
    '成人キャラクター同士の架空アニメ戦闘',
    []
  );

  assert.equal(result.ok, true);
  assert.equal(result.flagged, true);
  assert.deepEqual(result.categories, ['violence']);
  assert.deepEqual(
    result.categoryAppliedInputTypes.violence,
    ['text']
  );
  assert.equal(result.checkedInputCount, 1);
  assert.equal(result.checkedImageCount, 0);
});

test('Moderation応答不正時は安全側のエラー', async (t) => {
  const previousFetch = global.fetch;
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key';

  global.fetch = async () => response({ results: [] });

  t.after(() => {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  });

  const result = await moderateContent('test', []);

  assert.equal(result.ok, false);
  assert.equal(result.flagged, false);
  assert.equal(result.errorCode, 'invalid_response');
});

test('2.6 retry only transient unavailable request; successful or flagged batch is never retried', async t=>{
 const savedFetch=global.fetch,savedKey=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='fixture';
 t.after(()=>{global.fetch=savedFetch;if(savedKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=savedKey;});
 const calls=[];let imageCount=0;
 global.fetch=async(_url,options)=>{
  const item=JSON.parse(options.body).input[0];calls.push(item.type);
  if(item.type==='text')return response({results:[{flagged:true,categories:{violence:true}}]});
  if(++imageCount===1)throw Error('temporary network outage');
  return response({results:[{flagged:false,categories:{}}]});
 };
 const result=await moderateContent('fixture',['https://example.com/fixture.png'],{maxConcurrentRequests:1,retryTransient:true});
 assert.equal(result.ok,true);assert.equal(result.flagged,true);assert.deepEqual(calls,['text','image_url','image_url']);assert.equal(result.checkedImageCount,1);
});

test('2.6 repeated outage or definitive rejection stays fail closed; no policy retry', async t=>{
 const savedFetch=global.fetch,savedKey=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='fixture';
 t.after(()=>{global.fetch=savedFetch;if(savedKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=savedKey;});
 let count=0;global.fetch=async()=>{count++;throw Error('network');};
 let result=await moderateContent('fixture',[],{retryTransient:true});assert.equal(result.ok,false);assert.equal(count,2);
 count=0;global.fetch=async()=>{count++;return{ok:false,status:400,headers:{get:()=>null},text:async()=>JSON.stringify({error:{code:'invalid_input'}})}};
 result=await moderateContent('fixture',[],{retryTransient:true});assert.equal(result.ok,false);assert.equal(count,1);
});

test('hard quota 429 is not retried even with transient recovery enabled', async t=>{
 const savedFetch=global.fetch,savedKey=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='fixture';
 t.after(()=>{global.fetch=savedFetch;if(savedKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=savedKey;});
 let count=0;global.fetch=async()=>{count++;return{ok:false,status:429,headers:{get:()=>null},text:async()=>JSON.stringify({error:{code:'insufficient_quota'}})}};
 const result=await moderateContent('fixture',[],{retryTransient:true});assert.equal(result.ok,false);assert.equal(count,1);
});

const {moderateReferenceImageBytes,imageBytesDataUrl,trustedPinaImage}=require('../api/_lib/openai-moderation.js');
const FIXTURE_PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII=','base64');
const PILOT_ORIGIN='https://pina-fixture.supabase.co',PILOT_BUCKET='reference-images';
const PILOT_IMAGE=PILOT_ORIGIN+'/storage/v1/object/public/reference-images/seedance/2-6/abcdef/fixture.png';
function mockImage(bytes=FIXTURE_PNG,mime='image/png',headers={}){return new Response(bytes,{status:200,headers:{'content-type':mime,'content-length':String(bytes.length),...headers}})}
function withMockKey(t){const old=global.fetch,key=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='fixture';t.after(()=>{global.fetch=old;if(key===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=key;});}

test('trusted storage image is moderated as exact original bytes; text and flagged image decisions preserved',async t=>{
 withMockKey(t);const inputs=[];const gets=[];
 global.fetch=async (url,opts)=>{
  if(url===PILOT_IMAGE){gets.push(opts);return mockImage();}
  assert.equal(url,'https://api.openai.com/v1/moderations');const input=JSON.parse(opts.body).input[0];inputs.push(input);
  return response({results:[{flagged:input.type==='image_url',categories:{violence:input.type==='image_url'}}]});
 };
 const result=await moderateContent('fixture',[PILOT_IMAGE],{trustedImageOrigin:PILOT_ORIGIN,trustedImageBucket:PILOT_BUCKET,maxConcurrentRequests:1,retryTransient:true});
 assert.equal(gets.length,1);assert.equal(gets[0].redirect,'error');assert.equal(gets[0].headers,undefined);
 assert.equal(inputs.length,2);assert.equal(inputs[1].image_url.url,'data:image/png;base64,'+FIXTURE_PNG.toString('base64'));
 assert.equal(result.ok,true);assert.equal(result.flagged,true);assert.equal(result.checkedImageCount,1);assert.deepEqual(result.reviewImageUrls,[PILOT_IMAGE]);assert.deepEqual(result.flaggedImageUrls,[PILOT_IMAGE]);
});

test('only the configured public reference path can be read by the server',async t=>{
 withMockKey(t);const urls=['https://example.com/seedance/fixture.png',PILOT_ORIGIN+'/storage/v1/object/sign/reference-images/seedance/fixture.png?token=fixture',PILOT_ORIGIN+'/storage/v1/object/public/reference-images/seedance/%2e%2e/private.png',PILOT_ORIGIN+'/storage/v1/object/public/reference-images/seedance/fixture.png?token=fixture',PILOT_ORIGIN+'/storage/v1/object/public/other/seedance/fixture.png'];
 for(const u of urls)assert.equal(trustedPinaImage(u,PILOT_ORIGIN,PILOT_BUCKET),false);
 const inputs=[];global.fetch=async(url,opts)=>{assert.equal(url,'https://api.openai.com/v1/moderations');inputs.push(JSON.parse(opts.body).input[0].image_url.url);return response({results:[{flagged:false,categories:{}}]})};
 const result=await moderateContent('',urls,{trustedImageOrigin:PILOT_ORIGIN,trustedImageBucket:PILOT_BUCKET,maxConcurrentRequests:1});
 assert.equal(result.ok,true);assert.deepEqual(inputs,urls);
});

test('malformed and oversized local images fail closed, without provider submission',async t=>{
 withMockKey(t);let calls=0;
 global.fetch=async (url)=>{assert.equal(url,PILOT_IMAGE);calls++;return mockImage(Buffer.from('not an image'),'image/png');};
 let r=await moderateContent('',[PILOT_IMAGE],{trustedImageOrigin:PILOT_ORIGIN,trustedImageBucket:PILOT_BUCKET});assert.equal(r.ok,false);assert.equal(r.errorCode,'reference_image_invalid');assert.equal(calls,1);
 global.fetch=async (url)=>{assert.equal(url,PILOT_IMAGE);return mockImage(FIXTURE_PNG,'image/png',{'content-length':String(21*1024*1024)});};
 r=await moderateContent('',[PILOT_IMAGE],{trustedImageOrigin:PILOT_ORIGIN,trustedImageBucket:PILOT_BUCKET});assert.equal(r.ok,false);assert.equal(r.errorCode,'reference_image_invalid');
 assert.equal(imageBytesDataUrl(FIXTURE_PNG,'image/jpeg'),null);
});

test('temporary trusted image read outage still requires original URL moderation; no bypass',async t=>{
 withMockKey(t);let count=0;
 global.fetch=async(url,opts)=>{if(url===PILOT_IMAGE){count++;throw Error('fetch outage')}assert.equal(url,'https://api.openai.com/v1/moderations');const input=JSON.parse(opts.body).input[0];assert.equal(input.image_url.url,PILOT_IMAGE);return {ok:false,status:400,headers:{get:()=>null},text:async()=>JSON.stringify({error:{type:'invalid_request_error',message:'Error downloading image'}})};};
 const r=await moderateContent('',[PILOT_IMAGE],{trustedImageOrigin:PILOT_ORIGIN,trustedImageBucket:PILOT_BUCKET,retryTransient:true});
 assert.equal(r.ok,false);assert.equal(count,1);
});

test('quarantine bytes are moderated directly, no URL fetch, flagged result stays flagged',async t=>{
 withMockKey(t);let calls=0;global.fetch=async(url,opts)=>{calls++;assert.equal(url,'https://api.openai.com/v1/moderations');assert.equal(JSON.parse(opts.body).input[0].image_url.url,'data:image/png;base64,'+FIXTURE_PNG.toString('base64'));return response({results:[{flagged:true,categories:{'sexual/minors':true}}]});};
 const r=await moderateReferenceImageBytes(FIXTURE_PNG,'image/png');assert.equal(r.ok,true);assert.equal(r.flagged,true);assert.deepEqual(r.categories,['sexual/minors']);assert.equal(r.checkedImageCount,1);assert.equal(calls,1);
 const invalid=await moderateReferenceImageBytes(FIXTURE_PNG,'image/jpeg');assert.equal(invalid.ok,false);assert.equal(calls,1);
});

test('public image stream is bounded even without Content-Length; no use of a truncated image',async t=>{
 withMockKey(t);const chunk=new Uint8Array(1024*1024);let calls=0,n=0;
 global.fetch=async(url,opts)=>{calls++;assert.equal(url,PILOT_IMAGE);
   return new Response(new ReadableStream({pull(controller){if(++n<=21)controller.enqueue(chunk);else controller.close();}}),{headers:{'content-type':'image/png'}});
 };
 const r=await moderateContent('',[PILOT_IMAGE],{trustedImageOrigin:PILOT_ORIGIN,trustedImageBucket:PILOT_BUCKET});
 assert.equal(r.ok,false);assert.equal(r.errorCode,'reference_image_invalid');assert.equal(calls,1);
});
