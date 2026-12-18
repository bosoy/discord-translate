# Discord Translate — Vencord userplugin (отдельный свой плагин)

Отдельный пользовательский плагин для Vencord (не входит в официальный репозиторий Vencord). Логика перевода та же, что в веб-/userscript-/BetterDiscord-версии.

## Состав

- `index.ts` — плагин (`definePlugin`), `start()`/`stop()`; встраивает `content.js` (лента, тулбар, оценка перевода, тост ошибок); настройки хранит в `localStorage` (`dt-vencord-settings`).
- `native.ts` — NodeJS-часть (main process): все запросы к движкам через `fetch` в Node — CSP/CORS Discord не мешают. Движки: Google (gtx + clients5, автоскан эндпоинтов: при 429/ошибке — пропуск на 10 минут и возврат), MyMemory, AI (pollinations), DeepL, Yandex, Azure (по ключам). Вызывается из renderer через `VencordNative.pluginHelpers.DiscordTranslate.send`.
- `settings.ts` — модалка настроек (чистый DOM, без JSX).
- `embedded.ts` — сгенерированная строка с `content.js` (пересобирается `node ../build.mjs`).

## Установка (нужна сборка Vencord из исходников)

1. Установите Vencord из исходников по офф. инструкции: https://docs.vencord.dev/installing/ (нужны git, Node, pnpm).
2. Скопируйте папку `discordTranslate` в `Vencord/src/userplugins/` (создайте `userplugins`, если её нет): должно быть `Vencord/src/userplugins/discordTranslate/{index.ts,native.ts,settings.ts,embedded.ts}`.
3. В папке Vencord выполните сборку: `pnpm build` (при необходимости `pnpm install`).
4. Полностью перезапустите Discord.
5. Настройки Discord → Vencord → Plugins → включите **DiscordTranslate**. (Он появится в разделе плагинов; шестерёнки Vencord у пользовательского плагина без `settings` нет — настройки открываются кнопкой «Настройки» в панели над полем ввода в канале.)

## Использование

- В канале переводы под сообщениями; над полем ввода панель: **Перевести / Оценить перевод / Отправить перевод / Настройки**.
- Язык входящих, движок своего текста, движки сравнения, API-ключи — в «Настройках».
- В десктопном Vencord все движки работают через native-часть. В веб-версии Vencord (если native недоступен) работает только Google-движок (fallback через `window.fetch`), остальные вернут ошибку.

## Установка в один клик (готовый exe)

`vencord/dist/VencordTranslate-Setup.exe` — установщик для людей: внутри собранный Vencord с плагином и официальный `VencordInstallerCli.exe`.

1. Закрыть Discord (установщик закроет сам), запустить `VencordTranslate-Setup.exe` → «Установить».
2. Установщик: убирает инъекцию BetterDiscord (если была — конфликтует), распаковывает наш Vencord в `%APPDATA%\Vencord\custom` (`dist` + cli), патчит Discord (dev-install: `resources\app.asar` требует `custom\dist\patcher.js`), включает `DiscordTranslate` в `%APPDATA%\Vencord\settings\settings.json`, запускает Discord.
3. В канале — переводы и панель «Перевести / Оценить перевод / Отправить перевод / Настройки».

Обновить переводчик = пересобрать Vencord (`pnpm build` в `vencord-src` после обновления `embedded.ts`), обновить payload-zip и пересобрать exe (`installer/build.mjs`), запустить установщик заново. После крупных обновлений Discord — запустить установщик снова (перепатчит).
Исходники установщика: `vencord/installer/` (`installer.cs`, `build.mjs`).

## Сборка embedded.ts

`node build.mjs` (в папке `vencord`) берёт `../extension/src/content.js` и пишет `discordTranslate/embedded.ts`.
