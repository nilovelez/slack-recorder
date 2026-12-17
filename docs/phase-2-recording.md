# Phase 2: recording

Started on 2026-12-17. Phase 1 is in [phase-1-composition.md](phase-1-composition.md).

## Decisions

- **Press Record and it records.** No "where to save" prompt at the start: it would lose the first seconds of a talk.
- **Recording goes to the browser's storage first.** `MediaRecorder` chunks are written to the origin private file system (OPFS) as they come, so a two-hour meetup does not sit in memory and what was recorded survives a crash.
- **Saved to disk when recording stops**, to the browser's downloads folder, with no prompt (unless the person has Chrome set to ask where to save each file). Choosing a folder in the extension settings is in the [backlog](backlog.md).
- **MP4 (H.264 + AAC) when the browser supports it**, WebM otherwise. No conversion step.
- **ffmpeg is only used to check recordings during development.** The extension needs nothing besides Chrome.

## Reconnaissance (2026-12-17)

Checked from the main tab's JavaScript on the live huddle window, Chrome 159 on macOS:

| Question | Answer |
|---|---|
| Can the huddle window reach the attendees' audio? | Yes. The huddle window's `window.opener` is the main tab, which holds `<audio data-qa="p-huddle_audio">`. Its `MediaStream` plugged into an `AudioContext` created in the huddle window carried signal (peak 0.10 while someone spoke) |
| Microphone of the person recording | `navigator.permissions` reports `microphone: granted` for Slack's origin, so `getUserMedia` will not prompt. Inputs on the test machine: the remote desktop's virtual microphone |
| Is the person recording muted in Slack? | In the huddle toolbar, the mute button's icon is `[data-qa="huddle_mic_icon_mute"]` while the microphone is on and `[data-qa="huddle_mic_icon_unmute"]` while muted (its `aria-label` switches between "Silenciar el micrófono" and "Volver a activar el micrófono"). The own tile (`data-huddle-tile-peer-id="self"`) also drops the `p-huddle_peer_tile__name_overlay--unmuted` class |
| MP4 in `MediaRecorder` | `video/mp4;codecs=avc1.640028,mp4a.40.2` and `video/mp4` supported; `video/mp4;codecs=avc1,mp4a` not. WebM (VP9 or H.264 + Opus) supported too |
| OPFS in the huddle window | Available (`navigator.storage.getDirectory()`), 11 GB quota on the test machine; writing chunks with `createWritable()` works |
| Download without a prompt | A blob URL of the OPFS file clicked as `<a download>` in the huddle window saved it straight to `~/Downloads` |

## Implementation

| File | Role |
|---|---|
| `content/audio.js` | Web Audio mix in the huddle window: the attendees' `MediaStream` from the main tab's `<audio>` (through `window.opener`, re-checked every 2 s in case Slack replaces it) plus the recording person's microphone (`getUserMedia` with echo cancellation), whose gain drops to 0 while they are muted in Slack |
| `content/recorder.js` | `MediaRecorder` on the canvas (`captureStream(30)`) plus the mixed audio track, MP4 H.264 + AAC at 3 Mb/s video (target; see below) / 128 kb/s audio, 1 s chunks. A blob worker writes them to OPFS (`slack-recorder/`) with `createSyncAccessHandle()`, which writes in place; `createWritable()` only commits on close, so a closed window would lose everything. On stop, the file is clicked as `<a download>` into the downloads folder. Files older than a day are removed from OPFS when a new recording starts |
| `content/controls.js` | Floating bar at the top of the huddle window: Record, Pause/Resume, Stop, elapsed time and size, Preview. While recording, closing the huddle window asks for confirmation |
| `content/preview.js` | The preview popup, now opened from the bar |

The file name comes from the huddle window title: `huddle-<channel or person>-<YYYY-MM-DD-HHMM>.mp4`.

## First recording (2026-12-17)

DM huddle, screen share then camera, a pause in the middle, stopped from the bar. Saved with no prompt to `~/Downloads/huddle-nilo-wceu-lead-org-2026-12-17-1956.mp4`, 21.6 MB.

