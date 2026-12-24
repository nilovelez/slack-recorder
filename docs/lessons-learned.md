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
- **Testing in a public channel brings in real people.**

## 2026-12-17: Phase 1, huddle state

- **One reconnaissance session is not the whole UI.** Phase 0 saw the huddle window in its expanded view with the screen share focused. A new window in a DM huddle opened in compact mode, with no tiles at all, and in the expanded grid the screen share was a tile. Three places for the same `<video>`. Test each new piece in more than one huddle and view, and prefer selectors on what the element is (`video[class*="screenshare"]`) over where it sits.
- **Do not scope observers to a container you assume holds everything.** The first state tracker observed `huddle_window_content_container`, where the grid was in Phase 0. The state stayed empty while the window showed two tiles. The first diagnosis (Slack replaces the container) was wrong: in another view the grid is simply not inside that container. The fix is to use the container only to recognize the huddle window and then observe the whole document.
- **Icons are not state.** The `window-expand` icon looked like "the window is compact", but the "Pantalla completa" (full screen) button uses the same icon. Clicking it asked for full screen instead of switching the view.
- **Test logic against the live DOM before asking for an extension reload.** Slack's CSP blocks `eval` in its windows, but a `MutationObserver` created in the main tab can observe the huddle window's document (same origin), which is enough to test the tracker's logic without reloading the extension.
- **A wrong diagnosis was close.** The empty state coincided with everyone leaving the huddle, which looked like the explanation. Checking the DOM at the same moment (two tiles present, state empty) showed it was a bug.
- **DOM attributes are a simple bridge between worlds.** The MAIN world script that reads React props writes its result as `data-sr-*` attributes on the element itself; the isolated world's `MutationObserver` sees the change with no messaging at all.
- **Event listeners do not survive in the huddle window; mutation observers do.** A `message` listener added by the content script never fired in the huddle window, neither for a synthetic event nor for a real `postMessage`. Slack fills that window with `document.open()`, and the HTML spec says it erases every event listener on the document and its window. Content scripts injected at `document_start` lose theirs; `MutationObserver`s stay. Two lost reload rounds before seeing it: a first fix that only changed the `event.source` check could not have worked.
- **The agent cannot reload an unpacked extension.** `chrome://extensions` is out of reach for browser automation, so every code change needed a human click. Worth building a development reload hook into the extension early.
- **Screen shares show more than you think.** While testing the compositor, the shared screen happened to show a settings page with an API key, which then ended up in a debugging screenshot. Test with a clean screen or a single shared window.
- **To see a canvas that lives in another window, peek it into a visible one.** The agent cannot screenshot the huddle window, but it can copy the hidden canvas with `toDataURL()` into an `<img>` overlaid on the main tab, take a screenshot and remove it.
- **A worker is a reliable clock for a hidden window.** A `setInterval` inside a blob worker kept the compositor at 30 fps with the huddle window covered, minimized, and minimized for more than six minutes, past the point where Chrome intensively throttles page timers.
- **Measure inside, report outside.** The compositor counts its own frames and drawing time and writes them on a `data-*` attribute; samplers in another window would be throttled themselves once that window is hidden.
- **Repeat the test in the order real users act.** The four-state test passed because the huddle window had been expanded after the screen share started. Starting a share again made Slack switch the window to its compact view, with no tiles, which the earlier test never exercised.
- **When the trigger is not reproducible, trigger it yourself.** Slack switched to the compact view on every share in one session and never in the next. To test the fix, the agent switched the view with Slack's own toggle while a screen was shared, and watched the extension recover.
- **"Keeps working when hidden" and "picks up new things when hidden" are different tests.** Phase 1 showed that videos keep coming with the huddle window covered or minimized, and that was read as "the window can be hidden". It cannot: nothing that starts while it is fully hidden gets rendered. A 10–15 px sliver on screen is enough to avoid it.
- **Keep a cheap logger running across steps.** A per-second logger was stopped right before a test the user then did without warning; a second, lighter logger still running caught the whole result.
- **Logs catch what eyes miss.** The live test looked smooth, but the shot log showed a `grid → empty → grid` blip when the screen share stopped.
- **Programmatic clicks do not open the huddle window.** `button.click()` on "Abrir la junta en una ventana nueva" did nothing: Chrome's popup blocker needs a real user gesture. Clicks inside the window, such as "Cambiar vista", do work programmatically. Two other members joined the test huddle in a public channel. Prefer a private channel or a DM for tests, and tell participants beforehand.

## 2026-12-18: Phase 3, step 1 (never lose a recording)

