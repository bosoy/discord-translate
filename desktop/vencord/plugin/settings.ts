// Discord Translate - Vencord userplugin: settings modal (DOM, no JSX)
export interface DtStore {
    dtEnabled: boolean;
    dtLang: string;
    dtOutLang: string;
    dtOutEngine: string;
    dtCmpEngines: string[];
    dtDeeplKey: string;
    dtYandexKey: string;
    dtAzureKey: string;
    dtAzureRegion: string;
}

export const DEFAULTS: DtStore = {
    dtEnabled: true,
    dtLang: "ru",
    dtOutLang: "en",
    dtOutEngine: "google",
    dtCmpEngines: ["google", "mymemory", "ai", "deepl"],
    dtDeeplKey: "",
    dtYandexKey: "",
    dtAzureKey: "",
    dtAzureRegion: ""
};

export const LANGS: Array<[string, string]> = [
    ["ru", "Русский"], ["en", "English — английский"], ["uk", "Українська — украинский"], ["be", "Беларуская — белорусский"],
    ["kk", "Қазақша — казахский"], ["de", "Deutsch — немецкий"], ["fr", "Français — французский"], ["es", "Español — испанский"],
    ["it", "Italiano — итальянский"], ["pt", "Português — португальский"], ["pl", "Polski — польский"], ["cs", "Čeština — чешский"],
    ["sk", "Slovenčina — словацкий"], ["hu", "Magyar — венгерский"], ["ro", "Română — румынский"], ["bg", "Български — болгарский"],
    ["sr", "Srpski — сербский"], ["hr", "Hrvatski — хорватский"], ["sl", "Slovenščina — словенский"], ["lt", "Lietuvių — литовский"],
    ["lv", "Latviešu — латышский"], ["et", "Eesti — эстонский"], ["nl", "Nederlands — нидерландский"], ["sv", "Svenska — шведский"],
    ["no", "Norsk — норвежский"], ["da", "Dansk — датский"], ["fi", "Suomi — финский"], ["el", "Ελληνικά — греческий"],
    ["tr", "Türkçe — турецкий"], ["he", "עברית — иврит"], ["ar", "العربية — арабский"], ["fa", "فارسی — персидский"],
    ["hi", "हिन्दी — хинди"], ["vi", "Tiếng Việt — вьетнамский"], ["th", "ไทย — тайский"], ["id", "Bahasa Indonesia — индонезийский"],
    ["ms", "Bahasa Melayu — малайский"], ["zh-CN", "中文 — китайский (упрощённый)"], ["ja", "日本語 — японский"], ["ko", "한국어 — корейский"],
    ["ka", "ქართული — грузинский"], ["hy", "Հայերեն — армянский"], ["az", "Azərbaycanca — азербайджанский"], ["uz", "Oʻzbekcha — узбекский"]
];

function el(tag: string, style: string, text?: string): HTMLElement {
    const n = document.createElement(tag);
    if (style) n.style.cssText = style;
    if (text != null) n.textContent = text;
    return n;
}

