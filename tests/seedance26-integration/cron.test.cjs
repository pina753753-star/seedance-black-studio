'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {MODEL,FLASH_MODEL,MAGI25_MODEL,isSeedance26Model,LEGACY_FILTER,WAVESPEED_TRACKED_OR_LEGACY,reconcileSeedance26Unlinked}=require('../../api/_lib/seedance26-reconcile');
const seen=[],id=(n)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const old=new Date(Date.now()-3*3600000).toISOString(),day=new Date(Date.now()-25*3600000).toISOString(),now=new Date().toISOString();
const rows=[
 {id:id(1),model:MODEL,user_id:'user',api_provider:'wavespeed',status:'queued',api_task_id:null,created_at:old},
 {id:id(2),model:MODEL,user_id:'user',api_provider:'openrouter',status:'queued',api_task_id:null,created_at:old},
 {id:id(3),model:'seedance-2.5',user_id:'user',api_provider:'wavespeed',status:'queued',api_task_id:null,created_at:old},
 {id:id(4),model:MODEL,user_id:'user',api_provider:'wavespeed',status:'processing',api_task_id:'26-tracked',mode:'text_to_video',polling_url:'https://api.wavespeed.ai/api/v3/predictions/26-tracked/result',settings:{watermark_required:false},created_at:old},
 {id:id(5),model:'kling',user_id:'user',api_provider:'wavespeed',status:'processing',api_task_id:'kling-track',created_at:now},
 {id:id(6),model:null,user_id:'user',api_provider:'openrouter',status:'queued',api_task_id:null,created_at:old},
 {id:id(7),model:MODEL,user_id:'user',api_provider:'wavespeed',status:'queued',api_task_id:null,created_at:day},
 {id:id(8),model:'seedance-2.5',user_id:'user',api_provider:'openrouter',status:'queued',api_task_id:null,created_at:day},
 {id:id(9),model:MODEL,user_id:'other',api_provider:'wavespeed',status:'queued',api_task_id:null,created_at:day},
];
const rpcResult=(name,args)=>{
 if(name==='seedance26_due_unlinked')return {data:[{task_id:id(1)},{task_id:id(7)}]};
 if(name==='seedance26_due_preclaim')return {data:[{task_id:id(2)}]};
 if(name==='seedance26_refund_unlinked'||name==='seedance26_refund_preclaim'||name==='refund_generation_task_atomic')return {data:{ok:true,code:'refunded'}};
 throw Error('wrong RPC '+name);
};
function mockDb({data=rows,override=null,ignoreOr=false}={}){
 const calls=[];
 return {calls,auth:{getUser:async()=>({data:{user:{id:'user'}}})},
  rpc:async(name,args)=>{calls.push(['rpc',name,args]);return override?.(name,args)??rpcResult(name,args)},
  from(table){
   assert.equal(table,'generation_tasks');let filters=[],limit=Infinity,update=null;
   const q={
    select(fields){calls.push(['select',fields]);return q;},update(v){update=v;calls.push(['update',v]);return q;},
    eq(k,v){filters.push(r=>r[k]===v);calls.push(['eq',k,v]);return q;},
    in(k,v){filters.push(r=>v.includes(r[k]));return q;},
    lt(k,v){filters.push(r=>r[k]<v);return q;},
    or(v){calls.push(['or',v]);if(ignoreOr)return q;
      if(v===LEGACY_FILTER)filters.push(r=>!isSeedance26Model(r.model));
      else if(v===WAVESPEED_TRACKED_OR_LEGACY)filters.push(r=>!isSeedance26Model(r.model)||r.api_task_id!==null);
      else if(v.startsWith('created_at.gte.')&&v.endsWith(',model.eq."'+MAGI25_MODEL+'"')){
        const cutoff=v.slice('created_at.gte.'.length,v.indexOf(',model.eq.'));filters.push(r=>r.created_at>=cutoff||isSeedance26Model(r.model));
      }else throw Error('unexpected or: '+v);
      return q;
    },order(){return q;},limit(n){limit=n;return q;},
    then(resolve){const filtered=data.filter(r=>filters.every(fn=>fn(r))).slice(0,limit);if(update)calls.push(['updatedIds',filtered.map(r=>r.id)]);resolve({data:filtered});}
   };return q;
  }
 };
}
function load(name,db,{key='mock'}={}){
 const m={exports:{}};
 const statusHandler={_reconcileHelpers:{normalizeStatus:d=>d.data.status,isFailedStatus:s=>s==='failed',isCompletedStatus:s=>s==='completed',seedance26Tracking:t=>t.api_task_id==='26-tracked',seedance26ResultMatches:(t,d)=>d.code===200&&d.data.id===t.api_task_id&&d.data.model===MODEL+'/text-to-video'}};
 const deps={'@supabase/supabase-js':{createClient:()=>db},'./_lib/seedance26-reconcile':require('../../api/_lib/seedance26-reconcile'),'./seedance-status.js':statusHandler,'./_lib/watermark-input-cleanup':{sweepWatermarkInputs:async()=>({ok:true})},'./_lib/credit-access':{}};
 vm.runInNewContext(fs.readFileSync('../../api/'+name,'utf8'),{module:m,require:k=>deps[k],process:{env:{CRON_SECRET:'mock-cron',WAVESPEED_API_KEY:key,SUPABASE_SERVICE_ROLE_KEY:'mock-only'}},console:{log(){},error(){}},fetch:async(u)=>{db.calls.push(['poll',u]);return{ok:true,text:async()=>JSON.stringify({code:200,data:{id:u.includes('26-tracked')?'26-tracked':'kling-track',model:MODEL+'/text-to-video',status:'processing'}})}}});
 return m.exports;
}
async function run(handler,auth='Bearer mock-cron'){const response={};const res={status(x){response.status=x;return this;},json(v){response.body=v;}};await handler({method:'GET',headers:{authorization:auth}},res);return response;}
test('actual WaveSpeed cron runs separate queues, polls tracked 2.6 + Kling, refunds legacy orphan only',async()=>{
 const db=mockDb();const r=await run(load('wavespeed-reconcile.js',db));assert.equal(r.status,200);
 const refunds=db.calls.filter(x=>x[0]==='rpc'&&x[1]==='refund_generation_task_atomic').map(x=>x[2].p_task_id);
 assert.deepEqual(refunds,[id(3)]);assert.equal(r.body.seedance26Recovery.claimed.refunded,2);assert.equal(r.body.seedance26Recovery.preclaim.refunded,1);
 assert.deepEqual(db.calls.filter(x=>x[0]==='poll').map(x=>x[1]),['https://api.wavespeed.ai/api/v3/predictions/26-tracked/result','https://api.wavespeed.ai/api/v3/predictions/kling-track/result']);
 assert.ok(db.calls.some(x=>x[0]==='or'&&x[1]===WAVESPEED_TRACKED_OR_LEGACY));
});
test('defensive WaveSpeed no-ID branch skips 2.6 even if filter returned a stale row',async()=>{
 const db=mockDb({data:[rows[0]],ignoreOr:true});const r=await run(load('wavespeed-reconcile.js',db));assert.equal(r.status,200);
 assert.equal(db.calls.filter(x=>x[0]==='rpc'&&x[1]==='refund_generation_task_atomic').length,0);
});
test('missing provider key still permits dedicated customer refund; unauthorized cron performs no reads',async()=>{
 const db=mockDb();assert.equal((await run(load('wavespeed-reconcile.js',db,{key:''}),'Bearer wrong')).status,403);assert.deepEqual(db.calls,[]);
 const r=await run(load('wavespeed-reconcile.js',db,{key:''}));assert.equal(r.status,500);assert.equal(r.body.seedance26Recovery.claimed.refunded,2);
 assert.equal(db.calls.filter(x=>x[0]==='poll').length,0);
});
test('actual old OpenRouter cron preserves legacy/null-model tasks and defensively skips 2.6',async()=>{
 for(const ignoreOr of [false,true]){
  const db=mockDb({ignoreOr});const r=await run(load('openrouter-reconcile.js',db));assert.equal(r.status,200);
  assert.deepEqual(db.calls.filter(x=>x[0]==='rpc'&&x[1]==='refund_generation_task_atomic').map(x=>x[2].p_task_id),[id(6),id(8)]);
  assert.ok(db.calls.some(x=>x[0]==='or'&&x[1]===LEGACY_FILTER));
 }
});
test('actual pending-tasks expiry leaves old 2.6 untouched, only reports own unresolved row',async()=>{
 const db=mockDb();const r=await run(load('pending-tasks.js',db));assert.equal(r.status,200);
 assert.deepEqual(db.calls.find(x=>x[0]==='updatedIds')[1],[id(8)]);
 assert.ok(r.body.tasks.some(x=>x.id===id(7)));assert.ok(!r.body.tasks.some(x=>x.id===id(8)||x.id===id(9)));
});
test('failed selector or individual RPC does not suppress other queue or legacy work; capped batch',async()=>{
 const db=mockDb({override:(name,args)=>name==='seedance26_due_unlinked'?{error:{code:'PGRST202'}}:undefined});
 const r=await run(load('wavespeed-reconcile.js',db));assert.equal(r.status,200);
 assert.deepEqual(r.body.seedance26Recovery.claimed.errors,['selector_unavailable']);
 assert.equal(r.body.seedance26Recovery.preclaim.refunded,1);assert.ok(db.calls.some(x=>x[0]==='poll'));
 const calls=[];const x=await reconcileSeedance26Unlinked({rpc:async(name,args)=>{calls.push([name,args]);if(name.startsWith('seedance26_due'))return{data:Array.from({length:10},(_,i)=>({task_id:id(20+i)}))};if(args.p_task_id===id(20))throw Error('synthetic');return{data:{ok:true,code:'refunded'}}}});
 assert.equal(x.claimed.checked,5);assert.equal(x.claimed.refunded,4);assert.equal(x.preclaim.checked,5);assert.equal(x.preclaim.refunded,4);
});

test('old MAGI unlinked rows never expire or enter legacy cron; only the owner can read pending',async()=>{
 const data=[{...rows[6],id:id(40),model:MAGI25_MODEL},{...rows[7],id:id(41),model:MAGI25_MODEL},{...rows[8],id:id(42),model:MAGI25_MODEL}];
 const db=mockDb({data});const pending=await run(load('pending-tasks.js',db));
 assert.equal(pending.status,200);assert.deepEqual(db.calls.find(x=>x[0]==='updatedIds')[1],[]);
 assert.deepEqual(pending.body.tasks.map(t=>t.id),[id(40),id(41)]);
 const cron=mockDb({data,ignoreOr:true});await run(load('openrouter-reconcile.js',cron));
 assert.equal(cron.calls.filter(x=>x[0]==='rpc'&&x[1]==='refund_generation_task_atomic').length,0);
});
