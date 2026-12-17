// Keeps the huddle window in its expanded view, the only one with participant
// tiles. Slack switches the window to the compact view when a screen share
// starts; this clicks the view toggle back after a short delay.
//
// At most maxPerMinute clicks per minute, so it never fights Slack in a loop.
// The compositor can still compose the screen share shot from the compact view
// if the toggle does not stick.
globalThis.SR = globalThis.SR || {};

SR.createViewKeeper = ({ delayMs = 1500, maxPerMinute = 3 } = {}) => {
  const clicks = [];
  let timer = null;
  const listeners = new Set();

  function tryExpand() {
    timer = null;
    const state = SR.huddleState.get();
    if (!state || !state.compact) return;
    const now = Date.now();
    while (clicks.length && now - clicks[0] > 60000) clicks.shift();
    if (clicks.length >= maxPerMinute) return;
    if (SR.huddleState.expandView()) {
      clicks.push(now);
      for (const fn of listeners) fn(clicks.length);
    }
  }

  SR.huddleState.subscribe((state) => {
    if (state && state.compact && !timer) timer = setTimeout(tryExpand, delayMs);
  });

  return {
    // fn(clicksInLastMinute) is called after every click on the view toggle.
    onExpand(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
};
