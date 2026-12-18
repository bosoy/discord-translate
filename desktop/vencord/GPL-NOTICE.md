# GPL / third-party notice — Vencord build for Discord Translate

`VencordTranslate-Setup.exe` bundles a custom build of **Vencord** with our standalone userplugin `DiscordTranslate`:

- **Vencord** — https://github.com/Vendicated/Vencord — license GPL-3.0-or-later (see `LICENSE-GPL-3.0.txt`).
  Build used in the installer: commit `69557744dcd57933f60172bb725d8967eb2b1b9f` (2026-12-18, branch `main`), built with `pnpm install --frozen-lockfile && pnpm build`.
- **VencordInstallerCli.exe** — https://github.com/Vencord/Installer (release v1.5.3), used unmodified to patch Discord (dev-install mode pointing at the bundled `dist`).
- **Our modifications to Vencord**: only the added userplugin folder `src/userplugins/discordTranslate/` (sources in `desktop/vencord/plugin/`, GPL-3.0-or-later as well). No other Vencord source files were changed.
- **Our installer** (`VencordTranslate-Setup.exe`) — sources in `desktop/vencord/installer/`.

## How to reproduce the bundled Vencord build

1. `git clone https://github.com/Vendicated/Vencord && cd Vencord && git checkout 69557744dcd57933f60172bb725d8967eb2b1b9f`
2. Copy `desktop/vencord/plugin` to `src/userplugins/discordTranslate` (run `node desktop/vencord/build.mjs` first to regenerate `embedded.ts` from `extension/src/content.js`).
3. `pnpm install --frozen-lockfile && pnpm build`
4. Installer payload: the resulting `dist/*` (except `*.map`, `*.LEGAL.txt`) + `VencordInstallerCli.exe` (v1.5.3) packed into `payload.zip`; build `installer.cs` with `.NET Framework csc.exe` (`desktop/vencord/installer/build.mjs`).

Corresponding source for the GPL-licensed Vencord part is available at the upstream repository at the commit above; our added plugin and installer sources are provided in this repository and in the release assets.
