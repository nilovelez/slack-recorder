# Handoff

Where the project stands and how to pick it up. Last updated on 2026-12-19, after the first Windows tests.

## Status

A Chrome extension (Manifest V3, version 1.0.1, named Huddle Recorder for Slack) that records a Slack huddle opened in Chrome as one composed 1080p MP4, Zoom style:

- **Phase 0, reconnaissance:** done. [phase-0-recon.md](phase-0-recon.md)
- **Phase 1, live composition:** done. [phase-1-composition.md](phase-1-composition.md)
- **Phase 2, recording:** done and tested, including a 31-minute recording. [phase-2-recording.md](phase-2-recording.md)
- **Phase 3, usable by anyone:** done. [phase-3-plan.md](phase-3-plan.md). Step 1 (never lose a recording): [phase-3-step-1.md](phase-3-step-1.md). Steps 2 and 3 (guidance, English and Spanish, icon, release build): [phase-3-steps-2-3.md](phase-3-steps-2-3.md).
- **Phase 4, publishing:** version 1.0.0 submitted to the Chrome Web Store as Unlisted on 2026-12-19 and approved on 2026-12-20 ([store page](https://chromewebstore.google.com/detail/huddle-recorder-for-slack/jhmnhdbcielbgmhknecbmccblclakeom)). [phase-4-publishing.md](phase-4-publishing.md)

The design is in [design.md](design.md), pending ideas in [backlog.md](backlog.md), dead ends and lessons in [lessons-learned.md](lessons-learned.md).

Git: branch `main`, pushed to https://github.com/nilovelez/slack-recorder (public). The project publishes its status to Guppy (`guppy/`, see `CLAUDE.md`).

## What works today

- Huddle state from Slack's DOM (participants, cameras, active speaker, screen share and sharer, compact or expanded view), in the huddle window.
- Director: grid, active speaker (after 1.5 s; back to grid after 5 s of silence), screen share with the sharer's or speaker's camera in a corner; 400 ms cross-fades; empty blips held.
- Compositor: 1920×1080 canvas at 30 fps, clocked from a worker, working with the huddle window covered or minimized.
- Recording: canvas plus the attendees' mixed audio (from the main tab) plus the recording person's microphone (muted when muted in Slack); MP4 H.264 High + AAC, 3 Mb/s video target; chunks written to OPFS by a worker.
- Saving: the main Slack tab downloads each recording when it stops, or on its own when the huddle window goes away while recording (trimmed to the last complete fragment), and deletes it from OPFS once Chrome confirms the download (`downloads` permission). When Slack opens, a panel offers to save or discard anything left behind by a crash or a failed download.
- Participants without a camera are shown with their Slack profile photo (fetched by the extension, host permission `*.slack-edge.com`), or their initials if it cannot be loaded.
- Guidance: popup on the extension icon with the steps, a hint in the Slack tab when the huddle window is not open (with a button that opens it), a non-blocking reminder when recording starts. English and Spanish.
- Release build: `node scripts/build.mjs`, without the development and diagnostic code.
- Control bar in the huddle window: Record, Pause/Resume, Stop, time and size, Preview.
- The Slack desktop app's green frame around shared screens is covered (pixel for pixel, only when detected).
- Shared desktop audio (Slack's "share audio") is recorded, mixed with the voices.
- The huddle window is switched back to its expanded view when Slack makes it compact.

## Known limits

- **The huddle window must stay at least partly visible while recording** (a 10–15 px sliver is enough). Fully covered or minimized, Slack renders no screen share or camera that starts afterwards. Phase 3 will tell users so.
- Not tested: the main Slack tab in the background (the browser automation keeps it "visible"), huddles with many participants, a modest machine, screen sharing by someone else from a window or tab, presenters on macOS or Slack in the browser. Pending tests are listed in [windows-tests.md](windows-tests.md).
- Leaving the huddle or closing its window while recording loses the last 3–4 seconds; when everyone else leaves, the recording goes on until stopped. Both accepted as they are (see [backlog.md](backlog.md#decided)).

## Next step

Phase 4, publishing ([phase-4-publishing.md](phase-4-publishing.md)): version 1.0.0 was submitted to the Chrome Web Store as Unlisted on 2026-12-19 and approved on 2026-12-20; the store link is in the README. Version 1.0.1 was submitted and approved on 2026-12-20, still unlisted. A one-page website in English and Spanish, with the privacy policy, is live at https://huddlerecorder.nilovelez.com/ (GitHub Pages, see the Website section of phase-4-publishing.md; its design system is in [DESIGN.md](../DESIGN.md)). Next: Nilo's video loops and a WordPress picture for the website, uploading the new store screenshots, a meetup group tries it, and it goes public. Version 1.0.1 adds two changes found after the first submission: the presenter's camera when the person recording enlarges their own screen share (Slack's peer "self"), and the control bar moved to the top left of the huddle window. They are version 1.0.1 (`dist/slack-huddle-recorder-1.0.1.zip`, version bumped on 2026-12-19), now the store version. The Windows tests that need only one person passed; the rest are parked ([windows-tests.md](windows-tests.md)) while Nilo uses the extension for real as a beta and gathers feedback. Pending ideas are in [backlog.md](backlog.md).

## How to resume the tests

Test setup used so far: the Mac mini "Bender" records, with Chrome signed in to Slack as the test account (Manuel Stone, Make WordPress workspace); the user joins from another computer (Windows, Slack desktop app) with camera and screen share. Use a DM huddle between the two accounts, not a public channel.

1. In Bender's Chrome, the extension is loaded unpacked from `extension/` (`chrome://extensions`, developer mode). Claude in Chrome is installed and connected; select the macOS browser for the session.
2. The user starts a huddle; in the Slack tab, "Abrir la junta en una ventana nueva" opens the huddle window, where the control bar appears. Opening it needs a real click (the agent can click it with the browser automation).
3. The huddle window is not a tab, so the browser automation cannot see it. From the main Slack tab's JavaScript, get it through Slack's style sheet sync (diagnostic trick, see [phase-0-recon.md](phase-0-recon.md#reaching-the-child-window-from-the-main-tab-diagnostic-only)), then read its `<html data-sr-*>` attributes: `data-sr-version`, `data-sr-state`, `data-sr-shot`, `data-sr-perf`, `data-sr-recording`.
4. **Reload the extension without a human:** set `data-sr-dev-reload` on the huddle window's `<html>`, wait two seconds, close the huddle window and open it again (content scripts only reach windows opened after the reload). Bump `version` in `manifest.json` to check that the new code is the one running.
5. Record and Stop can be clicked from the main tab with `button.click()` on the bar's buttons in the huddle window; the recording lands in `~/Downloads/huddle-<name>-<date>.mp4`.
6. Check recordings with `ffprobe`/`ffmpeg` (installed with Homebrew on Bender, only for development). Helper scripts and test outputs are kept out of the repo, under `/Volumes/Datos/scratch/slack-recorder/`.

Close any other Slack tab in the test browser first: one tab per browser takes the saver role, and a huddle joined from a tab the agent does not control is out of reach. The dev reload hook also works from the main tab (`data-sr-dev-reload` on its `<html>`); after it, reload the Slack tab so it gets the new `saver.js`, and rejoin the huddle (the huddle window may open by itself with a preview and an "Entrar" button, `data-qa="huddle_invite_window_with_preview_content_join_button"`, which a programmatic click accepts).

Things to keep in mind: Slack's `document.open()` on the huddle window erases event listeners added before it (use `MutationObserver`s, or add listeners after the huddle view shows up); the main Slack tab opened before the extension was loaded has no content scripts until it is reloaded, and reloading it leaves the huddle.
