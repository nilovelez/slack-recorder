# Huddle Recorder for Slack

A Chrome extension that records a Slack huddle as one ready-to-publish video, composed automatically, the way a paid Zoom recording looks:

- everyone in a grid when nobody stands out;
- the person speaking, full screen;
- a shared screen, large, with the presenter's camera in a corner;
- everyone's audio, including yours.

It was made so that WordPress meetup groups can hold their meetups in Slack huddles and publish the recording without a technical person or any editing, but it works with any Slack workspace.

Everything happens in your browser: the video is composed and recorded on your computer and saved to your Downloads folder. Nothing is sent anywhere.

> Huddle Recorder for Slack is not created by, affiliated with, or supported by Slack Technologies, LLC.

## Install

Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/huddle-recorder-for-slack/jhmnhdbcielbgmhknecbmccblclakeom), or load it from source (see [Development](#development)).

It works in Google Chrome and other Chromium browsers on the desktop, with Slack opened in the browser (`app.slack.com`). It does not work in the Slack desktop app.

## Record a huddle

1. Open Slack in Chrome, at [app.slack.com](https://app.slack.com).
2. Join the huddle.
3. Open the huddle in its own window: use the "open in a new window" button in Slack's huddle bar, or the hint the extension shows above it.
4. Press **● Record** at the top of the huddle window, and tell the attendees you are recording.
5. When you finish, press **■ Stop**. The video is saved to your Downloads folder as `huddle-<name>-<date>.mp4`.

The extension's icon in Chrome's toolbar shows these steps too.

### Keep the huddle window visible

Even a small part of it on screen is enough. If the huddle window is minimized or completely covered by other windows, Slack does not show screen shares or cameras that start while it is hidden, so they cannot be recorded.

### Nothing is lost

The recording is written to your browser's storage while it happens, and moved to Downloads when it ends. If you leave the huddle or close its window while recording, the video is saved anyway (minus the last few seconds). If Chrome or the computer closes, Slack offers to save the recording the next time you open it.

## What you get

- MP4 video (H.264 and AAC), 1920×1080 at 30 frames per second, about 3 Mb/s: around 1 GB for a 40-minute talk.
- The audio of everyone in the huddle as Slack plays it, plus your microphone (silent while you are muted in Slack), and the sound of a shared screen if the presenter shares it.
- Participants without a camera are shown with their Slack profile photo, or their initials.
- English and Spanish interface, following the browser's language.

## Permissions

| Permission | Why |
|---|---|
| Read and change your data on `app.slack.com` | The extension runs inside Slack's page and huddle window to read the huddle and record it. |
| `*.slack-edge.com` | To draw the profile photos of people without a camera, which Slack serves from this domain. |
| Manage your downloads | To save the video to Downloads and know when the download is complete, so the copy in browser storage can be deleted. |

See the [privacy policy](PRIVACY.md).

## Limits

- The huddle window must stay at least partly visible while recording.
- Only Chrome and Chromium browsers on the desktop, with Slack in the browser.
- The extension depends on how Slack's web interface is built; a change in Slack can break it until the extension is updated.
- Leaving the huddle or closing its window while recording loses the last few seconds.

## Development

The extension is plain JavaScript with no build step and no dependencies.

1. Clone this repository.
2. In Chrome, open `chrome://extensions`, turn on Developer mode, click "Load unpacked" and pick the `extension/` folder.
3. Open Slack in a new tab (content scripts only reach pages opened after the extension loads).

The development version runs in diagnostic mode: it logs to the console with the prefix `[slack-recorder]` and mirrors its state on `data-sr-*` attributes. See [extension/README.md](extension/README.md) for how the code is organized.

To build the release version (diagnostic mode off, no development code), with Node.js 18 or later and the `zip` command:

```bash
node scripts/build.mjs
```

It writes `dist/slack-huddle-recorder/` and `dist/slack-huddle-recorder-<version>.zip`.

The design, the findings about Slack's web interface and the history of each phase are in [docs/](docs/). Start with [docs/design.md](docs/design.md) and [docs/handoff.md](docs/handoff.md).

## License

Copyright (C) 2026 Nilo Vélez

This program is free software; you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation; either version 2 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the [GNU General Public License](LICENSE) for more details.
