// Discord Web Translate - desktop app bridge.
// attaches to the Discord Electron app over Chrome DevTools Protocol (the app
// must be started with --remote-debugging-port=9222), injects extension/src/content.js
// with a chrome.* shim, runs translation requests in Node (no page CSP) and serves settings.
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const CDP_PORT = Number(process.env.DT_CDP_PORT || 9222);
const SETTINGS_PORT = Number(process.env.DT_SETTINGS_PORT || 17890);
const SETTINGS_URL = 'http://127.0.0.1:' + SETTINGS_PORT + '/';
const APP_DIR = __dirname;
const EXT_SRC = path.join(APP_DIR, '..', 'extension', 'src');
const DATA_DIR = path.join(process.env.APPDATA || APP_DIR, 'DiscordTranslate');
const DATA_FILE = path.join(DATA_DIR, 'settings.json');

const DEFAULTS = {
  dtEnabled: true,
  dtLang: 'ru',
  dtOutLang: 'en',
  dtOutEngine: 'google',
  dtCmpEngines: ['google', 'mymemory', 'ai', 'deepl'],
  dtDeeplKey: '',
  dtYandexKey: '',
  dtAzureKey: '',
  dtAzureRegion: ''
};
const KNOWN_KEYS = Object.keys(DEFAULTS);
const ALLOWED_TYPES = ['dt-translate', 'dt-mymemory', 'dt-ai', 'dt-deepl', 'dt-yandex', 'dt-azure'];

// ---- storage ----
let store = JSON.parse(JSON.stringify(DEFAULTS));
try {
  if (fs.existsSync(DATA_FILE)) Object.assign(store, JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
} catch (e) {
  console.warn('[dt] settings load failed:', e.message);
}

function saveStore() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
  } catch (e) {
    console.warn('[dt] settings save failed:', e.message);
  }
}

function storageGet(defaults) {
  const out = {};
  const src = defaults || DEFAULTS;
  for (const k of Object.keys(src)) out[k] = (k in store) ? store[k] : src[k];
  return out;
}

function storageSet(obj) {
  const changes = {};
  for (const k of Object.keys(obj || {})) {
    if (KNOWN_KEYS.indexOf(k) < 0) continue;
    if (JSON.stringify(store[k]) !== JSON.stringify(obj[k])) {
      changes[k] = { oldValue: store[k], newValue: obj[k] };
      store[k] = obj[k];
    }
  }
  if (Object.keys(changes).length) saveStore();
  return changes;
}

// ---- extension background.js runs in Node with a tiny chrome stub ----
let bgHandler = null;
try {
  const bgCode = fs.readFileSync(path.join(EXT_SRC, 'background.js'), 'utf8');
  const bgChrome = {
    runtime: { onMessage: { addListener(fn) { bgHandler = fn; } } },
    storage: { local: { get(defaults, cb) { cb(storageGet(defaults)); } } }
  };
  new Function('chrome', bgCode)(bgChrome);
} catch (e) {
  console.error('[dt] cannot load background.js:', e.message);
  process.exit(1);
}

// ---- injected page script: shim + content.js ----
const SHIM_SRC = fs.readFileSync(path.join(APP_DIR, 'shim.js'), 'utf8').replace('__DT_SETTINGS_URL__', SETTINGS_URL);
const CONTENT_SRC = fs.readFileSync(path.join(EXT_SRC, 'content.js'), 'utf8');
const INJECT_EXPR = '(function(){ if (window.__dtAppInjected) return; window.__dtAppInjected = 1;\n' +
  SHIM_SRC + '\n' + CONTENT_SRC + '\n})();';

// ---- CDP sessions ----
const sessions = new Map();

