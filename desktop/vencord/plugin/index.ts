/*
 * Discord Translate — standalone Vencord userplugin (separate/own plugin, not part of Vencord)
 * Translation logic: same content script as the web/userscript/BD versions.
 * Engines: run in native.ts (NodeJS main process) — CSP/CORS do not apply.
 */
import definePlugin from "@utils/types";
import { CONTENT_SRC } from "./embedded";
import { DEFAULTS, DtStore, openSettingsModal } from "./settings";

const PLUGIN_NAME = "DiscordTranslate";
const STORE_KEY = "dt-vencord-settings";
const ALLOWED_TYPES = ["dt-translate", "dt-mymemory", "dt-ai", "dt-deepl", "dt-yandex", "dt-azure"];

function getNative(): any {
    try {
        const vn: any = (globalThis as any).VencordNative;
        return vn && vn.pluginHelpers ? vn.pluginHelpers[PLUGIN_NAME] : null;
    } catch {
        return null;
    }
}

function loadStore(): DtStore {
    try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw));
    } catch { /* ignore */ }
    return Object.assign({}, DEFAULTS);
}

const gClientBlocked = [0, 0];

// fallback for web Vencord (no native helper): google only, via window.fetch
function googleClientFallback(text: string, tl: string, cb?: (r: any) => void): void {
    const urls = [
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + encodeURIComponent(tl) + "&dt=t&q=" + encodeURIComponent(text),
        "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=" + encodeURIComponent(tl) + "&dt=t&q=" + encodeURIComponent(text)
    ];
    const now = Date.now();
    let order = [0, 1].filter((i) => gClientBlocked[i] <= now);
    if (!order.length) order = [0, 1];
    let idx = 0;
    const next = () => {
        if (idx >= order.length) { if (cb) cb({ error: "429", code: 429 }); return; }
        const i = order[idx++];
        window.fetch(urls[i]).then(async (r) => {
            if (!r.ok) { gClientBlocked[i] = Date.now() + 600000; next(); return; }
            let data: any;
            try { data = await r.json(); } catch { gClientBlocked[i] = Date.now() + 600000; next(); return; }
            let out = "";
            let src = "";
            if (i === 0) {
                out = ((data && data[0]) || []).map((s: any) => s[0]).join("");
                src = String((data && data[2]) || "");
            } else {
                const f = data && data[0];
                out = Array.isArray(f) ? String(f[0] || "") : "";
                src = Array.isArray(f) ? String(f[1] || "") : "";
            }
            if (!out) { gClientBlocked[i] = Date.now() + 600000; next(); return; }
            gClientBlocked[i] = 0;
            if (cb) cb({ src, out });
        }).catch(() => { gClientBlocked[i] = Date.now() + 600000; next(); });
    };
    next();
}

let teardown: (() => void) | null = null;

export default definePlugin({
    name: "DiscordTranslate",
    description: "Free translator: translations under messages, outgoing translation, back-translation review and engine comparison (Google, MyMemory, AI, DeepL, Yandex, Azure). Standalone userplugin.",
    authors: [{ name: "bosoy", id: 0n }],

    start() {
        if (teardown) return;
        const store = loadStore();
        const listeners: Array<(changes: any) => void> = [];
        const dispatch = (changes: any) => {
            for (const fn of listeners) { try { fn(changes); } catch { /* ignore */ } }
        };
        const saveStore = () => {
            try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch { /* ignore */ }
        };
        const storageGet = (defaults: any) => {
            const out: any = {};
            const src = defaults || DEFAULTS;
            for (const k of Object.keys(src)) out[k] = (k in store) ? (store as any)[k] : src[k];
            return out;
        };
        const storageSet = (obj: any) => {
            const changes: any = {};
            for (const k of Object.keys(obj || {})) {
                if (!(k in DEFAULTS)) continue;
                const v = obj[k];
                const def: any = (DEFAULTS as any)[k];
                let val: any;
                if (Array.isArray(def)) { if (!Array.isArray(v)) continue; val = v.map(String); }
                else if (typeof def === "boolean") val = !!v;
                else val = String(v == null ? "" : v).trim();
                if (JSON.stringify((store as any)[k]) !== JSON.stringify(val)) {
                    changes[k] = { oldValue: (store as any)[k], newValue: val };
                    (store as any)[k] = val;
                }
            }
            if (Object.keys(changes).length) saveStore();
            return changes;
        };
        const apply = (obj: any) => {
            const ch = storageSet(obj);
            if (Object.keys(ch).length) dispatch(ch);
        };

        const chromeObj = {
            runtime: {
                lastError: undefined,
                sendMessage: (msg: any, cb?: (r: any) => void) => {
                    const m = msg || {};
                    if (m.type === "dt-open-settings") {
                        openSettingsModal(store, apply);
                        if (cb) cb({});
                        return;
                    }
                    if (typeof m.text !== "string" || ALLOWED_TYPES.indexOf(m.type) < 0) {
                        if (cb) cb({ error: "unsupported" });
                        return;
                    }
                    const native = getNative();
                    if (native && typeof native.send === "function") {
                        native.send(m, Object.assign({}, store))
                            .then((r: any) => { if (cb) cb(r || { error: "no-response" }); })
                            .catch((e: any) => { if (cb) cb({ error: String((e && e.message) || e) }); });
                        return;
                    }
                    if (m.type === "dt-translate") {
                        googleClientFallback(m.text, m.tl || store.dtLang, cb);
                        return;
                    }
                    if (cb) cb({ error: "native part unavailable (desktop Vencord is required for this engine)" });
                }
            },
            storage: {
                local: {
                    get: (defaults: any, cb: (r: any) => void) => cb(storageGet(defaults)),
                    set: (obj: any, cb?: () => void) => { apply(obj || {}); if (cb) cb(); }
                },
                onChanged: { addListener: (fn: (c: any) => void) => { listeners.push(fn); } }
            }
        };

        let prevSettingsUrl: any = null;
        try {
            prevSettingsUrl = (window as any).__dtSettingsUrl;
            (window as any).__dtSettingsUrl = "vencord";
        } catch { /* ignore */ }
        try {
            new Function("chrome", CONTENT_SRC)(chromeObj);
        } catch (e) {
            console.error("[DiscordTranslate] content load failed", e);
            try { (window as any).__dtSettingsUrl = prevSettingsUrl; } catch { /* ignore */ }
            return;
        }
        teardown = () => {
            try { if (typeof (window as any).__dtTeardown === "function") (window as any).__dtTeardown(); } catch { /* ignore */ }
            try { delete (window as any).__dtTeardown; } catch { /* ignore */ }
            try { (window as any).__dtSettingsUrl = prevSettingsUrl; } catch { /* ignore */ }
            const m = document.getElementById("dt-settings-modal");
            if (m && m.parentElement) m.parentElement.remove();
            const tb = document.getElementById("dt-toolbar");
            if (tb) tb.remove();
        };
    },

    stop() {
        if (teardown) {
            try { teardown(); } catch { /* ignore */ }
            teardown = null;
        }
    }
});
