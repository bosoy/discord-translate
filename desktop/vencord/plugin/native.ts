// Discord Translate - Vencord userplugin: native (NodeJS main process) part.
// Runs translation requests in Node so Discord's CSP/CORS do not apply.
import { IpcMainInvokeEvent } from "electron";

type Msg = { type?: string; text?: string; tl?: string; to?: string; from?: string };
type Settings = { dtDeeplKey?: string; dtYandexKey?: string; dtAzureKey?: string; dtAzureRegion?: string };
type Res = { src?: string; out?: string; text?: string; error?: string; code?: number };

const ALLOWED = new Set(["dt-translate", "dt-mymemory", "dt-ai", "dt-deepl", "dt-yandex", "dt-azure"]);
const LANG_RE = /^[a-zA-Z-]{2,10}$/;

function tfetch(url: string, opts?: any, ms = 15000): Promise<Response> {
    const signal = (AbortSignal as any).timeout ? (AbortSignal as any).timeout(ms) : undefined;
    return fetch(url, Object.assign({}, opts || {}, signal ? { signal } : {}));
}

// google endpoints with health tracking: failed endpoint is skipped for 10 minutes, then probed again
const G_BLOCK_MS = 10 * 60 * 1000;
const gBlocked: number[] = [0, 0];

function gUrl(idx: number, text: string, tl: string): string {
    const q = encodeURIComponent(text);
    const t = encodeURIComponent(tl);
    if (idx === 0) return "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + t + "&dt=t&q=" + q;
    return "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=" + t + "&dt=t&q=" + q;
}

function gParse(idx: number, data: any): { src: string; out: string } | null {
    try {
        if (idx === 0) {
            const segs = data[0];
            if (!Array.isArray(segs)) return null;
            const out = segs.map((s: any) => (Array.isArray(s) ? String(s[0] || "") : "")).join("");
            return out ? { src: String(data[2] || ""), out } : null;
        }
        const first = data[0];
        if (!Array.isArray(first)) return null;
        const out = String(first[0] || "");
        return out ? { src: String(first[1] || ""), out } : null;
    } catch {
        return null;
    }
}

async function googleTranslate(text: string, tl: string): Promise<Res> {
    const now = Date.now();
    const order = [0, 1];
    let tryOrder = order.filter((i) => gBlocked[i] <= now);
    if (!tryOrder.length) tryOrder = order;
    let lastStatus = 0;
    let lastErr = "no-endpoint";
    for (const i of tryOrder) {
        try {
            const r = await tfetch(gUrl(i, text, tl));
            if (!r.ok) {
                gBlocked[i] = now + G_BLOCK_MS;
                lastStatus = r.status;
                lastErr = r.status === 429 ? "429" : "http " + r.status;
                continue;
            }
            const data = await r.json();
            const parsed = gParse(i, data);
            if (!parsed) { gBlocked[i] = now + G_BLOCK_MS; lastErr = "empty"; continue; }
            gBlocked[i] = 0;
            return parsed;
        } catch (e: any) {
            gBlocked[i] = now + G_BLOCK_MS;
            lastErr = String((e && e.message) || e);
        }
    }
    const resp: Res = { error: lastErr };
    if (lastStatus === 429) resp.code = 429;
    return resp;
}

async function myMemory(text: string, from: string, to: string): Promise<Res> {
    const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) + "&langpair=" + encodeURIComponent(from + "|" + to);
    const r = await tfetch(url);
    if (!r.ok) return { error: "http " + r.status };
    const data: any = await r.json();
    const t = data && data.responseData && data.responseData.translatedText;
    return { text: t ? String(t) : "" };
}

async function aiTranslate(text: string, to: string): Promise<Res> {
    const dst = to === "en" ? "English" : String(to || "English");
    const prompt = "Translate the following text into " + dst + ". Reply with the translation only, without quotes or explanations:\n\n" + text;
    const r = await tfetch("https://text.pollinations.ai/" + encodeURIComponent(prompt) + "?model=openai-fast", null, 30000);
    const t = (await r.text()).trim();
    if (r.status !== 200) return { error: "http " + r.status + " " + t.slice(0, 100) };
    if (/Free limit reached|rate limit/i.test(t)) return { error: "rate limit (1 request / 45s)" };
    if (t.charAt(0) === "{") {
        try {
            const j = JSON.parse(t);
            if (j && j.error) return { error: String(j.error.message || j.error).slice(0, 120) };
        } catch { /* ignore */ }
    }
    return { text: t };
}

