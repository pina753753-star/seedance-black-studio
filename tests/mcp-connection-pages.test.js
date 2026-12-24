'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const views = import('../local-mcp/connection-pages.mjs');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('consent gives the account, permissions and both original form actions', async () => {
  const { renderConnectionConsent } = await views;
  const html = renderConnectionConsent({ account: 'pina@example.test', interactionId: 'demo_123', csrf: 'csrf-test' });
  assert.match(html, /content="width=device-width,initial-scale=1"/);
  assert.match(html, /aria-current="step">2\. 接続を許可/);
  assert.match(html, /接続するアカウント/);
  assert.match(html, /pina@example\.test/);
  assert.match(html, /接続だけでは動画を作成せず、クレジットも消費しません/);
  assert.match(html, /href="\/mcp-session\.html\?next=%2Finteraction%2Fdemo_123"/);
  assert.match(html, /<form method="post" class="connect-actions">/);
  assert.match(html, /name="csrf" value="csrf-test"/);
  assert.match(html, /name="decision" value="allow"/);
  assert.match(html, /name="decision" value="deny"/);
  assert.doesNotMatch(html, /<script|<style|https?:\/\//);
});

test('strings in the consent template are displayed as text', async () => {
  const { renderConnectionConsent } = await views;
  const html = renderConnectionConsent({ account: '<test & "example">', interactionId: 'a&b', csrf: 'x"y' });
  assert.match(html, /&lt;test &amp; &quot;example&quot;&gt;/);
  assert.match(html, /value="x&quot;y"/);
  assert.match(html, /%2Finteraction%2Fa%26b/);
});

test('saving consent never claims that ChatGPT is already connected', async () => {
  const { renderConnectionReturn } = await views;
  const html = renderConnectionReturn({ resumePath: '/mcp/oauth/auth/mock_123' });
  assert.match(html, /aria-current="step">3\. ChatGPTへ戻る/);
  assert.match(html, /まだ接続は完了していません/);
  assert.match(html, /「Pina Studioの残高を確認して」/);
  assert.match(html, /href="\/mcp\/oauth\/auth\/mock_123">ChatGPTに戻る/);
  assert.doesNotMatch(html, /http-equiv|<script|target="_blank"|接続完了しました/);
  const cancelled = renderConnectionReturn({ resumePath: '/mcp/oauth/auth/mock_123', denied: true });
  assert.match(cancelled, /接続をキャンセルしました/);
  assert.doesNotMatch(cancelled, /残高を確認して|接続の許可を保存しました/);
});

test('the return template accepts only the original same-origin resume route', async () => {
  const { renderConnectionReturn } = await views;
  for (const resumePath of ['/generate-prod.html', 'https://example.test', '/mcp/oauth/auth/id?x=1', '/mcp/oauth/auth/id#text']) {
    assert.throws(() => renderConnectionReturn({ resumePath }), /Invalid resume path/);
  }
});

test('expired flow instructs restarting in ChatGPT and keeps status and restrictive policy', async () => {
  const { renderConnectionExpired, connectionPageCsp } = await views;
  assert.match(renderConnectionExpired(), /ChatGPTから接続を開き直してください/);
  assert.match(connectionPageCsp, /default-src 'none'; form-action 'self'; frame-ancestors 'none'/);
  assert.match(connectionPageCsp, /style-src 'self'; base-uri 'none'/);
  assert.doesNotMatch(connectionPageCsp, /unsafe-inline|unsafe-eval/);
  const broker = read('local-mcp/broker-interaction.mjs');
  assert.match(broker, /writeHead\(403,[^\n]*connectionPageCsp}\);\s+res\.end\(renderConnectionExpired\(\)\);/);
  assert.match(broker, /provider\.interactionResult\([\s\S]*?resume\.origin!==origin[\s\S]*?renderConnectionReturn/);
  assert.match(broker, /verifyCsrf\(fields\.get\('csrf'\),binding,user\)/);
});

test('identity page preserves existing navigation hooks and local CSS is bundled', () => {
  const html = read('mcp-session.html');
  assert.match(html, /id="message"[^>]*role="status"/);
  assert.match(html, /id="continue"/);
  assert.match(html, /id="login" href="\/login.html"/);
  for (const script of ['/auth-config.js', '/auth-guard.js', '/mcp-return.js', '/mcp-session.js']) {
    assert.ok(html.includes('src="' + script + '"'));
  }
  assert.match(html, /href="\/assets\/mcp-connect.css"/);
  assert.match(read('assets/mcp-connect.css'), /min-height:48px/);
  assert.match(read('package.json'), /cp -R assets public\/assets/);
});


test('all connection steps use the official local icon and permit only same-origin images', async () => {
 const {renderConnectionConsent,renderConnectionReturn,renderConnectionExpired,connectionPageCsp}=await views;
 const htmls=[read('mcp-session.html'),renderConnectionConsent({account:'test@example.test',interactionId:'demo',csrf:'demo'}),renderConnectionReturn({resumePath:'/mcp/oauth/auth/demo'}),renderConnectionReturn({resumePath:'/mcp/oauth/auth/demo',denied:true}),renderConnectionExpired()];
 for(const html of htmls){assert.ok(html.includes("<img class=\"connect-logo\" src=\"/assets/brand/pina-icon-v2-favicon.png\" alt=\"\" width=\"38\" height=\"38\">"));assert.ok(html.includes("<link rel=\"icon\" type=\"image/png\" href=\"/assets/brand/pina-icon-v2-favicon.png\">"));assert.doesNotMatch(html,/✦/);}
 assert.equal(connectionPageCsp.split('; ').find(d=>d.startsWith('img-src ')),"img-src 'self'");
 assert.match(connectionPageCsp,/default-src 'none'; form-action 'self'; frame-ancestors 'none'/);
 assert.match(read('assets/mcp-connect.css'),/\.connect-logo\{[^}]*object-fit:contain/);
});
