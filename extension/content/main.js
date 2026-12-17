// Entry point of the content scripts.
globalThis.SR = globalThis.SR || {};

(() => {
  const PREFIX = '[slack-recorder]';
  // Diagnostic mode: log state changes and mirror them on <html data-sr-state>.
  SR.debug = true;

  function summarize(state) {
    if (!state) return null;
    return {
      hasTiles: state.hasTiles,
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

  SR.huddleState.start();
})();
