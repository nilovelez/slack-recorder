// Runs in the page's MAIN world: React's fiber expandos on DOM nodes are not
// visible from the content scripts' isolated world.
//
// It finds who is sharing the screen from the React props of the screen share
// <video> and writes it on that element as data attributes, which the isolated
// world can read (see huddle-state.js).
(() => {
  // Duplicated from selectors.js: MAIN world scripts do not share its globals.
  const HUDDLE_WINDOW_ROOT = '[data-qa="huddle_window_content_container"]';
  const SCREENSHARE_VIDEO = 'video[class*="screenshare"]';
  const PEER_ID_ATTR = 'data-sr-sharer-peer-id';
  const USER_ID_ATTR = 'data-sr-sharer-user-id';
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

  let scheduled = false;

  function tag() {
    scheduled = false;
    const video = document.querySelector(SCREENSHARE_VIDEO);
    if (!video) return;
    const peer = findPeer(video);
    if (!peer) return;
    if (video.getAttribute(PEER_ID_ATTR) !== peer.id) video.setAttribute(PEER_ID_ATTR, peer.id);
    if (video.getAttribute(USER_ID_ATTR) !== peer.userId) video.setAttribute(USER_ID_ATTR, peer.userId);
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
    new MutationObserver(schedule).observe(document, { subtree: true, childList: true });
    schedule();
  });
  detector.observe(document, { subtree: true, childList: true });
})();
