# Status

The Chrome extension (version 0.4.0) composes a Slack huddle live and records it to MP4 with everyone's audio, never loses a recording, and shows profile photos for people without a camera. Phase 3 is done: popup with the steps, a hint in the Slack tab, a reminder when recording starts, a clearer control bar, English and Spanish, the icon, and a release build (`node scripts/build.mjs`), tested live. Next is Phase 4, publishing (license, privacy policy, name, Chrome Web Store), not started. Details in `docs/handoff.md`.

## Log

Newest entries first. One per work session, brief.

- 2026-12-18: Phase 3 steps 2 and 3 done (guidance, English and Spanish, icon, release build), release build tested live.
- 2026-12-18: Profile photos on the cards of participants without a camera (host permission for `*.slack-edge.com`); fixed saving when the extension is reloaded during a huddle (0.3.3).
- 2026-12-18: Phase 3 step 1 done and tested live (auto-save from the main tab, `downloads` permission, recovery panel). Icon added in `assets/`.
- 2026-12-18: Repo pushed to GitHub (nilovelez/slack-recorder) and registered in Guppy. guppy/STATUS.md created. Phase 3 approved, not started.