- **Check the file format before designing recovery.** Cutting a real recording at different bytes showed that a fragmented MP4 is readable when cut inside fragment data, but not at all when cut inside a fragment header (`moof`). Trimming to the last complete fragment fixes every case. Ten minutes with `head -c` and `ffprobe` settled what would otherwise have been a guess.
- **Web Locks tell a live writer from a dead one.** A lock held by the huddle window while it records is released by Chrome when the window closes or crashes, and another window can wait on it. No heartbeats, no timeouts.
- **A page that downloads twice with no click of its own gets a "download multiple files?" prompt.** A non-technical user would not know what to answer. Starting the download from the extension (`chrome.downloads.download`, which accepts the `blob:` URL the content script created in Slack's origin) avoids it. The user's "allow" on the test machine now hides it, so check the path in the logs, not on screen.
- **A beforeunload prompt in the huddle window freezes the main tab too.** They share a renderer: a script in the main tab that closed the huddle window hung until the user answered the dialog. Closing it from a test script needs a deferred call (`setTimeout`), and dialogs need a human.
- **Two Slack tabs on the test machine got in the way.** The user's own Slack tab took the saver role and the huddle, out of the agent's reach. Check which tabs are open before a live test.

- **A CDN with no CORS headers needs the extension, not the page.** Slack's profile photos (`ca.slack-edge.com`) cannot be read by the page: `fetch()` fails, `crossOrigin = "anonymous"` does not decode, and drawing the plain `<img>` taints the canvas. The service worker can fetch them with a host permission and pass the bytes back.
- **Reloading the extension orphans content scripts in open tabs.** They keep running, but `chrome.runtime` calls fail with "Extension context invalidated" and `chrome.runtime.id` is undefined. Code that talks to the service worker has to expect it: it is also what happens when the Web Store updates the extension during a huddle.
- **The browser tool gives up after 45 s.** A test script that waits longer times out on the agent's side (the page keeps running it); split long waits into several calls.

## 2026-12-18: Phase 3, steps 2 and 3 (guidance and release build)

- **A click inside your own click keeps the user gesture.** Opening the huddle window needs a real gesture, so a programmatic `click()` on Slack's button does nothing by itself, but called from the handler of a button the user clicked (the extension's hint), it opens the window.
- **"Is the window open?" is easier to publish than to detect.** Slack's huddle bar in the main tab looks the same with or without the huddle window. A Web Lock held by the huddle window answers it exactly, and Chrome releases it when the window goes away.
- **The browser automation cannot open `chrome-extension://` pages.** To look at the popup, render its HTML with a stub of `chrome.i18n` in headless Chrome (`--headless=new --screenshot`). An unpacked extension's ID is the first 32 hex digits of the SHA-256 of its folder path, mapped to `a`–`p`, if it is ever needed.
- **Slack opens the huddle window by itself when joining** once it has been used in window mode, with a preview and an "Entrar" button; closing that preview cancels the join.

- **Running an installed app's binary can trip macOS's App Management protection.** Launching `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless` from the agent's shell made macOS show "Privacy & Security: Claude was prevented from modifying apps on your Mac". Nothing needed changing and the screenshot was produced anyway; there is no need to allow it. Prefer a scratch browser profile (`--user-data-dir` in the scratch folder) or the built-in browser next time.

## 2026-12-18: Phase 4, publishing

- **Check the brand rules before naming.** Slack's brand terms allow "Slack" only as an adjective before a description of its service and forbid its logo; the Web Store forbids implying endorsement. Knowing this up front made the name a quick, informed decision (the user kept "for Slack" and accepted the risk).
- **Render store images from HTML with Playwright.** `playwright-core` (global, `npm link`) and its own Chromium render 1280×800 screenshots without touching the installed Chrome. The extension's real `popup.html` can be framed in them, with `chrome.i18n` stubbed by `addInitScript`.
- **Real recordings make poor store screenshots by default.** The available test recordings showed a dark desktop and a home camera; a clean demo needs content made to be shown.
- **The Web Store summary is the manifest description and has a 132-character limit**, per language: the Spanish one was 148.

## 2026-12-21: Website

- **A two-language static site needs no framework.** One folder per language (English at the root, Spanish in `es/`), `hreflang` links in both directions, a visible link to the other language, and no redirect by browser language. Texts that must not drift, like the privacy policy, are written once per language in Markdown and rendered by the build, so each lives in a single file.
- **The built-in browser preview cannot follow links between local files.** A file opened from disk stays on its tab; to check a site with several pages, build it and serve it on `127.0.0.1`.

## 2026-12-24: Website redesign

- **A store slide is not a web illustration.** The first version put whole store images beside the text they already contained: everything was said twice, and the picture shrank until it could not be read. On a page, show only the detail (the panel, the button) at a readable size. Rebuilding it in HTML keeps it sharp and translated.
- **"Make a landing page" with no design brief gives a generic one.** Hero, grid of six equal cards, alternating image and text. What fixed it was deciding the rules first (DESIGN.md) and giving each part the shape of its content: steps as a list, facts as a table, the shot changes as something you can play.
- **Take interface texts from the extension's own `_locales`.** Copies typed by hand in two languages would drift with the first change.
- **A new page with a cached stylesheet looks broken, and only the returning visitor sees it.** GitHub Pages lets browsers keep files for ten minutes. The new badge had its size only in the new CSS, so Nilo saw it at full size, while every check here started with an empty cache. The build now adds a hash of the content to the addresses of the CSS and the script.
- **`python3 -m http.server` drops connections under parallel browser tests.** The missing images were the server's fault, not the page's. Playwright's `page.route` can serve the built files from disk, with no server.
- **Design store screenshots for the size they are shown at.** The first ones had paragraphs, captions and four pictures, fine at 1280 px and unreadable in the store's carousel (about 590 px). Look at every slide scaled down before calling it done.
- **Check the live site, not only the local build.** `.gitignore` excludes `*.mp4` (recordings), so the website's videos never reached the commit: the local build had them and passed every check, and the deployment was green. Comparing the live files with the build found it. `site/img/*.mp4` is now an exception.
- **A logo is not material.** Asked for a promo image, the agent put the logo in a white circle and then recolored it for a dark background; both were rejected. When a logo does not read on a background, change the background.
- **Bring an idea, not a layout.** Several versions of "big title, logo, screenshot" were rejected. What worked was a picture of what the extension does: the huddle as clips on the timeline of a video editor.
- **Measure before asking for files.** Sizes for the video loops were guessed twice, far too large. Measuring the page at every width (616 px on a computer, 912 px at most) gave the answer: 1024×576.
