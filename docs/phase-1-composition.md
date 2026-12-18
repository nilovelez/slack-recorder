# Phase 1: live composition

Started on 2026-12-17. Phase 0 findings are in [phase-0-recon.md](phase-0-recon.md).

## Architecture

Everything runs in the **huddle window** (the `about:blank` child window that shows the cameras and the screen share), where the extension's content scripts are injected:

| File | World | Role |
|---|---|---|
| `content/selectors.js` | isolated | Every Slack selector |
| `content/huddle-state.js` | isolated | Huddle state from the DOM: participants, cameras, active speaker, screen share and sharer |
| `content/react-peers.js` | MAIN | Each `<video>`'s participant, from React props, written as `data-sr-peer-*`; on the screen share it is the sharer |
| `content/layout.js` | isolated | The director: which shot to show |
| `content/compositor.js` | isolated | Draws the shots on a 1920×1080 canvas, clocked from a worker |
| `content/preview.js` | isolated | Live preview button and popup |
| `content/view-keeper.js` | isolated | Switches the huddle window back to its expanded view |
| `content/main.js` | isolated | Wiring and diagnostic mode |
| `content/dev-reload.js` + `background/service-worker.js` | isolated / worker | Development reload hook |

The audio lives in the main tab; it is Phase 2.

## The director

- **Screen share active:** the shared screen, fitted (letterboxed) to the frame, with a picture-in-picture camera in the bottom-right corner (20 % of the width): the sharer's camera, or if it is off the current speaker's, or none.
- **Speaker:** a participant becomes the speaker after speaking for **1.5 s** in a row, and stays until someone else qualifies or **5 s** of silence. Their camera fills the frame; without a camera, a card with their initials.
- **Grid:** everyone, in 16:9 cells, centered, with names; the person speaking gets a green border.
- **Shot changes** cross-fade over 400 ms.
- **Compact view:** only the screen share shot can be composed there (no tiles, so no grid and no speaker detection). Its corner camera is found by user ID, which also matches the compact view's floating camera.

Tested in Node with a simulated sequence of states (interjections shorter than the hold, silence back to grid, screen share by someone with and without a camera, compact view with and without a known camera), and in a live huddle.

## Compact view

Slack can switch the huddle window to its compact view when a screen share starts (it did on every new share in one session, and not at all in the next one). Two measures, both in place:

1. **The screen share shot works in the compact view**, as above, so the composition never goes empty while a screen is shared.
2. **`view-keeper.js` switches the view back**: when the title bar toggle shows the compact icon, it waits 1.5 s and clicks it, at most 3 times a minute so it never fights Slack in a loop.

Live test (screen share on, the view switched to compact on purpose with the toggle): the shot stayed `screenshare:<sharer>` with the sharer's floating camera in the corner, and about 1.8 s later the view was expanded again, with no frozen or empty frames.

## Clock

The compositor draws on ticks from a worker created from a blob URL (`setInterval` at 33 ms inside the worker). Slack's CSP allows `blob:` scripts, and it works in the huddle window (`data-sr-clock="worker"`). If the worker cannot be created, it falls back to page timers.

The compositor reads the DOM every frame for the `<video>` elements (`huddleState.videoFor()` / `screenshareVideo()`) instead of keeping references, since Slack can swap them.

## Diagnostic mode

With `SR.debug` on (the default for now), the huddle window's `<html>` carries:

- `data-sr-version`: loaded extension version;
- `data-sr-state`: huddle state summary;
- `data-sr-shot`: current shot (`grid`, `speaker:<userId>`, `screenshare:<pipUserId>`);
- `data-sr-clock`: clock in use;
- `data-sr-perf`: frames per second, drawing time, frozen frames;
- `data-sr-view-expands`: clicks on the view toggle in the last minute.

The canvas is attached hidden as `#sr-compositor-canvas`, so it can be read from the main tab with `toDataURL()`.

## Preview

`content/preview.js` adds a small floating button, "Preview composition", at the top center of the huddle window. It opens a popup that plays `canvas.captureStream(30)` in a `<video>`. It has to be a button: Chrome only opens popups on a real user gesture, and the agent cannot click inside the huddle window.

## Live test log

- 2026-12-17, DM huddle, two participants, one camera, screen share by the participant with the camera: shot `screenshare:<sharer>`, screen share full frame and the sharer's camera in the corner, worker clock.
- 2026-12-17, same huddle, all four states through the preview popup, watched over a remote desktop connection. Reported as smooth, transitions included. Shot log (UTC):

  ```
  17:31:32 screenshare:U2SRWHG4C
  18:14:50 grid                       (screen share stopped)
  18:14:50 empty
  18:14:50 grid
  18:15:11 speaker:U2SRWHG4C          (speaking)
  18:15:23 grid                       (silence)
  18:15:43 screenshare:U2SRWHG4C
  18:16:38 speaker:U2SRWHG4C
  18:16:54 grid
  18:16:59 speaker:U2SRWHG4C
  18:17:13 grid
  18:17:39 speaker:U2SRWHG4C
  18:18:09 grid
  ```

  The participant without a camera showed as an initials card in the grid.

