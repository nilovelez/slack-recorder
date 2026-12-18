# Phase 3, steps 2 and 3: guidance and release build

Plan: [phase-3-plan.md](phase-3-plan.md), sections 2 and 3. Done on 2026-12-18 (version 0.4.0).

## Step 2: guidance for non-technical users

| Piece | What it does |
|---|---|
| Popup (`popup/`) | Opens from the extension icon: what the extension does, the five steps (Slack in Chrome, join, open the huddle in its own window, Record and tell the attendees, Stop), a highlighted note to keep the huddle window visible, and "nothing is lost". |
| Hint in the Slack tab (`content/hint.js`) | When the person is in a huddle but its window is not open, a bubble above Slack's huddle bar says "To record this huddle, open it in its own window", with a button that opens it. It can be closed; it comes back in the next huddle. |
| Reminder (`content/controls.js`) | When recording starts, a card under the control bar: tell the attendees, keep this window visible. It does not block anything and goes away after 12 seconds (or with ×). |
| Control bar (`content/controls.js`) | A coloured status pill: red "● REC 00:01:23 · 12.3 MB" while recording, amber "❚❚ Paused", then "Saving…" and green "✓ Saved to Downloads: <file>" once the main tab confirms the download, or red "⚠ Could not save. Check the Slack tab." |

**How the hint knows the huddle window is open.** Slack's huddle bar in the main tab (`huddle_bottom_bar_content`) is there whether or not the huddle window is open, so it cannot tell. The huddle window takes a Web Lock (`slack-recorder:huddle-window`) as soon as it shows a huddle, and the main tab checks it every second. Chrome releases it when the window closes.

**Opening the window from the hint works.** Chrome only lets a page open a window during a user gesture. The hint's button calls `click()` on Slack's own "open in a new window" button (`huddle_bottom_bar_open_in_new_window_button`) inside its own click handler, which keeps the gesture.

**Bar after stopping.** The huddle window does not download anything (see [phase-3-step-1.md](phase-3-step-1.md)); it watches the recording's sidecar in OPFS: when the main tab deletes it (download confirmed) the bar says it is saved; if it turns `failed`, it says so.

## Step 3: release build

### Languages

All interface texts are in `_locales/en/messages.json` and `_locales/es/messages.json` (English by default, `default_locale: en`), read with `chrome.i18n.getMessage()` through `SR.t()` (`content/i18n.js`) and, in the popup, `data-i18n` attributes. Chrome picks the language of the browser. The Spanish texts say "junta", the word Slack's Spanish interface uses for a huddle. The extension name is the same in both languages ("Slack Huddle Recorder" at the time; renamed in Phase 4, see [phase-4-publishing.md](phase-4-publishing.md)).

To add a language: copy `_locales/en/messages.json` to `_locales/<code>/messages.json` and translate the `message` values.

### Icon

Designed by the user (`assets/`, branch `design-assets`). The extension uses `icons/icon-16.png`, `-32` and `-48`, scaled from `assets/icon-512.png` with `sips`, and `icons/icon-128.png`, copied from `assets/icon-128.png`. The 16 px version is still readable.

### Build script

`node scripts/build.mjs` builds `dist/slack-huddle-recorder/` and `dist/slack-huddle-recorder-<version>.zip` (both ignored by git) from `extension/`, without:

- `content/dev-reload.js` (also removed from the manifest);
- the service worker block between `BEGIN DEVELOPMENT ONLY` and `END DEVELOPMENT ONLY` (the reload hook);
- diagnostic mode (`SR.debug = false` in `content/main.js`): no `data-sr-*` attributes, no hidden canvas in the page, no state logging;
- `README.md`.

Each change is checked, and the build fails if the source no longer matches, instead of shipping development code. The development version in `extension/` stays as it is.

### Permissions in the release build

| Permission | Why | Shown at install |
|---|---|---|
| Content scripts on `https://app.slack.com/*` | Everything runs in Slack's page and huddle window. | Read and change your data on app.slack.com |
| `host_permissions`: `https://*.slack-edge.com/*` | Profile photos (Slack's CDN has no CORS headers). | (same line) …and slack-edge.com |
| `downloads` | Start the download and know when it is complete, to delete the file from browser storage. | Manage your downloads |

No `tabs`, `storage`, `notifications`, `tabCapture` or `<all_urls>`.

## Live tests (development version 0.4.0, browser in Spanish)

| Test | Result |
|---|---|
| Control bar texts | "● Grabar", then "● REC 00:00:02 · 0.0 MB", "❚❚ Pausar", "■ Detener", "Vista previa". |
| Reminder | Shown when recording started, in Spanish; gone by itself after 12 s. |
| After Stop | "✓ Guardado en Descargas: huddle-nilo-wceu-lead-org-2026-12-18-1505.mp4". |
| Hint | With the huddle joined and its window closed, the bubble appeared above Slack's huddle bar. Clicking "Abrir en una ventana nueva" opened the huddle window, and the bubble went away. |
| Popup | Rendered outside the extension with headless Chrome and the Spanish texts (the browser automation cannot open `chrome-extension://` pages). Fixed a width overflow (`box-sizing`). The real popup of the release build, checked by the user in Chrome in Spanish, looks the same. |

## Release build test

On 2026-12-18 the user loaded `dist/slack-huddle-recorder` (0.4.0) unpacked, with the development version turned off. In the main tab and the huddle window there were no `data-sr-*` attributes and no canvas in the page. A 10-second recording from the release build: the bar showed "● REC 00:00:08" and then "✓ Guardado en Descargas: …"; the file is 9.5 s, 1920×1080 H.264 + AAC, with both profile photos. Recording works with the canvas outside the page.

## Note for Phase 4

Slack's trademark guidelines may not allow "Slack" at the start of a product name; names like "Huddle Recorder for Slack" are the usual form. To check before publishing.
