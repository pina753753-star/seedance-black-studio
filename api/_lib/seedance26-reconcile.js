'use strict';
const {SEEDANCE_26_MODEL:MODEL,SEEDANCE_26_FLASH_MODEL:FLASH_MODEL}=require('./seedance26');
const {HAPPYWAN_MODEL,isRecoverableWaveSpeedModel:isSeedance26Model}=require('./happywan-policy');
// Quoted literal avoids PostgREST punctuation ambiguities and retains legacy
// model-null rows. These filters are constants, never user input.
const LEGACY_FILTER='model.is.null,and(model.neq."'+MODEL+'",model.neq."'+FLASH_MODEL+'",model.neq."'+HAPPYWAN_MODEL+'")';
const WAVESPEED_TRACKED_OR_LEGACY=LEGACY_FILTER+',api_task_id.not.is.null';
const MAX_PER_QUEUE=5;
async function recoverQueue(db,selectRpc,refundRpc) {
  const result={checked:0,refunded:0,closedNoCharge:0,skipped:0,errors:[]};
  let due;
  try { due=await db.rpc(selectRpc,{p_limit:MAX_PER_QUEUE}); }
  catch (_) {result.errors.push('selector_unavailable');return result;}
  if(due?.error||!Array.isArray(due?.data)){result.errors.push('selector_unavailable');return result;}
  // Limit again defensively; no new provider calls, no unverified IDs.
  for(const row of due.data.slice(0,MAX_PER_QUEUE)){
    if(typeof row?.task_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.task_id)){result.errors.push('invalid_task');continue;}
    result.checked++;
    try{
      const args={p_task_id:row.task_id};
      if(refundRpc==='seedance26_refund_unlinked')args.p_definite_rejection=false;
      const r=await db.rpc(refundRpc,args), code=r?.data?.code;
      if(r?.error)result.errors.push('refund_rpc_failed');
      else if(r?.data?.ok===true&&['refunded','already_refunded'].includes(code))result.refunded++;
      else if(r?.data?.ok===true&&code==='no_charge_found')result.closedNoCharge++;
      else if(['already_linked','already_claimed','already_terminal','not_due'].includes(code))result.skipped++;
      else result.errors.push('refund_unconfirmed');
    }catch(_){result.errors.push('refund_rpc_failed');}
  }
  return result;
}
async function reconcileSeedance26Unlinked(db){
  // Separate caps and leases prevent an unresolved 2.6 row from crowding out
  // tracked jobs or preclaim rows. Still runs if the new-start flag is off.
  const [claimed,preclaim]=await Promise.all([
    recoverQueue(db,'seedance26_due_unlinked','seedance26_refund_unlinked'),
    recoverQueue(db,'seedance26_due_preclaim','seedance26_refund_preclaim')
  ]);
  return {claimed,preclaim};
}
module.exports={MODEL,FLASH_MODEL,HAPPYWAN_MODEL,isSeedance26Model,LEGACY_FILTER,WAVESPEED_TRACKED_OR_LEGACY,reconcileSeedance26Unlinked};
