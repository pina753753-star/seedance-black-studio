'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const ref=require('../api/_lib/kling45-reference');
const {KLING45_MODEL,kling45Credits}=require('../api/_lib/kling45-preview');
const {calculatePinaSeedance26Credits}=require('../api/_lib/seedance26-pina-price');
const context={userId:'fixture-owner',storageOrigin:'https://pina.test',bucket:'reference-images'};
const base=context.storageOrigin+'/storage/v1/object/public/reference-images/'+ref.ownerPrefix(context.userId);
const urls=Array.from({length:9},(_,i)=>base+'fixture-'+(i+1)+'.png');
test('reference paid price stays above cost reserve for each of 86 supported duration/resolution pairs',()=>{
  for(const resolution of ['480p','1080p'])for(let duration=3;duration<=45;duration++){
    assert.ok(kling45Credits(duration,resolution)>=calculatePinaSeedance26Credits(ref.LIST_RATE_MICROS[resolution]*duration/1e6),resolution+' '+duration);
  }
});
test('exact 1–9 owner-scoped JPG/PNG references and explicit audio only; no URL variants or silent substitution',()=>{
  for(const n of [1,9]){
    const input={model:KLING45_MODEL,mode:'reference_to_video',reference_urls:urls.slice(0,n),generate_audio:true};
    assert.deepEqual(ref.validate(input,context),{ok:true,images:urls.slice(0,n)});
  }
  for(const url of [urls[0]+'?x=1',urls[0]+'#x',urls[0].replace('https','http'),urls[0].replace('pina.test','evil.test'),urls[0].replace('reference-images','other'),base+'x.webp',base+'path/x.png']){
    assert.equal(ref.ownedImage(url,context),false,url);
  }
  const b={model:KLING45_MODEL,mode:'reference_to_video',generate_audio:true,reference_urls:urls};
  for(const override of [{reference_urls:[]},{reference_urls:[...urls,base+'10.png']},{reference_video_urls:['https://example.com/v.mp4']},{first_frame_url:urls[0]},{last_frame_url:urls[0]},{reference_audio_paths:[]},{generate_audio:false},{ui_origin:'storyboard'},{reference_url:urls[1]}]){
    assert.equal(ref.validate({...b,...override},context).ok,false,JSON.stringify(override));
  }
});
test('feature on only authorized main deployment after release, explicit off and preview always view-only',()=>{
 const env={WAVESPEED_API_KEY:'fake',VERCEL_ENV:'production',VERCEL_GIT_REPO_ID:'1242448862',VERCEL_GIT_COMMIT_REF:'main',KLING45_REFERENCE_ENABLED:'true'};
 assert.equal(ref.enabled(env),true);
 assert.equal(ref.enabled({...env,KLING45_REFERENCE_ENABLED:''}),true);
 for(const override of [{KLING45_REFERENCE_ENABLED:'false'},{KLING45_PREVIEW_ENABLED:'false'},{WAVESPEED_API_KEY:''},{VERCEL_ENV:'preview'},{VERCEL_GIT_REPO_ID:'other'},{VERCEL_GIT_COMMIT_REF:'branch'}]) assert.equal(ref.enabled({...env,...override}),false);
});
