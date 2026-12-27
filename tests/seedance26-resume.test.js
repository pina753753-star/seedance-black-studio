'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../generate-prod.html'),'utf8').split('\n').find(line=>line.startsWith('async function loadPendingTasks(){'));
const WAVE='bytedance/seedance-2.6';
async function resume(tasks){
 const resumed=[], cards=[], recover=[];
 const panel={style:{}}, list={querySelector:()=>null,insertAdjacentHTML:(_,html)=>cards.push(html)};
 const $=id=>({pendingSection:panel,pendingList:list}[id]??null);
 const ctx={$,_activePtId:'',mode:'text_to_video',getToken:async()=>'test-only',fetch:async()=>({ok:true,json:async()=>({tasks})}),SEEDANCE26_MODEL:WAVE,isSeedance26Model:m=>[WAVE,WAVE+"-flash"].includes(m),KLING45_MODEL:'kling-new',KLING40_REFERENCE_MODEL:'kling-ref',KLING40_TEXT_MODEL:'kling-text',document:{querySelector:()=>null},_ptCard:t=>t.id,_ptStartPoll:t=>resumed.push(t.id),s26RestoreRequest:()=>{},s26StartRecovery:t=>recover.push(t.taskId)};
 await vm.runInNewContext(source+'\nloadPendingTasks()',ctx);
 assert.deepEqual(cards.slice().sort(),[...resumed,...recover].sort());
 return {resumed,recover};
}
const row=(id,model,ageMinutes,extra={})=>({id,model,api_provider:'wavespeed',polling_url:'https://api.wavespeed.ai/api/v3/predictions/example/result',created_at:new Date(Date.now()-ageMinutes*60*1000).toISOString(),...extra});
test('resumes a 45-minute Seedance 2.6 job after reload, without changing older generation jobs',async()=>{
 assert.deepEqual(await resume([row('2.6',WAVE,45),row('legacy','seedance-2.5',45),row('kling','kling-new',45),row('recent','seedance-2.5',4)]),{resumed:['kling','recent'],recover:['2.6']});
});
test('aged unresolved 2.6 jobs use exact owner-state recovery even without tracking or beyond 24 hours',async()=>{
 assert.deepEqual(await resume([row('missing',WAVE,45,{polling_url:null}),row('untracked',WAVE,45,{api_provider:'openrouter'}),row('day',WAVE,24*60+10)]),{resumed:[],recover:['missing','untracked','day']});
});
