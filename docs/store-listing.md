# Store listing — Discord Web Translate

## Name
Discord Web Translate

## Short description (Chrome summary ≤132 chars)
Translates Discord Web messages right below each post. Free, no subscription, any target language.

## Short description (RU)
Переводит сообщения Discord Web прямо под постом. Бесплатно, без подписки, любой язык.

## Detailed description (EN)
Translate Discord Web messages right where you read them.

• Translations appear under the original message — grouped posts, paragraphs and `code` are kept.
• Links stay clickable.
• Pick the target language from the toolbar icon: 44 languages, Russian is the default.
• Toggle translation on/off in one click; messages already in the target language are skipped.
• Free and open source (MIT). No subscription, no account, no ads, no analytics.

How it works
The extension reads the text of messages visible in your Discord Web feed, sends it to Google Translate (translate.googleapis.com) and inserts the translation below the message. Nothing is stored on any server; the chosen language and on/off state are kept locally in your browser.

Permissions explained
• discord.com — to show translations in the Discord Web feed.
• translate.googleapis.com — to translate the text.
• storage — to remember the selected language and the on/off switch.

## Detailed description (RU)
Перевод сообщений Discord Web прямо в ленте.

• Перевод появляется под оригинальным сообщением — группы сообщений, абзацы и `код` сохраняются.
• Ссылки остаются кликабельными.
• Целевой язык выбирается в меню значка: 44 языка, по умолчанию русский.
• Перевод можно выключить одним кликом; сообщения на целевом языке не трогаются.
• Бесплатно, open source (MIT). Без подписки, аккаунта, рекламы и аналитики.

Как это работает
Расширение читает текст сообщений в ленте Discord Web, отправляет его в Google Переводчик (translate.googleapis.com) и вставляет перевод под сообщением. На серверах ничего не хранится; выбранный язык и вкл/выкл живут локально в браузере.

Разрешения
• discord.com — показать переводы в ленте Discord Web.
• translate.googleapis.com — перевод текста.
• storage — запомнить выбранный язык и переключатель.

## Category
Productivity (Chrome Web Store) / Productivity (Edge Add-ons)

## Language
Russian, English

## Privacy policy URL
https://bosoy.github.io/discord-translate/privacy.html

## Homepage / support URL
https://bosoy.github.io/discord-translate/

## Repository
https://github.com/bosoy/discord-translate

## Assets
- screenshots/01-discord-feed.png (1280×800) — feed with translations
- screenshots/02-popup.png (1280×800) — toolbar popup (language, on/off)
- extension icon 128×128: extension/src/icons/icon128.png

## CWS / Edge data-use answers
- Single purpose: translate text of Discord Web messages in the page and show the translation under each message.
- Data handled: website content (text of Discord messages) — transmitted to translate.googleapis.com to provide translation; not stored by the extension.
- Not collected: personally identifiable info, health, financial, authentication, personal communications outside the visible feed, location, user activity, web history.
- Remote code: none (no remote scripts executed).
- Analytics / ads: none.

## Permission justification (reviewers)
- `host_permissions: https://translate.googleapis.com/*` — the only network destination; used to send message text for translation and receive the translated text.
- `permissions: storage` — store two user preferences: target language and enabled/disabled.
- `content_scripts` on `https://discord.com/*` and `https://*.discord.com/*` — the page where Discord Web shows its message feed; the script adds translation blocks under messages.

## Submission steps
### Firefox AMO (free)
1. https://addons.mozilla.org/developers/addon/submit/distribution → "On your own" / "On addons.mozilla.org"
2. Upload `discord-translate-firefox.zip` (from Releases, built from `extension/`).
3. Name / summary / description — from this file; category Productivity.
4. Privacy policy URL + repository URL; data collection declared in manifest: personalCommunications, websiteContent.
5. Screenshots: 01-discord-feed.png, 02-popup.png.

### Microsoft Edge Add-ons (free)
1. https://partner.microsoft.com/dashboard/microsoftedge → register as Edge extension developer (free, Microsoft account).
2. New submission → upload `discord-translate-chrome.zip`.
3. Fill listing from this file, privacy URL, screenshots, category Productivity.
