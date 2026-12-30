'use strict';
const {randomUUID}=require('node:crypto');
const {ContractError}=require('./core');
const MAX_BYTES=10*1024*1024;
const QUARANTINE='reference-image-quarantine';
const mimeExtensions={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
const deny=code=>{throw new ContractError(code)};
function parseHosts(value){
 return new Set(String(value||'').split(',').map(h=>h.trim().toLowerCase()).filter(h=>/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(h) && !/^[0-9.]+$/.test(h)));
}
function detectMime(bytes){
 if(bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(bytes.length>=12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return 'image/webp';
 return '';
}
async function download(file,hosts,fetchImpl){
 let url;
 try{url=new URL(file.download_url);}catch{deny('invalid_file_url');}
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||!hosts.has(url.hostname))deny('invalid_file_url');
 if(file.mime_type&&!Object.hasOwn(mimeExtensions,file.mime_type))deny('unsupported_image_type');
 const chunks=[];let size=0;
 try{
  const response=await fetchImpl(url.href,{redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok||!response.body)deny('reference_download_failed');
  const length=Number(response.headers.get('content-length'));
  if(length>MAX_BYTES)deny('reference_image_too_large');
  for await(const chunk of response.body){
   size+=chunk.length;
   if(size>MAX_BYTES)deny('reference_image_too_large');
   chunks.push(Buffer.from(chunk));
  }
 }catch(error){if(error instanceof ContractError)throw error;deny('reference_download_failed');}
 const bytes=Buffer.concat(chunks);
 const contentType=detectMime(bytes);
 if(!contentType||(file.mime_type&&file.mime_type!==contentType))deny('unsupported_image_type');
 return {bytes,contentType};
}
// Only use exact, operator-verified ChatGPT download hostnames. Never accept arbitrary
// URLs or redirects; never persist file URLs/tokens or put them into a proposal.
function createReferenceImporter({hosts,resolveAccount,confirmHandler,bindRequest,storageOrigin,fetchImpl=fetch}){
 if(!hosts?.size||typeof confirmHandler!=='function'||typeof resolveAccount!=='function'||typeof bindRequest!=='function'||!storageOrigin)return null;
 const expectedOrigin=new URL(storageOrigin).origin;
 return async({userId,file,model,mode})=>{
  const auth=await resolveAccount(userId);
  if(!auth?.ok||auth.user?.id!==userId||!auth.supabase)deny('account_mismatch');
  const {bytes,contentType}=await download(file,hosts,fetchImpl);
  const path='verification/'+userId+'/mcp-'+randomUUID()+'.'+mimeExtensions[contentType];
  const bucket=auth.supabase.storage.from(QUARANTINE);
  try{
   const {error}=await bucket.upload(path,bytes,{contentType,upsert:false});
   if(error)deny('reference_import_failed');
   const req={method:'POST',headers:{},body:{path,model,mode}};
   bindRequest(req,auth);
   let status=500,body;
   const res={status(n){status=n;return this;},json(v){body=v;return this;}};
   await confirmHandler(req,res);
   if(status===422)deny('reference_image_rejected');
   if(status===503)deny('reference_image_safety_unavailable');
   if(status!==200||body?.ok!==true)deny('reference_import_failed');
   let result;
   try{result=new URL(body.publicUrl);}catch{deny('reference_import_failed');}
   if(result.origin!==expectedOrigin||result.username||result.password||result.search||result.hash||!result.pathname.startsWith('/storage/v1/object/public/'))deny('reference_import_failed');
   return result.href;
  }catch(error){if(error instanceof ContractError)throw error;deny('reference_import_failed');}
  finally{try{await bucket.remove([path]);}catch{/* existing safety flow also cleans quarantine */}}
 };
}
module.exports={parseHosts,createReferenceImporter,detectMime,MAX_BYTES};