async function deeplTranslate(text: string, to: string, key: string): Promise<Res> {
    if (!key) return { error: "no-key" };
    const host = /:fx$/.test(key) ? "https://api-free.deepl.com" : "https://api.deepl.com";
    const body = "auth_key=" + encodeURIComponent(key) + "&text=" + encodeURIComponent(text) + "&target_lang=" + encodeURIComponent(String(to || "en").toUpperCase());
    const r = await tfetch(host + "/v2/translate", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body }, 20000);
    if (!r.ok) { const t = await r.text(); return { error: "http " + r.status + " " + t.slice(0, 120) }; }
    const data: any = await r.json();
    const tr = data && data.translations && data.translations[0] && data.translations[0].text;
    return { text: tr ? String(tr) : "" };
}

async function yandexTranslate(text: string, to: string, key: string): Promise<Res> {
    if (!key) return { error: "no-key" };
    const body = "key=" + encodeURIComponent(key) + "&text=" + encodeURIComponent(text) + "&lang=" + encodeURIComponent(String(to || "en"));
    const r = await tfetch("https://translate.yandex.net/api/v1.5/tr.json/translate", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body }, 20000);
    if (!r.ok) { const t = await r.text(); return { error: "http " + r.status + " " + t.slice(0, 120) }; }
    const data: any = await r.json();
    const arr = data && data.text;
    return { text: Array.isArray(arr) && arr[0] ? String(arr[0]) : "" };
}

async function azureTranslate(text: string, to: string, key: string, region: string): Promise<Res> {
    if (!key) return { error: "no-key" };
    const headers: Record<string, string> = { "Content-Type": "application/json", "Ocp-Apim-Subscription-Key": key };
    if (region) headers["Ocp-Apim-Subscription-Region"] = region;
    const r = await tfetch("https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=" + encodeURIComponent(String(to || "en")), { method: "POST", headers, body: JSON.stringify([{ Text: text }]) }, 20000);
    if (!r.ok) { const t = await r.text(); return { error: "http " + r.status + " " + t.slice(0, 120) }; }
    const data: any = await r.json();
    const tr = data && data[0] && data[0].translations && data[0].translations[0] && data[0].translations[0].text;
    return { text: tr ? String(tr) : "" };
}

export async function send(_event: IpcMainInvokeEvent, msg: Msg, settings: Settings): Promise<Res> {
    if (!msg || typeof msg.text !== "string" || !msg.type || !ALLOWED.has(msg.type)) return { error: "unsupported" };
    const text = String(msg.text).slice(0, 4000);
    const tlRaw = String(msg.tl || "ru");
    const tl = LANG_RE.test(tlRaw) ? tlRaw : "ru";
    const toRaw = String(msg.to || "en");
    const to = LANG_RE.test(toRaw) ? toRaw : "en";
    const fromRaw = String(msg.from || "ru");
    const from = LANG_RE.test(fromRaw) ? fromRaw : "ru";
    const s: Settings = settings && typeof settings === "object" ? settings : {};
    try {
        switch (msg.type) {
            case "dt-translate": return await googleTranslate(text, tl);
            case "dt-mymemory": return await myMemory(text, from, to);
            case "dt-ai": return await aiTranslate(text, to);
            case "dt-deepl": return await deeplTranslate(text, to, String(s.dtDeeplKey || "").trim().slice(0, 200));
            case "dt-yandex": return await yandexTranslate(text, to, String(s.dtYandexKey || "").trim().slice(0, 200));
            case "dt-azure": return await azureTranslate(text, to, String(s.dtAzureKey || "").trim().slice(0, 200), String(s.dtAzureRegion || "").trim().slice(0, 64));
        }
    } catch (e: any) {
        return { error: String((e && e.message) || e) };
    }
    return { error: "unsupported" };
}
