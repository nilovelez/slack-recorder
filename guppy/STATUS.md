# Status

The Chrome extension (version 0.3.3, unpacked, debug mode) composes a Slack huddle live and records it to MP4 with everyone's audio; participants without a camera show their Slack profile photo. Phase 3 step 1 is done: the main Slack tab saves each recording to Downloads (also when the huddle window closes while recording), deletes it from browser storage once Chrome confirms the download, and offers to recover anything left behind. Next is step 2, guidance for non-technical users (see `docs/phase-3-plan.md`), then step 3, the release build. Details and test setup are in `docs/handoff.md`.

## Log

Newest entries first. One per work session, brief.

- 2026-12-18: Profile photos on the cards of participants without a camera (host permission for `*.slack-edge.com`); fixed saving when the extension is reloaded during a huddle (0.3.3).
- 2026-12-18: Phase 3 step 1 done and tested live (auto-save from the main tab, `downloads` permission, recovery panel). Icon added in `assets/`.
- 2026-12-18: Repo pushed to GitHub (nilovelez/slack-recorder) and registered in Guppy. guppy/STATUS.md created. Phase 3 approved, not started.
