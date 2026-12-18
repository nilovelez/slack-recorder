# Slack huddle recorder with automatic composition (browser extension)

## Context

- End goal: let WordPress meetup groups that have a channel in the Make WordPress Slack hold their meetups in Slack huddles and record them easily, with no technical person and no editing afterwards.
- The Make WordPress Slack is a paid workspace (huddles of up to 50 participants).
- Since 2024 the Community Team no longer lends Zoom accounts to meetup organizers, so Slack huddles are a natural option.

## What we want

A result as close as possible to a paid Zoom recording: you press "Record" and when you finish you have an already composed video.

- If nobody stands out, everyone is shown in a grid.
- If someone is speaking or highlighted, that person is shown.
- If someone shares their screen, the shared screen is shown large, with the presenter's video in a corner.
- The audio of the presenter and of the attendees is recorded.

## What exists today (researched in December 2026)

- **Slack does not record huddle video natively.**
- **The Slack API gives no access to huddle audio and video streams.** This cannot be built as an app or plugin inside Slack.
- **Recall.ai (Slack huddles API):** audio, transcription and events only, no video. It also works through a bot that joins the workspace as a user and can join huddles automatically. Not viable in Make WordPress.
- **Generic extensions** (Loom, Claap, Audia, "Meeting Recording", etc.): they record the tab, the window or the screen, and some transcribe. None of them separates the streams or does its own composition. **Recording the tab as is is NOT what we want**: any tool already does that.

## Proposed approach

A **Chrome extension (Manifest V3)** that works with the huddle open in Chrome (`app.slack.com`), not in the Slack desktop app.

### Key idea

With the huddle open in the browser, each video stream is a `<video>` element in the DOM: one per visible camera and another one for the shared screen. A content script can:

1. **Find the huddle `<video>` elements** and tell which one is the shared screen and which one is each camera, with its participant.
2. **Detect who is speaking** from Slack's visual indicator (tile border or highlight), using a `MutationObserver` on the huddle DOM.
3. **Detect the view state:** grid, highlighted speaker or shared screen.
4. **Compose on its own `<canvas>`** (for example 1920×1080 at 30 fps), drawing the `<video>` elements with `drawImage` according to the layout rules, without relying on Slack's UI composition.
5. **Record** `canvas.captureStream()` together with the audio:
   - the attendees' audio, which is the tab's audio (`chrome.tabCapture`, or `video.captureStream()` / `srcObject` of the page's audio elements);
   - the microphone of the person recording, which is not in the tab audio and must be mixed in with the Web Audio API.
6. **When finished**, produce a downloadable file: WebM with `MediaRecorder`; if MP4 is needed, convert it afterwards, for example with ffmpeg.wasm.

### Layout rules (first version)

| Detected state | Composition |
|---|---|
| Screen share active | Screen large (fitted to 16:9) + presenter video in a corner (whoever shares or, failing that, whoever speaks) |
| Someone speaking, no screen share | Speaker video full screen (with a minimum hold time to avoid constant jumps) |
| Nobody highlighted | Grid with all visible videos |
| Participant without camera | Card with their name or avatar |

Transitions must be smooth. To avoid switching shots on every interjection, apply a threshold, for example 1.5 to 2 s of speaking, before switching.

## Work plan

### Phase 0: reconnaissance (first and most important)

Minimal prototype that, in a real huddle open in Chrome:

- logs the huddle `<video>` elements to the console with their size, whether they have `srcObject` and which participant they belong to;
- identifies the shared screen `<video>`;
- logs "who is speaking" changes according to the DOM.

This confirms that Slack exposes what we need. The selectors found must be documented and isolated in a single module (`selectors.js`), because they are what will break when Slack changes its UI.

Status: done manually in December 2026, see [phase-0-recon.md](phase-0-recon.md).

### Phase 1: live composition

- Canvas compositor with the layout rules.
- Preview in an extension window or panel to check the composition live.

Status: done in December 2026, see [phase-1-composition.md](phase-1-composition.md).

### Phase 2: recording

- Audio mix (tab + microphone).
- `MediaRecorder` on the canvas and the mixed audio.
- Record, pause and stop buttons in the popup or a floating bar; file download when finished.

Status: done in December 2026, see [phase-2-recording.md](phase-2-recording.md).

### Phase 3: use by non-technical people

- A single button and sensible defaults.
- Automatic notice that recording is in progress (consent); at the very least, remind the person recording to announce it in the channel.
- Later: direct upload to wherever it is published (for example WordPress.tv or YouTube).

Status: planned, see [phase-3-plan.md](phase-3-plan.md).

## Known risks and limitations

- **Fragility of the Slack DOM:** classes and structure can change. Mitigation: centralized selectors, stable attributes (`data-qa`, `aria-*`) rather than generated classes, and a diagnostic mode.
- **Slack only sends what is visible:** if the huddle is in a small window or some tiles are not visible, Slack lowers the resolution or stops sending those videos. Record with the huddle expanded and a large window. Investigate whether the view or the resolution can be forced.
- **Mixed audio:** the attendees' audio most likely arrives as a single mix, so who is speaking is known from the visual indicator, not from the audio.
- **Background tab:** Chrome may throttle `requestAnimationFrame` in hidden tabs. Compose from a worker, an offscreen document or with timers, and test it.
- **Performance:** composing at 1080p/30 fps while encoding uses CPU. Test on modest machines.
- **Terms of use and privacy:** only what the client itself receives is recorded, without intercepting WebRTC or modifying traffic. Even so, the extension must make it clear when it is recording, because of the WordPress code of conduct and the GDPR.
- **Chrome or Chromium only:** it does not work in the Slack desktop app.

## Open questions

- ~~What stable attributes does the huddle DOM offer today to identify participants, who is speaking and the shared screen?~~ Answered in [phase-0-recon.md](phase-0-recon.md); who is sharing comes from React props, not from DOM attributes.
- Can the UI be made to keep the presenter's video at good resolution while the screen is shared?
- ~~Final format: WebM directly, or MP4 conversion in the browser?~~ Answered in [phase-2-recording.md](phase-2-recording.md): Chrome's `MediaRecorder` writes MP4 (H.264 + AAC) directly, with no conversion.
- Where and how will the meetup recordings be published?
