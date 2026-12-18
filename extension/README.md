# Extension

Work in progress (Phase 3). In the huddle window, the content scripts track the huddle state, compose it on a canvas and record it to OPFS; the main Slack tab saves recordings to Downloads and recovers interrupted ones. In diagnostic mode they log to the console and mirror their state on `<html data-sr-*>` attributes.

## Content scripts

- `content/i18n.js`: `SR.t()`, the interface texts from `_locales/` (English and Spanish).
- `content/selectors.js`: every Slack selector, in one place.
- `content/huddle-state.js`: huddle state tracker; it activates only in the huddle window and observes its whole document.
- `content/layout.js`: the director, which picks the shot (grid, speaker, screen share with picture-in-picture).
- `content/avatars.js`: profile photos for the cards of participants without a camera, fetched by the service worker (Slack's CDN sends no CORS headers).
- `content/compositor.js`: draws the shots on a 1920×1080 canvas, clocked from a worker.
- `content/preview.js`: "Preview composition" button in the huddle window, which opens a popup with the composed video live.
- `content/view-keeper.js`: switches the huddle window back to its expanded view when Slack makes it compact.
- `content/audio.js`: mixes the huddle audio (from the main tab) and the microphone.
- `content/store.js`: recordings in OPFS, their state sidecars and Web Locks, and the trimming of a recording cut short.
- `content/recorder.js`: MediaRecorder on the canvas and the mixed audio, written to OPFS as it records.
- `content/controls.js`: floating Record / Pause / Stop bar in the huddle window.
- `content/saver.js`: main Slack tab only; downloads finished and interrupted recordings, deletes them once Chrome confirms the download, and shows the recovery panel.
- `content/hint.js`: main Slack tab only; a hint above Slack's huddle bar when the huddle window is not open, with a button that opens it.
- `content/main.js`: entry point; starts the compositor when the huddle view shows something to compose.
- `background/service-worker.js`: starts downloads and reports their status (`downloads` permission), and fetches profile photos (host permission for `*.slack-edge.com`).
- `content/dev-reload.js` + `background/service-worker.js`: development reload hook. In diagnostic mode, setting `data-sr-dev-reload` on `<html>` reloads the extension from disk; for example, from the main tab, `huddleWindow.document.documentElement.dataset.srDevReload = Date.now()`. It is an attribute, not a message, because Slack's `document.open()` on the huddle window erases event listeners. Remove before distributing. It only works in documents that got the content scripts: a Slack tab opened before the extension was loaded did not, the huddle window opened afterwards does. Requests and errors are marked on `<html data-sr-reload-requested>` and `data-sr-reload-error`. The loaded version is on `<html data-sr-version>`.
- `content/react-peers.js` (MAIN world): reads each huddle `<video>`'s participant from React props and writes it as `data-sr-peer-*` attributes; on the screen share video it is the sharer.

The huddle window should be in its expanded view, the only one with participant tiles; `view-keeper.js` takes care of it. In the compact view only the screen share shot can be composed.

## Load it

1. Open `chrome://extensions` and turn on Developer mode.
2. Click "Load unpacked" and pick this folder.
3. If a huddle window is already open, close it and open it again from the huddle bar ("Abrir la junta en una ventana nueva"): content scripts only reach documents created after the extension loads.

Console messages are prefixed with `[slack-recorder]`.

## Other files

- `popup/`: the popup of the extension icon, with the steps to record.
- `_locales/`: interface texts. English is the default; Chrome picks the browser's language.
- `icons/`: the extension icon (source in `../assets/`).

## Release build

`node scripts/build.mjs` (from the repository root) builds `dist/slack-huddle-recorder/` and `dist/slack-huddle-recorder-<version>.zip` without the development reload hook and with diagnostic mode off. See [docs/phase-3-steps-2-3.md](../docs/phase-3-steps-2-3.md#build-script).
