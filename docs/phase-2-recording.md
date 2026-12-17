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
