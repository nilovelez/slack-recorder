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
- `store/images/`: four 1280×800 screenshots in English and Spanish (redone on 2026-12-24, one idea each), the 440×280 small promo tile and the website's social images, rendered from `store/src/*.html` with `node store/render.mjs` (Playwright). They use full-size frames of the website's videos (`store/src/img/`, stock footage edited by Nilo) and the extension's own texts.
- `dist/slack-huddle-recorder-<version>.zip`, from `node scripts/build.mjs`.

## Still to do

- ~~Submit~~: done on 2026-12-19. Nilo created the developer account and submitted version 1.0.0 as Unlisted. Google approved it on 2026-12-20: [store page](https://chromewebstore.google.com/detail/huddle-recorder-for-slack/jhmnhdbcielbgmhknecbmccblclakeom).
- Optional: a screenshot from a real recording (a shared slide deck with the presenter's camera) for the listing.
- ~~Put the store link in the README~~: done on 2026-12-20.
- ~~Upload version 1.0.1 to the store~~: submitted and approved on 2026-12-20.
- ~~Website~~: live since 2026-12-21, redesigned on 2026-12-24, see below.
- ~~Video loops for the shots at the top of the website~~: done on 2026-12-24, with Nilo's files.
- A real WordPress picture (such as an online meetup) for the "Made for the WordPress community" section, in the empty space on its right. Nilo provides it, with permission from the people in it.
- ~~Upload the new store screenshots and texts~~: live, checked on 2026-12-27 in English and Spanish. Other languages (French, German and Japanese checked) show the English texts and screenshots.
- ~~Switch it to Public~~: done by Nilo, noted on 2026-12-29.

## Website

A one-page landing, in English and Spanish, with the privacy policy, at https://huddlerecorder.nilovelez.com/ on GitHub Pages, like LadyQR's. How it looks, and why, is in [DESIGN.md](../DESIGN.md): always dark, one accent, details instead of whole slides.

- `site/`: the pages, by hand. English at the root (`site/index.html`), Spanish in `site/es/`. Each page links to the other language and declares both with `hreflang`; there is no automatic redirect by browser language, so every URL always shows the same page.
- The privacy policy is written once per language, in `PRIVACY.md` and `PRIVACY.es.md` (a translation; the English one prevails), and rendered into `/privacy/` and `/es/privacy/` through `site/privacy.template.html` and `site/es/privacy.template.html`.
- `scripts/build-site.mjs` (Node, no dependencies) builds `_site/` (gitignored): it copies `site/`, the icon from `assets/` and the social image in each language (`store/images/*/social.png`, the preview social networks show), and renders the privacy policies with a small Markdown converter. It also replaces `%%key%%` in the pages with that message from `extension/_locales/`, so the controls shown on the website always say what the extension says.
- `.github/workflows/pages.yml` builds and deploys it on every push to `main` that touches those files, or by hand from the Actions tab.
- To test locally: `node scripts/build-site.mjs`, then serve `_site/` (for example `python3 -m http.server -d _site 8765 --bind 127.0.0.1`).
- The three shots at the top are Nilo's video loops and slide (`site/img/`), with the names and the presenter's camera placed in HTML.

Setup, done by Nilo on 2026-12-21: a CNAME record for `huddlerecorder` pointing to `nilovelez.github.io`; in the repository settings, Pages with "GitHub Actions" as the source and `huddlerecorder.nilovelez.com` as the custom domain, with HTTPS enforced; then run the Website workflow (or push). After that, change the homepage and privacy policy URLs in the store dashboard (`store/listing.md`).
