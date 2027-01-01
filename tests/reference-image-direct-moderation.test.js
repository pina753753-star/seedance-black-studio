'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../api/reference-image-confirm-upload.js'),'utf8');
const realDecision=require('../api/_lib/reference-image-moderation-decision.js');
const fixture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII=','base64');
async function run(decision,requestPath='verification/fixture-owner/fixture.png'){
 const calls=[];
 const db={storage:{from(bucket){return{
  download:async p=>{calls.push(['download',bucket,p]);return{data:new Blob([fixture],{type:'image/png'})}},
  upload:async(p,bytes,opts)=>{calls.push(['upload',bucket,p,Buffer.from(bytes),opts]);return{error:null}},
  remove:async p=>{calls.push(['remove',bucket,p]);return{error:null}},
  createSignedUrl:async()=>{throw Error('signed URL must not be issued for moderation')},
  getPublicUrl:p=>({data:{publicUrl:'https://fixture.supabase.co/storage/v1/object/public/reference-images/'+p}})
 }}},from(){return{insert:async()=>({error:null})}}};
 const module={exports:{}};
 const stubs={
  './_lib/kling45-reference':{ownerPrefix:()=> 'seedance/kling45-reference/fixture/'},
  './_lib/seedance26-owned-images':{seedance26OwnerPrefix:()=> 'seedance/2-6/fixture/'},
  '@supabase/supabase-js':{createClient(){throw Error('live client')}},
  './_lib/confirmed-auth.js':{requireConfirmedAuth:async()=>({ok:true,user:{id:'fixture-owner'},supabase:db})},
  './_lib/openai-moderation.js':{moderateReferenceImageBytes:async(bytes,mime)=>{calls.push(['moderate',Buffer.from(bytes),mime]);return decision}},
  './_lib/reference-image-moderation-decision.js':realDecision
 };
 vm.runInNewContext(source,{module,require:n=>{if(!(n in stubs))throw Error(n);return stubs[n]},process:{env:{SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'fixture'}},Buffer,console:{error(){},warn(){}},Date,Math});
 const res={status(n){this.code=n;return this},json(body){this.body=body;}};
 await module.exports({method:'POST',body:{path:requestPath,model:'bytedance/seedance-2.6'}},res);
 return{res,calls};
}
test('quarantine image is promoted using the exact bytes verified by moderation and no signed URL',async()=>{
 const r=await run({ok:true,flagged:false,categories:[]});assert.equal(r.res.code,200);assert.deepEqual(r.calls.map(x=>x[0]),['download','moderate','upload','remove']);assert.deepEqual(r.calls[1][1],fixture);assert.deepEqual(r.calls[2][3],fixture);assert.equal(r.calls[1][2],'image/png');assert.equal(r.calls[2][4].upsert,false);
});
test('quarantine child protection rejection and unavailable moderation never promote image',async()=>{
 for(const [decision,code] of [[{ok:true,flagged:true,categories:['sexual/minors']},422],[{ok:false,flagged:false},503]]){
  const r=await run(decision);assert.equal(r.res.code,code);assert.ok(!r.calls.some(x=>x[0]==='upload'));assert.equal(r.calls.some(x=>x[0]==='remove'),code===422);
 }
 const bad=await run({ok:true,flagged:false},'verification/other/fixture.png');assert.equal(bad.res.code,400);assert.equal(bad.calls.length,0);
});
