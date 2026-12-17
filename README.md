# Discord Web Translate

Free translator for Discord Web — both incoming and outgoing. No subscription, no account.

*[Русский](README.ru.md) · English*

See [CHANGELOG.md](CHANGELOG.md) for the full version history.

![Discord Web feed with translations](docs/screenshots/01-discord-feed.png)

## Features

### Incoming messages (the feed)

- Translation is shown right below each message.
- Consecutive messages from one author (a Discord "post") are translated as a single block.
- Paragraphs are preserved, `code` stays `code`, links stay clickable.
- Bot embeds / wiki cards are translated too (title, description, fields).
- Edited messages work correctly: the "(edited)" marker and edit date are stripped, edited text is re-translated.
- Messages already in the target language are left untouched — including when Google misdetects Russian as a related Slavic language.
- 44 target languages (extension popup; userscript menu), Russian by default.

### Your own outgoing messages

A small toolbar appears above the Discord message input:

- **Translate** — translates the text you typed (auto-detect → your outgoing language, English by default) and replaces the input with the translation. The button then turns into **Original** — click it to get your source text back for editing.
- **Evaluate translation** — opens the review panel: source, translation and back-translation (meaning check, color-coded blocks: blue — source, green — translation, amber — back-translation). There you can also compare alternative translations from other engines and put the best one into the input with **Use this**.
- **Send translation** — sends the message (Enter).

Comparison engines: **Google**, **MyMemory**, **AI (pollinations)** — no key needed; **DeepL**, **Yandex API**, **Azure Translator** — with your own API key (see Settings). Choose which engines appear in the comparison.

### Settings

- **Extension (Chrome / Edge / Firefox)**: toolbar icon → **Настройки (Settings)** page — incoming language, outgoing engine and language, which engines to show in the comparison, API keys (DeepL, Yandex, Azure key + region).
- **Userscript (Tampermonkey)**: menu commands — «Язык перевода…», «Движок своего текста…», «Язык своего текста…», «Движки сравнения…», «DeepL API-ключ…», «Yandex API-ключ…», «Azure API-ключ…», «Azure регион…».

Keys and settings are stored locally only (chrome.storage.local / Tampermonkey values).

## Installation

### Option 1 — Tampermonkey userscript (Chrome / Edge / Opera / Yandex Browser / Firefox)

1. Install [Tampermonkey](https://www.tampermonkey.net/) from your browser's extension store.
2. Open [discord-translate.user.js](https://raw.githubusercontent.com/bosoy/discord-translate/main/userscript/discord-translate.user.js) — Tampermonkey will show its install page, click **Install**.
3. Open Discord Web (`discord.com`) — translations appear below messages.

Target language: Tampermonkey icon on the Discord tab → **Язык перевода…** (Translation language…) → enter a language code (`ru`, `en`, `uk`, `de`, `fr`, `es`, `ja` …). Default is `ru`.
Toggle on/off: `Ctrl+Alt+T`.

### Option 2 — browser extension

Prebuilt zips are in [Releases](../../releases/latest).

- Chrome / Yandex / Edge (not in stores yet): `chrome://extensions` → Developer mode → Load unpacked → the folder from the zip.
- Firefox: `about:debugging` → Load Temporary Add-on → `manifest.json`.

In the extension, the target language is picked from the toolbar icon menu (44 languages), and there is an "Enable translation" switch and a **Settings** page.

### Option 3 — Discord desktop app (Windows)

The Discord desktop app is Electron on the same Discord Web UI, so the same translator is injected into it.

1. Install [Node.js](https://nodejs.org/) (LTS) if you don't have it.
2. Download `discord-translate-app.zip` from [Releases](../../releases/latest) (or the repository Code → Download ZIP) and unpack — the `app/` and `extension/src/` folders are used together.
3. Close Discord and run `app\start.cmd`. It relaunches Discord with a local DevTools port (`127.0.0.1:9222`) and starts the bridge (`app\bridge.js`), which injects the translator into the app (re-injecting after reloads/updates of the page).
4. Keep the console window open while Discord runs. Translations appear under messages; the toolbar above the input has **Перевести / Оценить перевод / Отправить перевод / Настройки** — the last one opens the settings page in your browser (`http://127.0.0.1:17890/`).
5. Settings match the extension: incoming language, outgoing engine and language, comparison engines, API keys. Changes apply live without restarting Discord; stored in `%APPDATA%\DiscordTranslate\settings.json`.

Notes: the bridge does not modify Discord files — it talks to the app over the Chrome DevTools Protocol and performs translation requests in Node (the page CSP does not apply). If Discord restarts or updates on its own, launch it again via `app\start.cmd`. For autostart, put a shortcut to `app\start.cmd` into `shell:startup`.

## Privacy

Message text is sent to Google Translate (`translate.googleapis.com`) to be translated. If you choose or compare other engines, the text goes to the service you selected (DeepL / Yandex / Azure / MyMemory / pollinations). Nothing else leaves your machine: no analytics, no access to your Discord account. API keys and settings are stored locally. See [docs/privacy.html](docs/privacy.html).

## Sources

- `userscript/discord-translate.user.js` — userscript for Tampermonkey.
- `extension/` — MV3 extension: `node build.mjs` builds `dist/chrome` and `dist/firefox` (no dependencies).
- `app/` — Discord desktop app bridge: `start.cmd` (PowerShell launcher) + `bridge.js` (Node: CDP injection of `extension/src/content.js`, translation requests, settings page `settings.html`).

## License

MIT — see [LICENSE](LICENSE).
