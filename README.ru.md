# Discord Web Translate

*[English](README.md) · Русский*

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