export function buildSettingsDom(store: DtStore, apply: (obj: Partial<DtStore>) => void): HTMLElement {
    const wrap = el("div", "color:#dbdee1;font:13px/1.45 'Segoe UI',Arial,sans-serif;max-width:620px;");
    const h2 = (t: string) => wrap.appendChild(el("div", "font-size:13px;font-weight:600;color:#b5bac1;margin:14px 0 6px;", t));
    const card = () => { const c = el("div", "background:#2b2d31;border:1px solid #3f4147;border-radius:8px;padding:10px 12px;"); wrap.appendChild(c); return c; };
    const field = (parent: HTMLElement, labelText: string, control: HTMLElement) => {
        const f = el("div", "margin:6px 0;");
        f.appendChild(el("label", "display:block;color:#b5bac1;font-size:12px;margin-bottom:3px;", labelText));
        f.appendChild(control);
        parent.appendChild(f);
    };
    const select = (opts: Array<[string, string]>, value: string): HTMLSelectElement => {
        const s = el("select", "width:100%;box-sizing:border-box;padding:5px 7px;background:#1e1f22;color:#dbdee1;border:1px solid #4e5058;border-radius:4px;font:inherit;") as HTMLSelectElement;
        for (const [v, t] of opts) { const o = document.createElement("option"); o.value = v; o.textContent = t; s.appendChild(o); }
        s.value = value;
        return s;
    };
    const input = (type: string, value: string, placeholder: string): HTMLInputElement => {
        const i = el("input", "width:100%;box-sizing:border-box;padding:5px 7px;background:#1e1f22;color:#dbdee1;border:1px solid #4e5058;border-radius:4px;font:inherit;") as HTMLInputElement;
        i.type = type; i.value = value || ""; i.autocomplete = "off";
        if (placeholder) i.placeholder = placeholder;
        return i;
    };

    wrap.appendChild(el("div", "font-size:16px;font-weight:600;margin:2px 0 4px;", "Discord Translate — Настройки"));

    h2("Входящие сообщения (лента)");
    let c = card();
    const cbEnabled = document.createElement("input");
    cbEnabled.type = "checkbox";
    cbEnabled.checked = store.dtEnabled !== false;
    cbEnabled.addEventListener("change", () => apply({ dtEnabled: cbEnabled.checked }));
    const lEnabled = el("label", "display:flex;align-items:center;gap:6px;cursor:pointer;");
    lEnabled.appendChild(cbEnabled);
    lEnabled.appendChild(document.createTextNode("Включить перевод входящих"));
    c.appendChild(lEnabled);
    const langSel = select(LANGS, store.dtLang || "ru");
    langSel.addEventListener("change", () => apply({ dtLang: langSel.value }));
    field(c, "Язык перевода входящих", langSel);

    h2("Перевод своего текста (кнопка «Перевести»)");
    c = card();
    const outEngineSel = select([
        ["google", "Google (без ключа)"],
        ["deepl", "DeepL (нужен ключ)"],
        ["yandex", "Yandex API (нужен ключ)"],
        ["azure", "Azure Translator (нужен ключ и регион)"],
        ["ai", "AI (pollinations, без ключа)"]
    ], store.dtOutEngine || "google");
    outEngineSel.addEventListener("change", () => apply({ dtOutEngine: outEngineSel.value }));
    field(c, "Движок перевода своего текста", outEngineSel);
    const outLangSel = select(LANGS, store.dtOutLang || "en");
    outLangSel.addEventListener("change", () => apply({ dtOutLang: outLangSel.value }));
    field(c, "На какой язык переводить свой текст", outLangSel);

    h2("Движки для сравнения (панель «Оценка перевода»)");
    c = card();
    const checksWrap = el("div", "display:flex;gap:14px;flex-wrap:wrap;");
    const cmpDefs: Array<[string, string]> = [["google", "Google"], ["mymemory", "MyMemory"], ["ai", "AI (pollinations)"], ["deepl", "DeepL"], ["yandex", "Yandex"], ["azure", "Azure"]];
    const cmpBoxes: HTMLInputElement[] = [];
    for (const [id, label] of cmpDefs) {
        const b = document.createElement("input");
        b.type = "checkbox"; b.value = id;
        b.checked = Array.isArray(store.dtCmpEngines) && store.dtCmpEngines.indexOf(id) >= 0;
        b.addEventListener("change", () => {
            const on: string[] = [];
            for (const x of cmpBoxes) if (x.checked) on.push(x.value);
            apply({ dtCmpEngines: on });
        });
        cmpBoxes.push(b);
        const l = el("label", "display:flex;align-items:center;gap:5px;cursor:pointer;");
        l.appendChild(b); l.appendChild(document.createTextNode(label));
        checksWrap.appendChild(l);
    }
    c.appendChild(checksWrap);

    h2("API-ключи (хранятся только локально)");
    c = card();
    const mkKey = (key: keyof DtStore, type: string, placeholder: string, label: string) => {
        const inp = input(type, String(store[key] || ""), placeholder);
        inp.addEventListener("change", () => { const o: Partial<DtStore> = {}; (o as any)[key] = inp.value.trim(); apply(o); });
        field(c, label, inp);
    };
    mkKey("dtDeeplKey", "password", "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx:fx", "DeepL API key (бесплатный заканчивается на :fx)");
    mkKey("dtYandexKey", "password", "trnsl.1.1....", "Yandex Translate API key (v1.5)");
    mkKey("dtAzureKey", "password", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", "Azure Translator key");
    mkKey("dtAzureRegion", "text", "westeurope", "Azure регион (например westeurope; можно оставить пустым)");

    return wrap;
}

export function openSettingsModal(store: DtStore, apply: (obj: Partial<DtStore>) => void): void {
    const old = document.getElementById("dt-settings-modal");
    if (old) old.remove();
    const overlay = el("div", "position:fixed;inset:0;z-index:3000;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;");
    const panel = el("div", "background:#313338;border:1px solid #4e5058;border-radius:8px;width:600px;max-width:92vw;max-height:86vh;overflow:auto;padding:14px 18px 18px;box-shadow:0 12px 32px rgba(0,0,0,.6);");
    panel.id = "dt-settings-modal";
    const head = el("div", "display:flex;justify-content:flex-end;margin-bottom:2px;");
    const x = el("span", "cursor:pointer;color:#949ba4;font-size:18px;line-height:1;padding:0 4px;", "×");
    x.title = "закрыть";
    x.addEventListener("click", () => overlay.remove());
    head.appendChild(x);
    panel.appendChild(head);
    panel.appendChild(buildSettingsDom(store, apply));
    overlay.appendChild(panel);
    overlay.addEventListener("mousedown", (e) => { if (e.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);
}
