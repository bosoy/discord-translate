// background: performs translation requests for content scripts
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'dt-translate' || typeof msg.text !== 'string') return;
  const tl = typeof msg.tl === 'string' && msg.tl ? msg.tl : 'ru';
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' +
    encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(msg.text);
  fetch(url).then(async (r) => {
    if (r.status === 429) { sendResponse({ error: '429', code: 429 }); return; }
    if (!r.ok) { sendResponse({ error: 'http ' + r.status }); return; }
    const data = await r.json();
    sendResponse({
      src: (data[2] || '').toString(),
      out: (data[0] || []).map((s) => s[0]).join('')
    });
  }).catch((e) => sendResponse({ error: String((e && e.message) || e) }));
  return true;
});
