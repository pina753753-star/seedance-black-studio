const test=require('node:test');
const assert=require('node:assert/strict');
const google=require('../google-login.js');
const mcp=require('../mcp-return.js');
const origin='https://www.pinastudio.jp';
const cfg={googleLoginEnabled:true,googleLoginOrigin:origin,supabaseUrl:'https://example.supabase.co',supabaseAnonKey:'sb_publishable_example'};
const pendingKey='pina.google-login.pending.v1';
function make(search,opts={}){
 const map=new Map();
 if(opts.pending)map.set(pendingKey,JSON.stringify(opts.pending));
 let redirected=null,cleaned=false,error=null,back=null,created=0,called=null;
 const loc={origin,search,replace:v=>redirected=v};
 const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const deps={cfg,loc,storage,mcp,history:{replaceState(){cleaned=true;}},fetcher:async()=>({ok:true,json:async()=>({external:{google:true}})}),createClient(...args){
   created++; assert.equal(args[2].auth.flowType,'pkce');assert.equal(args[2].auth.detectSessionInUrl,false);
   return {auth:{signInWithOAuth:async a=>{called=a;return {data:{url:opts.oauthUrl||cfg.supabaseUrl+'/auth/v1/authorize?provider=google'}};},exchangeCodeForSession:async code=>{called=code;return {data:{session:{user:{id:'existing'}}}};}}};
 },verify:async()=>opts.verified||{state:'confirmed',user:{id:'existing'}},starter:()=>null,status:v=>error=v,back:v=>back=v,now:()=>10000};
 return {deps,map,result:()=>({redirected,cleaned,error,back,created,called})};
}
test('disabled or another origin does not make request',async()=>{
 let calls=0; const fetcher=()=>{calls++;};
 assert.equal(await google.providerEnabled({...cfg,googleLoginEnabled:false},origin,fetcher),false);
 assert.equal(await google.providerEnabled(cfg,'https://evil.example',fetcher),false);
 assert.equal(calls,0);
});
test('provider disabled, malformed, network failure fail closed',async()=>{
 assert.equal(await google.providerEnabled(cfg,origin,async()=>({ok:true,json:async()=>({external:{google:false}})})),false);
 assert.equal(await google.providerEnabled(cfg,origin,async()=>({ok:true,json:async()=>({})})),false);
 assert.equal(await google.providerEnabled(cfg,origin,async()=>{throw Error();}),false);
});
test('start uses official PKCE and exact callback, preserves MCP path',async()=>{
 const h=make('?start=1&mcpNext=%2Finteraction%2Fabcd');
 assert.equal(await google.run(h.deps),true);
 assert.equal(h.result().called.provider,'google');
 assert.equal(h.result().called.options.redirectTo,origin+'/google-login.html');
 assert.equal(JSON.parse(h.map.get(pendingKey)).next,'/interaction/abcd');
 assert.match(h.result().redirected,/^https:\/\/example\.supabase\.co\/auth\/v1\/authorize/);
});
test('malicious or duplicate return URL is discarded',()=>{
 assert.equal(google.startPath('?mcpNext=https://evil.example',mcp),'/google-login.html?start=1');
 assert.equal(google.startPath('?mcpNext=/interaction/a&mcpNext=/interaction/b',mcp),'/google-login.html?start=1');
});
test('malicious authorize destination rejected',async()=>{
 const h=make('?start=1',{oauthUrl:'https://evil.example/auth/v1/authorize'});
 assert.equal(await google.run(h.deps),false);assert.equal(h.result().redirected,null);assert.equal(h.map.has(pendingKey),false);
});
test('callback exchanges once and returns to approved MCP session',async()=>{
 const h=make('?code=abc',{pending:{at:9999,next:'/interaction/abcd'}});
 assert.equal(await google.run(h.deps),true);
 assert.equal(h.result().called,'abc');assert.equal(h.result().cleaned,true);
 assert.equal(h.result().redirected,'/mcp-session.html?next=%2Finteraction%2Fabcd');
 assert.equal(h.map.has(pendingKey),false);
});
test('missing, expired, duplicate or failed callbacks do not exchange',async()=>{
 for(const [search,pending] of [['?code=abc',null],['?code=abc',{at:-999999,next:null}],['?code=abc&code=def',{at:9999}],['?error=access_denied',{at:9999}]]){
   const h=make(search,{pending});assert.equal(await google.run(h.deps),false);assert.equal(h.result().created,0);assert.equal(h.result().cleaned,true);
 }
});
test('unverified or different account is not redirected',async()=>{
 for(const verified of [{state:'unavailable'},{state:'confirmed',user:{id:'different'}}]){
   const h=make('?code=abc',{pending:{at:9999},verified});assert.equal(await google.run(h.deps),false);assert.equal(h.result().redirected,null);
 }
});
test('normal login returns to profile; invalid saved return discarded',async()=>{
 const h=make('?code=abc',{pending:{at:9999,next:'https://evil.example'}});assert.equal(await google.run(h.deps),true);assert.equal(h.result().redirected,'/profile.html');
});
