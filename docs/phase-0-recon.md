# Phase 0: huddle DOM reconnaissance

Done on 2026-12-17 in Chrome on macOS, in a real huddle in the Make WordPress Slack (`app.slack.com`, Spanish UI), with four participants: the recording account without a camera, three with cameras, and one of them sharing their screen. Everything was inspected read-only from the page's JavaScript context.

Selectors and classes below are what Slack served that day. They will change: they must live in a single `selectors.js` module.

## Where things live

The huddle is split across **two windows of the same browsing context**:

| What | Where |
|---|---|
| Huddle connection and mixed audio | The main Slack tab (`app.slack.com/client/...`) |
| Video tiles, screen share, active speaker | A **child window** opened by the main tab |

### The huddle child window

- The huddle view (cameras, screen share) is not rendered in the main tab. With the huddle collapsed, the main tab has **no `<video>` elements at all**, only the bottom bar (`[data-qa="huddle_bottom_bar_content"]`).
- The button `[data-qa="huddle_bottom_bar_open_in_new_window_button"]` opens the huddle window, or brings it to the front if it is already open ("Traer la junta al frente").
- The child window is created by Slack's `openWindow()` with `window.open(url, undefined, features)` and then populated by the main tab's React (it calls `ensureDoctype()` on it and copies the main tab's style sheets into it). Its `location.href` reports the main tab's URL; it has no URL of its own and is not a separate tab, so tab-based tooling (such as the Claude in Chrome tab group) does not see it.
- Slack keeps child windows in an internal registry (`childWindowManager`, `windowCache[...].childWindowRef`) that is not exposed globally.
- Window size during the test: 904×501.

#### Reaching the child window from the main tab (diagnostic only)

The only global that touches the registry is `window.syncStyleSheetsToChildWindows(styleSheet)`, which iterates over the child windows and calls `Array.from(child.document.head.querySelectorAll('link[rel=stylesheet]'))`. Wrapping `Array.from` for one call captures the child window:

```js
const orig = Array.from, wins = [];
Array.from = function (x, ...rest) {
  try {
    if (x && x[0] && x[0].ownerDocument !== document) wins.push(x[0].ownerDocument.defaultView);
  } catch (e) {}
  return orig.call(this, x, ...rest);
};
try {
  window.syncStyleSheetsToChildWindows({ dataset: {}, href: 'probe-none' });
} finally {
  Array.from = orig;
}
// wins[0] is the huddle window
```

This depends on Slack's internals and is only meant for diagnostics.

#### Content script injection into the child window (verified)

The extension does not need that trick. A content script declared with:

```json
{
  "matches": ["https://app.slack.com/*"],
  "run_at": "document_start",
  "all_frames": true,
  "match_about_blank": true,
  "match_origin_as_fallback": true
}
```

**is injected into the huddle child window** and sees its DOM: the diagnostic script in [`extension/`](../extension/) marked the child window's `<html>` and counted its `<video>` elements (3 of 3) from its isolated world.

Conditions observed:

- Content scripts only reach documents created **after** the extension is loaded. A huddle window that was already open got nothing; closing it and opening it again with "Abrir la junta en una ventana nueva" did. The same applies to the main tab, which needs a reload (and reloading it leaves the huddle).
- The extension runs in the child window as a separate instance from the one in the main tab, so the two have to talk to each other (for example through `chrome.runtime` messaging or a shared `BroadcastChannel`), or the compositor has to live in one of them and reach the other's elements.

#### With the huddle window closed

Closing the huddle window does not leave the huddle: Slack moves it to a bar at the bottom of the main tab, with 40×40 px tiles. Only the active speaker's tile had a `<video>` there (still receiving 960×540), so a recording needs the huddle window open.

## Huddle window views (found in Phase 1)

The huddle window has two view modes, switched with the title bar button "Cambiar vista":

| Mode | What is rendered |
|---|---|
| Expanded | Participant grid with tiles (`huddle_peer_tile_userId_*`); screen share as a large view or as a grid tile |
| Compact ("miniplayer") | No tiles: `.p-huddle_compact_av_pane` with `.p-presented_items_pane`, the screen share and a small floating camera (`.p-presented_items_pane__video`, 90×90) with no user ID |

A new huddle window opened in compact mode in a two-person DM huddle with a screen share. **Only the expanded view gives per-participant data**, so recording needs it. The extension tells them apart by whether there are participant tiles.

- The title bar icons are not a reliable sign of the mode: `[data-qa="window-expand"]` is used both by "Cambiar vista" (in compact mode) and by the "Pantalla completa" button.
- The grid is not always inside `[data-qa="huddle_window_content_container"]`; in one expanded layout it sat outside it, next to a `.p-huddle_compact_av_pane`. Observers must cover the whole huddle window document.

The screen share `<video>` sits in a different place in each view, still at 1920×1080:

| View | Container | `<video>` class |
|---|---|---|
| Expanded, screen share focused | `[data-qa="huddle_screenshare_zoom_viewer"]` | `p-huddles_screenshare_zoom_viewer--drawable` |
| Expanded, grid | `[data-qa="huddle_screenshare_tile"]` inside the grid, a tile like the participants' | `p-huddle_screenshare_tile__video` |
| Compact | `.p-presented_items_pane__slider_content` | `p-presented_items_pane__screenshare` |

The common factor is the word `screenshare` in the video's class, so the extension uses `video[class*="screenshare"]`.

**In the expanded grid, who is sharing is in the DOM.** The screen share tile is a `<button data-qa="huddle_screenshare_tile">` with:

- `id="huddle-grid-gridcell-<peerId>"`, where `<peerId>` is the sharer's peer ID, the same as the `data-huddle-tile-peer-id` of their participant tile (whose own `id` is `huddle-grid-gridcell-<peerId>_<userId>`);
- `aria-label="Ver la pantalla de <Name>"` (localized) and visible text "<Name> Compartir pantalla".

With the screen share focused (zoom viewer) there is no such tile, and the sharer only comes from React props (see below).

## Participants

Each participant is a tile in the grid:

- Grid: `[data-qa="huddle_grid_component"]` (`role="grid"`), rows `[data-qa^="huddle-grid_row"]`, tile wrappers `.p-huddle_grid_component__tile`.
- Tile: `[data-qa^="huddle_peer_tile_userId_"]`, class `p-huddle_peer_tile`, `role="gridcell"`.
  - The Slack user ID is the suffix of `data-qa` (for example `huddle_peer_tile_userId_U2SRWHG4C`).
  - `data-huddle-tile-peer-id`: a per-session peer UUID, or `self` for the account running the browser.
  - `aria-label`: "Ver el perfil de <Name>" (localized).
  - A descendant `aria-label` gives the media state: "el vídeo está activado, el audio está activado" (localized).
- Participants without a camera have no `<video>`, only their avatar.

## Camera video

- One `<video data-qa="free-willy-video-element" class="p-calls_video p-huddle_peer_tile__video">` inside each tile with an active camera (`autoplay`, `playsinline`, `muted`).
- `srcObject` is a `MediaStream` with a single video track labelled `remote video`.
- Resolution depends on what Slack decides to send. With 158 px tiles: 960×540, 640×360, 480×270 and 720×405, at 10 to 25 fps.

## Screen share

- A separate `<video data-qa="free-willy-video-element" class="p-calls_video p-huddles_screenshare_zoom_viewer--drawable">`, outside the grid:
  `.p-huddle_content_active_view` → `.p-huddle_content_active_view__active_screenshare__container` (`role="gridcell"`) → button `aria-label="Ver más grande"` → `[data-qa="huddle_screenshare_zoom_viewer"]` → `.p-huddle_content_active_view__active_screenshare` → `<video>`.
- **It arrived at 1920×1080 at about 15 fps while displayed at 519×292**: Slack sends the screen share at full resolution regardless of the window size.
- Camera tiles keep their own videos while the screen is shared.
- Related elements: `[data-qa="huddles-drawing-canvas"]` (drawing over the shared screen), `[data-qa="huddle_toolbar_screenshare_button"]`.
- **Who is sharing is not exposed in the DOM attributes**: the container only has `aria-label="Ver más grande"` and no tile is marked.

### Who is sharing (React props)

The screen share `<video>`'s React fiber (`__reactFiber$<random>` expando on the element) leads, a few levels up, to a `VideoElement` component whose props include:

- `isRemoteScreenshare: true`
- `peerId` / `id`: the sharer's per-session peer UUID
- `peer`: `{ id, userId, isMicrophoneEnabled, isCameraEnabled, isScreenshareEnabled, isDrawEnabled, contentShareSource, joinIndex, tileIds, ... }`, with `userId` the sharer's Slack user ID and `contentShareSource` such as `desktop:screen`.

An ancestor also carries `contentViewType: "screenshare"`. The `peerId` matches the sharer's tile attribute `data-huddle-tile-peer-id`, so the sharer's camera tile can be found from the DOM once the peer ID is known:

```js
const fiberOf = el => el[Object.keys(el).find(k => k.startsWith('__reactFiber$'))];
function findProp(el, key, maxDepth = 30) {
  for (let f = fiberOf(el), i = 0; f && i < maxDepth; f = f.return, i++) {
    const p = f.memoizedProps;
    if (p && typeof p === 'object' && p[key]) return p[key];
  }
  return null;
}
const shareVideo = doc.querySelector('[data-qa="huddle_screenshare_zoom_viewer"] video');
const sharer = findProp(shareVideo, 'peer'); // sharer.userId, sharer.id
const sharerTile = doc.querySelector(`[data-huddle-tile-peer-id="${sharer.id}"]`);
```

Caveats:

- The React expandos are JavaScript properties, which are **not visible from a content script's isolated world**. Reading them needs a script running in the page's `MAIN` world (`"world": "MAIN"` in the manifest), which then passes the result to the isolated script (for example through a `data-*` attribute or a `CustomEvent`).
- Fiber structure and prop names are Slack internals and more fragile than `data-qa`. Fallback when they cannot be read: put the active speaker in the corner.
- The tile wrappers' own fibers do not carry `peer` within a few levels; only the video components were checked.

Implemented in `extension/content/react-peers.js` (first as `sharer.js`), declared with `"world": "MAIN"` plus `match_about_blank` and `match_origin_as_fallback`: **MAIN world content scripts are injected into the huddle child window too.** It writes `data-sr-peer-id` and `data-sr-peer-user-id` on every huddle `<video>`, and the isolated world picks them up; on the screen share video they identify the sharer. Verified with the screen share focused in the zoom viewer, where the DOM has no other clue.

Camera `<video>` elements carry the same `peer` prop (one level up), so this also identifies the compact view's floating camera, which sits outside any tile.

**The local participant is `peer = { id: "self" }`, with no `userId`** (found on 2026-12-19, Windows tests). Phase 0 only checked a screen share by someone else. When the person recording shares their own screen, both their screen share video and their camera video carry `peer.id === "self"` and nothing else, so `react-peers.js`, which required `peer.userId`, wrote no attributes at all. In the grid the sharer still came from the screen share tile's id; in the zoom viewer there was no clue left, so the recording showed the screen share without the presenter's camera. The camera tile's own fiber has `userId` further up (about 20 levels, the tile component's props `peerId, userId, …`); the zoom viewer's screen share video has none. Since then `react-peers.js` accepts a peer without `userId`, writes its `id` ("self"), and looks for the user ID further up in a component with the same `peerId`; the tiles carry `data-huddle-tile-peer-id="self"`, so `huddle-state.js` finds the sharer through the tile.

