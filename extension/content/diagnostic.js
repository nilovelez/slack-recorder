// Diagnostic content script: reports in which Slack documents it gets injected.
// It also leaves a marker on <html> so the page can be inspected from outside.
(() => {
  const PREFIX = '[slack-recorder]';
  const isTop = window === window.top;
  const hasOpener = (() => {
    try {
      return Boolean(window.opener);
    } catch (e) {
      return 'cross-origin';
    }
  })();
  const injectedAt = new Date().toISOString();

  const report = () => {
    const videos = document.querySelectorAll('video').length;
    const audios = document.querySelectorAll('audio').length;
    const tiles = document.querySelectorAll('[data-qa^="huddle_peer_tile_userId_"]').length;
    const root = document.documentElement;
    if (root) {
      root.dataset.srInjected = injectedAt;
      root.dataset.srVideos = String(videos);
    }
    console.info(PREFIX, {
      href: location.href,
      isTop,
      hasOpener,
      readyState: document.readyState,
      videos,
      audios,
      tiles,
    });
  };

  report();
  document.addEventListener('DOMContentLoaded', report);
  setInterval(report, 10000);
})();
