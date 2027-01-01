'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {inflateSync}=require('node:zlib');
const {main,fixturePng,largeFixturePng}=require('../scripts/check-reference-moderation-direct');
test('probe is limited to exact Preview branch; real production helper receives small and near-limit PNG, multiple references',async t=>{
 const prior=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='fixture';
 t.after(()=>{if(prior===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=prior;});
 const small=fixturePng(),large=largeFixturePng();
 assert.equal(small.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.ok(large.length>19*1000*1000&&large.length<20*1024*1024);
 assert.equal(large.readUInt32BE(16),2560);assert.equal(large.readUInt32BE(20),2560);
 const compressed=large.subarray(41,41+large.readUInt32BE(33));
 assert.equal(inflateSync(compressed).length,(2560*3+1)*2560);
 let requests=0,images=[];
 t.mock.method(global,'fetch',async(url,opts)=>{
  assert.equal(url,'https://api.openai.com/v1/moderations');
  requests++;const input=JSON.parse(opts.body).input[0];
  if(input.type==='image_url'){
   const bytes=Buffer.from(input.image_url.url.split(',')[1],'base64');
   images.push(bytes.length);
   assert.deepEqual(bytes,bytes.length===small.length?small:large);
  }
  return Response.json({results:[{flagged:false,categories:{}}]});
 });
 const e={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'codex/reference-moderation-direct',OPENAI_API_KEY:'fixture'};
 await assert.rejects(()=>main({},undefined,undefined,true),/missing Vercel build identity/);await assert.rejects(()=>main({...e,VERCEL_GIT_COMMIT_REF:''},undefined,undefined,true),/missing Vercel build identity/);await main({...e,VERCEL_ENV:'production'},undefined,undefined,true);await main({...e,VERCEL_GIT_COMMIT_REF:'other'});await assert.rejects(()=>main({...e,OPENAI_API_KEY:''}),/missing Preview key/);assert.equal(requests,0);
 await main(e,undefined,undefined,true);assert.equal(requests,5);
 assert.deepEqual(images.sort((a,b)=>a-b),[small.length,small.length,large.length,large.length]);
 await assert.rejects(()=>main(e,async()=>({ok:false})),/direct moderation probe failed/);
});
