'use strict';
const p=require('./_lib/seedream-character-pilot');
const {requireConfirmedAuth}=require('./_lib/confirmed-auth');
const {checkGenerationControl}=require('./_lib/generation-control');
const {moderateContent,moderateGeneratedCharacterImage}=require('./_lib/openai-moderation');
const {calculateVideoCreditCost}=require('./_lib/video-pricing');
const VIDEO={model:'bytedance/seedance-2.0',mode:'reference_to_video',duration:15,resolution:'720p',aspect_ratio:'16:9'};
const error=(res,status,code,message)=>res.status(status).json({ok:false,error:code,message});
function createHandler(dep={}){
 const auth=dep.auth||requireConfirmedAuth,control=dep.control||checkGenerationControl;
 const moderateText=dep.moderateText||moderateContent,moderateImage=dep.moderateImage||moderateGeneratedCharacterImage;
 const fetcher=dep.fetcher||fetch,env=dep.env||process.env,now=dep.now||Date.now;
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(!['GET','POST'].includes(req.method))return error(res,405,'method','未対応の操作です。');
  if(!p.enabled(env))return error(res,503,'pilot_disabled','運営者検証は停止中です。');
  try{
   const a=await auth(req);if(!a.ok)return res.status(a.status).json(a.body);
   const db=a.supabase,user=a.user;
   if(!await p.authorize(db,user,env))return error(res,403,'forbidden','運営者限定です。');
   if(req.method==='GET')return res.status(200).json({ok:true,imageCostUsd:p.PRICE_USD,video:VIDEO,videoCredits:calculateVideoCreditCost({...VIDEO,aspectRatio:VIDEO.aspect_ratio})});
   let body=req.body;if(typeof body==='string')try{body=JSON.parse(body)}catch{body=null}
   const value=p.validateCreate(body);
   if(!value)return error(res,400,'invalid_request','架空の成人キャラクターの新規作成のみ対応しています。');
   if(!env.OPENROUTER_API_KEY)return error(res,503,'api_unavailable','API設定が確認できません。');
   const c=await control(db);if(!c.ok)return res.status(c.status).json(c.body);
   const request=p.imageRequest(value.description);
   const mod=await moderateText(request.prompt,[]);
   if(!mod?.ok||mod.flagged===true)return error(res,mod?.ok?422:503,'character_safety','画像の安全確認が完了しませんでした。');
   const priceReply=await fetcher(p.PRICE_API,{redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!priceReply.ok||!p.priceMatches(await priceReply.json()))return error(res,503,'price_unconfirmed','現在の画像原価を確認できません。');
   const stamp=now();
   // Unique owner/day is a database-enforced spend bound; no auto retry.
   const insert=await db.from(p.TABLE).insert({id:value.requestId,user_id:user.id,day_jst:p.dayJst(stamp),status:'reserved',expires_at:new Date(stamp+p.TTL_MS).toISOString()});
   if(insert.error)return error(res,insert.error.code==='23505'?409:503,'pilot_reservation','本日の試行枠を確認してください。画像は再送信していません。');
   async function finish(status,extra={}){
    const u=await db.from(p.TABLE).update({status,...extra}).eq('id',value.requestId).eq('user_id',user.id).eq('status','reserved').select('id').single();
    return !u.error&&u.data?.id===value.requestId;
   }
   // Recheck the global stop after taking the reserved trial slot.
   const pre=await control(db);if(!pre.ok){await finish('rejected');return res.status(pre.status).json(pre.body)}
   if(!await p.authorize(db,user,env)){await finish('rejected');return error(res,403,'pilot_disabled','運営者検証は停止中です。')}
   try{
    const r=await fetcher(p.IMAGE_API,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+env.OPENROUTER_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(90000)});
    if(!r.ok){await finish('uncertain');return error(res,502,'image_failed','提供元が参考画像の作成を完了できませんでした。再送信はしていません。')}
    const data=await r.json(),image=p.extractImage(data);
    const rawCost=data?.usage?.cost;
    const cost=rawCost==null?null:rawCost;
    if(!image||(cost!==null&&(typeof cost!=='number'||!Number.isFinite(cost)||cost<0||cost>p.PRICE_USD))){
      await finish('uncertain',typeof cost==='number'&&Number.isFinite(cost)&&cost>=0?{actual_cost_usd:cost}:{});
      return error(res,502,'image_unverified','画像または実際の原価を確認できませんでした。');
    }
    const checked=await moderateImage(image);
    if(!checked?.ok||checked.flagged!==false||checked.checkedImageCount!==1){
     await finish('rejected',{actual_cost_usd:cost});return error(res,422,'image_safety','作成画像の安全確認が完了しませんでした。');
    }
    if(!await finish('ready',{sha256:image.sha,media_type:image.mime,actual_cost_usd:cost}))return error(res,503,'image_record_failed','画像の作成記録を確認できません。');
    // Only return the unmodified freshly generated original to its verified owner.
    return res.status(200).json({ok:true,asset:{id:value.requestId,image:image.dataUrl},expiresAt:new Date(stamp+p.TTL_MS).toISOString(),imageCostUsd:cost,costStatus:cost===null?'pending_reconciliation':'reported'});
   }catch(_){await finish('uncertain');return error(res,502,'image_uncertain','提供元への送信結果を確認できません。再送信せず確認してください。')}
  }catch(_){return error(res,503,'pilot_unavailable','運営者検証の状態を確認できません。');}
 };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
