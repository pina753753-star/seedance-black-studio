'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Client,StreamableHTTPClientTransport}=require('@modelcontextprotocol/client');
const {createMcpHttpHandler}=require('../sdk-transport');
test('same-origin Pina icon is exposed through the actual SDK without changing auth or tools',async()=>{
 const origin='https://www.pinastudio.jp',resource=origin+'/api/mcp';
 const names=['pina_get_balance','pina_estimate_generation','pina_start_generation','pina_get_generation','pina_get_artifact'];
 const core={listTools:()=>names.map(name=>({name,description:name,inputSchema:{type:'object',properties:{}},securitySchemes:[{type:'oauth2',scopes:['credits:read']}]})),handle(){throw Error('No tool calls allowed in this test');}};
 const handler=createMcpHttpHandler({core,resource,issuer:origin+'/mcp/oauth',authenticate:async c=>{if(c.accessToken!=='fixture')throw Error('unauthorized');}});
 const bad=await handler(new Request(resource,{method:'POST'}));assert.equal(bad.status,401);
 const client=new Client({name:'fixture',version:'1'});
 const transport=new StreamableHTTPClientTransport(new URL(resource),{requestInit:{headers:{Authorization:'Bearer fixture'}},fetch:async(url,init)=>handler(new Request(url,init))});
 try {await client.connect(transport);const info=client.getServerVersion();assert.equal(info.name,'pina-local');assert.equal(info.version,'0.1.0');assert.equal(info.title,'Pina Studio');assert.deepEqual(info.icons,[{src:origin+'/assets/brand/pina-plugin-icon.png',mimeType:'image/png',sizes:['256x256']}]);const tools=await client.listTools();assert.deepEqual(tools.tools.map(t=>t.name),names);} finally {await client.close();}
});
