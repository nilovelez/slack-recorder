# Phase 4: publishing

Started on 2026-12-18. Goal: anyone can install the extension from the Chrome Web Store.

## Decisions (2026-12-18)

| Topic | Decision |
|---|---|
| Name | **Huddle Recorder for Slack** (was "Slack Huddle Recorder"). Slack's [brand terms](https://slack.com/terms-of-service/slack-brand) only allow "Slack" as an adjective before a description of its service, explicitly allow "integrated with Slack" for Marketplace apps, forbid the Slack logo, and may ask for a "not affiliated" statement; "for Slack" is not mentioned. The user chose "Huddle Recorder for Slack" knowing the risk: if Slack or the Web Store objects, the name changes. The README, the privacy policy and the listing say it is not created by, affiliated with, or supported by Slack Technologies, LLC. The icon does not use Slack's logo. |
| License | **GPL-2.0-or-later**, copyright Nilo Vélez (`LICENSE` has the official GPL 2 text; the notice with "or any later version" is in the README). MIT was considered (more permissive); GPL keeps derived versions open. |
| README | English only, for users first, with a Development section. |
| Privacy policy | `PRIVACY.md` in the repository, linked from the listing by its GitHub URL. |
| Release | Version 1.0.0, **unlisted** first (installable with the link), public after a meetup group has tried it. |
| Account | Published with Nilo Vélez's Google account. He creates the Chrome Web Store developer account (one-time fee) and submits; the agent prepares every field. |

## What was prepared

- `LICENSE`, `README.md`, `PRIVACY.md` at the repository root.
- Name and version in the manifest and `_locales` (the Spanish summary was shortened to 128 characters: the Web Store limit is 132).
- `store/listing.md`: every field of the developer dashboard (summary, descriptions in English and Spanish, category, single purpose, permission justifications, remote code, data usage, links).
- `store/images/`: three 1280×800 screenshots and the 440×280 small promo tile, rendered from `store/src/*.html` with `node store/render.mjs` (Playwright, the popup is the real `popup.html`). The screenshots show the extension's real interface texts and styles and schematic drawings of the shots, with no real people.
- `dist/slack-huddle-recorder-<version>.zip`, from `node scripts/build.mjs`.

## Still to do

- ~~Submit~~: done on 2026-12-19. Nilo created the developer account and submitted version 1.0.0 as Unlisted. Google approved it on 2026-12-20: [store page](https://chromewebstore.google.com/detail/huddle-recorder-for-slack/jhmnhdbcielbgmhknecbmccblclakeom).
- Optional: a screenshot from a real recording (a shared slide deck with the presenter's camera) for the listing.
- ~~Put the store link in the README~~: done on 2026-12-20.
- ~~Upload version 1.0.1 to the store~~: submitted on 2026-12-20, waiting for Google's review.
- Give it to a meetup group to try, then switch it to Public.
