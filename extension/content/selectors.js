// Every Slack selector the extension depends on lives here.
// These are what will break when Slack changes its UI: see docs/phase-0-recon.md.
globalThis.SR = globalThis.SR || {};

SR.selectors = {
  // Present only in the huddle window; used to tell it apart from the main tab.
  // Do not use it as a scope: the grid is not always inside it.
  root: '[data-qa="huddle_window_content_container"]',

  // Participant tiles.
  tile: '[data-qa^="huddle_peer_tile_userId_"]',
  tileUserIdPrefix: 'huddle_peer_tile_userId_',
  tilePeerIdAttr: 'data-huddle-tile-peer-id',
  tileName: '.p-huddle_peer_tile__name_overlay',
  tileVideo: 'video[data-qa="free-willy-video-element"]',
  activeSpeaker: '.p-huddle_peer_tile__active_speaker',
  // Profile photo shown in the tile when there is no camera (served from
  // ca.slack-edge.com, with no CORS headers: see avatars.js).
  tileAvatar: 'img.c-base_icon',

  // Screen share. Its <video> sits in a different place in each view (zoom
  // viewer, grid tile, compact pane), but its class always mentions it.
  screenshareVideo: 'video[class*="screenshare"]',
  // In the expanded grid the screen share is a tile whose id ends with the
  // sharer's peer ID ("huddle-grid-gridcell-<peerId>").
  screenshareTile: '[data-qa="huddle_screenshare_tile"]',
  screenshareTileIdPrefix: 'huddle-grid-gridcell-',

  // Any huddle video (camera or screen share).
  huddleVideo: 'video[data-qa="free-willy-video-element"]',
  // Written on every huddle <video> by react-peers.js (MAIN world) from React
  // props. On the screen share video they identify the sharer.
  peerIdAttr: 'data-sr-peer-id',
  peerUserIdAttr: 'data-sr-peer-user-id',

  // View toggle ("Cambiar vista") in the huddle window's title bar. Its icon
  // tells the mode: "window-expand" in the compact view, "window-contract" in
  // the expanded one. (The "Pantalla completa" button elsewhere uses the
  // window-expand icon too, so the scope matters.)
  viewToggleButton: '.p-child_window_title_bar__custom_actions button',
  compactViewIcon: '[data-qa="window-expand"]',

  // Mixed audio of the huddle (main tab, the huddle window's opener).
  huddleAudio: 'audio[data-qa="p-huddle_audio"]',

  // Present in the huddle toolbar while the person running the browser is
  // muted ("huddle_mic_icon_mute" while the microphone is on).
  selfMutedIcon: '[data-qa="huddle_mic_icon_unmute"]',

  // Main Slack tab: the huddle bar at the bottom (present while in a huddle,
  // whether or not the huddle window is open) and its "open in a new window"
  // button.
  huddleBottomBar: '[data-qa="huddle_bottom_bar_content"]',
  openInNewWindowButton: '[data-qa="huddle_bottom_bar_open_in_new_window_button"]',
};
