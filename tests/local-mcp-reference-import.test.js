'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createReferenceImporter,parseHosts,MAX_BYTES}=require('../local-mcp/reference-import');
const image=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
const file={file_id:'file_1',download_url:'https://files.example.test/signed?token=private',mime_type:'image/png'};
function fixture({response,confirmStatus=200,account='alice'}={}){
 const calls={download:[],upload:[],remove:[],confirm:[]};
 const user={id:account};
 const db={storage:{from(name){assert.equal(name,'reference-image-quarantine');return{
  async upload(path,bytes,opts){calls.upload.push({path,bytes,opts});return {error:null}},
  async remove(paths){calls.remove.push(paths);return {error:null}}
 }}}};
 const bound=new WeakMap();
 const importer=createReferenceImporter({hosts:parseHosts('files.example.test'),resolveAccount:async()=>({ok:true,user,supabase:db}),bindRequest:(req,auth)=>bound.set(req,auth),
  confirmHandler:async(req,res)=>{assert.equal(bound.get(req).user.id,'alice');calls.confirm.push(req.body);res.status(confirmStatus).json({ok:confirmStatus===200,publicUrl:'https://storage.example.test/storage/v1/object/public/reference-images/seedance/approved.png'})},
  storageOrigin:'https://storage.example.test',fetchImpl:async(url,opts)=>{calls.download.push({url,opts});return response||new Response(image)}});
 return {calls,run:(f=file)=>importer({userId:'alice',file:f,model:'bytedance/seedance-2.0',mode:'reference_to_video'})};
}
test('bounded authenticated download uses quarantine and existing confirm before issuing reference',async()=>{
 const h=fixture();assert.match(await h.run(),/approved.png$/);
 assert.equal(h.calls.download[0].opts.redirect,'error');
 const upload=h.calls.upload[0];assert.match(upload.path,/^verification\/alice\/mcp-/);assert.equal(upload.opts.contentType,'image/png');assert.equal(upload.opts.upsert,false);
 assert.deepEqual(h.calls.confirm[0],{path:upload.path,model:'bytedance/seedance-2.0',mode:'reference_to_video'});
 assert.deepEqual(h.calls.remove,[[upload.path]]);
});
test('reject foreign hosts, protocols, private targets and impersonation before download',async()=>{
 for(const url of ['https://evil.test/a','https://files.example.test.evil.test/a','http://files.example.test/a','https://127.0.0.1/a','https://files.example.test:444/a','https://user:pass@files.example.test/a']){
  const h=fixture();await assert.rejects(h.run({...file,download_url:url}),{code:'invalid_file_url'});assert.equal(h.calls.download.length,0);
 }
 const h=fixture({account:'bob'});await assert.rejects(h.run(),{code:'account_mismatch'});assert.equal(h.calls.download.length,0);
});
test('reject image signature mismatch and oversized responses before storage',async()=>{
 for(const response of [new Response('not image'),new Response(image,{headers:{'content-length':String(MAX_BYTES+1)}}),new Response(Buffer.alloc(MAX_BYTES+1))]){
  const h=fixture({response});await assert.rejects(h.run());assert.equal(h.calls.upload.length,0);
 }
});
test('failed safety check is not returned as an available asset and quarantine is removed',async()=>{
 for(const [status,code] of [[422,'reference_image_rejected'],[503,'reference_image_safety_unavailable']]){
  const h=fixture({confirmStatus:status});await assert.rejects(h.run(),{code});assert.equal(h.calls.remove.length,1);
 }
});
