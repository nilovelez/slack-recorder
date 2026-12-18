# Privacy policy

**Huddle Recorder for Slack**, Chrome extension. Effective date: December 18, 2026.

In short: the extension records a Slack huddle on your computer and saves the video to your Downloads folder. It does not send anything to the extension's author or to anyone else, has no analytics, and needs no account.

## What the extension accesses

While you use it in Slack opened in Chrome (`app.slack.com`), the extension reads, on your computer only:

- the huddle's video and audio as Slack shows and plays them to you (cameras, shared screens and the mixed audio of the participants), and your microphone, through the permission you already gave Slack in Chrome (silent while you are muted in Slack);
- what Slack shows in the huddle window: participants' names, Slack user IDs, who is speaking, who is sharing their screen and whether you are muted;
- participants' profile photos, which it downloads from Slack's own servers (`*.slack-edge.com`) to draw them in the video.

## What it does with it

- It composes the video and records it on your computer.
- While recording, the video is kept in Chrome's private storage for the Slack website (origin private file system). When the recording ends, it is saved to your Downloads folder, and the copy in Chrome's storage is deleted once Chrome confirms the download. If a recording is interrupted, it stays in that storage until you save it or discard it.
- Names, user IDs and the rest of the huddle state are only used, in memory, to compose the video. They are not stored, except as they appear in the video itself (participants' names are drawn on their image) and in the file name, which includes the huddle's title.
- It uses Chrome's downloads permission only to save recordings and check that they were saved.

## What it does not do

- It does not send any data to the extension's author or to any third party. The only network requests it makes are for participants' profile photos, to Slack's servers, the same images Slack itself shows.
- It has no analytics, tracking, advertising or remote code.
- It does not read your messages, channels or files, and it does not use Slack's API or your Slack credentials.
- It does not sell, share or transfer data.

## Your responsibility when recording

A recording contains other people's voices, images and names. Tell the participants you are recording, and get their consent where the law or your community's rules require it (for example, the GDPR in the European Union, or the WordPress community's code of conduct). The extension reminds you of this when recording starts.

## Deleting data

Recordings in Downloads are ordinary files: delete them like any other. To delete recordings left in Chrome's storage, use "Discard" in the panel the extension shows in Slack, or clear the site data of `app.slack.com` in Chrome's settings. Removing the extension removes everything it keeps.

## Changes and contact

Changes to this policy are published in this file, in the extension's public repository: https://github.com/nilovelez/slack-recorder. Questions: open an issue at https://github.com/nilovelez/slack-recorder/issues.

Huddle Recorder for Slack is not created by, affiliated with, or supported by Slack Technologies, LLC.