- ffprobe: H.264 1920×1080 and AAC stereo 48 kHz; 43.36 s video, 43.24 s audio; 1266 frames, 29.2 fps on average; 4.0 Mb/s overall. VLC reads it as a regular MP4.
- **Pause:** the only gap in the video timestamps is 0.16 s at 34.7 s, so the paused time is cut out, as intended.
- **Audio:** about −20 to −25 dB mean while people spoke. Stretches of digital silence (−90 dB) where the speaker kept quiet on purpose to bring up the grid: Slack sends pure silence, not room noise, while nobody speaks. They are not the pause, since the video kept changing over them.
- Reported by the user: screen share quality very good; the speaker's camera somewhat softer (Slack sends it at 960×540) but more than acceptable, above all as the small corner picture.
- **Problem:** a thin green frame around the shared screen, a few pixels wide on all four edges. The compositor draws nothing green in the screen share shot (green is only the speaker highlight in the grid), so it comes in the screen share video itself. See [The green frame](#the-green-frame).

### The green frame

- The presenter (Slack desktop app on Windows, sharing a whole 1920×1080 screen) sees a `#00F533` frame, exactly 3 px wide, drawn around the shared screen while sharing; a screenshot of their own screen shows it, so it is an overlay on the screen that the screen capture picks up.
- In the received video (1920×1080), on all four edges, pixels 0–2 are that green (`#00f534`, `#00f331`…), and pixels 3–4 still carry dark green from H.264 chroma bleeding (`#004000`, `#04270d`). Clean content starts at pixel 5.
- Slack's own UI does not hide it: the `<video>` has `object-fit: contain` and no clipping on it or its containers. It shows at about 650 px wide in the huddle window, where the 3 px frame shrinks below a pixel, which is why it goes unnoticed in meetings.
- **Fix:** every 2 s the compositor reads 16 pixels one pixel in from the four edges of the screen share (4 per edge); if at least 14 are that green (G > 170, R < 90, B < 120), it covers 5 source pixels on each side in black and draws the rest at the same scale. A 1920×1080 share stays pixel for pixel, with no rescaling; a share of another size is scaled anyway, and the 5 px are counted in source pixels. Shares without the frame are not touched. Live check (1920×1080 share from the Slack desktop app on Windows): source pixels 0–4 green and dark green, canvas pixels 0–4 black on all four edges, and from pixel 5 on the canvas matches the source exactly.

## Long recording (2026-12-17)

30.9 minutes, DM huddle, the huddle window minimized the whole time, the presenter sharing a screen most of it and away from the camera for the first quarter of an hour. Stopped from the bar by the agent.

| Elapsed | Size | Compositor | Audio | Chrome, all processes |
|---|---|---|---|---|
| 13.3 min | 38 MB | 30.3 fps, window hidden | attendees connected, microphone on | 2.25 GB, 66 % CPU |
| 18.1 min | 99 MB | 30.3 fps | connected | 2.36 GB, 59 % CPU |
| 20.4 min | 187 MB | 30.3 fps | connected | |
| 27.8 min | 468 MB | 30.3 fps | connected | |
| 30.9 min | 576 MB | 30.3 fps | connected | |

- **Saved in about 1 s** after Stop: 576 MB to `~/Downloads/huddle-nilo-wceu-lead-org-2026-12-17-2018.mp4`.
- ffprobe: H.264 High 4.0 1920×1080 and AAC LC stereo 48 kHz; video 1854.04 s, audio 1853.97 s; 53 335 frames, **28.8 fps** on average with the huddle window hidden; no gap over 0.2 s in the video timestamps; a keyframe every ~3.5 s.
- The display of the test machine turned off for about six minutes (the system itself did not sleep, the remote desktop app prevents it). Nothing shows in the recording.
- Memory stayed flat: Chrome's total resident memory barely moved (2.25 → 2.36 GB), since chunks go to OPFS.
- **Size depends on the content:** about 0.6 MB a minute (0.1 Mb/s) while nothing moved, and about 37 MB a minute (5 Mb/s, above the 4 Mb/s target) from minute 17 on, with moving content on the shared screen. Worst case around 2.2 GB an hour. **Changed afterwards to a 3 Mb/s target**, so the overshoot stays under 5 Mb/s, the usual ceiling for uploads such as WordPress.tv: about 1 GB for a 40-minute talk. Resolution stays at 1080p, like Zoom's default, whatever the size of the shared screen.
- **The main tab in the background could not be tested:** even with another tab in front, the Slack tab reported `visible`, most likely because the browser automation keeps the tab it controls active. To test by hand, without the automation attached.

### Stale screen share in a hidden window (fixed)

After the presenter stopped sharing, the last minute of the recording stayed on the screen share shot: an empty background with the camera in the corner, instead of the grid or the speaker. With the huddle window minimized, Slack had left the screen share `<video>` in the DOM, still with its `MediaStream` but with no video track (0×0). The tracker only checked that the element existed.

Fix: a `<video>` (screen share or camera) only counts if its stream has a video track whose `readyState` is `live`, and the state is re-read every second as well, since a track can end without any DOM change. Checked on the stale element (rejected) and the live camera (kept), and then live: a share stopped with the huddle window minimized left the same empty `<video>` (0×0, no tracks) in the DOM, and the shot went from `screenshare` to `grid` within a couple of seconds.

### Screen shares and cameras that start while the huddle window is hidden

With the huddle window minimized, a new screen share is **not rendered**: Slack reported the share, but the window kept only the empty `<video>` left by the previous one (0×0, no tracks), so there was nothing to record. As soon as the window was restored, the share appeared (1920×1080, live track) and the shot switched to it.

Tested further the same day, logging every second from the main tab whether the huddle window was visible and whether the screen share and the camera had a live track:

| Time (UTC) | Action | Result |
|---|---|---|
| 20:35:50 | camera off, window minimized | camera `<video>` empty |
| ~20:36 | camera on again, still minimized | **not rendered** |
| 20:36:06 | window restored | camera live at once |
| 20:37:57 | window covered by another window (not minimized) | `hidden` |
| ~20:38 | screen share started, window covered | **not rendered** |
| 20:38:13 | camera off, window covered | camera `<video>` empty |
| ~20:38 | camera on again, still covered | **not rendered** |
| 20:38:26 | window uncovered | screen share and camera live at once |

**While the huddle window is not visible on screen, covered or minimized, Slack renders nothing that starts afterwards**, neither screen shares nor cameras. What was already playing keeps coming.

**A sliver is enough.** With another window covering all but a vertical strip of about 10–15 px on the left of the huddle window, Chrome kept reporting it `visible`, and a new screen share (20:42:42 and 20:42:58) and a camera turned back on (20:42:50) were rendered at once. Chrome only reports a window hidden when none of it shows: minimized, fully covered, or on another desktop.

Decision for the first version: tell the person recording to keep the huddle window visible, even if small or mostly covered, and not to minimize it. Decided on 2026-12-17.

### Shared desktop audio

The presenter shared a full screen with a game and Slack's "share audio" option on, and fired a couple of shots during a 66-second recording. The screen share stream carries only a video track; the desktop audio arrives mixed into the same single `remote audio` track as the voices, which the recording already takes. In the file: a steady low background (about −60 dB, where Slack otherwise sends pure silence) and loud peaks around 50–60 s. The presenter listened to it and confirmed the game sound is there.

### Audio and video sync

The presenter clapped three times twice early on and three times at the end, after stopping the share.

- Early claps: the audio shows three sharp peaks at 737.3, 738.3–738.5 and 739.8–740.0 s. In the corner camera (camera at about 15 fps, so each frame is repeated), the hands meet at about 738.6–738.9 and 739.3–739.5 s, which would put the audio **about 0.3–0.4 s behind the video**. Rough: motion blur and the low camera frame rate make the contact frames hard to pin down.
- End claps: barely audible in the recording (a few weak peaks around 1836 s). The presenter clapped behind a Shure SM58, whose cardioid pattern rejects sound from behind, and Slack's noise suppression removed what was left. Not usable for sync.
- A likely cause, if confirmed: the attendees' audio is one mixed stream played through Slack's jitter buffer, with no lip sync to the camera videos, which the compositor draws as soon as they decode.
- The presenter judged sound and picture quality more than acceptable for meetup recordings, and the sync was accepted as it is.
