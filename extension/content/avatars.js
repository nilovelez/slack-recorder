// Profile photos for participants without a camera.
//
// Slack serves them from *.slack-edge.com with no CORS headers: drawing the
// tile's <img> would taint the canvas and break the recording. The service
// worker fetches them instead (host permission for *.slack-edge.com) and the
// bytes become an ImageBitmap, which does not taint. Anything that fails
// (another host, a network error, a missing photo) just leaves the initials.
globalThis.SR = globalThis.SR || {};

SR.avatars = (() => {
  const cache = new Map(); // url -> { bitmap } | { pending: true } | { failed: true }

  function allowed(url) {
    try {
      const { protocol, hostname } = new URL(url);
      return protocol === 'https:' && hostname.endsWith('.slack-edge.com');
    } catch {
      return false;
    }
  }

  async function load(url) {
    try {
      const reply = await chrome.runtime.sendMessage({ type: 'sr-fetch-avatar', url });
      if (!reply || reply.error) throw new Error(reply ? reply.error : 'no reply');
      const binary = atob(reply.base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      const bitmap = await createImageBitmap(new Blob([bytes], { type: reply.type }));
      cache.set(url, { bitmap });
    } catch (error) {
      cache.set(url, { failed: true });
      if (SR.debug) console.info('[slack-recorder]', 'no profile photo, using initials', error.message);
    }
  }

  // The photo's ImageBitmap if it is loaded; otherwise starts loading it (once)
  // and returns null, so the caller draws the initials meanwhile.
  function get(url) {
    if (!url || !allowed(url)) return null;
    const entry = cache.get(url);
    if (entry) return entry.bitmap || null;
    cache.set(url, { pending: true });
    load(url);
    return null;
  }

  return { get };
})();
