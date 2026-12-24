const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

// Native POST forms need a non-null Origin. strict-origin exposes only the origin, never the interaction path.
export const consentReferrerPolicy = "strict-origin";
export const connectionPageCsp = "default-src 'none'; form-action 'self'; frame-ancestors 'none'; style-src 'self'; base-uri 'none'; img-src 'self'";

function page({ title, step = 0, content, referrerPolicy = "no-referrer" }) {
  const steps = ['1. 本人確認', '2. 接続を許可', '3. ChatGPTへ戻る'];
  return `<!doctype html>
<html lang="ja">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="${escapeHtml(referrerPolicy)}"><title>${escapeHtml(title)} | Pina Studio</title><link rel="icon" type="image/png" href="/assets/brand/pina-icon-v2-favicon.png"><link rel="stylesheet" href="/assets/mcp-connect.css"></head>
<body><main class="connect-shell"><div class="connect-brand"><img class="connect-logo" src="/assets/brand/pina-icon-v2-favicon.png" alt="" width="38" height="38"><div class="connect-brand-name">Pina Studio<small>ChatGPT連携</small></div></div>
<section class="connect-card" aria-labelledby="connection-title">
<ol class="connect-steps" aria-label="接続の手順">${steps.map((label, index) => `<li${index + 1 === step ? ' aria-current="step"' : ''}>${label}</li>`).join('')}</ol>
${content}
</section></main></body></html>`;
}

export function renderConnectionConsent({ account, interactionId, csrf }) {
  const next = '/mcp-session.html?next=' + encodeURIComponent('/interaction/' + interactionId);
  return page({ title: 'Pina Studioとの接続を許可', step: 2, referrerPolicy: consentReferrerPolicy, content: `
<p class="connect-kicker">STEP 2 / 3</p><h1 id="connection-title">ChatGPTとの接続を許可しますか？</h1>
<p class="connect-copy">ChatGPTから、このPina Studioアカウントを使えるようにします。</p>
<div class="connect-panel"><strong>接続するアカウント</strong><p class="connect-account">${escapeHtml(account)}</p><a class="connect-text-link" href="${escapeHtml(next)}" rel="noreferrer">別のアカウントで本人確認し直す</a></div>
<div class="connect-panel"><strong>許可すること</strong><ul class="connect-list"><li>残高の確認と、動画の見積もり</li><li>あなたが別途承認した動画の生成</li><li>生成状況と完成した動画の確認</li></ul></div>
<p class="connect-footnote">接続だけでは動画を作成せず、クレジットも消費しません。Pinaのログイン情報はChatGPTに渡しません。</p>
<form method="post" class="connect-actions"><input type="hidden" name="csrf" value="${escapeHtml(csrf)}"><button class="connect-button" type="submit" name="decision" value="allow">接続を許可して続ける</button><button class="connect-button connect-button--secondary" type="submit" name="decision" value="deny">キャンセル</button></form>` });
}

export function renderConnectionReturn({ resumePath, denied = false }) {
  if (typeof resumePath !== 'string' || !/^\/mcp\/oauth\/auth\/[A-Za-z0-9_-]+$/.test(resumePath)) throw new Error('Invalid resume path');
  const content = denied
    ? '<p class="connect-kicker">キャンセル</p><h1 id="connection-title">接続をキャンセルしました</h1><p class="connect-copy">今回の接続を許可していません。ChatGPTに戻って手続きを終了してください。</p>'
    : '<p class="connect-kicker">STEP 3 / 3</p><h1 id="connection-title">接続の許可を保存しました</h1><p class="connect-copy">まだ接続は完了していません。下のボタンでChatGPTに戻ると、接続の手続きが続きます。</p>';
  return page({ title: 'ChatGPTへ戻る', step: 3, content: content
    + `<div class="connect-actions"><a class="connect-button" href="${escapeHtml(resumePath)}">ChatGPTに戻る</a></div>`
    + (denied ? '' : '<div class="connect-panel"><strong>つながったか確かめるには</strong><p class="connect-copy">ChatGPTに戻ったら、こう聞いてみてください。</p><span class="connect-prompt">「Pina Studioの残高を確認して」</span></div>')
    + '<p class="connect-footnote">ボタンは一度だけ押してください。期限切れの場合はChatGPTから接続を開き直してください。</p>' });
}

export function renderConnectionExpired() {
  return page({ title: '接続を開き直してください', content: '<p class="connect-kicker">接続を再開</p><h1 id="connection-title">ChatGPTから接続を開き直してください</h1><p class="connect-copy">接続手続きの期限が切れたか、ブラウザで接続用の情報を確認できませんでした。ChatGPTに戻り、最初から接続を開き直してください。</p><p class="connect-footnote">Pinaにログイン済みなら、ログインし直す必要はありません。</p>' });
}
