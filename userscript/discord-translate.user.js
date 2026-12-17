// ==UserScript==
// @name         Discord Web Translate
// @namespace    local.discord.translate
// @author       bosoy
// @version      1.4.12
// @description  Inline translation of Discord Web posts via free Google endpoint; target language via menu
// @match        https://discord.com/*
// @match        https://*.discord.com/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      translate.googleapis.com
// @connect      clients5.google.com
// @connect      api.mymemory.translated.net
// @connect      text.pollinations.ai
// @connect      api-free.deepl.com
// @connect      api.deepl.com
// @connect      translate.yandex.net
// @connect      api.cognitive.microsofttranslator.com
// ==/UserScript==

(function () {
  'use strict';

  const CONCURRENCY = 3;
  const RETRY_MS = 1200;

  function gmCmpEngines() {
    try {
      const v = JSON.parse(String(GM_getValue('dtCmpEngines', '["google","mymemory","ai","deepl"]') || '[]'));
      return Array.isArray(v) ? v : ['google', 'mymemory', 'ai', 'deepl'];
    } catch (e) { return ['google', 'mymemory', 'ai', 'deepl']; }
  }
  const state = {
    enabled: true,
    tl: String(GM_getValue('dtLang', 'ru') || 'ru'),
    outLang: String(GM_getValue('dtOutLang', 'en') || 'en'),
    outEngine: String(GM_getValue('dtOutEngine', 'google') || 'google'),
    cmpEngines: gmCmpEngines()
  };
  let cache = new Map();
  let groupState = new WeakMap();
  let queue = [];
  let inFlight = 0;
  let gen = 0;
  let embState = new WeakMap();

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function textOf(el) {
    let out = '';
    const walk = (n) => {
      if (n.nodeType === 3) { out += n.nodeValue; return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName;
      if (tag === 'CODE') { out += '`' + n.textContent + '`'; return; }
      if (tag === 'PRE') { out += '\n' + n.textContent + '\n'; return; }
      if (tag === 'BR') { out += '\n'; return; }
      if (tag === 'IMG') { return; }
      if (tag === 'TIME') { return; }
      if (typeof n.className === 'string' && /hiddenVisually|timestamp/i.test(n.className)) { return; }
      for (const c of n.childNodes) walk(c);
    };
    walk(el);
    let t = out.replace(/\n{3,}/g, '\n\n');
    t = t.replace(/\s*\(\s*(?:edited|\u0438\u0437\u043c\u0435\u043d\u0435\u043d\u043e)\s*\)[\s\S]*$/i, '');
    return t.trim();
  }

  function flat(t) {
    return t.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function appendLinked(box, text) {
    const re = /(https?:\/\/[^\s<>"'`]+|www\.[^\s<>"'`]+|discord\.gg\/[^\s<>"'`]+)/g;
    let last = 0;
    let m;
    while ((m = re.exec(text))) {
      let url = m[0];
      let tail = '';
      const pm = url.match(/[.,;:!?)\]]+$/);
      if (pm) { tail = pm[0]; url = url.slice(0, -tail.length); }
      if (m.index > last) box.appendChild(document.createTextNode(text.slice(last, m.index)));
      const a = document.createElement('a');
      a.href = /^https?:\/\//i.test(url) ? url : 'https://' + url;
      a.textContent = url;
      a.target = '_blank';
      a.rel = 'noreferrer noopener';
      a.style.cssText = 'color:#00a8fc;text-decoration:none;';
      box.appendChild(a);
      if (tail) box.appendChild(document.createTextNode(tail));
      last = m.index + m[0].length;
    }
    if (last < text.length) box.appendChild(document.createTextNode(text.slice(last)));
  }

  function render(box, text) {
    box.textContent = '';
    const parts = text.split(/(`[^`]+`)/g);
    for (const p of parts) {
      if (p.length > 2 && p[0] === '`' && p[p.length - 1] === '`') {
        const c = document.createElement('code');
        c.textContent = p.slice(1, -1);
        box.appendChild(c);
      } else if (p) {
        appendLinked(box, p);
      }
    }
  }

  // google endpoints with health tracking: a failing endpoint is skipped for 10 minutes,
  // then probed again (auto-scan / auto-return to the primary once Google unblocks the IP)
  const G_ENDPOINTS = [
    {
      url: (text, tl) => 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text),
      parse: (d) => ({ src: (d[2] || '').toString(), out: (d[0] || []).map((s) => s[0]).join('') })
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

  function apiTranslate(text, tl) {
    const order = G_ENDPOINTS.map((_, i) => i);
    let tryOrder = order.filter((i) => gBlockedUntil[i] <= Date.now());
    if (!tryOrder.length) tryOrder = order;
    return new Promise((resolve, reject) => {
      let idx = 0;
      let lastErr = 'no-endpoint';
      const next = () => {
        if (idx >= tryOrder.length) { reject(Object.assign(new Error(lastErr), { code: Number(lastErr) || undefined })); return; }
        const i = tryOrder[idx++];
        const ep = G_ENDPOINTS[i];
        GM_xmlhttpRequest({
          method: 'GET',
          url: ep.url(text, tl),
          timeout: 15000,
          onload: (res) => {
            if (res.status !== 200) {
              gBlockedUntil[i] = Date.now() + G_BLOCK_MS;
              lastErr = String(res.status);
              next();
              return;
            }
            try {
              const data = JSON.parse(res.responseText);
              const r = ep.parse(data);
              if (!r.out) { gBlockedUntil[i] = Date.now() + G_BLOCK_MS; lastErr = 'empty'; next(); return; }
              gBlockedUntil[i] = 0;
              resolve(r);
            } catch (e) { gBlockedUntil[i] = Date.now() + G_BLOCK_MS; lastErr = 'bad-json'; next(); }
          },
          onerror: () => { gBlockedUntil[i] = Date.now() + G_BLOCK_MS; lastErr = 'net'; next(); },
          ontimeout: () => { gBlockedUntil[i] = Date.now() + G_BLOCK_MS; lastErr = 'timeout'; next(); }
        });
      };
      next();
    });
  }

  const CYR_TL = ['ru', 'uk', 'be', 'bg', 'sr', 'mk', 'kk'];
  function skipSameLang(text, r) {
    if (!r || !r.out) return false;
    if (r.src && r.src === state.tl) return true;
    if (CYR_TL.indexOf(state.tl) >= 0 && r.src && CYR_TL.indexOf(r.src) >= 0) {
      const letters = String(text).match(/[A-Za-zЀ-ӿ]/g) || [];
      if (letters.length) {
        let cyr = 0;
        for (const ch of letters) if (ch >= 'Ѐ') cyr++;
        if (cyr / letters.length >= 0.6) return true;
      }
    }
    return false;
  }

  function applyGroup(g, sig, r) {
    const st = groupState.get(g[0]);
    if (!st || st.sig !== sig) return;
    if (st.box && st.box.parentElement) st.box.remove();
    st.box = null;
    const srcFlat = g.map(textOf).map(flat).join('\n');
    const outFlat = flat(r.out || '');
    if (!r.out || !outFlat || outFlat === flat(srcFlat) || skipSameLang(srcFlat, r)) return;
    const last = g[g.length - 1];
    const box = document.createElement('div');
    box.className = 'ru-translation-box';
    box.style.cssText = 'margin-top:2px;padding-left:6px;border-left:2px solid #4e5058;color:#b5bac1;font-size:0.95em;line-height:1.35;white-space:pre-wrap;';
    render(box, r.out.trim());
    last.insertAdjacentElement('afterend', box);
    st.box = box;
  }

  function embedText(em) {
    const parts = [];
    const pick = (sel) => {
      const nodes = em.querySelectorAll(sel);
      for (const e of nodes) {
        const t = (e.textContent || '').trim();
        if (t) parts.push(t);
      }
    };
    pick('[class*="embedTitle"]');
    pick('[class*="embedDescription"]');
    pick('[class*="embedFieldName"]');
    pick('[class*="embedFieldValue"]');
    const out = [];
    for (const p of parts) if (!out.length || out[out.length - 1] !== p) out.push(p);
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function applyEmbed(job, r) {
    const st = embState.get(job.embed);
    if (!st || st.sig !== job.sig) return;
    if (st.box && st.box.parentElement) st.box.remove();
    st.box = null;
    const outFlat = flat(r.out || '');
    if (!r.out || !outFlat || outFlat === flat(job.src) || skipSameLang(job.src, r)) return;
    const box = document.createElement('div');
    box.className = 'ru-translation-box';
    box.style.cssText = 'margin-top:4px;padding-left:6px;border-left:2px solid #4e5058;color:#b5bac1;font-size:0.95em;line-height:1.35;white-space:pre-wrap;';
    render(box, r.out.trim());
    job.embed.insertAdjacentElement('afterend', box);
    st.box = box;
  }

  async function runJob(job) {
    if (job.gen !== gen) return;
    const key = 'g:' + state.tl + ':' + job.src;
    let res = cache.get(key);
    if (!res) {
      res = await apiTranslate(job.src, state.tl);
      cache.set(key, res);
    }
    if (job.gen !== gen) return;
    if (job.embed) applyEmbed(job, res);
    else applyGroup(job.g, job.sig, res);
  }

  function pump() {
    while (inFlight < CONCURRENCY && queue.length) {
      const job = queue.shift();
      inFlight++;
      runJob(job).catch(async (e) => {
        if (e && e.code === 429 && job.gen === gen) {
          await sleep(RETRY_MS);
          if (job.gen === gen) queue.push(job);
        }
      }).finally(() => {
        inFlight--;
        if (queue.length) pump();
      });
    }
  }

  function scan() {
    if (!state.enabled) return;
    const els = document.querySelectorAll('div[id^="message-content-"]');
    const groups = [];
    let cur = null;
    for (const el of els) {
      const li = el.closest('li');
      const isStart = !li || !!li.querySelector('h3');
      if (isStart || !cur) {
        cur = [];
        groups.push(cur);
      }
      cur.push(el);
    }
    for (const g of groups) {
      const texts = g.map((el) => textOf(el));
      if (!texts.some((t) => t)) continue;
      const sig = texts.join('\u0001');
      const first = g[0];
      const st = groupState.get(first);
      if (st && st.sig === sig) continue;
      const src = texts.map((t) => t.trim()).filter(Boolean).join('\n');
      if (!src) continue;
      groupState.set(first, { sig, box: st && st.box && st.box.parentElement ? st.box : null });
      queue.push({ g, sig, src, gen });
    }
    const embs = document.querySelectorAll('article[class*="embed"]');
    for (const em of embs) {
      const t = embedText(em);
      if (!t) continue;
      const st = embState.get(em);
      if (st && st.sig === t) continue;
      embState.set(em, { sig: t, box: st && st.box && st.box.parentElement ? st.box : null });
      queue.push({ embed: em, sig: t, src: t, gen });
    }
    pump();
    ensureOutgoingUI();
  }

  let OUT_TL = state.outLang || 'en';
  const OUT_UI = {
    ru: {
      translate: 'Перевести', original: 'Оригинал', evaluate: 'Оценить перевод', send: 'Отправить перевод',
      titleTranslate: 'перевести текст в поле (повторно — вернуть оригинал)', titleEval: 'показать перевод, обратный перевод и сравнить движки', titleSend: 'отправить текст из поля (Enter)',
      panelTitle: 'Оценка перевода', src: 'Исходник', trans: 'Перевод', back: 'Обратный перевод (проверка смысла)', compare: 'Сравнить с другими движками:', take: 'Взять', takeTitle: 'подставить этот вариант в поле', close: 'закрыть'
    },
    en: {
      translate: 'Translate', original: 'Original', evaluate: 'Evaluate translation', send: 'Send translation',
      titleTranslate: 'translate text in the input (again — back to original)', titleEval: 'show translation, back-translation and compare engines', titleSend: 'send the text from the input (Enter)',
      panelTitle: 'Translation review', src: 'Source', trans: 'Translation', back: 'Back-translation (meaning check)', compare: 'Compare with other engines:', take: 'Use this', takeTitle: 'put this variant into the input', close: 'close'
    }
  };
  const OUT_LANG = String(navigator.language || 'en').slice(0, 2).toLowerCase();
  const OUT_T = OUT_UI[OUT_LANG] || OUT_UI.en;
  const outState = { orig: null, translated: null, srcLang: 'ru' };

  function outGetEditor() {
    return document.querySelector('[role="textbox"][contenteditable="true"]');
  }

  function outRead(ed) {
    return (ed.innerText || '').replace(/\u200b/g, '').trim();
  }

  async function outSet(ed, text) {
    ed.focus();
    try {
      const sel = window.getSelection();
      const r = document.createRange();
      r.selectNodeContents(ed);
      sel.removeAllRanges();
      sel.addRange(r);
    } catch (e) {}
    await sleep(150);
    try {
      const ev = new InputEvent('beforeinput', { inputType: 'insertText', data: text, bubbles: true, cancelable: true });
      ed.dispatchEvent(ev);
    } catch (e) {}
    await sleep(250);
    if (outRead(ed) !== text.trim()) {
      try { document.execCommand('insertText', false, text); } catch (e) {}
    }
  }

  function outBtn(label, title, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (title) b.title = title;
    b.style.cssText = 'background:#4e5058;color:#fff;border:0;border-radius:4px;padding:4px 8px;cursor:pointer;font-size:12px;line-height:1.2;';
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
    return b;
  }

  function outRemovePanel() {
    const pan = document.getElementById('dt-eval-panel');
    if (pan) pan.remove();
  }

  function outPosition() {
    const bar = document.getElementById('dt-toolbar');
    const ed = outGetEditor();
    if (!bar || !ed) return;
    const r = ed.getBoundingClientRect();
    bar.style.top = Math.max(8, r.top - 38) + 'px';
    bar.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    const pan = document.getElementById('dt-eval-panel');
    if (pan) {
      const br = bar.getBoundingClientRect();
      pan.style.bottom = Math.max(8, window.innerHeight - br.top + 6) + 'px';
      pan.style.right = Math.max(8, window.innerWidth - br.right) + 'px';
    }
  }

  function myMemoryTranslate(text, from, to) {
    return new Promise((resolve, reject) => {
      const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + encodeURIComponent(from + '|' + to);
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        timeout: 15000,
        onload: (res) => {
          try {
            const data = JSON.parse(res.responseText);
            const t = data && data.responseData && data.responseData.translatedText;
            resolve(t ? String(t) : '');
          } catch (e) { reject(e); }
        },
        onerror: () => reject(new Error('net')),
        ontimeout: () => reject(new Error('timeout'))
      });
    });
  }

  function deeplTranslate(text, tl) {
    return new Promise((resolve, reject) => {
      const key = String(GM_getValue('dtDeeplKey', '') || '').trim();
      if (!key) { reject(new Error('ключ не задан: меню Tampermonkey - DeepL API-ключ...')); return; }
      const host = /:fx$/.test(key) ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
      const body = 'auth_key=' + encodeURIComponent(key) + '&text=' + encodeURIComponent(text) + '&target_lang=' + encodeURIComponent(String(tl || 'en').toUpperCase());
      GM_xmlhttpRequest({
        method: 'POST',
        url: host + '/v2/translate',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        data: body,
        timeout: 20000,
        onload: (res) => {
          if (res.status < 200 || res.status >= 300) { reject(new Error('http ' + res.status + ' ' + String(res.responseText || '').slice(0, 120))); return; }
          try {
            const data = JSON.parse(res.responseText || '{}');
            const tr = data && data.translations && data.translations[0] && data.translations[0].text;
            resolve(tr ? String(tr) : '');
          } catch (e) { reject(e); }
        },
        onerror: () => reject(new Error('net')),
        ontimeout: () => reject(new Error('timeout'))
      });
    });
  }

  function yandexTranslate(text, tl) {
    return new Promise((resolve, reject) => {
      const key = String(GM_getValue('dtYandexKey', '') || '').trim();
      if (!key) { reject(new Error('ключ не задан: меню Tampermonkey - Yandex API-ключ...')); return; }
      const body = 'key=' + encodeURIComponent(key) + '&text=' + encodeURIComponent(text) + '&lang=' + encodeURIComponent(String(tl || 'en'));
      GM_xmlhttpRequest({
        method: 'POST',
        url: 'https://translate.yandex.net/api/v1.5/tr.json/translate',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        data: body,
        timeout: 20000,
        onload: (res) => {
          if (res.status < 200 || res.status >= 300) { reject(new Error('http ' + res.status + ' ' + String(res.responseText || '').slice(0, 120))); return; }
          try { const data = JSON.parse(res.responseText || '{}'); const arr = data && data.text; resolve(Array.isArray(arr) && arr[0] ? String(arr[0]) : ''); } catch (e) { reject(e); }
        },
        onerror: () => reject(new Error('net')),
        ontimeout: () => reject(new Error('timeout'))
      });
    });
  }

  function azureTranslate(text, tl) {
    return new Promise((resolve, reject) => {
      const key = String(GM_getValue('dtAzureKey', '') || '').trim();
      const region = String(GM_getValue('dtAzureRegion', '') || '').trim();
      if (!key) { reject(new Error('ключ не задан: меню Tampermonkey - Azure API-ключ...')); return; }
      const headers = { 'Content-Type': 'application/json', 'Ocp-Apim-Subscription-Key': key };
      if (region) headers['Ocp-Apim-Subscription-Region'] = region;
      GM_xmlhttpRequest({
        method: 'POST',
        url: 'https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=' + encodeURIComponent(String(tl || 'en')),
        headers: headers,
        data: JSON.stringify([{ Text: text }]),
        timeout: 20000,
        onload: (res) => {
          if (res.status < 200 || res.status >= 300) { reject(new Error('http ' + res.status + ' ' + String(res.responseText || '').slice(0, 120))); return; }
          try { const data = JSON.parse(res.responseText || '[]'); const tr = data && data[0] && data[0].translations && data[0].translations[0] && data[0].translations[0].text; resolve(tr ? String(tr) : ''); } catch (e) { reject(e); }
        },
        onerror: () => reject(new Error('net')),
        ontimeout: () => reject(new Error('timeout'))
      });
    });
  }

  function aiTranslate(text, tl) {
    return new Promise((resolve, reject) => {
      const dst = tl === 'en' ? 'English' : String(tl || 'English');
      const prompt = 'Translate the following text into ' + dst + '. Reply with the translation only, without quotes or explanations:\n\n' + text;
      const url = 'https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai-fast';
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        timeout: 30000,
        onload: (res) => {
          const t = String(res.responseText || '').trim();
          if (res.status !== 200) { reject(new Error('http ' + res.status + ' ' + t.slice(0, 100))); return; }
          if (/Free limit reached|rate limit/i.test(t)) { reject(new Error('rate limit (1 request / 45s)')); return; }
          if (t.charAt(0) === '{') { try { const j = JSON.parse(t); if (j && j.error) { reject(new Error(String(j.error.message || j.error).slice(0, 120))); return; } } catch (e) {} }
          resolve(t);
        },
        onerror: () => reject(new Error('net')),
        ontimeout: () => reject(new Error('timeout'))
      });
    });
  }

  function outUpdateTranslateBtn() {
    const b = document.getElementById('dt-btn-translate');
    if (!b) return;
    const ed = outGetEditor();
    const cur = ed ? outRead(ed) : '';
    const showOrig = !!(outState.translated && outState.orig && cur === outState.translated);
    b.textContent = showOrig ? OUT_T.original : OUT_T.translate;
  }

  function outShowPanel(src, trans) {
    outRemovePanel();
    const pan = document.createElement('div');
    pan.id = 'dt-eval-panel';
    pan.style.cssText = 'position:fixed;z-index:1001;width:520px;max-width:calc(100vw - 24px);max-height:55vh;overflow:auto;background:#2b2d31;border:1px solid #4e5058;border-radius:8px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.55);font:13px/1.4 "Segoe UI",Arial,sans-serif;color:#dbdee1;';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-weight:600;';
    head.textContent = OUT_T.panelTitle;
    const x = document.createElement('span');
    x.textContent = 'x';
    x.title = OUT_T.close;
    x.style.cssText = 'cursor:pointer;color:#949ba4;padding:0 6px;font-weight:400;';
    x.addEventListener('click', outRemovePanel);
    head.appendChild(x);
    pan.appendChild(head);

    const mkBlock = (labelText, text, bg, border) => {
      const sec = document.createElement('div');
      sec.style.cssText = 'margin-top:8px;padding:6px 8px;border-radius:6px;border-left:3px solid ' + border + ';background:' + bg + ';';
      const l = document.createElement('div');
      l.style.cssText = 'color:#949ba4;font-size:11px;margin-bottom:2px;';
      l.textContent = labelText;
      const v = document.createElement('div');
      v.style.cssText = 'white-space:pre-wrap;color:#dbdee1;';
      v.textContent = text;
      sec.appendChild(l);
      sec.appendChild(v);
      pan.appendChild(sec);
      return v;
    };

    mkBlock(OUT_T.src, src, 'rgba(88,101,242,.16)', '#5865f2');
    const vTrans = mkBlock(OUT_T.trans + ' (' + OUT_TL + ')', trans || '...', 'rgba(35,165,90,.16)', '#23a55a');
    const vBack = mkBlock(OUT_T.back, '...', 'rgba(240,178,50,.14)', '#f0b232');

    const lbl = document.createElement('div');
    lbl.style.cssText = 'color:#949ba4;font-size:11px;margin-top:10px;';
    lbl.textContent = OUT_T.compare;
    pan.appendChild(lbl);
    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;';
    const alts = document.createElement('div');
    pan.appendChild(bar);
    pan.appendChild(alts);

    const addAlt = (name, text) => {
      const row = document.createElement('div');
      row.style.cssText = 'margin-top:6px;padding:6px 8px;border-radius:6px;border-left:3px solid #23a55a;background:rgba(35,165,90,.10);';
      const h = document.createElement('div');
      h.style.cssText = 'color:#949ba4;font-size:11px;display:flex;gap:8px;align-items:center;';
      h.appendChild(document.createTextNode(name + ':'));
      const take = outBtn(OUT_T.take, OUT_T.takeTitle, async () => {
        const ed = outGetEditor();
        if (!ed) return;
        await outSet(ed, text);
        outState.translated = text;
        vTrans.textContent = text;
        outUpdateTranslateBtn();
      });
      take.style.cssText += 'padding:2px 6px;font-size:11px;';
      h.appendChild(take);
      const v = document.createElement('div');
      v.style.cssText = 'white-space:pre-wrap;color:#dbdee1;';
      v.textContent = text;
      row.appendChild(h);
      row.appendChild(v);
      alts.appendChild(row);
    };

    const engFrom = (outState.srcLang && outState.srcLang !== 'auto') ? outState.srcLang : 'ru';
    const engineDefs = {
      google: { label: 'Google', run: async () => trans },
      mymemory: { label: 'MyMemory', run: async () => await myMemoryTranslate(src, engFrom, OUT_TL) },
      ai: { label: 'AI', run: async () => await aiTranslate(src, OUT_TL) },
      deepl: { label: 'DeepL', run: async () => await deeplTranslate(src, OUT_TL) },
      yandex: { label: 'Yandex', run: async () => await yandexTranslate(src, OUT_TL) },
      azure: { label: 'Azure', run: async () => await azureTranslate(src, OUT_TL) }
    };
    const enabledEngines = (Array.isArray(state.cmpEngines) ? state.cmpEngines : []);
    for (const id of Object.keys(engineDefs)) {
      if (enabledEngines.length && enabledEngines.indexOf(id) < 0) continue;
      const def = engineDefs[id];
      bar.appendChild(outBtn(def.label, OUT_T.compare, async () => {
        try {
          const tt = await def.run();
          if (tt) addAlt(def.label, tt);
          else addAlt(def.label, '...');
        } catch (err) {
          addAlt(def.label + ' (error)', String((err && err.message) || err));
        }
      }));
    }

    document.body.appendChild(pan);
    outPosition();

    apiTranslate(trans, outState.srcLang || 'ru').then((r) => {
      vBack.textContent = (r.out || '').trim() || '...';
    }).catch((err) => {
      vBack.textContent = 'error: ' + String((err && err.message) || err);
    });
  }

  async function outEngineTranslate(text, tl) {
    const eng = state.outEngine || 'google';
    if (!eng || eng === 'google') {
      const r = await apiTranslate(text, tl);
      return { src: r.src, out: r.out || '' };
    }
    let out = '';
    if (eng === 'deepl') out = await deeplTranslate(text, tl);
    else if (eng === 'yandex') out = await yandexTranslate(text, tl);
    else if (eng === 'azure') out = await azureTranslate(text, tl);
    else if (eng === 'ai') out = await aiTranslate(text, tl);
    else out = (await apiTranslate(text, tl)).out || '';
    return { src: 'ru', out: out || '' };
  }

  async function outTranslateClick() {
    const ed = outGetEditor();
    if (!ed) return;
    const cur = outRead(ed);
    if (!cur) return;
    if (outState.translated && outState.orig && cur === outState.translated) {
      await outSet(ed, outState.orig);
      outState.translated = null;
      outUpdateTranslateBtn();
      return;
    }
    const src = cur;
    outState.orig = src;
    try {
      const r = await outEngineTranslate(src, OUT_TL);
      const trans = (r.out || '').trim();
      if (!trans) return;
      outState.translated = trans;
      outState.srcLang = r.src || 'ru';
      await outSet(ed, trans);
      outUpdateTranslateBtn();
    } catch (err) {
      console.warn('[discord-translate] outgoing translate error', err);
    }
  }

  async function outEvalClick() {
    const ed = outGetEditor();
    if (!ed) return;
    const cur = outRead(ed);
    if (!cur) return;
    if (outState.translated && cur === outState.translated && outState.orig) {
      outShowPanel(outState.orig, cur);
      return;
    }
    outState.orig = cur;
    try {
      const r = await outEngineTranslate(cur, OUT_TL);
      const trans = (r.out || '').trim();
      if (!trans) return;
      outState.translated = trans;
      outState.srcLang = r.src || 'ru';
      await outSet(ed, trans);
      outUpdateTranslateBtn();
      outShowPanel(cur, trans);
    } catch (err) {
      console.warn('[discord-translate] outgoing eval error', err);
    }
  }

  function outSendClick() {
    const ed = outGetEditor();
    if (!ed) return;
    ed.focus();
    ed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
  }

  function ensureOutgoingUI() {
    const ed = outGetEditor();
    if (!ed) return;
    let bar = document.getElementById('dt-toolbar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'dt-toolbar';
      bar.style.cssText = 'position:fixed;z-index:1000;display:flex;gap:6px;background:#2b2d31;border:1px solid #4e5058;border-radius:8px;padding:4px 6px;box-shadow:0 4px 12px rgba(0,0,0,.45);';
      const bT = outBtn(OUT_T.translate, OUT_T.titleTranslate, outTranslateClick);
      bT.id = 'dt-btn-translate';
      bar.appendChild(bT);
      bar.appendChild(outBtn(OUT_T.evaluate, OUT_T.titleEval, outEvalClick));
      bar.appendChild(outBtn(OUT_T.send, OUT_T.titleSend, outSendClick));
      document.body.appendChild(bar);
    }
    outUpdateTranslateBtn();
    outPosition();
  }

  let timer = 0;
  function kick() {
    if (timer) return;
    timer = setTimeout(() => { timer = 0; scan(); }, 150);
  }

  function clearBoxes() {
    document.querySelectorAll('.ru-translation-box').forEach((n) => n.remove());
  }

  function resetAll() {
    gen++;
    queue = [];
    cache = new Map();
    groupState = new WeakMap();
    embState = new WeakMap();
    clearBoxes();
  }

  function setLang(code) {
    const clean = String(code || '').trim();
    if (!clean) return;
    state.tl = clean;
    GM_setValue('dtLang', clean);
    console.log('[discord-translate] lang =', clean);
    resetAll();
    if (state.enabled) kick();
  }

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Язык перевода…', () => {
      const v = window.prompt('Код языка перевода (ru, en, uk, de, fr, es, ja ...):', state.tl);
      if (v && v.trim()) setLang(v);
    });
    GM_registerMenuCommand('DeepL API-ключ…', () => {
      const v = window.prompt('DeepL API key (бесплатный заканчивается на :fx):', String(GM_getValue('dtDeeplKey', '') || ''));
      if (v !== null) GM_setValue('dtDeeplKey', v.trim());
    });
    GM_registerMenuCommand('Yandex API-ключ…', () => {
      const v = window.prompt('Yandex Translate API key (v1.5):', String(GM_getValue('dtYandexKey', '') || ''));
      if (v !== null) GM_setValue('dtYandexKey', v.trim());
    });
    GM_registerMenuCommand('Azure API-ключ…', () => {
      const v = window.prompt('Azure Translator key:', String(GM_getValue('dtAzureKey', '') || ''));
      if (v !== null) GM_setValue('dtAzureKey', v.trim());
    });
    GM_registerMenuCommand('Azure регион…', () => {
      const v = window.prompt('Azure region (например westeurope):', String(GM_getValue('dtAzureRegion', '') || ''));
      if (v !== null) GM_setValue('dtAzureRegion', v.trim());
    });
    GM_registerMenuCommand('Движок своего текста…', () => {
      const cur = String(GM_getValue('dtOutEngine', 'google') || 'google');
      const v = window.prompt('Движок перевода своего текста: google | deepl | yandex | azure | ai', cur);
      if (v && v.trim()) { GM_setValue('dtOutEngine', v.trim()); state.outEngine = v.trim(); }
    });
    GM_registerMenuCommand('Язык своего текста…', () => {
      const cur = String(GM_getValue('dtOutLang', 'en') || 'en');
      const v = window.prompt('Код языка, на который переводить свой текст (en, de, fr ...):', cur);
      if (v && v.trim()) { GM_setValue('dtOutLang', v.trim()); state.outLang = v.trim(); OUT_TL = v.trim(); }
    });
    GM_registerMenuCommand('Движки сравнения…', () => {
      const v = window.prompt('Движки в панели оценки через запятую: google,mymemory,ai,deepl,yandex,azure', state.cmpEngines.join(','));
      if (v !== null) {
        const arr = v.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        GM_setValue('dtCmpEngines', JSON.stringify(arr));
        state.cmpEngines = arr;
      }
    });
  }

  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      if ((m.addedNodes && m.addedNodes.length) || m.type === 'characterData') { kick(); return; }
    }
  });
  mo.observe(document.documentElement || document, { childList: true, subtree: true, characterData: true });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', kick);
  } else {
    kick();
  }

  // ctrl+alt+t toggles translation on/off
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.altKey && (e.code === 'KeyT' || e.key === 't' || e.key === 'T')) {
      state.enabled = !state.enabled;
      console.log('[discord-translate] enabled =', state.enabled);
      if (state.enabled) kick(); else resetAll();
    }
  }, true);
})();
