'use strict';
// Independent, disabled-by-default owner trial. No uploaded images or face editing.
const {createHash}=require('node:crypto');
const MODELS=new Set(['bytedance/seedance-2.0','bytedance/seedance-2.0-fast']);
const MODEL='bytedance-seed/seedream-5-5';
const IMAGE_API='https://openrouter.ai/api/v1/images';
const PRICE_API=IMAGE_API+'/models/'+MODEL+'/endpoints';
const PRICE_USD=0.02;
const MAX_BYTES=2*1024*1024;
const TTL_MS=60*60*1000;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TABLE='seedream_character_pilot_requests';
const CONTROL='seedream_character_pilot_control';
const bad=(status,error,message)=>({ok:false,status,error,message});
function enabled(env=process.env){
 // Deployment boundary remains mandatory. A service-role-only database switch
 // is authoritative; missing/disabled rows fail closed. Optional env=false is an extra kill switch.
 return env.SEEDREAM_CHARACTER_PILOT_ENABLED!=='false' && env.VERCEL_ENV==='production'
  && env.VERCEL_GIT_COMMIT_REF==='main';
}
async function authorize(db,user,env=process.env){
 if(!enabled(env)||!UUID.test(String(user?.id||'')))return false;
 try{
  const control=await db.from(CONTROL).select('owner_id,enabled').eq('control_key','owner_pilot').maybeSingle();
  if(control.error||control.data?.enabled!==true||control.data?.owner_id!==user.id)return false;
  const {data,error}=await db.from('profiles').select('id,email,role').eq('id',user.id).maybeSingle();
  return !error&&data?.id===user.id&&data.role==='admin'&&Boolean(user.email)
   &&String(data.email||'').trim().toLowerCase()===String(user.email).trim().toLowerCase();
 }catch(_){return false;}
}
function canonicalImage(b64,mime){
 if(!['image/jpeg','image/png'].includes(mime)||typeof b64!=='string'||b64.length===0||
    b64.length>4*Math.ceil(MAX_BYTES/3)||!(/^[A-Za-z0-9+/]+={0,2}$/.test(b64) && b64.length%4===0))return null;
 const bytes=Buffer.from(b64,'base64');
 if(bytes.length>MAX_BYTES||bytes.length<12||bytes.toString('base64')!==b64)return null;
 const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;
 const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if((mime==='image/jpeg'&&!jpg)||(mime==='image/png'&&!png))return null;
 return {mime,sha:createHash('sha256').update(bytes).digest('hex'),dataUrl:'data:'+mime+';base64,'+b64,bytes};
}
function validateCreate(body){
 const allowed=new Set(['requestId','description','originalCharacters','confirmPilotCostUsd']);
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!allowed.has(k)))return null;
 const description=typeof body.description==='string'?body.description.trim():'';
 if(!UUID.test(String(body.requestId||''))||!description||description.length>1000||
    body.originalCharacters!==true||body.confirmPilotCostUsd!==PRICE_USD)return null;
 return {requestId:body.requestId,description};
}
function imageRequest(description){
 return {model:MODEL,prompt:'Create an original fictional adult character design from the following description. Do not depict an identifiable real person. '+description,
  resolution:'1K',aspect_ratio:'16:9',n:1,output_format:'jpeg',response_format:'b64_json'};
}
function priceMatches(data){
 if(data?.id!==MODEL||!Array.isArray(data.endpoints)||data.endpoints.length!==1)return false;
 const e=data.endpoints[0], price=e?.pricing?.filter(p=>p.billable==='output_image'&&p.unit==='image'&&!p.variant);
 return e.provider_slug==='seed'&&e.supported_parameters?.resolution?.values?.includes('1K')&&
   e.supported_parameters?.output_format?.values?.includes('jpeg')&&price?.length===1&&price[0].cost_usd===PRICE_USD;
}
function extractImage(data){
 if(!Array.isArray(data?.data)||data.data.length!==1)return null;
 const i=data.data[0],img=i?.media_type?canonicalImage(i.b64_json,i.media_type):canonicalImage(i?.b64_json,'image/jpeg')||canonicalImage(i?.b64_json,'image/png');
 return img;
}
function dataUrlImage(url){
 if(typeof url!=='string'||url.length>4*Math.ceil(MAX_BYTES/3)+64)return null;
 const m=/^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(url);
 return m?canonicalImage(m[2],m[1]):null;
}
function dayJst(now){return new Date(now+9*3600000).toISOString().slice(0,10);}
function videoInput(body){
 if(!body||!Object.hasOwn(body,'character_pilot_asset'))return null;
 const asset=body.character_pilot_asset;
 const disallowed=['reference_url','reference_urls','referenceUrls','frame_images','input_references','first_frame_url','reference_audio_paths','reference_video_asset_id','dance_method','ui_origin'];
 if(!MODELS.has(body.model)||body.mode!=='reference_to_video'||!Number.isSafeInteger(body.estimated_credits)||body.estimated_credits<1||disallowed.some(k=>Object.hasOwn(body,k))||
    !asset||typeof asset!=='object'||Object.keys(asset).some(k=>!['id','image'].includes(k))||!UUID.test(String(asset.id||'')))return false;
 const image=dataUrlImage(asset.image);
 return image?{id:asset.id,image}:false;
}
async function verifyVideoAsset(db,user,body,env=process.env,now=Date.now()){
 const input=videoInput(body);
 if(input===null)return {ok:true,asset:null};
 if(!input)return bad(400,'invalid_character_asset','専用の参考画像と対応モデルを確認してください。');
 if(!await authorize(db,user,env))return bad(403,'character_pilot_unavailable','運営者限定の検証機能です。');
 const {data,error}=await db.from(TABLE).select('id,user_id,status,media_type,sha256,expires_at')
  .eq('id',input.id).eq('user_id',user.id).maybeSingle();
 const expiry=Date.parse(data?.expires_at||'');
 if(error||!data||data.status!=='ready'||data.user_id!==user.id||data.sha256!==input.image.sha||
    data.media_type!==input.image.mime||!Number.isFinite(expiry)||expiry<=now||expiry>now+TTL_MS)
  return bad(400,'invalid_character_asset','参考画像の有効期限または作成記録を確認できません。');
 return {ok:true,asset:input.image};
}
module.exports={MODEL,IMAGE_API,PRICE_API,PRICE_USD,MAX_BYTES,TTL_MS,TABLE,CONTROL,enabled,authorize,validateCreate,
 imageRequest,priceMatches,extractImage,dataUrlImage,dayJst,videoInput,verifyVideoAsset};
