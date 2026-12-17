// Extension service worker.

// Development reload hook: content scripts forward a reload request from the
// page (see content/dev-reload.js) and the extension reloads itself, which
// re-reads an unpacked extension from disk. Remove before distributing.
chrome.runtime.onMessage.addListener((message) => {
  if (message && message.type === 'sr-dev-reload') {
    chrome.runtime.reload();
  }
});
