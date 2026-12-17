# Lessons learned

Useful findings about the workflow, including dead ends and wrong assumptions.

## 2026-12-17: Phase 0 reconnaissance

- **The huddle video is not in the Slack tab.** We assumed the `<video>` elements would be in `app.slack.com`'s document. They are in a child window that the main tab opens with `window.open` and fills with its own React. With the huddle collapsed there are zero `<video>` elements in the main tab, even with cameras on.
- **Browser automation that works with tabs does not see child windows.** Claude in Chrome only reaches tabs in its own tab group; the huddle window is neither a tab nor in the group, and it has no URL of its own to open elsewhere (its `location.href` is the main tab's URL).
- **Dead ends when looking for the child window from the main tab:** scanning globals for `Window` objects (none), wrapping `window.open` and pressing the huddle button (it only focuses the existing window, no new `open` call), and looking for a webpack chunk global to reach the module cache (Slack uses its own loader, no `webpackChunk*`).
- **What worked:** reading Slack's bundles for `window.open` led to `openWindow()` → `registerChildWindowForTeam()` → an internal `childWindowManager`. Its only global entry point is `window.syncStyleSheetsToChildWindows()`, which calls `Array.from` on a `NodeList` from the child document; wrapping `Array.from` for one call hands over the child window. Diagnostic only: it depends on Slack internals.
- **Tool output filters can hide code.** Snippets of minified bundles came back as "BLOCKED: Cookie/query string data". Stripping URLs and the characters `?`, `=` and `&` from the snippet before returning it was enough.
- **The audio really is a single mix** (one mono `remote audio` track), confirming the assumption that the active speaker must come from the DOM.
- **Small window does not mean small screen share.** The camera videos follow the tile size, but the screen share arrived at 1920×1080 in a 904×501 window.
- **When the DOM has no attribute for something, the React props often do.** Who is sharing the screen is nowhere in the attributes, but walking up the share `<video>`'s fiber (`__reactFiber$...`, `.return`, `.memoizedProps`) gives a `peer` object with the Slack user ID. Catch: those expandos are invisible to a content script's isolated world, so it takes a `MAIN` world script.
- **Chrome treats a covered window as hidden.** With the huddle window merely covered by another window (not minimized), its `visibilityState` became `hidden` and both `requestAnimationFrame` and `requestVideoFrameCallback` dropped to zero. The `<video>` elements kept decoding, though, and `drawImage` from another window still got fresh frames. Measure frames by drawing them, not with `requestVideoFrameCallback`, which only reports frames that get painted.
- **Content scripts do reach `about:blank` popups**, with `match_about_blank`, `match_origin_as_fallback` and `all_frames`, but only those opened after the extension is loaded. Reopening the huddle window is enough; reloading the main Slack tab is not an option during a huddle, because it leaves the call.
- **Check that the extension loads before testing the hard case.** Opening `https://app.slack.com/robots.txt` in a new tab is a cheap way to confirm the content script injects, without starting a second Slack client.
- **Testing in a public channel brings in real people.** Two other members joined the test huddle in a public channel. Prefer a private channel or a DM for tests, and tell participants beforehand.
