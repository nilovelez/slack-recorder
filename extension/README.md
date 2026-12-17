# Extension

Work in progress (Phase 1). In the huddle window, the content scripts track the huddle state (participants, cameras, active speaker, screen share) and, in diagnostic mode, log every change to the console and mirror it on `<html data-sr-state>`.

## Content scripts

- `content/selectors.js`: every Slack selector, in one place.
- `content/huddle-state.js`: huddle state tracker; it activates only in the huddle window and observes its whole document.
- `content/layout.js`: the director, which picks the shot (grid, speaker, screen share with picture-in-picture).
- `content/compositor.js`: draws the shots on a 1920×1080 canvas, clocked from a worker.
- `content/preview.js`: "Preview composition" button in the huddle window, which opens a popup with the composed video live.
- `content/view-keeper.js`: switches the huddle window back to its expanded view when Slack makes it compact.
- `content/main.js`: entry point; starts the compositor when the huddle view shows something to compose.
- `content/dev-reload.js` + `background/service-worker.js`: development reload hook. In diagnostic mode, setting `data-sr-dev-reload` on `<html>` reloads the extension from disk; for example, from the main tab, `huddleWindow.document.documentElement.dataset.srDevReload = Date.now()`. It is an attribute, not a message, because Slack's `document.open()` on the huddle window erases event listeners. Remove before distributing. It only works in documents that got the content scripts: a Slack tab opened before the extension was loaded did not, the huddle window opened afterwards does. Requests and errors are marked on `<html data-sr-reload-requested>` and `data-sr-reload-error`. The loaded version is on `<html data-sr-version>`.
- `content/react-peers.js` (MAIN world): reads each huddle `<video>`'s participant from React props and writes it as `data-sr-peer-*` attributes; on the screen share video it is the sharer.

The huddle window should be in its expanded view, the only one with participant tiles; `view-keeper.js` takes care of it. In the compact view only the screen share shot can be composed.

## Load it

1. Open `chrome://extensions` and turn on Developer mode.
2. Click "Load unpacked" and pick this folder.
3. If a huddle window is already open, close it and open it again from the huddle bar ("Abrir la junta en una ventana nueva"): content scripts only reach documents created after the extension loads.

Console messages are prefixed with `[slack-recorder]`.
