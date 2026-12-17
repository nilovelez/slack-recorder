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

  function readParticipant(tile) {
    const userId = tile.getAttribute('data-qa').slice(S.tileUserIdPrefix.length);
    const nameEl = tile.querySelector(S.tileName);
    const name = (nameEl ? nameEl.textContent : tile.innerText).trim().split('\n')[0];
    const video = tile.querySelector(S.tileVideo);
    return {
      userId,
      peerId: tile.getAttribute(S.tilePeerIdAttr),
      name,
      video,
      hasVideo: Boolean(video),
      speaking: Boolean(tile.querySelector(S.activeSpeaker)),
    };
  }

  function read() {
    const participants = [...document.querySelectorAll(S.tile)].map(readParticipant);
    const shareVideo = document.querySelector(S.screenshareVideo);
    let sharerPeerId = null;
    const shareTile = document.querySelector(S.screenshareTile);
    if (shareTile && shareTile.id.startsWith(S.screenshareTileIdPrefix)) {
      sharerPeerId = shareTile.id.slice(S.screenshareTileIdPrefix.length);
    }
    if (!sharerPeerId && shareVideo) sharerPeerId = shareVideo.getAttribute(S.sharerPeerIdAttr);
    const sharer = sharerPeerId ? participants.find((p) => p.peerId === sharerPeerId) : null;
    return {
      // Participant tiles only exist in the expanded view of the huddle window.
      hasTiles: participants.length > 0,
      participants,
      speakingIds: participants.filter((p) => p.speaking).map((p) => p.userId),
      // The sharer comes from the grid's screen share tile when there is one,
      // otherwise from the attributes sharer.js writes from React props.
      // sharerUserId is null when neither is available.
      screenshare: shareVideo
        ? { video: shareVideo, sharerPeerId, sharerUserId: sharer ? sharer.userId : null }
        : null,
    };
  }

  function signatureOf(s) {
    return JSON.stringify([
      s.participants.map((p) => [p.userId, p.peerId, p.name, p.hasVideo, p.speaking]),
      s.screenshare ? [s.screenshare.video.className, s.screenshare.sharerPeerId] : null,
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
      attributeFilter: ['class', 'data-qa', 'id', S.tilePeerIdAttr, S.sharerPeerIdAttr],
    });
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
      return document.querySelector(`[data-qa="${S.tileUserIdPrefix}${userId}"] ${S.tileVideo}`);
    },
    screenshareVideo() {
      return document.querySelector(S.screenshareVideo);
    },
  };
})();
