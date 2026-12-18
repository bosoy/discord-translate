# Discord Translate — Vencord (desktop, Windows)

Отдельный пользовательский плагин Vencord + установщик в один клик.

- `plugin/` — исходники userplugin: `index.ts`, `native.ts` (движки в NodeJS main process), `settings.ts` (модалка настроек), `embedded.ts` (генерируется из `extension/src/content.js`), `README.md`.
- `build.mjs` — генерирует `plugin/embedded.ts` из `extension/src/content.js`.
- `installer/` — исходники `VencordTranslate-Setup.exe` (WinForms, C# 5, `.NET Framework csc.exe`): `installer.cs`, `build.mjs`.
- `GPL-NOTICE.md`, `LICENSE-GPL-3.0.txt` — лицензия/источники GPL-части (Vencord).

## Как это устроено

`VencordTranslate-Setup.exe` содержит zip: собранный Vencord `dist` (с нашим плагином) + официальный `VencordInstallerCli.exe` (v1.5.3).
При установке: закрывает Discord → если была инъекция BetterDiscord, откатывает её → распаковывает в `%APPDATA%\Vencord\custom` → `VencordInstallerCli --install --branch stable` с `VENCORD_USER_DATA_DIR` и `VENCORD_DEV_INSTALL=1` → включает `DiscordTranslate` в `%APPDATA%\Vencord\settings\settings.json` → запускает Discord.

## Установка (альтернативный ручной путь)

1. Собрать Vencord из исходников по офф. инструкции (https://docs.vencord.dev/installing/).
2. Скопировать `plugin/` в `Vencord/src/userplugins/discordTranslate`.
3. `pnpm install --frozen-lockfile && pnpm build`, затем `pnpm inject` (VencordInstallerCli).
4. Перезапустить Discord → Настройки → Vencord → Plugins → включить **DiscordTranslate**.

Важно: BetterDiscord и Vencord одновременно не ставить — выбрать один из двух.
