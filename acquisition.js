/* First-party acquisition analytics: coarse categories only; no URLs, click IDs,
   email, IP, persistent visitor IDs or third-party analytics are sent. */
(function (root) {
  'use strict';
  const KEY = 'pina_acquisition_v1';
  const SOURCES = ['instagram_paid','facebook_paid','other_paid','instagram','facebook','threads','tiktok','youtube','x','google','other_search','other_referral','direct','unknown'];
  const allowed = new Set(SOURCES);
  function sourceFrom(url, referrer) {
    let page;
    try { page = new URL(url); } catch (_) { return 'unknown'; }
    const source = (page.searchParams.get('utm_source') || '').trim().toLowerCase();
    const medium = (page.searchParams.get('utm_medium') || '').trim().toLowerCase();
    const paid = ['paid','paid_social','paidsocial','cpc','ppc','cpm','display','paidsearch','paid_search'].includes(medium);
    const ig = ['instagram','ig'].includes(source);
    const fb = ['facebook','fb'].includes(source);
    if (paid && source) return ig ? 'instagram_paid' : fb ? 'facebook_paid' : 'other_paid';
    const known = {instagram:'instagram',ig:'instagram',facebook:'facebook',fb:'facebook',threads:'threads',tiktok:'tiktok',youtube:'youtube',x:'x',twitter:'x',google:'google',bing:'other_search',yahoo:'other_search',duckduckgo:'other_search'};
    if (Object.hasOwn(known, source)) return known[source];
    if (source) return 'other_referral';
    if (!referrer) return 'direct';
    let host;
    try { host = new URL(referrer).hostname.toLowerCase(); } catch (_) { return 'unknown'; }
    const domain = d => host === d || host.endsWith('.' + d);
    if (host === page.hostname || domain('pinastudio.jp')) return 'unknown';
    if (domain('instagram.com')) return 'instagram';
    if (domain('facebook.com') || domain('fb.com')) return 'facebook';
    if (domain('threads.net') || domain('threads.com')) return 'threads';
    if (domain('tiktok.com')) return 'tiktok';
    if (domain('youtube.com') || domain('youtu.be')) return 'youtube';
    if (domain('x.com') || domain('twitter.com') || domain('t.co')) return 'x';
    if (/^(?:[^.]+\.)*google\.(?:com|co\.jp|co\.uk|de|fr|ca|com\.au|co\.kr|co\.in|com\.br)$/.test(host)) return 'google';
    if (domain('bing.com') || domain('yahoo.co.jp') || domain('yahoo.com') || domain('duckduckgo.com') || domain('baidu.com')) return 'other_search';
    return 'other_referral';
  }
  function init(win) {
    function optOut() { return win.navigator?.globalPrivacyControl === true || win.navigator?.doNotTrack === '1' || win.doNotTrack === '1'; }
    function currentSource() {
      if (optOut()) return 'unknown';
      try { const stored = win.sessionStorage.getItem(KEY); return allowed.has(stored) ? stored : 'unknown'; } catch (_) { return 'unknown'; }
    }
    function capture() {
      if (optOut()) { try { win.sessionStorage.removeItem(KEY); } catch (_) {} return; }
      // First observed page in this tab; retain classification across same-origin
      // navigation only. Failure is non-blocking and no attempt is retried.
      try {
        if (currentSource() !== 'unknown' || win.sessionStorage.getItem(KEY) === 'unknown') return;
        const source = sourceFrom(win.location.href, win.document.referrer);
        win.sessionStorage.setItem(KEY, source);
        if (typeof win.fetch === 'function') win.fetch('/api/acquisition-visit', {method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({source}),keepalive:true}).catch(()=>{});
      } catch (_) {}
    }
    capture();
    return {currentSource};
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { SOURCES, sourceFrom, init };
  else root.PinaAcquisition = init(root);
})(typeof window !== 'undefined' ? window : globalThis);
