# Phase 3, step 1: never lose a recording

Plan: [phase-3-plan.md](phase-3-plan.md), section 1.

## Does a recording cut short still play?

Checked on 2026-12-18, offline, before writing any code.

### File structure

Chrome's `MediaRecorder` writes a fragmented MP4: `ftyp`, then `moov` (the header, 1.2 KB), then pairs of `moof` (fragment header) + `mdat` (fragment data), about one pair every 3.3 seconds (1–1.5 MB each at 3 Mb/s). There is no index at the end (`mfra`) and nothing is rewritten when the recording stops. The recorder appends each 1-second chunk to the OPFS file in place, so a file left behind by a crash is exactly a complete recording cut at some byte.

To simulate it, a 65.9-second recording (`huddle-…-2127.mp4`, 24.7 MB, 19 fragments) was cut with `head -c` at different points and read with `ffprobe` and `ffmpeg -f null` (scratch: `/Volumes/Datos/scratch/slack-recorder/trunc/short/`).

| Cut | Result |
|---|---|
| Complete file (reference) | 65.9 s. |
| At a fragment boundary (before a `moof`) | Plays: 59.5 s, audio and video. |
| Inside an `mdat` | Plays: video up to 60.9 s; ffmpeg warns "partial file" for the last fragment. |
| Inside a `moof` | **Does not open**: "trun sample count 172 exceeds the 138 samples the input can hold", "error reading header". |
| Inside the first fragment | Opens, 1.8 s of video. |
| Header only (`ftyp` + `moov`) | No video. |

The complete file also logs "non monotonically increasing dts" warnings from the null muxer used for the check; they appear in every cut and do not affect playback.

### Conclusion

A recording cut short is recoverable, but not always as it is: a cut inside a `moof` makes the whole file unreadable. **Recovery repairs the file first:** it walks the top-level boxes and truncates the file at the end of the last complete `moof` + `mdat` pair, which always gives a valid file (like the "fragment boundary" row). At most the last ~3 seconds are lost. This needs no library: box sizes are in the first 8 bytes of each box, and the download takes a `slice()` of the file up to that point, so the file in OPFS is not modified.

## Design (as built, version 0.3.1)

| Piece | What it does |
|---|---|
| `content/store.js` | OPFS helpers shared by both windows. Each recording is a media file plus a `<file>.json` sidecar with its state: `recording`, `finished`, `downloading` or `failed`. `playableLength()` walks the top-level MP4 boxes and returns the end of the last complete `moof` + `mdat` pair. |
| `content/recorder.js` (huddle window) | Holds a Web Lock named after the file while it records and writes the sidecar only once the lock is held. On Stop it closes the file, sets the state to `finished` and releases the lock. It no longer downloads anything, and nothing is deleted by age. File names get `-2`, `-3`… if a recording with the same name is still in OPFS. |
| `content/saver.js` (main Slack tab) | One tab per browser takes the saver role (Web Lock `slack-recorder:saver`). It scans OPFS when Slack loads and every 3 s. A `recording` file whose lock is held is watched (a lock request waits for it); when the lock is released it downloads the file, trimmed to its playable length if the state is still `recording`. A `finished` file is downloaded at once. On load, anything left behind (an unlocked `recording`, a `downloading` file whose download Chrome cannot confirm, a `failed` one, or a file with no sidecar) goes to a panel at the bottom right with **Save to Downloads** and **Discard** (which asks for confirmation). |
| `background/service-worker.js` | Starts the download with `chrome.downloads.download()` (the `blob:` URL created by the content script in Slack's origin works) and answers status queries by download id, `blob:` URL or file name. It keeps no state. |

The Web Lock is what tells "still recording" from "cut short": Chrome releases a lock when its document goes away, whether the window was closed, Slack closed it on leaving, or the renderer crashed.

**Downloads are started by the extension, not by the page.** The first live test started them from the page with `<a download>`, and Chrome asked "download multiple files?" the second time the page downloaded something with no click of its own. Downloads started with `chrome.downloads.download()` do not get that prompt. The page path stays as a fallback if the service worker cannot be reached.

## Live tests

On 2026-12-18, Bender, DM huddle between the test account and the user, version 0.3.0 then 0.3.1.

| Test | Result |
|---|---|
| Recordings from Phase 2 left in OPFS (no sidecar) | Panel on load, "A recording was left in the browser storage". **Save to Downloads**: downloaded, confirmed and removed from OPFS in 2 s; byte-identical to the original. Same again with the extension starting the download (0.3.1). |
| **Discard** | After the confirmation (clicked by the user, since the dialog blocks the browser automation), the file was removed. |
| Record 15 s, Stop | The main tab downloaded it right away (14.5 s, audio and video), then removed it from OPFS. |
| Record, close the huddle window | Chrome showed the extension's "Leave site?" prompt (expected, it guards closing by hand). After confirming, the main tab saved it on its own, trimmed: 10.4 s of about 14, decodes cleanly. |
| Record, Slack's "Salir de la junta" (leave) button | Slack closed the window with no prompt; the main tab saved it on its own, trimmed: 10.4 s of about 12. |
| Record, reload the main Slack tab (simulated crash) | The huddle window died with it. After the reload the panel said "A recording was interrupted"; **Save to Downloads** gave 10.3 s, decodes cleanly. |
| Record, the other participant leaves | Slack keeps the huddle and the window open with one person, so the recording goes on. Stop then saved 6 min 12 s normally. |

At the end OPFS was empty.

### Limits found

- **Leaving or closing loses the last seconds.** The window is gone before the recorder can stop cleanly, so the file is trimmed to the last complete fragment: up to about 3.3 s plus the last 1-second chunk. In practice that is the "goodbye" at the very end. Accepted on 2026-12-19: not worth catching the leave button (see [backlog.md](backlog.md#decided)).
- **Nothing ends a recording when everyone else leaves.** The person recording has to press Stop or leave. This is intended: someone may record a demo with nobody else in the huddle (decided on 2026-12-19, see [backlog.md](backlog.md#decided)).
- **A "Leave site?" prompt in the huddle window freezes the main tab too** (they share a renderer) until it is answered.

### Fix after the tests: the extension reloaded or updated while Slack is open

Found on 2026-12-18 (version 0.3.2). Reloading the extension leaves the main tab's `saver.js` orphaned: it keeps running but can no longer reach the extension (`chrome.runtime.id` is undefined). It fell back to downloading from the page, which worked, but could not confirm the download, marked it `failed` after 60 s and would have asked to save it again on the next load. The same happens when the Chrome Web Store updates the extension during a huddle.

Version 0.3.3: an orphaned saver leaves the recording as `downloading`, and on load both `downloading` and `failed` recordings are first looked up in Chrome's downloads by file name; only one that is not found complete goes to the panel. Checked live: the recording left by the orphaned saver was confirmed and removed on the next load, with no panel.
