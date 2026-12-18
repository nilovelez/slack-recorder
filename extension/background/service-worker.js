// Extension service worker.

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return false;

  // Development reload hook: content scripts forward a reload request from the
  // page (see content/dev-reload.js) and the extension reloads itself, which
  // re-reads an unpacked extension from disk. Remove before distributing.
  if (message.type === 'sr-dev-reload') {
    chrome.runtime.reload();
    return false;
  }

  // Start a download for the main Slack tab. Downloads started by the
  // extension do not trigger Chrome's "download multiple files" prompt, which
  // a page gets when it starts downloads with no click of its own.
  if (message.type === 'sr-download-start') {
    chrome.downloads
      .download({ url: message.url, filename: message.fileName, conflictAction: 'uniquify', saveAs: false })
      .then(
        (id) => sendResponse({ id }),
        (error) => sendResponse({ error: String(error && error.message ? error.message : error) })
      );
    return true;
  }

  // Download status for the main Slack tab (content/saver.js), which deletes
  // the recording from OPFS only once Chrome reports it complete. Looked up by
  // download id, by blob: URL (when the page started it) or, for a download
  // started before a reload, by its file name. Nothing is kept here, so it
  // does not matter if this worker is stopped in between.
  if (message.type === 'sr-download-status') {
    downloadStatus(message).then(sendResponse, (error) =>
      sendResponse({ error: String(error && error.message ? error.message : error) })
    );
    return true;
  }
  return false;
});

async function downloadStatus({ id, url, fileName }) {
  let items = [];
  if (id) {
    items = await chrome.downloads.search({ id });
  } else if (url) {
    items = await chrome.downloads.search({ url });
  } else if (fileName) {
    // Chrome may have saved it as "name (1).mp4".
    const dot = fileName.lastIndexOf('.');
    const stem = escapeRegExp(fileName.slice(0, dot));
    const ext = escapeRegExp(fileName.slice(dot));
    items = await chrome.downloads.search({
      filenameRegex: `(^|[\\\\/])${stem}( \\(\\d+\\))?${ext}$`,
      orderBy: ['-startTime'],
    });
  }
  // Prefer a completed download whose file is still there.
  const item =
    items.find((i) => i.state === 'complete' && i.exists) ||
    items.find((i) => i.state === 'in_progress') ||
    items[0];
  if (!item) return { found: false };
  return {
    found: true,
    state: item.state,
    exists: item.exists,
    error: item.error || null,
    filename: item.filename,
  };
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
