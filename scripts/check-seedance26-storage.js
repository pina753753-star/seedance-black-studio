'use strict';
const { createHash,randomUUID }=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const PROJECT='https://jflpjsdjmlkmkqfahxwy.supabase.co';
const BUCKET='reference-images';
const OLD=50*1024*1024,LIMIT=150*1024*1024;
const TYPES=['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'];
const TEST_BYTES=64*1024*1024;
const PREFIX='verification/seedance26-storage-smoke';
const digest=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 // A silent original 3840x2160 30s MP4, padded with a standards-compliant
 // MP4 free box to exercise the >50MiB path without a generated video.
 const clip=fs.readFileSync(path.join(__dirname,'../tests/fixtures/seedance26-storage-4k-silent.mp4'));
 if(clip.length<1024||clip.length>=TEST_BYTES-8)throw Error('bad_fixture');
 const bytes=Buffer.alloc(TEST_BYTES);
 clip.copy(bytes);
 bytes.writeUInt32BE(TEST_BYTES-clip.length,clip.length);
 bytes.write('free',clip.length+4,'ascii');
 return bytes;
}
const sameTypes=items=>Array.isArray(items)&&items.length===TYPES.length&&TYPES.every(x=>items.includes(x));
async function main(env=process.env){
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='codex/seedance26-standard-preview')return;
 if(env.SEEDANCE26_PREVIEW_QUOTE!=='true'||env.SEEDANCE26_PREVIEW_GENERATION!=='false'||env.SEEDANCE26_GENERATION_ENABLED!=='false'||env.SEEDANCE26_FLASH_GENERATION_ENABLED!=='false')throw Error('preview_read_only_required');
 if((env.FLOWVID_VIDEO_BUCKET||BUCKET)!==BUCKET||env.SUPABASE_URL?.replace(/\/$/,'')!==PROJECT||!env.SUPABASE_SERVICE_ROLE_KEY)throw Error('unexpected_storage_config');
 const {createClient}=require('@supabase/supabase-js');
 const client=createClient(PROJECT,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:before,error:readError}=await client.storage.getBucket(BUCKET);
 if(readError||before?.id!==BUCKET||before.public!==true||!sameTypes(before.allowed_mime_types)||![OLD,LIMIT].includes(Number(before.file_size_limit)))throw Error('unexpected_bucket_config');
 if(Number(before.file_size_limit)===OLD){
  const changed=await client.storage.updateBucket(BUCKET,{public:before.public,allowedMimeTypes:before.allowed_mime_types,fileSizeLimit:LIMIT});
  if(changed.error){
   const code=String(changed.error.statusCode||changed.error.status||'');
   const message=String(changed.error.message||'');
   const kind=/global|project.*limit|max(?:imum)? .*size|file.?size.*limit|exceed.*limit/i.test(message)?'size_limit':/permission|unauthori[sz]ed|forbidden|not allowed|row.level.security/i.test(message)?'permission':/invalid|validation|syntax/i.test(message)?'validation':'other';
   console.error('SEEDANCE26_STORAGE_CONFIG_ERROR status='+(/^\d{3}$/.test(code)?code:'unknown')+' category='+kind);
   throw Error('bucket_update_failed');
  }
 }
 const {data:after,error:afterError}=await client.storage.getBucket(BUCKET);
 if(afterError||after?.id!==BUCKET||after.public!==true||!sameTypes(after.allowed_mime_types)||Number(after.file_size_limit)!==LIMIT)throw Error('bucket_verification_failed');
 console.log('SEEDANCE26_STORAGE_LIMIT 150MiB verified');
 const bytes=fixture(),expected=digest(bytes),name=randomUUID()+'.mp4',key=PREFIX+'/'+name;
 const store=client.storage.from(BUCKET);
 let checked=false,cleaned=false;
 try{
  const uploaded=await store.upload(key,bytes,{contentType:'video/mp4',cacheControl:'0',upsert:false});
  if(uploaded.error)throw Error('storage_upload_failed');
  const {data}=store.getPublicUrl(key);
  const media=new URL(data.publicUrl);
  if(media.origin!==PROJECT||media.pathname!=='/storage/v1/object/public/'+BUCKET+'/'+key)throw Error('wrong_storage_public_url');
  const downloaded=await fetch(media,{method:'GET',redirect:'error',signal:AbortSignal.timeout(90000)});
  if(!downloaded.ok||!/video\/mp4|octet-stream/i.test(downloaded.headers.get('content-type')||''))throw Error('storage_download_failed');
  const h=createHash('sha256');let total=0;for await(const chunk of downloaded.body){total+=chunk.length;if(total>TEST_BYTES)throw Error('oversize_download');h.update(chunk);}
  checked=total===TEST_BYTES&&h.digest('hex')===expected;
  if(!checked)throw Error('storage_bytes_differ');
 }finally{
  const removed=await store.remove([key]);
  const ls=await store.list(PREFIX,{search:name,limit:10});
  cleaned=!removed.error&&!ls.error&&Array.isArray(ls.data)&&!ls.data.some(v=>v.name===name);
  console.log('SEEDANCE26_STORAGE_FIXTURE_CLEANUP '+(cleaned?'verified':'failed'));
 }
 if(!checked||!cleaned)throw Error('storage_fixture_failed');
 console.log('SEEDANCE26_STORAGE_SMOKE resolution=4K duration=30s size=64MiB bytes_identical=true');
}
if(require.main===module)main().catch(e=>{const codes=new Set(['preview_read_only_required','unexpected_storage_config','unexpected_bucket_config','bucket_update_failed','bucket_verification_failed','bad_fixture','storage_upload_failed','wrong_storage_public_url','storage_download_failed','oversize_download','storage_bytes_differ','storage_fixture_failed']);console.error('SEEDANCE26_STORAGE_SMOKE_FAILED '+(codes.has(e?.message)?e.message:'unexpected_error'));process.exitCode=1;});
module.exports={fixture,main};
