# Extension

Work in progress (Phase 1). In the huddle window, the content scripts track the huddle state (participants, cameras, active speaker, screen share) and, in diagnostic mode, log every change to the console and mirror it on `<html data-sr-state>`.

## Content scripts

- `content/selectors.js`: every Slack selector, in one place.
- `content/huddle-state.js`: huddle state tracker; it activates only in the huddle window and observes its whole document.
- `content/main.js`: entry point.
- `content/sharer.js` (MAIN world): reads who is sharing the screen from React props and writes it as `data-sr-sharer-*` attributes on the screen share `<video>`.

The huddle window must be in its expanded view: the compact view has no participant tiles.

## Load it

1. Open `chrome://extensions` and turn on Developer mode.
2. Click "Load unpacked" and pick this folder.
3. If a huddle window is already open, close it and open it again from the huddle bar ("Abrir la junta en una ventana nueva"): content scripts only reach documents created after the extension loads.

Console messages are prefixed with `[slack-recorder]`.
