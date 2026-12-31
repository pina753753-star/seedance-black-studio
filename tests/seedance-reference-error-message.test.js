'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('generate-prod.html','utf8');
const a=src.indexOf('function seedanceRealPersonMessage('), b=src.indexOf('function _ptRerun(',a);
assert.ok(a>=0&&b>a);
const c=vm.createContext({});
vm.runInContext(src.slice(a,b),c);
const fn=c.seedanceStartPublicError, generic='アップロードした画像またはプロンプトの内容が、生成AIのコンテンツポリシーに抵触したため生成できませんでした。内容を変更して再度お試しください。';
const payload={error:generic,errorCategory:'content_policy',openrouterStatus:400,error_detail:JSON.stringify({error:{message:"HTTP 400: The request failed because the input image 'content[1]' may contain real person. To use a face, generate it with bytedance-seed/seedream-5-5. token=secret"}}),refunded:true};
test('exact OpenRouter face policy rejection shows accurate explanation, never echoes provider body',()=>{
 for(const model of ['bytedance/seedance-2.0','bytedance/seedance-2.0-fast']){
  const msg=fn(payload,model,502);
  assert.match(msg,/提供元が参考画像に実在人物/);assert.match(msg,/実写風のAIキャラクター/);
  assert.match(msg,/同じ画像の再試行は避け/);assert.doesNotMatch(msg,/token|secret|content\[1\]/);
  assert.equal(c._ptSafeErrMsg(msg),msg);
 }
});
test('known privacy code without detail uses the same safe explanation',()=>{
 assert.equal(fn({...payload,error_detail:'',providerErrorCode:'InputImageSensitiveContentDetected.PrivacyInformation'},'bytedance/seedance-2.0',502),c.seedanceRealPersonMessage());
});
test('other content, provider or model failures stay unchanged',()=>{
 for(const arg of [
  [{...payload,error_detail:'NSFW or content policy'},'bytedance/seedance-2.0'],
  [{...payload,error_detail:'real person that is only mentioned in unrelated text'},'bytedance/seedance-2.0'],
  [{...payload,openrouterStatus:429},'bytedance/seedance-2.0'],
  [{...payload,errorCategory:'rate_limit'},'bytedance/seedance-2.0'],
  [payload,'bytedance/seedance-2.5-standard'],[payload,'kwaivgi/kling-v4.5-preview'],
 ])assert.equal(fn(arg[0],arg[1],502),generic);
 assert.equal(fn({message:'既存エラー'},'bytedance/seedance-2.0',403),'既存エラー');
 assert.equal(fn(null,'bytedance/seedance-2.0',502),'生成開始に失敗しました（502）');
});
test('existing failure path preserves exact request model and verified refund status; no new submission',()=>{
 assert.match(src,/if\(!res\.ok\)\{const errMsg=seedanceStartPublicError\(data,body\.model,res\.status\);_ptFail\(_activePtId,errMsg,data\?\.refunded===true\);_activePtId='';return\}/);
 assert.match(src,/const faceLimit=safeMsg===seedanceRealPersonMessage\(\)/);
 assert.match(src,/faceLimit\?'参考画像を見直してから作成できます。':'もう一度作成できます。'/);
 assert.match(src,/faceLimit\?'入力を見直す':'↻ 再作成'/);
 assert.doesNotMatch(src.slice(a,b),/fetch\(|\.submit\(|credit_cost|\.rpc\(/);
});
