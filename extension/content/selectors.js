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

  // Screen share. Its <video> sits in a different place in each view (zoom
  // viewer, grid tile, compact pane), but its class always mentions it.
  screenshareVideo: 'video[class*="screenshare"]',
  // In the expanded grid the screen share is a tile whose id ends with the
  // sharer's peer ID ("huddle-grid-gridcell-<peerId>").
  screenshareTile: '[data-qa="huddle_screenshare_tile"]',
  screenshareTileIdPrefix: 'huddle-grid-gridcell-',
  // Written on the screen share <video> by sharer.js (MAIN world) from React props.
  sharerPeerIdAttr: 'data-sr-sharer-peer-id',
  sharerUserIdAttr: 'data-sr-sharer-user-id',
  // Mixed audio of the huddle (main tab).
  huddleAudio: 'audio[data-qa="p-huddle_audio"]',
};
