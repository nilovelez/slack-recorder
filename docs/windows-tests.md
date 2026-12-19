# Tests on Windows with the release build

Hand tests on Nilo's Windows computer (Marcianito), with the extension as close as possible to the one users will install, before giving it to a meetup group. Listed on 2026-12-19; results go in the tables below as they are run.

**Parked on 2026-12-19.** The tests anyone can run alone are done and passed. The rest need other people (someone speaking, someone sharing, a third participant) or a real meeting; Nilo starts using the extension for real as a beta and fills them in as the occasions come. The most important pending ones: 16 and 17 (main Slack tab in the background or minimized, which carries the attendees' audio).

## Setup

- **Extension:** the release build, `dist/slack-huddle-recorder-1.0.0.zip`, unzipped to a folder and loaded with "Load unpacked" in `chrome://extensions` (developer mode). It is the same package sent to the Chrome Web Store. Once the store approves it, repeat test 1 with the store version.
- **Recorder:** Chrome on Windows, the only Slack tab open, signed in to the test workspace.
- **Other participant:** a second device (Bender with the Slack desktop app or Slack in Chrome, or a phone), with camera on.
- After each recording, open the file in Windows Media Player and VLC, and check: picture, both voices, the layout, and the length.

## Findings

- **2026-12-19, own screen share enlarged loses the camera.** Sharing from the recording browser, the recording showed the share with the camera in the grid view, but only the share once the share was enlarged (zoom viewer). Cause: Slack gives the local participant `peer = { id: "self" }` with no user ID, and `react-peers.js` skipped peers without one (see [phase-0-recon.md](phase-0-recon.md)). Confirmed with two participants, with the share enlarged and the attendees in a column on the right: the tiles carry `data-huddle-tile-peer-id` "self" and the other participant's peer ID. Fixed on 2026-12-19: `react-peers.js` now writes `data-sr-peer-id="self"` (and the user ID when a component further up has it), and the sharer is found through the "self" tile. Retested the same day with the patched build (56 s recording, two participants): the presenter's camera is in the corner from the first frame of the enlarged own share; after the share stops, speaker full frame, grid after about 5 s of silence, and back to the speaker when talking again.

## Tests

### Getting started

| # | Test | Expected | Result |
|---|------|----------|--------|
| 1 | Install the zip, open the popup | Popup in the Chrome language, icon in the toolbar | |
| 2 | Join a huddle without opening it in a new window | Hint above Slack's "open in a new window" button; its button opens the window | Pass on 2026-12-19 (seen during test 19) |
| 3 | Record, then Stop after 1–2 minutes | Reminder for 12 s, "Saved to Downloads", file plays | Pass on 2026-12-19 (several recordings) |
| 3b | Look at the control bar, idle and while recording, with the window wide and narrow | Top left, inside the purple header strip, not over the title or the video (moved there on 2026-12-19; before, it sat centered over the title) | Pass on 2026-12-19 (wide window, idle and recording); narrow window not needed: idle it only shows Record and Preview, and covering the title while recording or saving is acceptable (Nilo, 2026-12-19) |

### Screen sharing by the other participant

| # | Test | Expected | Result |
|---|------|----------|--------|
| 4 | Full screen from the Slack desktop app on macOS | Screen share layout with the presenter's camera in a corner, no green frame | |
| 5 | A single window (not the whole screen) | Window shown whole and centered, no distortion | |
| 6 | Full screen at another size or scaling (laptop screen, 4K, 150 %) | Scaled to fit, no distortion | |
| 7 | Presenter on Slack in Chrome: share a tab | As above | |
| 8 | Presenter on Slack in Chrome: share a window | As above | |
| 9 | Presenter stops sharing and starts again | Back to the grid, then the share again | |

### The person recording shares their screen

From the same Chrome that records.

| # | Test | Expected | Result |
|---|------|----------|--------|
| 10 | Share a browser tab (for example slides in Google Slides) | The share is recorded; note whether the recorder's own camera appears | Pass on 2026-12-19: tab shown whole, camera in the corner in grid and enlarged |
| 11 | Share a window (for example PowerPoint) | As above || Pass on 2026-12-19: a small window (scaled up a lot) and a very wide, short browser window, letterboxed with no distortion |
| 12 | Share the whole screen | As above; note whether the huddle window shows inside the share (mirror effect) || Pass on 2026-12-19: camera in the corner in both views; the usual tunnel effect when the huddle window is in the shared screen, acceptable. The recorder's own camera is mirrored in Slack's self view but recorded unmirrored, as the others see it |
| 13 | Alone in the huddle, sharing the screen as a demo, for 5 minutes | Recording goes on with nobody else, share and voice recorded | |

### Windows, tabs and focus

| # | Test | Expected | Result |
|---|------|----------|--------|
| 14 | Huddle window mostly covered by another window, a sliver visible, then the other participant starts sharing | Share recorded | |
| 15 | Huddle window minimized, then the other participant starts sharing | Known limit: the share may not be recorded. Note what happens and whether it recovers when the window is restored | |
| 16 | Main Slack tab in the background (another tab active in that window) for 5 minutes, talking | Other participant's voice recorded the whole time | |
| 17 | Main Slack window minimized for 5 minutes, talking | As above | |
| 18 | Huddle window moved to a second monitor | Nothing changes | |
| 19 | While recording, put the huddle back into the Slack tab (close its window or Slack's option to bring it back) | Recording stops and is saved (up to the last few seconds); the hint shows again || Pass on 2026-12-19: after 15 s of recording, closing the huddle window downloaded the recording on its own (missing the last moments, as expected) and the hint showed in the Slack tab |

### People and cameras

| # | Test | Expected | Result |
|---|------|----------|--------|
| 20 | Other participant turns the camera off and on | Profile photo while off, video while on || Pass on 2026-12-19, tested with the recorder's own camera: profile photo while off, video when on, no black frame, back to the photo when off again |
| 21 | A third participant joins late and leaves | Grid adapts both times | |

### Ending and recovery

| # | Test | Expected | Result |
|---|------|----------|--------|
| 22 | Leave the huddle with Slack's button while recording | No prompt, file saved (last 3–4 s lost) || Pass on 2026-12-19. Tried twice: once with no prompt and the recording saved; the other time Chrome's "Leave site?" prompt showed, most likely because the window was closed instead of using Leave (closing is guarded on purpose) |
| 23 | Close Chrome completely while recording, then open Slack again | Recording saved, or the panel offers to save it || Pass on 2026-12-19: Chrome asked to leave the huddle; after confirming, on reopening Slack the recovery panel offered to save the pending recording |
| 24 | A long recording (45–60 min, like a meetup) | File plays to the end; note size and whether the computer struggles | |
