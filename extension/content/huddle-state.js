// Tracks the state of the huddle shown in this document: participants, who has
// a camera, who is speaking and whether a screen is shared.
//
// It only activates in the huddle window (the document that contains the
// huddle content container). Once active it observes the whole document: the
// grid is not always inside that container, and Slack replaces containers as
// the view changes.
globalThis.SR = globalThis.SR || {};

SR.huddleState = (() => {
  const S = SR.selectors;
  const listeners = new Set();
  let detectObserver = null;
  let observer = null;
  let state = null;
  let signature = '';

  // A <video> only counts if its stream still has a live video track. With the
  // huddle window hidden, Slack can leave a screen share <video> in the DOM
  // after the share stops, with its stream emptied of tracks.
  function isLive(video) {
    const stream = video && video.srcObject;
    if (!stream || typeof stream.getVideoTracks !== 'function') return false;
    return stream.getVideoTracks().some((track) => track.readyState === 'live');
  }

  function liveScreenshareVideo() {
    for (const video of document.querySelectorAll(S.screenshareVideo)) {
      if (isLive(video)) return video;
    }
    return null;
  }

  function readParticipant(tile) {
    const userId = tile.getAttribute('data-qa').slice(S.tileUserIdPrefix.length);
    const nameEl = tile.querySelector(S.tileName);
    const name = (nameEl ? nameEl.textContent : tile.innerText).trim().split('\n')[0];
    const video = tile.querySelector(S.tileVideo);
    const avatar = tile.querySelector(S.tileAvatar);
    return {
      userId,
      peerId: tile.getAttribute(S.tilePeerIdAttr),
      name,
      video,
      hasVideo: isLive(video),
      avatarUrl: avatar && avatar.src ? avatar.src : null,
      speaking: Boolean(tile.querySelector(S.activeSpeaker)),
    };
  }

  function read() {
    const participants = [...document.querySelectorAll(S.tile)].map(readParticipant);
    const shareVideo = liveScreenshareVideo();
    let sharerPeerId = null;
    const shareTile = document.querySelector(S.screenshareTile);
    if (shareTile && shareTile.id.startsWith(S.screenshareTileIdPrefix)) {
      sharerPeerId = shareTile.id.slice(S.screenshareTileIdPrefix.length);
    }
    if (!sharerPeerId && shareVideo) sharerPeerId = shareVideo.getAttribute(S.peerIdAttr);
    const sharer = sharerPeerId ? participants.find((p) => p.peerId === sharerPeerId) : null;
    let sharerUserId = sharer ? sharer.userId : null;
    if (!sharerUserId && shareVideo) sharerUserId = shareVideo.getAttribute(S.peerUserIdAttr);

    // Users with a camera: from the tiles, plus camera videos outside any tile
    // (the floating camera of the compact view), identified by react-peers.js.
    const cameraUserIds = new Set(participants.filter((p) => p.hasVideo).map((p) => p.userId));
    for (const video of document.querySelectorAll(S.huddleVideo)) {
      if (video.matches(S.screenshareVideo) || !isLive(video)) continue;
      const userId = video.getAttribute(S.peerUserIdAttr);
      if (userId) cameraUserIds.add(userId);
    }

    const toggle = document.querySelector(S.viewToggleButton);
    const compact = Boolean(toggle && toggle.querySelector(S.compactViewIcon));

    return {
      // The compact view has no participant tiles (Slack switches to it when a
      // screen share starts); only the expanded view has them.
      compact,
      // Whether the person running the browser is muted in the huddle.
      selfMuted: Boolean(document.querySelector(S.selfMutedIcon)),
      hasTiles: participants.length > 0,
      participants,
      cameraUserIds: [...cameraUserIds].sort(),
      speakingIds: participants.filter((p) => p.speaking).map((p) => p.userId),
      // The sharer comes from the grid's screen share tile when there is one,
      // otherwise from the attributes react-peers.js writes from React props.
      // sharerUserId is null when neither is available.
      screenshare: shareVideo ? { video: shareVideo, sharerPeerId, sharerUserId } : null,
    };
  }

  function signatureOf(s) {
    return JSON.stringify([
      s.compact,
      s.selfMuted,
      s.participants.map((p) => [p.userId, p.peerId, p.name, p.hasVideo, p.speaking, p.avatarUrl]),
      s.cameraUserIds,
      s.screenshare ? [s.screenshare.video.className, s.screenshare.sharerUserId] : null,
    ]);
  }

  function update() {
    const next = read();
    const nextSignature = signatureOf(next);
    if (nextSignature === signature) return;
    signature = nextSignature;
    state = next;
    for (const fn of listeners) fn(state);
  }

  function activate() {
    observer = new MutationObserver(update);
    observer.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'data-qa', 'id', S.tilePeerIdAttr, S.peerIdAttr, S.peerUserIdAttr],
    });
    // Tracks can end without any DOM change, so re-read every second too.
    setInterval(update, 1000);
    update();
  }

  return {
    start() {
      if (detectObserver || observer) return;
      const detect = () => {
        if (!document.querySelector(S.root)) return;
        if (detectObserver) detectObserver.disconnect();
        detectObserver = null;
        activate();
      };
      detectObserver = new MutationObserver(detect);
      detectObserver.observe(document, { subtree: true, childList: true });
      detect();
    },
    get() {
      return state;
    },
    // fn(state) is called on every change.
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    // Live lookups for drawing: Slack can swap <video> elements without any
    // change in the state signature, so the compositor asks the DOM every frame.
    videoFor(userId) {
      const inTile = document.querySelector(`[data-qa="${S.tileUserIdPrefix}${userId}"] ${S.tileVideo}`);
      if (isLive(inTile)) return inTile;
      // A camera outside the tiles, such as the compact view's floating camera.
      for (const video of document.querySelectorAll(`video[${S.peerUserIdAttr}="${userId}"]`)) {
        if (!video.matches(S.screenshareVideo) && isLive(video)) return video;
      }
      return null;
    },
    // Clicks the view toggle if the huddle window is in its compact view.
    // Returns whether it clicked.
    expandView() {
      const toggle = document.querySelector(S.viewToggleButton);
      if (!toggle || !toggle.querySelector(S.compactViewIcon)) return false;
      toggle.click();
      return true;
    },
    screenshareVideo() {
      return liveScreenshareVideo();
    },
  };
})();
