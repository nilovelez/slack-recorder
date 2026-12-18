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

A recording cut short is recoverable, but not always as it is: a cut inside a `moof` makes the whole file unreadable. **Recovery repairs the file first:** it walks the top-level boxes and truncates the file at the end of the last complete `moof` + `mdat` pair, which always gives a valid file (like the "fragment boundary" row). At most the last ~3 seconds are lost. This needs no library: box sizes are in the first 8 bytes of each box, and OPFS sync access handles can `truncate()` in place.

## Watching the download (`downloads` permission)

Decided on 2026-12-18 (see the plan): the download is still started from the page with `<a download>`, and the service worker watches it with `chrome.downloads` to delete the OPFS file when Chrome reports it complete. Still to check in the implementation: that `chrome.downloads.onCreated` / `onChanged` see a download started by a content script from a `blob:` URL in Slack's origin, and how to match it to the recording (by file name).
