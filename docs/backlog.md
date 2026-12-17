# Backlog

Ideas and pending items that are not part of the current phase.

- **Profile photo for participants without a camera.** Instead of a name card with initials, show the participant's Slack profile photo. Check first whether drawing the avatar image (served from another origin) taints the canvas and breaks `captureStream()` / `MediaRecorder`; if it does, try loading it with `crossOrigin = "anonymous"` or fetching it as a blob. Requested on 2026-12-17.
- **Choose where recordings are saved.** Phase 2 saves to the browser's downloads folder with no prompt, because asking where to save when pressing Record loses the first seconds of a talk. Later: an option in the extension settings to pick a subfolder of Downloads (`chrome.downloads`) or any folder chosen once in advance (`showDirectoryPicker`, handle kept in IndexedDB). Requested on 2026-12-17.
- **A Slack Marketplace app.** A Record button in the huddle itself, like Zoom's, with a "this conversation is being recorded" notice for everyone and a local recording, would be the best experience. To research in a later phase, after the Chrome extension MVP: what Slack apps are allowed to do under the Marketplace terms, and whether any API gives access to huddle media. First assessment (not researched yet): Marketplace apps work through the Slack API, which gives no access to huddle audio or video streams (Recall.ai only gets audio, through a bot that joins as a user), and the desktop app, built on Electron, does not load third-party extensions. Requested on 2026-12-17.
- **Test the less tidy cases of screen sharing.** So far only a full 1920×1080 screen shared from the Slack desktop app on Windows has been tested. To test: sharing a single window, a browser tab or another app (does Slack send a video the size of what is shared, or 1920×1080 with bars?); other screen sizes and scaling (4K, laptop screens); the presenter on the Slack desktop app (Windows and macOS) and on Slack in the browser; and the person recording being the presenter, sharing from the same browser. The green frame fix (Phase 2) only acts when it finds the frame, so these tests also tell where it appears. Requested on 2026-12-17.
- **Test the stale screen share fix live.** Stop a screen share with the huddle window minimized and check that the shot leaves the screen share within about a second. Noted on 2026-12-17.
- **Test the main Slack tab in the background.** It holds the attendees' audio. The browser automation kept it `visible` during the long test, so it has to be tested by hand. Noted on 2026-12-17.
- **Recording notice for participants.** Phase 3 already plans reminding the person recording to announce it. A stronger option: post an automatic message in the huddle thread when recording starts and stops.

## Decided

- **Resolution: 1080p.** Like Zoom's default. The canvas is always 1920×1080, so a 4K screen share is scaled down to it. No 720p option for now. Decided on 2026-12-17.
- **Audio and video sync: accepted.** A rough measure suggested the audio 0.3–0.4 s behind the video; the user judged the recordings good as they are. Decided on 2026-12-17.
- **Green frame: fixed in Phase 2**, see [phase-2-recording.md](phase-2-recording.md#the-green-frame).