class PageSession {
  constructor(target) {
    this.target = target;
    this.ws = null;
    this.seq = 0;
    this.pending = new Map();
    this.closed = false;
    this.injecting = false;
    this.injectedOnce = false;
    this.resumed = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.target.webSocketDebuggerUrl);
      this.ws = ws;
      let opened = false;
      ws.addEventListener('open', () => {
        opened = true;
        // re-add the binding on this CDP session: a page that was already
        // injected by a previous bridge must talk to the new session
        this.send('Runtime.enable')
          .then(() => this.send('Runtime.addBinding', { name: '__dtBridge' }))
          .catch(() => {})
          .then(() => resolve());
      });
      ws.addEventListener('error', () => { if (!opened) reject(new Error('ws error')); });
      ws.addEventListener('close', () => { this.closed = true; this.failPending('connection closed'); });
      ws.addEventListener('message', (ev) => this.onMessage(ev.data));
    });
  }

  failPending(reason) {
    for (const p of this.pending.values()) p.reject(new Error(reason));
    this.pending.clear();
  }

  send(method, params) {
    return new Promise((resolve, reject) => {
      if (this.closed || !this.ws || this.ws.readyState !== 1) { reject(new Error('not connected')); return; }
      const id = ++this.seq;
      this.pending.set(id, { resolve, reject });
      try {
        this.ws.send(JSON.stringify({ id, method, params: params || {} }));
      } catch (e) {
        this.pending.delete(id);
        reject(e);
      }
    });
  }

  onMessage(raw) {
    let m;
    try { m = JSON.parse(typeof raw === 'string' ? raw : Buffer.from(raw).toString('utf8')); } catch (e) { return; }
    if (m.id && this.pending.has(m.id)) {
      const p = this.pending.get(m.id);
      this.pending.delete(m.id);
      if (m.error) p.reject(new Error(m.error.message || 'cdp error')); else p.resolve(m.result);
      return;
    }
    if (m.method === 'Runtime.bindingCalled' && m.params && m.params.name === '__dtBridge') {
      this.onBinding(m.params.payload);
    }
  }

  onBinding(payload) {
    let req;
    try { req = JSON.parse(String(payload)); } catch (e) { return; }
    if (!req || req.id === undefined) return;
    const id = String(req.id);
    const reply = (resp) => {
      const json = JSON.stringify(resp === undefined ? null : resp);
      const expr = 'window.__dtReply && window.__dtReply(' + JSON.stringify(id) + ',' + JSON.stringify(json) + ')';
      this.send('Runtime.evaluate', { expression: expr }).catch(() => {});
    };
    const msg = req.msg || {};

    if (req.cmd === 'storage.get') { reply({ items: storageGet(msg.defaults) }); return; }
    if (req.cmd === 'storage.set') {
      const changes = storageSet(msg.items);
      reply({});
      if (Object.keys(changes).length) broadcastChanges(changes);
      return;
    }
    if (req.cmd === 'message') {
      if (msg.type === 'dt-open-settings') { openSettings(); reply({}); return; }
      if (ALLOWED_TYPES.indexOf(msg.type) < 0 || typeof msg.text !== 'string') { reply({ error: 'unsupported' }); return; }
      let done = false;
      const timer = setTimeout(() => { sendResponse({ error: 'timeout' }); }, 30000);
      timer.unref();
      const sendResponse = (resp) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reply(resp);
      };
      try { bgHandler(msg, {}, sendResponse); } catch (e) { sendResponse({ error: String((e && e.message) || e) }); }
      return;
    }
    reply({ error: 'unknown cmd' });
  }

  async inject() {
    if (this.injecting || this.closed) return;
    this.injecting = true;
    try {
      await this.send('Runtime.addBinding', { name: '__dtBridge' }).catch(() => {});
      const r = await this.send('Runtime.evaluate', { expression: INJECT_EXPR, returnByValue: false });
      if (r && r.exceptionDetails) {
        const d = r.exceptionDetails;
        console.warn('[dt] inject failed:', (d.exception && d.exception.description) || d.text);
      } else if (!this.injectedOnce) {
        this.injectedOnce = true;
        console.log('[dt] injected into', (this.target && this.target.url) || this.target.id);
      }
    } catch (e) {
      // page is navigating; retry on next tick
    } finally {
      this.injecting = false;
    }
  }

  async tick() {
    if (this.closed || this.injecting) return;
    try {
      const r = await this.send('Runtime.evaluate', { expression: 'window.__dtAppInjected === 1', returnByValue: true });
      const val = r && r.result ? r.result.value : undefined;
      if (val !== true) { await this.inject(); return; }
      if (!this.resumed) {
        this.resumed = true;
        this.injectedOnce = true;
        console.log('[dt] active in', (this.target && this.target.url) || this.target.id);
        // content script from a previous bridge may have stuck requests: reset and re-translate
        const tl = JSON.stringify(store.dtLang || 'ru');
        const expr = 'window.__dtDispatchChanged && window.__dtDispatchChanged({ dtLang: { newValue: ' + tl + ' } })';
        await this.send('Runtime.evaluate', { expression: expr }).catch(() => {});
      }
    } catch (e) {}
  }
}