## Active speaker

Observed with a `MutationObserver` on the grid (`attributes`, `subtree`, `childList`). When someone speaks, their tile gets:

- `p-huddle_peer_tile__active_speaker` (plus `p-huddle_peer_tile__active_speaker_comp...`) on `.p-huddle_peer_tile__video_or_avatar_container`;
- `p-huddle_peer_tile__overlay--active_speaker` on `.p-huddle_peer_tile__name_overlay`;
- an `<img>` pointing to `active_speaker-*.gif` in the name overlay.

`p-huddle_peer_tile__name_overlay--unmuted` marks an unmuted microphone. The indicator keeps working while the screen is shared.

## Audio

- A single `<audio data-qa="p-huddle_audio" class="p-huddle_audio">` attached to the main tab's `<body>`.
- `srcObject` is a `MediaStream` with one track labelled `remote audio`: mono, 48 kHz. All attendees arrive **as a single mix**, so the active speaker must come from the DOM.
- It can be captured from `srcObject` directly, without `chrome.tabCapture`, which also keeps Slack's notification sounds out of the recording.
- The recording account's own microphone is not in that stream.

## Canvas composition

Drawing a tile's `<video>` (from the child window) onto a `<canvas>` created in the main tab with `drawImage`, then reading it back with `getImageData`, works: **the canvas is not tainted**.

