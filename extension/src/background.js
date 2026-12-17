// background: performs translation requests for content scripts
function tfetch(url, opts, ms) {
  ms = ms || 15000;
  try {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      return fetch(url, Object.assign({}, opts || {}, { signal: AbortSignal.timeout(ms) }));
    }
  } catch (e) {}
  return fetch(url, opts);
}
// google endpoints with health tracking: a failing endpoint is skipped for 10 minutes,
// then probed again (auto-scan / auto-return to the primary once Google unblocks the IP)
const G_ENDPOINTS = [
  {
    url: (text, tl) => 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text),
    parse: (d) => ({ src: String((d && d[2]) || ''), out: ((d && d[0]) || []).map((s) => s[0]).join('') })
  },
  {
    url: (text, tl) => 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=' + encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text),
    parse: (d) => {
      const first = Array.isArray(d) ? d[0] : null;
      return { src: (Array.isArray(first) && first[1]) ? String(first[1]) : '', out: Array.isArray(first) ? String(first[0] || '') : '' };
    }
  }
];
const G_BLOCK_MS = 10 * 60 * 1000;
const gBlockedUntil = G_ENDPOINTS.map(() => 0);

function googleTranslate(text, tl, done) {
  const order = G_ENDPOINTS.map((_, i) => i);
  let tryOrder = order.filter((i) => gBlockedUntil[i] <= Date.now());
  if (!tryOrder.length) tryOrder = order;
  let idx = 0;
  let lastErr = 'no-endpoint';
  const next = () => {
    if (idx >= tryOrder.length) {
      const resp = { error: lastErr };
      if (lastErr === '429' || lastErr === 'http 429') { resp.error = '429'; resp.code = 429; }
      done(resp);
      return;
    }
    const i = tryOrder[idx++];
    const ep = G_ENDPOINTS[i];
    tfetch(ep.url(text, tl)).then(async (r) => {
      if (!r.ok) {
        gBlockedUntil[i] = Date.now() + G_BLOCK_MS;
        lastErr = r.status === 429 ? '429' : ('http ' + r.status);
        next();
        return;
      }
      let data;
      try { data = await r.json(); } catch (e) { gBlockedUntil[i] = Date.now() + G_BLOCK_MS; lastErr = 'bad-json'; next(); return; }
      const parsed = ep.parse(data);
      if (!parsed.out) { gBlockedUntil[i] = Date.now() + G_BLOCK_MS; lastErr = 'empty'; next(); return; }
      gBlockedUntil[i] = 0;
      done(parsed);
    }).catch((e) => {
      gBlockedUntil[i] = Date.now() + G_BLOCK_MS;
      lastErr = String((e && e.message) || e);
      next();
    });
  };
  next();
}
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.text !== 'string') return;
  if (msg.type === 'dt-ai') {
    const dst = msg.to === 'en' ? 'English' : String(msg.to || 'English');
    const prompt = 'Translate the following text into ' + dst + '. Reply with the translation only, without quotes or explanations:\n\n' + msg.text;
    const aurl = 'https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai-fast';
    tfetch(aurl, null, 30000).then(async (r) => {
      const t = (await r.text()).trim();
      if (r.status !== 200) { sendResponse({ error: 'http ' + r.status + ' ' + t.slice(0, 100) }); return; }
      if (/Free limit reached|rate limit/i.test(t)) { sendResponse({ error: 'rate limit (1 request / 45s)' }); return; }
      if (t.charAt(0) === '{') { try { const j = JSON.parse(t); if (j && j.error) { sendResponse({ error: String(j.error.message || j.error).slice(0, 120) }); return; } } catch (e) {} }
      sendResponse({ text: t });
    }).catch((e) => sendResponse({ error: String((e && e.message) || e) }));
    return true;
  }
  if (msg.type === 'dt-deepl') {
    chrome.storage.local.get({ dtDeeplKey: '' }, (items) => {
      const key = String((items && items.dtDeeplKey) || '').trim();
      if (!key) { sendResponse({ error: 'no-key' }); return; }
      const host = /:fx$/.test(key) ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
      const body = 'auth_key=' + encodeURIComponent(key) + '&text=' + encodeURIComponent(msg.text) + '&target_lang=' + encodeURIComponent(String(msg.to || 'en').toUpperCase());
      tfetch(host + '/v2/translate', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body }, 20000)
        .then(async (r) => {
          if (!r.ok) { const t = await r.text(); sendResponse({ error: 'http ' + r.status + ' ' + t.slice(0, 120) }); return; }
          const data = await r.json();
          const tr = data && data.translations && data.translations[0] && data.translations[0].text;
          sendResponse({ text: tr ? String(tr) : '' });
        }).catch((e) => sendResponse({ error: String((e && e.message) || e) }));
    });
    return true;
  }
  if (msg.type === 'dt-yandex') {
    chrome.storage.local.get({ dtYandexKey: '' }, (items) => {
      const key = String((items && items.dtYandexKey) || '').trim();
      if (!key) { sendResponse({ error: 'no-key' }); return; }
      const body = 'key=' + encodeURIComponent(key) + '&text=' + encodeURIComponent(msg.text) + '&lang=' + encodeURIComponent(String(msg.to || 'en'));
      tfetch('https://translate.yandex.net/api/v1.5/tr.json/translate', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body }, 20000)
        .then(async (r) => {
          if (!r.ok) { const t = await r.text(); sendResponse({ error: 'http ' + r.status + ' ' + t.slice(0, 120) }); return; }
          const data = await r.json();
          const arr = data && data.text;
          sendResponse({ text: Array.isArray(arr) && arr[0] ? String(arr[0]) : '' });
        }).catch((e) => sendResponse({ error: String((e && e.message) || e) }));
    });
    return true;
  }
  if (msg.type === 'dt-azure') {
    chrome.storage.local.get({ dtAzureKey: '', dtAzureRegion: '' }, (items) => {
      const key = String((items && items.dtAzureKey) || '').trim();
      const region = String((items && items.dtAzureRegion) || '').trim();
      if (!key) { sendResponse({ error: 'no-key' }); return; }
      const header = { 'Content-Type': 'application/json', 'Ocp-Apim-Subscription-Key': key };
      if (region) header['Ocp-Apim-Subscription-Region'] = region;
      tfetch('https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=' + encodeURIComponent(String(msg.to || 'en')), { method: 'POST', headers: header, body: JSON.stringify([{ Text: msg.text }]) }, 20000)
        .then(async (r) => {
          if (!r.ok) { const t = await r.text(); sendResponse({ error: 'http ' + r.status + ' ' + t.slice(0, 120) }); return; }
          const data = await r.json();
          const tr = data && data[0] && data[0].translations && data[0].translations[0] && data[0].translations[0].text;
          sendResponse({ text: tr ? String(tr) : '' });
        }).catch((e) => sendResponse({ error: String((e && e.message) || e) }));
    });
    return true;
  }
  if (msg.type === 'dt-mymemory') {
    const from = typeof msg.from === 'string' && msg.from ? msg.from : 'ru';
    const to = typeof msg.to === 'string' && msg.to ? msg.to : 'en';
    const murl = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(msg.text) +
      '&langpair=' + encodeURIComponent(from + '|' + to);
    tfetch(murl).then(async (r) => {
      if (!r.ok) { sendResponse({ error: 'http ' + r.status }); return; }
      const data = await r.json();
      const t = data && data.responseData && data.responseData.translatedText;
      sendResponse({ text: t ? String(t) : '' });
    }).catch((e) => sendResponse({ error: String((e && e.message) || e) }));
    return true;
  }
  if (msg.type !== 'dt-translate') return;
  const tl = typeof msg.tl === 'string' && msg.tl ? msg.tl : 'ru';
  googleTranslate(msg.text, tl, sendResponse);
  return true;
});
