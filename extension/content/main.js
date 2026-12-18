// Entry point of the content scripts.
globalThis.SR = globalThis.SR || {};

(() => {
  const PREFIX = '[slack-recorder]';
  // Diagnostic mode: log state changes and mirror them on <html data-sr-state>.
  // Set to false by scripts/build.mjs for the release build.
  SR.debug = true;

  function summarize(state) {
    if (!state) return null;
    return {
      compact: state.compact,
      hasTiles: state.hasTiles,
      cameras: state.cameraUserIds,
      participants: state.participants.map(
        (p) => `${p.name} (${p.userId})${p.hasVideo ? ' cam' : ''}${p.speaking ? ' SPEAKING' : ''}`
      ),
      speaking: state.speakingIds,
      screenshare: state.screenshare
        ? { sharerUserId: state.screenshare.sharerUserId, sharerPeerId: state.screenshare.sharerPeerId }
        : null,
    };
  }

  if (SR.debug && document.documentElement) {
    document.documentElement.dataset.srVersion = chrome.runtime.getManifest().version;
  }

  SR.huddleState.subscribe((state) => {
    if (!SR.debug) return;
    const summary = summarize(state);
    console.info(PREFIX, 'huddle state', summary);
    const root = document.documentElement;
    if (root) root.dataset.srState = JSON.stringify(summary);
  });

  // Keep the huddle window in its expanded view (only this document ever has a
  // huddle state, so this does nothing in the main tab).
  SR.viewKeeper = SR.createViewKeeper();
  SR.viewKeeper.onExpand((clicks) => {
    if (!SR.debug) return;
    console.info(PREFIX, 'switched the huddle window back to the expanded view', clicks);
    document.documentElement.dataset.srViewExpands = String(clicks);
  });

  // Start composing the first time the huddle view shows something to compose,
  // so the preview works before recording; drawing costs well under 1 ms a frame.
  // Tell the main tab (hint.js) that the huddle window is open, for as long as
  // this document lives.
  SR.HUDDLE_WINDOW_LOCK = 'slack-recorder:huddle-window';
  const stopLocking = SR.huddleState.subscribe((state) => {
    if (!state) return;
    stopLocking();
    navigator.locks.request(SR.HUDDLE_WINDOW_LOCK, () => new Promise(() => {}));
  });

  const stopWaiting = SR.huddleState.subscribe((state) => {
    if (!state || !(state.hasTiles || state.screenshare) || SR.compositor) return;
    stopWaiting();
    SR.compositor = SR.createCompositor();
    SR.compositor.onShot((shot) => {
      if (!SR.debug) return;
      console.info(PREFIX, 'shot', shot.key);
      document.documentElement.dataset.srShot = shot.key;
    });
    SR.compositor.start();
    SR.preview = SR.createPreview(SR.compositor);
    SR.controls = SR.createControls({ compositor: SR.compositor, preview: SR.preview });
    if (SR.debug) {
      // Expose the canvas (hidden) so it can be inspected from outside.
      const canvas = SR.compositor.canvas;
      canvas.id = 'sr-compositor-canvas';
      canvas.style.display = 'none';
      document.body.appendChild(canvas);
      document.documentElement.dataset.srClock = SR.compositor.clockKind;
      SR.compositor.onPerf((p) => {
        document.documentElement.dataset.srPerf = JSON.stringify({
          ...p,
          frozenFrames: SR.compositor.frozenFrames,
          visibility: document.visibilityState,
        });
      });
    }
  });

  SR.huddleState.start();
})();
