// Development reload hook (diagnostic mode only): setting the attribute
// data-sr-dev-reload on <html> asks the extension to reload itself, for example
// from the main tab with
// huddleWindow.document.documentElement.dataset.srDevReload = Date.now().
// Any script on the page can do that, so remove before distributing.
//
// It uses a MutationObserver instead of a message listener because Slack fills
// the huddle window with document.open(), which erases every event listener on
// the document and its window, including the content scripts' ones. Mutation
// observers survive it.
globalThis.SR = globalThis.SR || {};

(() => {
  if (!SR.debug) return;
  const ATTR = 'data-sr-dev-reload';

  new MutationObserver((mutations) => {
    const requested = mutations.some((m) => m.target.getAttribute && m.target.getAttribute(ATTR));
    if (!requested) return;
    const root = document.documentElement;
    root.dataset.srReloadRequested = new Date().toISOString();
    console.info('[slack-recorder]', 'reloading the extension');
    chrome.runtime.sendMessage({ type: 'sr-dev-reload' }).catch((error) => {
      root.dataset.srReloadError = String(error && error.message ? error.message : error);
    });
  }).observe(document, { subtree: true, attributes: true, attributeFilter: [ATTR] });
})();
