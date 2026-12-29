# Status

Huddle Recorder for Slack (formerly Slack Huddle Recorder), version 1.0.0: the Chrome extension composes a Slack huddle live and records it to MP4 with everyone's audio, never loses a recording, and guides non-technical users, in English and Spanish. Phase 4 (publishing) is prepared: GPL-2.0-or-later license, README, privacy policy, Chrome Web Store listing and images (`store/`), and the release zip. Version 1.0.0 was submitted to the Chrome Web Store as Unlisted on 2026-12-19 and approved on 2026-12-20; the store link is in the README. Since then, two fixes on `main` (own enlarged screen share kept the presenter's camera out; control bar moved to the top left), now version 1.0.1. Single-person Windows tests passed; the rest are parked while Nilo uses it for real as a beta. Version 1.0.1 approved in the store on 2026-12-20; the listing is now public. The bilingual website with the privacy policy is live at huddlerecorder.nilovelez.com (GitHub Pages), with its design system in `DESIGN.md`. Its opening shows real video. Next: gather feedback from real use. Details in `docs/handoff.md`.

## Log

Newest entries first. One per work session, brief.

- 2026-12-29: The store listing is public. Its new texts, screenshots and links were checked live on 2026-12-27.
- 2026-12-24: New opening for the store descriptions (it repeated the summary shown above it), without mentioning meetup groups; README too.
- 2026-12-24: Real video in the website's opening (Nilo's loops and slide). New promo tile and social images, one per language, around a video editor's timeline; screenshots 2 and 3 with the same pictures.
- 2026-12-24: Store screenshots redone in English and Spanish, one idea each; Nilo chose four: record button, whole huddle, shared screen, saved on the computer.
- 2026-12-24: Website redesigned (always dark, one accent, details instead of store slides) and `DESIGN.md` written. Later that day: new opening, official store badge, and shots that fade like the recorded video. Video loops and a WordPress picture still to come from Nilo.
- 2026-12-21: Website written: one-page landing in English and Spanish plus the privacy policy, built by `scripts/build-site.mjs` and deployed to GitHub Pages by `pages.yml`.
- 2026-12-20: Version 1.0.1 approved and live in the Chrome Web Store (unlisted).
- 2026-12-20: Version 1.0.1 submitted to the Chrome Web Store; waiting for Google's review.
- 2026-12-20: Google approved version 1.0.0 (unlisted); store link added to the README and docs.
- 2026-12-19: Windows tests with the release build: fixed the presenter's camera on an enlarged own screen share (peer "self") and moved the control bar; single-person tests passed, the rest parked; real beta use starts.
- 2026-12-19: Slack Marketplace app researched and dropped (no API access to huddle media). Windows test list written (`docs/windows-tests.md`).
- 2026-12-19: Backlog cleaned up: dropped folder choice, stop on leave or when alone, window recovery, hidden-window notification and recording notice, with the reasons under Decided.
- 2026-12-19: Version 1.0.0 submitted to the Chrome Web Store as Unlisted; waiting for Google's review.
- 2026-12-18: Phase 4 prepared: renamed to Huddle Recorder for Slack, version 1.0.0, license, README, privacy policy, store listing and images.
- 2026-12-18: Phase 3 steps 2 and 3 done (guidance, English and Spanish, icon, release build), release build tested live.
- 2026-12-18: Profile photos on the cards of participants without a camera (host permission for `*.slack-edge.com`); fixed saving when the extension is reloaded during a huddle (0.3.3).
- 2026-12-18: Phase 3 step 1 done and tested live (auto-save from the main tab, `downloads` permission, recovery panel). Icon added in `assets/`.
- 2026-12-18: Repo pushed to GitHub (nilovelez/slack-recorder) and registered in Guppy. guppy/STATUS.md created. Phase 3 approved, not started.
