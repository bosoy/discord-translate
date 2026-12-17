// ==UserScript==
// @name         Discord Web Translate
// @namespace    local.discord.translate
// @version      1.3.3
// @description  Inline translation of Discord Web posts via free Google endpoint; target language via menu
// @match        https://discord.com/*
// @match        https://*.discord.com/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      translate.googleapis.com
// ==/UserScript==

(function () {
  'use strict';

  const CONCURRENCY = 3;
  const RETRY_MS = 1200;

  const state = { enabled: true, tl: String(GM_getValue('dtLang', 'ru') || 'ru') };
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

  function apiTranslate(text, tl) {
    return new Promise((resolve, reject) => {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' +
        encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text);
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        timeout: 15000,
        onload: (res) => {
          if (res.status === 429) { reject(Object.assign(new Error('429'), { code: 429 })); return; }
          if (res.status !== 200) { reject(new Error('http ' + res.status)); return; }
          try {
            const data = JSON.parse(res.responseText);
            const src = (data[2] || '').toString();
            const out = (data[0] || []).map((s) => s[0]).join('');
            resolve({ src, out });
          } catch (e) { reject(e); }
        },
        onerror: () => reject(new Error('net')),
        ontimeout: () => reject(new Error('timeout'))
      });
    });
  }

  function applyGroup(g, sig, r) {
    const st = groupState.get(g[0]);
    if (!st || st.sig !== sig) return;
    if (st.box && st.box.parentElement) st.box.remove();
    st.box = null;
    const srcFlat = g.map(textOf).map(flat).join('\n');
    const outFlat = flat(r.out || '');
    if (!r.out || !outFlat || outFlat === flat(srcFlat)) return;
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
    if (!r.out || !outFlat || outFlat === flat(job.src)) return;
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
      if (state.enabled) kick();
    }
  }, true);
})();