## Robustness

The compositor publishes, about every 2 s, the frames it drew per second and the average drawing time (`data-sr-perf` in diagnostic mode). From the main tab, the canvas was also sampled at 30 Hz to count frames that actually changed.

Measured on 2026-12-17 on a Mac mini M1, DM huddle, one camera, grid shot, preview popup open:

| Huddle window | `visibilityState` | Frames drawn | Drawing time | Canvas changes |
|---|---|---|---|---|
| Visible | `visible` | 30.3 fps | 0.65 ms | ~24/s |
| Covered by another window | `hidden` | 30.3 fps | 0.59 ms | ~24/s |
| Minimized | `hidden` | 30.3 fps | 0.50 ms | ~23/s |
| Minimized, 5.1 min | `hidden` | 30.3 fps | 0.56 ms | ~19/s |
| Minimized, 6.5 min | `hidden` | 30.3 fps | 0.70 ms | ~24/s |

Canvas changes follow the camera's own frame rate (the dip at 5.1 min came from the camera, while the compositor kept drawing at 30 fps). The worker clock is not throttled when the huddle window is hidden, not even after the 5 minutes that trigger Chrome's intensive throttling of page timers, and the videos keep coming.

**Correction from Phase 2:** this holds for videos that were already playing. Screen shares and cameras that *start* while the huddle window is fully hidden are not rendered by Slack until it shows again, so the window has to stay at least partly visible while recording (see [phase-2-recording.md](phase-2-recording.md#screen-shares-and-cameras-that-start-while-the-huddle-window-is-hidden)).

The main Slack tab stayed visible during these tests. With the compositor in the huddle window it does not depend on the main tab, but the audio (Phase 2) will live there, so Phase 2 has to test the main tab in the background.

CPU: drawing takes about 20 ms per second of the main thread. Chrome's total CPU, from `ps`, varied between 50 % and 127 % across all its processes (Slack, the huddle, the preview), too noisy to isolate the compositor. Still to measure: an on/off comparison, and a modest machine.

## Known issues

- **Brief `empty` shot when the screen share stops.** For a moment Slack's re-render leaves no participant tiles, and the director went `grid → empty → grid` within the same second, fading through the background. Fixed: when the huddle view has no tiles for less than 1 s (`holdEmptyMs`), the compositor skips drawing and the last frame stays on the canvas. Held frames are counted in `data-sr-perf` (`frozenFrames`).
- **Slack switches the huddle window to compact mode when a screen share starts.** Found while testing the fix above: on each new screen share the window shrank to 807×527 and went to the compact view, with no participant tiles. Only the screen share `<video>` (`p-presented_items_pane__screenshare`) and an unidentified floating camera (`p-presented_items_pane__video`) are left, so the director went to `empty` after the 1 s hold. In the first live test this did not show because the window had been switched back to the expanded view by hand after the share started. Fixed with both measures in [Compact view](#compact-view).

## Profile photos on the cards (added on 2026-12-18)

Participants without a camera were drawn as a card with their initials. Now the card shows their Slack profile photo in the same circle, with the initials as the fallback.

- **Where the photo is:** each tile has an `<img class="c-base_icon">` (selector `tileAvatar`), a 512×512 JPEG from `ca.slack-edge.com`. The state tracker reads its `src` as `avatarUrl`; the URL is never built by hand.
- **Why it cannot be drawn directly:** `ca.slack-edge.com` sends no CORS headers (checked with `curl -H 'Origin: https://app.slack.com'`). Drawing the `<img>` would taint the canvas and break `captureStream()`; loading it with `crossOrigin = "anonymous"` fails to decode, and `fetch()` from the page fails.
- **How:** the service worker fetches it, with a host permission for `https://*.slack-edge.com/*` (any subdomain, in case Slack moves its photos within its CDN), and sends it back as base64; `content/avatars.js` turns it into an `ImageBitmap`, which does not taint the canvas. Each photo is fetched once.
- **Fallback:** a URL outside `*.slack-edge.com`, a failed fetch or no photo leaves the initials. The recording is never affected.

Checked live (version 0.3.2): both cards showed the photos, `toDataURL()` on the canvas still worked (not tainted), and a recording showed them.
