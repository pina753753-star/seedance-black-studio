'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { getSeedance25Entitlement } = require('../api/_lib/video-plan-entitlements');
function ctx({free=20,purchased=500,hasGrant=true,hold=false,expires='2100-01-01T00:00:00Z'}={}){
 const fixture={profiles:{plan:'free',account_status:'active'},credit_balances:{free_credits:free,purchased_credits:purchased,purchased_expires_at:expires}};
 return {from(table){
  let grantStatus;
  const op={select:()=>op,eq:(key,v)=>{if(key==='grant_status')grantStatus=v;return op;},in:()=>op,limit:()=>op,
   maybeSingle:async()=>({error:null,data:table==='stripe_payment_ledger'?(grantStatus==='granted'&&hasGrant||!grantStatus&&hold?{id:'ledger'}:null):fixture[table]||null})};
  return op;
 }};
}
test('2.6 720p accepts confirmed purchase even when free credits remain',async()=>{
 const access=await getSeedance25Entitlement(ctx(),'user',{paidOnly:true});
 assert.equal(access.allowed,true);assert.equal(access.hasPurchasedAccess,true);assert.equal(access.freeCreditAccess,undefined);
});
test('2.6 still rejects free only, expired purchase, no cash-backed ledger, and held purchase',async()=>{
 for(const input of [{purchased:0},{hasGrant:false},{expires:'2001-01-01T00:00:00Z'},{hold:true}]){
  const access=await getSeedance25Entitlement(ctx(input),'user',{paidOnly:true});
  assert.equal(access.allowed,false);
 }
});
test('default authorization for already-live models is unchanged',async()=>{
 const access=await getSeedance25Entitlement(ctx(),'user');
 assert.equal(access.allowed,true);assert.equal(access.freeCreditAccess,true);
});