function broadcastChanges(changes) {
  const expr = 'window.__dtDispatchChanged && window.__dtDispatchChanged(' + JSON.stringify(changes) + ')';
  for (const s of sessions.values()) s.send('Runtime.evaluate', { expression: expr }).catch(() => {});
}

function openSettings() {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', SETTINGS_URL], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else {
      spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [SETTINGS_URL], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch (e) {
    console.warn('[dt] cannot open settings:', e.message);
  }
}

async function listTargets() {
  const r = await fetch('http://127.0.0.1:' + CDP_PORT + '/json/list');
  if (!r.ok) throw new Error('http ' + r.status);
  return await r.json();
}

function isDiscordPage(t) {
  return !!(t && t.type === 'page' && /^https:\/\/([^/]+\.)?discord\.com\//i.test(t.url || '') && t.webSocketDebuggerUrl);
}

let ticking = false;
let warnedPort = false;

async function tickAll() {
  if (ticking) return;
  ticking = true;
  try {
    let targets;
    try {
      targets = await listTargets();
      if (warnedPort) { warnedPort = false; console.log('[dt] Discord debug port is back'); }
    } catch (e) {
      if (!warnedPort) {
        warnedPort = true;
        console.log('[dt] waiting for Discord on 127.0.0.1:' + CDP_PORT + ' (start Discord via start.cmd)');
      }
      return;
    }
    const alive = new Set();
    for (const t of targets) {
      if (!isDiscordPage(t)) continue;
      alive.add(t.id);
      let s = sessions.get(t.id);
      if (!s) {
        s = new PageSession(t);
        try {
          await s.connect();
          sessions.set(t.id, s);
          console.log('[dt] attached to', t.url);
        } catch (e) {
          continue;
        }
      } else {
        s.target = t;
      }
      await s.tick();
    }
    for (const [id, s] of sessions) {
      if (s.closed || !alive.has(id)) {
        if (!s.closed) { try { s.ws && s.ws.close(); } catch (e) {} }
        sessions.delete(id);
        if (s.injectedOnce) console.log('[dt] detached from', id);
      }
    }
  } finally {
    ticking = false;
  }
}

function startSettingsServer() {
  const pageFile = path.join(APP_DIR, 'settings.html');
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'GET' && (u.pathname === '/' || u.pathname === '/settings.html')) {
      fs.readFile(pageFile, (err, buf) => {
        if (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('settings.html not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(buf);
      });
      return;
    }
    if (req.method === 'GET' && u.pathname === '/api/get') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(storageGet(DEFAULTS)));
      return;
    }
    if (req.method === 'POST' && u.pathname === '/api/set') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 65536) req.destroy(); });
      req.on('end', () => {
        let obj;
        try { obj = JSON.parse(body || '{}'); } catch (e) {
          res.writeHead(400, { 'Content-Type': 'text/plain' });
          res.end('bad json');
          return;
        }
        const clean = {};
        for (const k of Object.keys(obj || {})) {
          if (KNOWN_KEYS.indexOf(k) < 0) continue;
          const v = obj[k];
          const def = DEFAULTS[k];
          if (Array.isArray(def)) { if (Array.isArray(v)) clean[k] = v.map(String); }
          else if (typeof def === 'boolean') clean[k] = !!v;
          else clean[k] = String(v == null ? '' : v).trim();
        }
        const changes = storageSet(clean);
        if (Object.keys(changes).length) broadcastChanges(changes);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, settings: storageGet(DEFAULTS) }));
      });
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found');
  });
  server.on('error', (e) => {
    console.error('[dt] settings server error:', e.message);
  });
  server.listen(SETTINGS_PORT, '127.0.0.1', () => {
    console.log('[dt] settings page:', SETTINGS_URL);
  });
}

console.log('[dt] Discord Web Translate - desktop bridge');
startSettingsServer();
tickAll();
setInterval(tickAll, 1200);
