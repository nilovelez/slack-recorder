// Runs in the page's MAIN world: React's fiber expandos on DOM nodes are not
// visible from the content scripts' isolated world.
//
// Every huddle <video> (cameras and screen share) has a `peer` prop a few
// levels up its React fiber, with the participant's peer ID and Slack user ID.
// This script writes them on the element as data attributes, which the
// isolated world can read (see huddle-state.js). For the screen share video,
// the peer is the person sharing.
//
// It is what identifies videos that have no participant tile around them: the
// screen share in the zoom viewer and the floating camera of the compact view.
(() => {
  // Duplicated from selectors.js: MAIN world scripts do not share its globals.
  const HUDDLE_WINDOW_ROOT = '[data-qa="huddle_window_content_container"]';
  const HUDDLE_VIDEO = 'video[data-qa="free-willy-video-element"]';
  const PEER_ID_ATTR = 'data-sr-peer-id';
  const USER_ID_ATTR = 'data-sr-peer-user-id';
  const MAX_DEPTH = 30;

  function fiberOf(el) {
    const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
    return key ? el[key] : null;
  }

  function findPeer(el) {
    let fiber = fiberOf(el);
    for (let i = 0; fiber && i < MAX_DEPTH; i++, fiber = fiber.return) {
      const props = fiber.memoizedProps;
      if (props && typeof props === 'object' && props.peer && props.peer.userId) {
        return props.peer;
      }
    }
    return null;
  }

  function setAttr(el, name, value) {
    if (value == null) {
      if (el.hasAttribute(name)) el.removeAttribute(name);
    } else if (el.getAttribute(name) !== value) {
      el.setAttribute(name, value);
    }
  }

  let scheduled = false;

  // React may reuse a <video> for another peer, so every video is re-checked
  // on each batch of mutations. There are only a few of them.
  function tag() {
    scheduled = false;
    for (const video of document.querySelectorAll(HUDDLE_VIDEO)) {
      const peer = findPeer(video);
      setAttr(video, PEER_ID_ATTR, peer ? peer.id : null);
      setAttr(video, USER_ID_ATTR, peer ? peer.userId : null);
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(tag);
  }

  // Only the huddle window matters: wait until this document is recognized as
  // the huddle window before doing any work on mutations.
  const detector = new MutationObserver(() => {
    if (!document.querySelector(HUDDLE_WINDOW_ROOT)) return;
    detector.disconnect();
    new MutationObserver(schedule).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
    });
    schedule();
  });
  detector.observe(document, { subtree: true, childList: true });
})();
