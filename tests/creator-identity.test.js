'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {createHandler,normalizeUsername}=require('../api/creator-identity');
const uidA='11111111-1111-4111-8111-111111111111',uidB='22222222-2222-4222-8222-222222222222';
const profiles=new Map([[uidA,'active'],[uidB,'active']]);
function dbFixture(){
 const rows=new Map(), ops=[];
 const db={from(table){return {
  select(cols){return {eq(key,id){ops.push({table,key,id,cols});return {async maybeSingle(){return {data:table==='profiles'?{account_status:profiles.get(id)}:rows.has(id)?{username:rows.get(id)}:null}}}}}},
  upsert(row,opts){ops.push({table,row,opts});return{select(){return{async single(){for(const [id,name] of rows)if(id!==row.user_id&&row.username===name)return{error:{code:'23505'}};rows.set(row.user_id,row.username);return{data:{username:row.username}}}}}}}
 }}};
 return {db,rows,ops};
}
async function invoke(method,body,auth){const result={headers:{},code:0,body:null};const res={setHeader(k,v){result.headers[k]=v;},status(v){result.code=v;return this;},json(v){result.body=v;return this}};await createHandler({authenticate:async()=>auth})({method,body},res);return result;}
const session=(fixture,id=uidA)=>({ok:true,user:{id,email:'private@example.test'},supabase:fixture.db});
test('normalizes a public handle and rejects private-address-like, reserved, malformed names',()=>{
 assert.equal(normalizeUsername('  @Alice_01 '),'alice_01');
 for(const s of [null,{},'aa','_foo','test@example.com','<script>','ＰＩＮＡ','@SUPPORT','admin','pina_studio','x'.repeat(25)])assert.equal(normalizeUsername(s),null);
});
test('authentication and method guards run before DB reads/writes',async()=>{
 const f=dbFixture();let r=await invoke('POST',{username:'alice'},{ok:false,status:401,body:{error:'UNAUTHORIZED'}});assert.equal(r.code,401);assert.equal(f.ops.length,0);
 r=await invoke('DELETE',{},session(f));assert.equal(r.code,405);assert.equal(f.ops.length,0);assert.equal(r.headers['Allow'],'GET, POST');
});
test('only the confirmed viewer can save and retrieve their own handle',async()=>{
 const f=dbFixture();let r=await invoke('GET',undefined,session(f));assert.deepEqual(r.body,{ok:true,userId:uidA,username:null});
 r=await invoke('POST',{username:'@Alice'},session(f));assert.equal(r.code,200);assert.equal(f.rows.get(uidA),'alice');assert.equal(r.body.email,undefined);
 r=await invoke('GET',undefined,session(f,uidB));assert.deepEqual(r.body,{ok:true,userId:uidB,username:null});
 r=await invoke('POST',{username:'alice',user_id:uidB},session(f));assert.equal(r.code,400);assert.equal(f.rows.has(uidB),false);
 r=await invoke('POST',{username:'ALICE'},session(f,uidB));assert.equal(r.code,409);
 r=await invoke('POST',{username:'alice_2'},session(f));assert.equal(r.code,200);assert.equal(f.rows.size,1);assert.equal(f.rows.get(uidA),'alice_2');assert.equal(r.headers['Cache-Control'],'private, no-store');
});
test('restricted account cannot reserve or retrieve identity',async()=>{
 const f=dbFixture();profiles.set(uidA,'suspended');
 try{for(const method of ['GET','POST']){const r=await invoke(method,{username:'alice'},session(f));assert.equal(r.code,403)}assert.equal(f.rows.size,0);}
 finally{profiles.set(uidA,'active');}
});
test('storage error does not become an apparent success',async()=>{
 const f=dbFixture();const orig=f.db.from;f.db.from=(name)=>name==='creator_handles'?{select(){return{eq(){return{maybeSingle:async()=>({error:{code:'42P01'}})}}}}}:orig.call(f.db,name);
 const r=await invoke('GET',null,session(f));assert.equal(r.code,503);assert.equal(r.body.ok,false);
});
test('admin searches both email and stable ID, and displays ID privately',()=>{
 const html=fs.readFileSync('admin.html','utf8');
 const src=html.match(/function renderUserSearch\(\)\{[^\n]+/)[0];
 const els={userSearchInput:{value:'11111111'},userSearchResult:{innerHTML:''},userSearchCount:{textContent:''}};
 const ctx={$:id=>els[id],profilesCache:[{id:uidA,email:'first@example.test'},{id:uidB,email:'second@example.test'}],balancesCache:[],tasksCache:[],fmt:x=>x||'',esc:x=>String(x??''),statusLabel:x=>x};
 vm.runInNewContext(src+'\nrenderUserSearch()',ctx);
 assert.match(els.userSearchResult.innerHTML,/first@example.test/);
 assert.doesNotMatch(els.userSearchResult.innerHTML,/second@example.test/);
 assert.match(els.userSearchResult.innerHTML,new RegExp(uidA));
 els.userSearchInput.value='second@';vm.runInNewContext('renderUserSearch()',ctx);
 assert.match(els.userSearchResult.innerHTML,/second@example.test/);
 assert.doesNotMatch(els.userSearchResult.innerHTML,/first@example.test/);
});
function uiFixture(){
 const ids=['creatorIdentityPanel','creatorUsername','creatorIdentitySave','creatorIdentityStatus','creatorPrivateId','creatorIdCopy','creatorIdentityForm'];
 const el=Object.fromEntries(ids.map(id=>[id,{value:'',textContent:'',hidden:true,disabled:true,handlers:{},addEventListener(name,fn){this.handlers[name]=fn}}]));
 const calls=[];
 let account=uidA,backendName=null;
 const client={auth:{getSession:async()=>({data:{session:{user:{id:account},access_token:'test-token'}}})}};
 const ctx={document:{getElementById:id=>el[id]},window:{},navigator:{clipboard:{writeText:async()=>{}}},fetch:async(url,opts)=>{calls.push({url,opts});if(opts.method==='POST')backendName=JSON.parse(opts.body).username.replace(/^@/,'').toLowerCase();return{ok:true,json:async()=>({ok:true,userId:account,username:backendName})}}};
 vm.runInNewContext(fs.readFileSync('creator-identity.js','utf8'),ctx);
 return{el,calls,ctx,client,setAccount:(id)=>account=id};
}
test('own profile loads, saves its handle; refresh keeps unsaved typing and logout clears private state',async()=>{
 const f=uiFixture(),api=f.ctx.window.PinaCreatorIdentity;
 await api.load(f.client,{id:uidA});
 assert.equal(f.el.creatorIdentityPanel.hidden,false);
 assert.equal(f.el.creatorPrivateId.textContent,uidA);
 assert.equal(f.el.creatorUsername.disabled,false);
 f.el.creatorUsername.value='@Example';
 await api.load(f.client,{id:uidA});
 assert.equal(f.el.creatorUsername.value,'@Example');
 await f.el.creatorIdentityForm.handlers.submit({preventDefault(){}});
 assert.equal(f.calls.length,2);
 assert.equal(f.calls[1].opts.body,'{"username":"@Example"}');
 assert.equal(f.el.creatorUsername.value,'@example');
 api.clear();assert.equal(f.el.creatorIdentityPanel.hidden,true);assert.equal(f.el.creatorPrivateId.textContent,'');assert.equal(f.el.creatorUsername.value,'');
});
test('a stale session cannot send a write after the logged-in account changes',async()=>{
 const f=uiFixture(),api=f.ctx.window.PinaCreatorIdentity;await api.load(f.client,{id:uidA});
 f.el.creatorUsername.value='alice';f.setAccount(uidB);
 await f.el.creatorIdentityForm.handlers.submit({preventDefault(){}});
 assert.equal(f.calls.length,1);assert.match(f.el.creatorIdentityStatus.textContent,/保存できません/);
});
test('profile calls the settings only after confirmed auth and clears on logout',()=>{
 const html=fs.readFileSync('profile.html','utf8');assert.match(html,/id='creatorIdentityPanel' hidden/);assert.match(html,/const user=await guard\.requireConfirmedUser\(client\);[\s\S]*if\(!user\)return;[\s\S]*PinaCreatorIdentity\?\.load\(client,user\)/);assert.match(html,/function showGuest\(\)\{window\.PinaCreatorIdentity\?\.clear\(\)/);
});
