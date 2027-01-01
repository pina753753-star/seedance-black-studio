'use strict';
// Free moderation API probe for just the approved Preview branch. No video
// generation, no user images, no keys, payload, or raw response in output.
const {deflateSync}=require('node:zlib');
const {moderateReferenceImageBytes,moderateContent}=require('../api/_lib/openai-moderation');
function pngChunk(type,data){
 const name=Buffer.from(type), len=Buffer.alloc(4);len.writeUInt32BE(data.length);
 let crc=0xffffffff;
 for(const byte of Buffer.concat([name,data])){
  crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
 }
 const end=Buffer.alloc(4);end.writeUInt32BE((crc^0xffffffff)>>>0);
 return Buffer.concat([len,name,data,end]);
}
function fixturePng(width=256,height=256,level=6){
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
 const stride=1+width*3,raw=Buffer.alloc(stride*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=y*stride+1+x*3;raw[i]=74;raw[i+1]=145;raw[i+2]=185;}
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',ihdr),pngChunk('IDAT',deflateSync(raw,{level})),pngChunk('IEND',Buffer.alloc(0))]);
}
// A solid-colour PNG with uncompressed deflate blocks is valid, harmless and
// exercises the real request size at 94% of the current 20 MiB limit.
function largeFixturePng(){return fixturePng(2560,2560,0);}
const origin='https://reference-moderation-fixture.invalid';
const bucket='reference-images';
const root=origin+'/storage/v1/object/public/'+bucket+'/seedance/test/';
function assertResult(result,count){
 if(result?.ok!==true||result.flagged!==false||result.checkedImageCount!==count)throw Error('direct moderation probe failed');
}
async function main(env=process.env,moderate=moderateReferenceImageBytes,preflight=moderateContent,requiredBuild=false){
 if(requiredBuild&&(!['preview','production','development'].includes(env.VERCEL_ENV)||!env.VERCEL_GIT_COMMIT_REF))throw Error('missing Vercel build identity');
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='codex/reference-moderation-direct')return;
 if(!env.OPENAI_API_KEY){throw Error('direct moderation probe missing Preview key');}
 const small=fixturePng(),large=largeFixturePng();
 assertResult(await moderate(small,'image/png'),1);
 assertResult(await moderate(large,'image/png'),1);
 // Emulate only owned-storage downloads at the exact trusted origin with
 // synthetic bytes. All moderation POSTs still go to the actual configured
 // moderation API. No customer data/storage, generation endpoint or charge.
 const originalFetch=global.fetch;
 const fixtures=new Map([[root+'normal.png',small],[root+'large.png',large]]);
 let downloads=0;
 try{
  global.fetch=async(url,opts)=>{
   if(fixtures.has(url)){
    if(opts?.method!=='GET'||opts?.redirect!=='error'||opts?.headers)throw Error('unexpected fixture fetch');
    downloads++;
    return new Response(fixtures.get(url),{headers:{'content-type':'image/png','content-length':String(fixtures.get(url).length)}});
   }
   if(url!=='https://api.openai.com/v1/moderations'||opts?.method!=='POST')throw Error('unexpected probe request');
   return originalFetch(url,opts);
  };
  assertResult(await preflight('A plain blue rectangle',[...fixtures.keys()],{trustedImageOrigin:origin,trustedImageBucket:bucket,retryTransient:true}),2);
  if(downloads!==2)throw Error('preflight did not inspect both reference files');
 }finally{global.fetch=originalFetch;}
 console.log('PINA_REFERENCE_DIRECT_MODERATION passed small_near_limit_multi_reference');
}
if(require.main===module)main(process.env,moderateReferenceImageBytes,moderateContent,process.argv.includes('--vercel-build')).catch(()=>{console.error('PINA_REFERENCE_DIRECT_MODERATION failed');process.exitCode=1;});
module.exports={main,fixturePng,largeFixturePng};
