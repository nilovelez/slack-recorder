# Phase 1: live composition

Started on 2026-12-17. Phase 0 findings are in [phase-0-recon.md](phase-0-recon.md).

## Architecture

Everything runs in the **huddle window** (the `about:blank` child window that shows the cameras and the screen share), where the extension's content scripts are injected:

| File | World | Role |
|---|---|---|
| `content/selectors.js` | isolated | Every Slack selector |
| `content/huddle-state.js` | isolated | Huddle state from the DOM: participants, cameras, active speaker, screen share and sharer |
| `content/sharer.js` | MAIN | Who is sharing, from React props, written as `data-sr-sharer-*` on the screen share `<video>` |
| `content/layout.js` | isolated | The director: which shot to show |
| `content/compositor.js` | isolated | Draws the shots on a 1920×1080 canvas, clocked from a worker |
| `content/main.js` | isolated | Wiring and diagnostic mode |
| `content/dev-reload.js` + `background/service-worker.js` | isolated / worker | Development reload hook |

The audio lives in the main tab; it is Phase 2.

## The director

- **Screen share active:** the shared screen, fitted (letterboxed) to the frame, with a picture-in-picture camera in the bottom-right corner (20 % of the width): the sharer's camera, or if it is off the current speaker's, or none.
- **Speaker:** a participant becomes the speaker after speaking for **1.5 s** in a row, and stays until someone else qualifies or **5 s** of silence. Their camera fills the frame; without a camera, a card with their initials.
- **Grid:** everyone, in 16:9 cells, centered, with names; the person speaking gets a green border.
- **Shot changes** cross-fade over 400 ms.

Tested in Node with a simulated sequence of states (interjections shorter than the hold, silence back to grid, screen share by someone with and without a camera), and in a live huddle.

## Clock

The compositor draws on ticks from a worker created from a blob URL (`setInterval` at 33 ms inside the worker). Slack's CSP allows `blob:` scripts, and it works in the huddle window (`data-sr-clock="worker"`). If the worker cannot be created, it falls back to page timers.

The compositor reads the DOM every frame for the `<video>` elements (`huddleState.videoFor()` / `screenshareVideo()`) instead of keeping references, since Slack can swap them.

## Diagnostic mode

With `SR.debug` on (the default for now), the huddle window's `<html>` carries:

- `data-sr-version`: loaded extension version;
- `data-sr-state`: huddle state summary;
- `data-sr-shot`: current shot (`grid`, `speaker:<userId>`, `screenshare:<pipUserId>`);
- `data-sr-clock`: clock in use.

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

The main Slack tab stayed visible during these tests. With the compositor in the huddle window it does not depend on the main tab, but the audio (Phase 2) will live there, so Phase 2 has to test the main tab in the background.

CPU: drawing takes about 20 ms per second of the main thread. Chrome's total CPU, from `ps`, varied between 50 % and 127 % across all its processes (Slack, the huddle, the preview), too noisy to isolate the compositor. Still to measure: an on/off comparison, and a modest machine.

## Known issues

- **Brief `empty` shot when the screen share stops.** For a moment Slack's re-render leaves no participant tiles, and the director went `grid → empty → grid` within the same second, fading through the background. Fixed: when the huddle view has no tiles for less than 1 s (`holdEmptyMs`), the compositor skips drawing and the last frame stays on the canvas. Held frames are counted in `data-sr-perf` (`frozenFrames`).
- **Slack switches the huddle window to compact mode when a screen share starts.** Found while testing the fix above: on each new screen share the window shrank to 807×527 and went to the compact view, with no participant tiles. Only the screen share `<video>` (`p-presented_items_pane__screenshare`) and an unidentified floating camera (`p-presented_items_pane__video`) are left, so the director goes to `empty` after the 1 s hold. In the first live test this did not show because the window had been switched back to the expanded view by hand after the share started. Pending decision: switch the view back automatically, or compose the screen share shot from the compact view.
