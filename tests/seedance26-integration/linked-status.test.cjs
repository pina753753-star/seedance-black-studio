'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const base='https://mock-project.supabase.co/storage/v1/object/public/reference-images/';
const model='bytedance/seedance-2.6',id='a123',poll='https://api.wavespeed.ai/api/v3/predictions/'+id+'/result';
const video=base+'generated-videos/a123.mp4',watermarked=base+'watermarked/a123.mp4';
const makeTask=(extra={})=>({id:'task-1',user_id:'owner',model,mode:'text_to_video',credit_cost:180,api_provider:'wavespeed',api_task_id:id,polling_url:poll,status:'processing',settings:{watermark_required:false},output_url:null,watermarked_url:null,...extra});
const result=(extra={})=>({code:200,data:{id,model:model+'/text-to-video',status:'completed',outputs:[video],...extra}});
function fixture({task=makeTask(),body=result(),http=200,compete=null,failRead=false,brokenStorage=false,duplicate=null,authUser='owner',watermarkFails=false}={}){
 const calls=[],rows=[task,...(duplicate?[duplicate]:[])];
 let ownerReads=0;
 const db={
  rpc:async(name,args)=>{calls.push(['rpc',name,args]);if(name==='seedance26_request_state')return{data:{state:'failed',refunded:true,noCharge:false}};if(name==='refund_generation_task_atomic'){const row=rows.find(x=>x.id===args.p_task_id);if(row&&row.status!=='completed')row.status='failed';return{data:{ok:true,code:'refunded'}}}throw Error(name)},
  from(table){assert.equal(table,'generation_tasks');let fs=[],up=null,limit=Infinity;const q={
    select(){return q},eq(k,v){fs.push(x=>x[k]===v);return q},in(k,v){fs.push(x=>v.includes(x[k]));return q},order(){return q},limit(n){limit=n;return q},update(v){up=v;return q},
    exec(){if(up?.status==='completed'&&compete){task.status=compete;if(compete==='completed')task.output_url=video}
      const matched=rows.filter(x=>fs.every(f=>f(x))).slice(0,limit);
      if(up){calls.push(['update',JSON.parse(JSON.stringify(up)),matched.map(x=>x.id)]);matched.forEach(x=>Object.assign(x,up))}
      return {data:matched.map(x=>({...x}))};},
    maybeSingle:async()=>{ownerReads++;if(failRead&&ownerReads>2)return{error:{message:'db unavailable'}};const r=q.exec();return{data:r.data[0]??null}},
    then:(resolve)=>resolve(q.exec())
  };return q}
 };
 const raw={ok:true,status:200,headers:{get:n=>n==='content-type'?'video/mp4':n==='content-length'?'2048':''},arrayBuffer:async()=>Buffer.alloc(2048),body:{cancel:async()=>{}}};
 const fetch=async(u,o={})=>{
   calls.push(['fetch',u,o.method]);
   if(u===poll||u.endsWith('/predictions/'+id+'/result'))return{ok:http===200,status:http,text:async()=>JSON.stringify(body)};
   if(u.endsWith('/billings/search'))return{ok:true,status:200,json:async()=>({data:{items:[]}})};
   if(u==='https://wm.invalid/watermark')return{ok:!watermarkFails,status:watermarkFails?500:200,json:async()=>({watermarkedUrl:watermarked}),text:async()=>''};
   if(u.startsWith(base)){if(brokenStorage)return{...raw,ok:false,status:404,headers:{get:()=>''}};return raw;}
   throw Error('unexpected fetch '+u)
 };
 const deps={'./_lib/magi25-policy':require('../../api/_lib/magi25-policy'),'./_lib/seedance26':require('../../api/_lib/seedance26'),'node:crypto':require('node:crypto'),'./_lib/credit-access':{taskRequiresWatermark:t=>t.settings.watermark_required,readSubscriptionAccess:async()=>({})},'@supabase/supabase-js':{createClient:()=>db},'./_lib/confirmed-auth.js':{requireConfirmedAuth:async()=>({ok:true,user:{id:authUser},supabase:db})},'./_lib/seedance26-reconcile':require('../../api/_lib/seedance26-reconcile')};
 function load(file,more={}){const m={exports:{}};vm.runInNewContext(fs.readFileSync(file,'utf8'),{module:m,require:k=>more[k]||deps[k],process:{env:{SUPABASE_URL:'https://mock-project.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'mock',WAVESPEED_API_KEY:'mock',WATERMARK_SERVER_URL:'https://wm.invalid',CRON_SECRET:'mock'}},fetch,Buffer,URL,setTimeout,clearTimeout,console:{log(){},warn(){},error(){}}});return m.exports}
 const status=load('../../api/seedance-status.js');
 async function call(){let out={};await status({query:{id}}, {status(n){out.status=n;return this},json(v){out.body=JSON.parse(JSON.stringify(v));return this}});return out;}
 async function cron(){const handler=load('../../api/wavespeed-reconcile.js',{'./seedance-status.js':status});return handler._test.reconcileTask(db,{...task})}
 return {task,calls,call,cron,db,rows};
}
function noLeak(r){assert.ok(!JSON.stringify(r.body).includes(video));assert.ok(!JSON.stringify(r.body).includes('outputs'));assert.notEqual(r.body.done,true)}
test('2.6 linked success returns persisted URL, exact displayed credits, no extra debit',async()=>{let f=fixture();let r=await f.call();assert.equal(r.body.done,true);assert.equal(r.body.videoUrl,video);assert.equal(r.body.finalCredits,180);assert.equal(f.task.status,'completed');assert.equal(f.calls.filter(x=>x[0]==='rpc').length,0);assert.deepEqual(f.calls.filter(x=>x[0]==='update'&&x[1].status==='completed')[0][2],['task-1']);assert.equal((await f.call()).body.videoUrl,video);assert.equal(f.calls.filter(x=>x[0]==='fetch'&&x[1]===poll).length,1)});
test('already refunded status never queries provider or serves late output',async()=>{let f=fixture({task:makeTask({status:'failed'})});let r=await f.call();noLeak(r);assert.equal(r.body.refunded,true);assert.equal(f.calls.filter(x=>x[0]==='fetch').length,0)});
test('refund wins during persistence, no raw/saved output returned',async()=>{let f=fixture({compete:'failed'});let r=await f.call();noLeak(r);assert.equal(r.body.refunded,true);assert.equal(f.task.output_url,null)});
test('second completion wins, only exact saved row returned',async()=>{let f=fixture({compete:'completed'});let r=await f.call();assert.equal(r.body.videoUrl,video);assert.equal(r.body.finalCredits,180)});
test('DB re-read error after work never exposes output',async()=>{let f=fixture({failRead:true});let r=await f.call();noLeak(r);assert.equal(r.status,503)});
test('unreadable or unsaved object never reports completed',async()=>{let f=fixture({brokenStorage:true});let r=await f.call();noLeak(r);assert.equal(f.task.status,'processing')});
test('unreadable previously completed object does not expose URL',async()=>{let f=fixture({task:makeTask({status:'completed',output_url:video}),brokenStorage:true});let r=await f.call();noLeak(r);assert.equal(r.status,503)});
test('missing or mismatched provider id/model and non-200 never complete/refund',async()=>{for(const opts of [{body:result({id:'not-this'})},{body:result({model:'bytedance/seedance-2.5'})},{body:result({urls:{get:'https://wrong.invalid'}})},{http:503},{body:{data:result().data}}]){let f=fixture(opts);let r=await f.call();noLeak(r);assert.equal(f.task.status,'processing');assert.equal(f.calls.filter(x=>x[0]==='update'||x[0]==='rpc').length,0)}});
test('processing with output-like links or input-only data cannot complete',async()=>{for(const body of [result({status:'processing'}),result({outputs:[],input:{video}}),result({outputs:[video,video]}),{...result({status:'processing'}),status:'completed'}]){let f=fixture({body});let r=await f.call();noLeak(r);assert.equal(f.task.status,'processing')}});
test('2.6 failed exact result calls atomic refund scoped to owner task',async()=>{let f=fixture({body:result({status:'failed'}),duplicate:makeTask({id:'other-task',user_id:'other'})});let r=await f.call();noLeak(r);assert.equal(r.body.refunded,true);assert.equal(f.rows[1].status,'processing');assert.equal(f.calls.find(x=>x[0]==='rpc'&&x[1]==='refund_generation_task_atomic')[2].p_task_id,'task-1')});
test('unowned job returns 404 without provider lookup',async()=>{let f=fixture({authUser:'other'});let r=await f.call();assert.equal(r.status,404);assert.equal(f.calls.length,0)});
test('standalone buyer with watermark receives only watermarked output',async()=>{let f=fixture({task:makeTask({settings:{watermark_required:true}})});let r=await f.call();assert.equal(r.body.videoUrl,watermarked);assert.ok(!JSON.stringify(r.body).includes(video));assert.equal(f.task.watermarked_url,watermarked)});
test('watermark flag missing rejects early and provider response never exposed',async()=>{let f=fixture({task:makeTask({settings:{}})});let r=await f.call();noLeak(r);assert.equal(r.status,503);assert.equal(f.calls.filter(x=>x[0]==='fetch').length,0)});
test('cron rejects mismatched and only settles exact 2.6 provider completion',async()=>{let f=fixture({body:result({id:'wrong'})});assert.equal((await f.cron()).state,'retry');assert.equal(f.task.status,'processing');let g=fixture();assert.equal((await g.cron()).state,'completed');assert.equal(g.task.status,'completed')});
test('legacy paid status path unchanged (not 2.6 result identity)',async()=>{let f=fixture({task:makeTask({model:'legacy-2.5'}),body:{data:{status:'completed',outputs:[video]}}});let r=await f.call();assert.equal(r.body.done,true);assert.equal(r.body.videoUrl,video);assert.ok(r.body.response);assert.equal(f.task.status,'completed')});

test('Flash success and cross-model mismatch are distinguished',async()=>{const flash=model+'-flash';let f=fixture({task:makeTask({model:flash}),body:result({model:flash+'/text-to-video'})});assert.equal((await f.call()).body.videoUrl,video);let wrong=fixture({task:makeTask({model:flash}),body:result()});noLeak(await wrong.call());assert.equal(wrong.task.status,'processing')});

test('MAGI-2.5 completion, cross-model mismatch and atomic failed refund use exact protected flow',async()=>{
 const magi='sand-ai/magi-2.5';
 const task=makeTask({model:magi,credit_cost:55});
 const f=fixture({task,body:result({model:magi+'/text-to-video'})});
 assert.equal((await f.call()).body.videoUrl,video);assert.equal(f.task.status,'completed');
 const mismatch=fixture({task:makeTask({model:magi}),body:result()});
 noLeak(await mismatch.call());assert.equal(mismatch.task.status,'processing');
 const failed=fixture({task:makeTask({model:magi}),body:result({model:magi+'/text-to-video',status:'failed'})});
 assert.equal((await failed.call()).body.refunded,true);
 assert.equal(failed.calls.filter(x=>x[0]==='rpc'&&x[1]==='refund_generation_task_atomic').length,1);
});
