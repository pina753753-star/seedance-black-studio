'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('generate-prod.html','utf8'),profile=fs.readFileSync('profile.html','utf8');
const read=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
function fixture(data,error=null){
 const creditStatus={innerHTML:'',style:{},scrollIntoView(){}};
 const client={auth:{getSession:async()=>({data:{session:{user:{id:'owner'}}}})},from(){return {select(){return this},eq(){return this},maybeSingle:async()=>({data,error})}}};
 const ctx=vm.createContext({window:{FLOWVID_AUTH:{supabaseUrl:'fixture',supabaseAnonKey:'fixture'},supabase:{createClient:()=>client}},$:()=>creditStatus,setTimeout:()=>{}});
 vm.runInContext(read(html,'async function getBalance(', '\n\nfunction showCreditCostChanged')+'\n'+read(html,'function showCreditShortage(', '\nfunction showKlingInputChanged'),ctx);
 return {ctx,creditStatus};
}
test('observed 3628 free credits, 0 paid displays both without treating free credits as eligible',async()=>{
 const {ctx,creditStatus}=fixture({free_credits:3628,subscription_credits:0,purchased_credits:0,subscription_expires_at:'2099-12-31T00:00:00Z'});
 const b=await ctx.getBalance({paidOnly:true,withBreakdown:true});
 assert.equal(b.eligible,0);assert.equal(b.total,3628);assert.equal(await ctx.getBalance(),3628);
 ctx.showCreditShortage(225,b.eligible,true,b.total);
 assert.match(creditStatus.innerHTML,/総残高: 3,628 cr/);
 assert.match(creditStatus.innerHTML,/このモデルで使える有料残高: 0 cr/);
 assert.match(creditStatus.innerHTML,/無料・運営付与クレジットは対象外/);
 assert.match(creditStatus.innerHTML,/不足: 225 cr/);
});
test('valid paid pools add, expired pools excluded in paid-only check; normal total unchanged',async()=>{
 const {ctx}=fixture({free_credits:800,subscription_credits:50,purchased_credits:200,subscription_expires_at:'2099-12-31T00:00:00Z',purchased_expires_at:'2001-01-01T00:00:00Z'});
 const b=await ctx.getBalance({paidOnly:true,withBreakdown:true});assert.equal(b.eligible,50);assert.equal(b.total,1050);assert.equal(await ctx.getBalance(),1050);
});
test('missing balance or read error does not display false zero',async()=>{
 for(const f of [fixture(null),fixture({free_credits:3628},{message:'fixture error'})]){
  assert.equal(await f.ctx.getBalance({paidOnly:true,withBreakdown:true}),null);
  f.ctx.showCreditShortage(225,null,true,null);assert.match(f.creditStatus.innerHTML,/有料残高: 確認できません/);assert.doesNotMatch(f.creditStatus.innerHTML,/有料残高: 0 cr/);
 }
});
test('ordinary low balance remains generic and paid-only is passed on preflight and 402',()=>{
 const {ctx,creditStatus}=fixture({});
 ctx.showCreditShortage(20,5);assert.match(creditStatus.innerHTML,/現在: 5 cr/);assert.doesNotMatch(creditStatus.innerHTML,/無料・運営付与/);
 assert.match(html,/showCreditShortage\(c,balance,paidKling45Ref,creditBalance\?\.total/);
 assert.match(html,/showCreditShortage\(data\?\.required\|\|c,_bal,paidResponse,refreshed\?\.total/);
 assert.match(html,/getBalance\(\{paidOnly:true,withBreakdown:true\}\)/);
});
test('profile shows all balance categories, with totals unchanged',()=>{
 const elements=new Map(),ctx=vm.createContext({$:id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id)}});
 vm.runInContext(read(profile,'function setCredits(', '\nfunction showGuest'),ctx);
 ctx.setCredits({free_credits:3628,subscription_credits:0,purchased_credits:0});
 assert.equal(elements.get('freeCredit').textContent,3628);
 assert.equal(elements.get('subscriptionCredit').textContent,0);
 assert.equal(elements.get('paidCredit').textContent,0);
 assert.equal(elements.get('creditAmount').textContent,3628);
 assert.match(profile,/クレジット総残高/);
 assert.match(profile,/モデルや利用期限により、使えるクレジットは異なります/);
 assert.match(html,/非サブスクは480p/);
});
