// Saves recordings to Downloads from the main Slack tab.
//
// The huddle window records into OPFS (see recorder.js and store.js) but does
// not download anything itself: it may be closed at any moment, for example
// when the person leaves the huddle. The main tab outlives it and shares its
// OPFS, so it watches the recordings and:
//   - downloads a recording as soon as it is finished;
//   - downloads a recording whose huddle window went away while recording
//     (its Web Lock was released with the state still "recording"), trimmed to
//     its last complete fragment;
//   - deletes each file from OPFS once Chrome reports its download complete
//     (asked through the service worker, which has the downloads permission);
//   - when Slack opens, offers to save or discard anything left behind by a
//     crash or a failed download. Nothing is deleted without one of the two.
globalThis.SR = globalThis.SR || {};

(() => {
  // Only in the main Slack tab: not in frames, and not in the huddle window,
  // which is an about:blank window opened by this tab.
  if (window.top !== window || window.opener || location.hostname !== 'app.slack.com') return;

  const PREFIX = '[slack-recorder]';
  const store = SR.recordingStore;
  const SCAN_MS = 3000;
  const STATUS_MS = 2000;
  // A download Chrome has not even created after this long is treated as failed.
  const DOWNLOAD_START_TIMEOUT_MS = 60_000;

  const handling = new Set();
  const pending = new Map(); // name -> { entry, reason } shown in the panel
  const log = [];
  let firstScan = true;
  let panel = null;
  let toast = null;

  // With several Slack tabs open, only one of them saves recordings.
  navigator.locks.request('slack-recorder:saver', async () => {
    await bodyReady();
    console.info(PREFIX, 'saver active in this tab');
    publish();
    await scan();
    firstScan = false;
    setInterval(scan, SCAN_MS);
    return new Promise(() => {}); // Hold the role for the life of the tab.
  });

  async function scan() {
    let entries;
    try {
      entries = await store.list();
    } catch (error) {
      console.error(PREFIX, 'could not list recordings', error);
      return;
    }
    for (const entry of entries) {
      if (handling.has(entry.name) || pending.has(entry.name)) continue;
      handle(entry, firstScan).catch((error) => {
        console.error(PREFIX, 'error handling', entry.name, error);
        handling.delete(entry.name);
      });
    }
    publish();
  }

  async function handle(entry, atLoad) {
    const { name, file, meta } = entry;
    if (!file) {
      // A sidecar left over after its file was deleted.
      await store.remove(name);
      return;
    }
    if (!meta) {
      ask(entry, 'unknown');
      return;
    }
    if (meta.state === 'recording') {
      const free = await lockIsFree(name);
      if (!free) {
        handling.add(name);
        event(name, 'watching');
        // Wait for the huddle window to stop recording or go away.
        await navigator.locks.request(store.lockName(name), () => {});
        handling.delete(name);
        const after = await store.readMeta(name);
        if (after && after.state === 'finished') {
          await download(name);
        } else {
          event(name, 'huddle window closed while recording');
          await download(name, { notice: 'The huddle window closed while recording.' });
        }
      } else if (atLoad) {
        ask(entry, 'interrupted');
      } else {
        // Cut short since this tab was opened, without being seen recording.
        await download(name, { notice: 'A recording was cut short.' });
      }
      return;
    }
    if (meta.state === 'finished') {
      await download(name);
      return;
    }
    if (meta.state === 'downloading' || meta.state === 'failed') {
      // Started before this tab was (re)loaded: was it completed after all?
      const status = await downloadStatus({ fileName: name });
      if (status.found && status.state === 'complete' && status.exists) {
        await store.remove(name);
        event(name, 'download confirmed, removed');
      } else {
        ask(entry, meta.state === 'failed' ? 'failed' : 'not-saved');
      }
    }
  }

  async function lockIsFree(name) {
    return navigator.locks.request(store.lockName(name), { ifAvailable: true }, (lock) => Boolean(lock));
  }

  // Download ------------------------------------------------------------------

  async function download(name, { notice = '' } = {}) {
    handling.add(name);
    const file = await store.getFile(name);
    if (!file) {
      handling.delete(name);
      return;
    }
    // Trim to the last complete fragment: a no-op for a complete recording,
    // and what makes one cut short playable (see store.playableLength).
    let blob = file;
    if (name.endsWith('.mp4')) {
      const length = await store.playableLength(file);
      if (!length) {
        handling.delete(name);
        event(name, 'nothing playable');
        ask({ name, file, meta: await store.readMeta(name) }, 'empty');
        return;
      }
      if (length < file.size) blob = file.slice(0, length, file.type);
      if (length < file.size) event(name, `trimmed to ${length} of ${file.size} bytes`);
    }
    await store.updateMeta(name, { state: 'downloading', downloadStartedAt: Date.now() });
    const url = URL.createObjectURL(blob);
    // Started by the extension when it can (no "download multiple files"
    // prompt); otherwise by the page.
    let query = { url };
    const startResult = await sendToWorker({ type: 'sr-download-start', url, fileName: name });
    if (startResult && startResult.id) {
      query = { id: startResult.id };
      event(name, 'download started by the extension');
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      event(name, `download started by the page (${(startResult && startResult.error) || 'no answer'})`);
    }
    showToast(`${notice ? notice + ' ' : ''}Saving ${name} to Downloads…`);

    const started = Date.now();
    for (;;) {
      await sleep(STATUS_MS);
      const status = await downloadStatus(query);
      if (status.orphaned) {
        // The extension was reloaded or updated while Slack was open: this
        // script can no longer ask about the download. Leave it as
        // "downloading"; the next Slack load checks it by file name.
        handling.delete(name);
        event(name, 'cannot confirm the download (extension reloaded); left for the next Slack load');
        return;
      }
      if (status.found && status.state === 'complete') {
        URL.revokeObjectURL(url);
        await store.remove(name);
        handling.delete(name);
        event(name, 'download complete, removed');
        showToast(`Saved to Downloads: ${name}`);
        return;
      }
      const failed =
        (status.found && status.state === 'interrupted') ||
        (!status.found && Date.now() - started > DOWNLOAD_START_TIMEOUT_MS);
      if (failed) {
        URL.revokeObjectURL(url);
        await store.updateMeta(name, { state: 'failed', error: status.error || 'not started' });
        handling.delete(name);
        event(name, `download failed: ${status.error || 'not started'}`);
        ask({ name, file: await store.getFile(name), meta: await store.readMeta(name) }, 'failed');
        return;
      }
    }
  }

  async function downloadStatus(query) {
    const status = await sendToWorker({ type: 'sr-download-status', ...query });
    if (status && !status.error) return status;
    return { found: false, error: status && status.error, orphaned: !chrome.runtime.id };
  }

  async function sendToWorker(message) {
    try {
      return await chrome.runtime.sendMessage(message);
    } catch (error) {
      // The extension was reloaded or updated: this content script is orphaned.
      console.warn(PREFIX, 'could not reach the extension', message.type, error);
      return { error: String(error.message || error) };
    }
  }

  // Panel: recordings that need a decision ------------------------------------

  const REASONS = {
    interrupted: 'A recording was interrupted (Chrome or the computer closed while recording).',
    unknown: 'A recording was left in the browser storage.',
    'not-saved': 'A recording may not have reached your Downloads folder.',
    failed: 'A recording could not be saved to Downloads.',
    empty: 'A recording was interrupted before anything could be saved.',
  };

  function ask(entry, reason) {
    pending.set(entry.name, { entry, reason });
    event(entry.name, `asking: ${reason}`);
    renderPanel();
  }

  function renderPanel() {
    if (!pending.size) {
      if (panel) panel.remove();
      panel = null;
      publish();
      return;
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.style.cssText = [
        'position:fixed',
        'right:16px',
        'bottom:16px',
        'z-index:2147483647',
        'width:360px',
        'max-height:60vh',
        'overflow:auto',
        'padding:12px 14px',
        'border-radius:8px',
        'background:#1d1c1d',
        'color:#fff',
        'font:13px/1.4 system-ui,sans-serif',
        'box-shadow:0 4px 16px rgba(0,0,0,0.45)',
      ].join(';');
      panel.dataset.srRecoveryPanel = '';
      document.body.appendChild(panel);
    }
    panel.replaceChildren();
    const heading = document.createElement('div');
    heading.textContent = 'Slack Huddle Recorder';
    heading.style.cssText = 'font-weight:700;margin-bottom:8px';
    panel.append(heading);
    for (const [name, { entry, reason }] of pending) {
      const row = document.createElement('div');
      row.style.cssText = 'padding:8px 0;border-top:1px solid #3f3f3f';
      const text = document.createElement('div');
      text.textContent = REASONS[reason] || REASONS.unknown;
      const detail = document.createElement('div');
      const size = entry.file ? ` · ${(entry.file.size / 1e6).toFixed(1)} MB` : '';
      detail.textContent = `${name}${size}`;
      detail.style.cssText = 'opacity:0.7;font-size:12px;margin:2px 0 6px;word-break:break-all';
      const buttons = document.createElement('div');
      buttons.style.cssText = 'display:flex;gap:6px';
      if (reason !== 'empty') {
        buttons.append(
          button('Save to Downloads', '#007a5a', () => {
            pending.delete(name);
            renderPanel();
            download(name).catch((error) =>
              console.error(PREFIX, 'could not save', name, error)
            );
          })
        );
      }
      buttons.append(
        button('Discard', '#3f3f3f', async () => {
          const ok = window.confirm(`Delete ${name} from the browser storage? It cannot be recovered.`);
          if (!ok) return;
          await store.remove(name);
          pending.delete(name);
          event(name, 'discarded by the user');
          renderPanel();
        })
      );
      row.append(text, detail, buttons);
      panel.append(row);
    }
    publish();
  }

  function button(label, color, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = `padding:4px 10px;border:0;border-radius:4px;background:${color};color:#fff;font:600 12px system-ui,sans-serif;cursor:pointer`;
    b.addEventListener('click', onClick);
    return b;
  }

  function showToast(text) {
    if (!toast) {
      toast = document.createElement('div');
      toast.style.cssText = [
        'position:fixed',
        'left:50%',
        'bottom:16px',
        'transform:translateX(-50%)',
        'z-index:2147483647',
        'padding:8px 14px',
        'border-radius:8px',
        'background:#1d1c1d',
        'color:#fff',
        'font:600 13px system-ui,sans-serif',
        'box-shadow:0 4px 16px rgba(0,0,0,0.45)',
      ].join(';');
    }
    toast.textContent = text;
    document.body.appendChild(toast);
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => toast.remove(), 8000);
  }

  // Diagnostics ---------------------------------------------------------------

  function event(name, what) {
    log.push(`${new Date().toISOString().slice(11, 19)} ${name}: ${what}`);
    if (log.length > 30) log.shift();
    console.info(PREFIX, name, what);
    publish();
  }

  function publish() {
    if (!SR.debug) return;
    document.documentElement.dataset.srSaver = JSON.stringify({
      handling: [...handling],
      pending: [...pending].map(([name, { reason }]) => ({ name, reason })),
      log,
    });
  }

  function bodyReady() {
    if (document.body) return Promise.resolve();
    return new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
})();
