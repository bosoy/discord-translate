# Discord Web Translate

Free message translator for Discord Web: the translation is shown right below the original message in the feed. No subscription, no account.

It understands Discord message groups (several consecutive messages under one header are translated as a single block), keeps paragraphs and `code`, makes links clickable, and leaves messages already in the target language untouched.

*[Русский](README.ru.md) · English*

See [CHANGELOG.md](CHANGELOG.md) for the full version history.

![Discord Web feed with translations](docs/screenshots/01-discord-feed.png)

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

---

## Discord Web Translate

Бесплатный переводчик сообщений для веб-версии Discord: перевод вставляется прямо в ленте под оригиналом, без подписки и без привязки к аккаунту.

Понимает группы сообщений Discord (пост из нескольких строк под одной шапкой переводится одним блоком), сохраняет абзацы и `код`, делает ссылки кликабельными, не трогает сообщения на целевом языке.

## Установка

### Вариант 1 — скрипт для Tampermonkey (Chrome / Edge / Opera / Яндекс Браузер / Firefox)

1. Поставьте [Tampermonkey](https://www.tampermonkey.net/) из магазина своего браузера.
2. Откройте [discord-translate.user.js](https://raw.githubusercontent.com/bosoy/discord-translate/main/userscript/discord-translate.user.js) — Tampermonkey откроет страницу установки, нажмите **Установить**.
3. Откройте Discord Web (`discord.com`) — переводы появятся под сообщениями.

Язык перевода: иконка Tampermonkey на вкладке Discord → **Язык перевода…** → код языка (`ru`, `en`, `uk`, `de`, `fr`, `es`, `ja` …). По умолчанию `ru`.
Вкл/выкл: `Ctrl+Alt+T`.

### Вариант 2 — расширение

Готовые zip — в [Releases](../../releases/latest).

- Chrome / Яндекс / Edge (пока не в магазинах): `chrome://extensions` → Режим разработчика → Загрузить распакованное → папка из zip.
- Firefox: `about:debugging` → Загрузить временное дополнение → `manifest.json`.

В расширении язык выбирается в меню значка (44 языка) и работает переключатель «Включить перевод».

## Приватность

Текст сообщений отправляется в Google Переводчик (`translate.googleapis.com`). Больше никаких данных никуда не уходит: нет аналитики, нет доступа к аккаунту, нет сетевых запросов кроме переводчика. Подробнее — [docs/privacy.html](docs/privacy.html).

## Исходники

- `userscript/discord-translate.user.js` — userscript для Tampermonkey.
- `extension/` — расширение MV3: `node build.mjs` собирает `dist/chrome` и `dist/firefox` (зависимостей нет).

## Лицензия

MIT — см. [LICENSE](LICENSE).
