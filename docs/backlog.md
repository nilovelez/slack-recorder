# Backlog

Ideas and pending items that are not part of the current phase.

- **Profile photo for participants without a camera.** Instead of a name card with initials, show the participant's Slack profile photo. Check first whether drawing the avatar image (served from another origin) taints the canvas and breaks `captureStream()` / `MediaRecorder`; if it does, try loading it with `crossOrigin = "anonymous"` or fetching it as a blob. Requested on 2026-12-17.
