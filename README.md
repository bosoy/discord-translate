# Discord Web Translate

Free message translator for Discord Web: the translation is shown right below the original message in the feed. No subscription, no account.

It understands Discord message groups (several consecutive messages under one header are translated as a single block), keeps paragraphs and `code`, makes links clickable, and leaves messages already in the target language untouched.

*[Русский](README.ru.md) · English*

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

In the extension, the target language is picked from the toolbar icon menu (44 languages), and there is an "Enable translation" switch.

## Privacy

Message text is sent to Google Translate (`translate.googleapis.com`). Nothing else leaves your machine: no analytics, no access to your Discord account, no network requests other than the translator. See [docs/privacy.html](docs/privacy.html).

## Sources

- `userscript/discord-translate.user.js` — userscript for Tampermonkey.
- `extension/` — MV3 extension: `node build.mjs` builds `dist/chrome` and `dist/firefox` (no dependencies).

## License

MIT — see [LICENSE](LICENSE).