## Huddle window visible, covered or minimized

Measured for 5 s per state with a screen share and three cameras active. Frames were counted two ways: `requestVideoFrameCallback` on each `<video>`, and a 30 Hz `setInterval` **in the main tab** that draws each video to a small canvas and counts pixel changes (which is what a compositor would see). The main tab stayed visible and focused throughout.

| | Visible | Covered by another window | Minimized |
|---|---|---|---|
| Huddle window `visibilityState` | `visible` | `hidden` | `hidden` |
| `requestAnimationFrame` in the huddle window | 30 fps | 0 | 0 |
| `requestVideoFrameCallback` (all videos) | 14–20 fps | 0 | 0 |
| New frames via `drawImage`, cameras | ~24 / ~20 / ~14 fps | ~23 / ~20 / ~14 fps | ~23 / ~20 / ~15 fps |
| New frames via `drawImage`, screen share | ~0.2 fps (static screen) | ~6 fps | ~4 fps |
| `<video>` elements and tiles | 4 / 4 | 4 / 4 | 4 / 4 |

- **The videos keep receiving frames** when the huddle window is covered or minimized, and Slack does not unmount them. Drawing them onto a canvas keeps working.
- Everything tied to the huddle window's rendering stops: its `requestAnimationFrame` and every `requestVideoFrameCallback`. **The compositor must not be driven by the huddle window**; it needs its own clock in a context that stays active.
- Screen share frame rate depends on how much the shared screen changes (Slack sends few frames for a static screen), not on the window state.
- One camera dropped from 720×405 to 360×203 when the window was covered and stayed there; it may be Slack adapting to the hidden window or a network change. Not conclusive.
- **Not tested yet:** the main tab hidden or in the background. Chrome throttles timers in background tabs (down to 1 Hz), which would affect a compositor clocked from the main tab. Phase 1 has to test this.

## Answered and open

| Question | Answer |
|---|---|
| Accessible `<video>` elements? | Yes, in the huddle child window, with `MediaStream` |
| Which participant owns each video? | `data-qa="huddle_peer_tile_userId_<ID>"` + name in `aria-label` |
| Screen share identifiable? | Yes: `huddle_screenshare_zoom_viewer`, at 1080p |
| Who is speaking? | Class `p-huddle_peer_tile__active_speaker` |
| Canvas readable? | Yes |
| Audio? | One mixed stream, `<audio data-qa="p-huddle_audio">` in the main tab |
| Who is sharing? | Not in DOM attributes; React props of the share `<video>` give `peer.userId` and `peerId` (= tile `data-huddle-tile-peer-id`). Needs a `MAIN` world script |
| Content script injection into the child window | Works with `match_about_blank` + `match_origin_as_fallback` + `all_frames`, for windows opened after the extension loads |
| Behavior with the huddle window covered or minimized | Videos keep getting frames and can be drawn; the huddle window's `requestAnimationFrame` and `requestVideoFrameCallback` stop |
| Behavior with the main tab in the background | **Open**: to be tested in Phase 1 |
