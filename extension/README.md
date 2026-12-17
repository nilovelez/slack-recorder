# Extension

Diagnostic build for now: a content script that reports, in the console and as `data-sr-*` attributes on `<html>`, every Slack document it is injected into, including the huddle child window.

## Load it

1. Open `chrome://extensions` and turn on Developer mode.
2. Click "Load unpacked" and pick this folder.
3. If a huddle window is already open, close it and open it again from the huddle bar ("Abrir la junta en una ventana nueva"): content scripts only reach documents created after the extension loads.

Console messages are prefixed with `[slack-recorder]`.
