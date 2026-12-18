# Phase 3: usable by anyone (plan)

Approved on 2026-12-17. Done on 2026-12-18: step 1 in [phase-3-step-1.md](phase-3-step-1.md), steps 2 and 3 in [phase-3-steps-2-3.md](phase-3-steps-2-3.md).

**Goal:** someone from a meetup group, with no technical background, installs the extension, joins the huddle in Chrome, presses Record and ends up with the MP4 in Downloads, without losing the recording if something goes wrong.

**Principle:** ask for as few extra permissions as possible.

## 1. Never lose a recording

- **Stop and save on its own** when the person recording leaves the huddle or the huddle ends. Today the huddle window would close and the recording would stay in OPFS, never downloaded. Detect the exit (the leave button, or the huddle state going away) and save before the window closes.
- **Recover an interrupted recording** (Chrome crash, window closed by mistake, computer off). What was recorded stays in OPFS (`slack-recorder/` in Slack's origin). Next time Slack opens, offer "Save the interrupted recording". First check that an MP4 cut short by MediaRecorder still plays (it is fragmented, so it should up to the last complete fragment). OPFS belongs to Slack's origin, so the recovery UI has to live in a Slack page, not in the extension popup.
- **Delete each file once it is really in Downloads.** Decided on 2026-12-18: the extension asks for the `downloads` permission as a required permission (shown at install as "Manage your downloads"). The download is still started from the page; the service worker watches it with `chrome.downloads` and, when Chrome reports it complete, the file is deleted from OPFS. Nothing is deleted by age any more (Phase 2 deleted files older than 24 hours because the page cannot tell when a download finishes).
- **Safety net on every Slack load:** check OPFS for anything left behind (a recording cut short, or a download that failed or never completed) and offer to save it or discard it.

## 2. Guidance for non-technical users

- **Popup on the extension icon** with the steps: Slack in Chrome → join the huddle → "Abrir la junta en una ventana nueva" → Record → keep the huddle window visible (a sliver is enough, never minimized or fully covered).
- **Hint in the Slack tab:** when a huddle is active but its window is not open, a small note next to the huddle bar: "To record, open the huddle in a new window". Needs the content scripts in the main tab (fine for users, who install the extension before joining).
- **Reminder when recording starts:** a non-blocking notice that goes away on its own, so no second of the talk is lost: announce the recording to attendees (WordPress code of conduct, GDPR) and keep the huddle window visible. Decided on 2026-12-17: non-blocking, not a confirmation.
- **Clearer control bar:** visible states, and after stopping, "Saved to Downloads: <file>.mp4".

## 3. Release build

- **A packaging script** that builds the extension `.zip` **without** diagnostic mode, the hidden canvas and the development reload hook, keeping the development version as it is.
- **Name and icon:** the user will design the icon later.
- **Languages:** English and Spanish through `chrome.i18n`, ready for more.

## Out of this phase

- **Phase 4, publishing:** GitHub repository, license (GPL proposed, like WordPress), Chrome Web Store listing, privacy policy, user README.
- **Backlog:** see [backlog.md](backlog.md), including the system notification when the huddle window gets hidden (left out to avoid the notifications permission).

## Way of working

Steps in order (1 → 2 → 3), each documented, tested in a real huddle and committed. Tests will include leaving the huddle while recording and closing the window on purpose.
