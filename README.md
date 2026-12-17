# Discord Translate

Free translator for Discord — both incoming and outgoing. Works in Discord Web (userscript / browser extension) and in the Discord desktop app on Windows (BetterDiscord plugin with a one-click installer). No subscription, no account.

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

One-click installer: **`DiscordTranslate-Setup.exe`** in [Releases](../../releases/latest) (there are also `DiscordTranslate.plugin.js` for manual install and `README.txt`).

1. Double-click `DiscordTranslate-Setup.exe` and press **Установить** (Install).
2. The installer closes Discord, installs [BetterDiscord](https://betterdiscord.app/) automatically if it is missing, copies the translation plugin into BetterDiscord, enables it and starts Discord back.
3. Open any channel: translations appear under messages, and the toolbar above the input has **Перевести / Оценить перевод / Отправить перевод / Настройки**.

Settings live inside Discord: the «Настройки» button in the toolbar, or BetterDiscord → Plugins → DiscordTranslate. Requires Windows and internet on first install (BetterDiscord is downloaded). This is a BetterDiscord client mod — use at your own risk.

## Privacy

Message text is sent to Google Translate (`translate.googleapis.com`) to be translated. If you choose or compare other engines, the text goes to the service you selected (DeepL / Yandex / Azure / MyMemory / pollinations). Nothing else leaves your machine: no analytics, no access to your Discord account. API keys and settings are stored locally. See [docs/privacy.html](docs/privacy.html).

## Sources

- `userscript/discord-translate.user.js` — userscript for Tampermonkey.
- `extension/` — MV3 extension: `node build.mjs` builds `dist/chrome` and `dist/firefox` (no dependencies).

## License

MIT — see [LICENSE](LICENSE).
