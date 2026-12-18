# Discord Translate

Free translator for Discord — both incoming and outgoing. Works in Discord Web (userscript / browser extension) and in the Discord desktop app on Windows (BetterDiscord or Vencord plugin, each with a one-click installer). No subscription, no account.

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
2. Open [discord-translate.user.js](https://raw.githubusercontent.com/bosoy/discord-translate/main/userscript/discord-translate.user.js) — Tampermonkey shows its install page, click **Install** (or **Update** if already installed).
3. Open `https://discord.com` (or refresh the tab) — translations appear below messages.

Target language: Tampermonkey icon on the Discord tab → **Язык перевода…** → enter a language code (`ru`, `en`, `uk`, `de`, `fr`, `es`, `ja` …). Default is `ru`.
Toggle on/off: `Ctrl+Alt+T`. Other engines/keys: Tampermonkey menu (**DeepL API-ключ…**, **Yandex API-ключ…**, **Azure API-ключ…**, **Движок своего текста…**, **Язык своего текста…**, **Движки сравнения…**).
To update later: open the same link again and click **Update**, then refresh Discord.

### Option 2 — browser extension (Chrome / Yandex / Edge / Firefox)

1. Download `discord-translate-chrome.zip` or `discord-translate-firefox.zip` from [Releases](../../releases/latest) and unpack it into a permanent folder (don't delete it afterwards).
2. Chrome / Yandex / Edge: open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select the unpacked `chrome` folder (the one with `manifest.json`).
   Firefox: open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → select `manifest.json` inside the unpacked `firefox` folder. (Firefox keeps temporary add-ons until browser restart; load again after restart.)
3. Open `https://discord.com` and refresh the tab. Click the extension icon: pick the language (44 languages), the **Enable translation** switch, the **Settings** page (engines, own text engine/language, comparison engines, API keys).

To update: download the new zip, replace the unpacked folder content, then press the **Reload** button on `chrome://extensions` (or load `manifest.json` again in Firefox).

### Option 3 — Discord desktop app (Windows)

Install in one click:

1. Download **`DiscordTranslate-Setup.exe`** from [Releases](../../releases/latest).
2. Double-click it (if Windows SmartScreen appears: **More info → Run anyway**) and press **Установить** (Install).
3. Wait for **«Готово! Discord запущен с переводчиком.»**. The installer: closes Discord, installs [BetterDiscord](https://betterdiscord.app/) automatically if it is missing, copies the translation plugin into BetterDiscord, enables it, and starts Discord back.
4. Open any channel: translations appear under messages; above the message input there is the toolbar **Перевести / Оценить перевод / Отправить перевод / Настройки**.

Settings inside Discord: the **«Настройки»** button in the toolbar (or Discord Settings → BetterDiscord → Plugins → DiscordTranslate → settings icon): incoming language and on/off, own-text engine and language, engines for comparison, DeepL / Yandex / Azure API keys. Changes apply immediately.

Manual install without the exe:

1. Install [BetterDiscord](https://betterdiscord.app/) and start Discord once.
2. Download `DiscordTranslate.plugin.js` from Releases.
3. Discord Settings → BetterDiscord → Plugins → **Install** → choose `DiscordTranslate.plugin.js` → enable the **DiscordTranslate** switch.

Updates and notes:

- To update the plugin: run the new `DiscordTranslate-Setup.exe` again (it closes Discord, replaces the plugin, enables it and starts Discord back).
- If Discord updates itself and the plugin disappears — run `DiscordTranslate-Setup.exe` again: it re-installs BetterDiscord for the new Discord version and re-enables the plugin.
- Requires Windows and internet on first install (BetterDiscord is downloaded). This is a BetterDiscord client mod — use at your own risk.

### Option 4 — Vencord (alternative desktop client mod, Windows)

If you prefer Vencord instead of BetterDiscord: **`VencordTranslate-Setup.exe`** in [Releases](../../releases/latest) — our custom Vencord build with the DiscordTranslate plugin built in.

1. Double-click `VencordTranslate-Setup.exe` and press **Установить** (Install).
2. The installer closes Discord, removes a BetterDiscord injection if present (they conflict), unpacks the bundled Vencord into `%APPDATA%\Vencord\custom`, patches Discord, enables **DiscordTranslate** in Vencord settings and starts Discord.
3. Open any channel: translations appear under messages; settings via the **«Настройки»** toolbar button or Discord Settings → **Vencord** → **Plugins** → **DiscordTranslate**.

Pick **one** client mod — BetterDiscord (Option 3) **or** Vencord (Option 4), do not install both.
Notes: the bundled Vencord is a custom snapshot build (GPL-3.0; our plugin and installer sources are in `desktop/vencord/` of this repository, see `GPL-NOTICE.md`). It does not auto-update — re-run `VencordTranslate-Setup.exe` after Discord/Vencord updates. Client mod — use at your own risk.

## Privacy

Message text is sent to Google Translate (`translate.googleapis.com`) to be translated. If you choose or compare other engines, the text goes to the service you selected (DeepL / Yandex / Azure / MyMemory / pollinations). Nothing else leaves your machine: no analytics, no access to your Discord account. API keys and settings are stored locally. See [docs/privacy.html](docs/privacy.html).

## Sources

- `userscript/discord-translate.user.js` — userscript for Tampermonkey.
- `extension/` — MV3 extension: `node build.mjs` builds `dist/chrome` and `dist/firefox` (no dependencies).

## License

MIT — see [LICENSE](LICENSE).
