// Recordings in the origin private file system (OPFS), shared by the huddle
// window, which records, and the main Slack tab, which saves them to Downloads.
//
// Each recording is a media file plus a small "<file>.json" sidecar with its
// state:
//   recording    the huddle window is writing it (and holds its Web Lock);
//   finished     recording stopped cleanly, waiting to be downloaded;
//   downloading  a download was started; the file is deleted once Chrome
//                reports the download complete;
//   failed       the download failed or was cancelled.
// A file is only ever deleted after Chrome confirms its download, or when the
// user discards it.
globalThis.SR = globalThis.SR || {};

SR.recordingStore = (() => {
  const DIR = 'slack-recorder';
  const META_SUFFIX = '.json';

  async function dir() {
    const root = await navigator.storage.getDirectory();
    return root.getDirectoryHandle(DIR, { create: true });
  }

  // Held by the huddle window while it records a file. Web Locks are released
  // when their document goes away, so a recording whose lock is free and whose
  // state is still "recording" was cut short.
  function lockName(fileName) {
    return `slack-recorder:${fileName}`;
  }

  async function readMeta(fileName) {
    try {
      const handle = await (await dir()).getFileHandle(fileName + META_SUFFIX);
      return JSON.parse(await (await handle.getFile()).text());
    } catch {
      return null;
    }
  }

  async function writeMeta(fileName, meta) {
    const handle = await (await dir()).getFileHandle(fileName + META_SUFFIX, { create: true });
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify({ ...meta, updatedAt: Date.now() }));
    await writable.close();
  }

  async function updateMeta(fileName, changes) {
    const meta = (await readMeta(fileName)) || { file: fileName };
    await writeMeta(fileName, { ...meta, ...changes });
  }

  async function getFile(fileName) {
    try {
      return await (await (await dir()).getFileHandle(fileName)).getFile();
    } catch {
      return null;
    }
  }

  // Every recording: media files with their sidecar (or null when it has
  // none), plus sidecars whose media file is gone.
  async function list() {
    const d = await dir();
    const files = new Map();
    const metas = new Set();
    for await (const [name, handle] of d.entries()) {
      if (handle.kind !== 'file') continue;
      if (name.endsWith(META_SUFFIX)) metas.add(name.slice(0, -META_SUFFIX.length));
      else files.set(name, handle);
    }
    const entries = [];
    for (const [name, handle] of files) {
      entries.push({
        name,
        file: await handle.getFile(),
        meta: metas.has(name) ? await readMeta(name) : null,
      });
    }
    for (const name of metas) {
      if (!files.has(name)) entries.push({ name, file: null, meta: await readMeta(name) });
    }
    return entries;
  }

  async function remove(fileName) {
    const d = await dir();
    for (const name of [fileName, fileName + META_SUFFIX]) {
      try {
        await d.removeEntry(name);
      } catch {
        // Already gone.
      }
    }
  }

  // Length of the playable part of a fragmented MP4 cut short: up to the end
  // of the last complete moof + mdat pair. A cut inside a moof makes the whole
  // file unreadable, so recovered files are trimmed to this length. Returns 0
  // when not even one fragment is complete. See docs/phase-3-step-1.md.
  async function playableLength(file) {
    let offset = 0;
    let good = 0;
    let sawMoof = false;
    while (offset + 8 <= file.size) {
      const header = new DataView(await file.slice(offset, offset + 16).arrayBuffer());
      let size = header.getUint32(0);
      const type = String.fromCharCode(
        header.getUint8(4), header.getUint8(5), header.getUint8(6), header.getUint8(7)
      );
      if (size === 1) {
        if (header.byteLength < 16) break;
        size = Number(header.getBigUint64(8));
      } else if (size === 0) {
        size = file.size - offset;
      }
      if (size < 8 || offset + size > file.size) break;
      if (type === 'moof') sawMoof = true;
      if (type === 'mdat' && sawMoof) good = offset + size;
      offset += size;
    }
    return good;
  }

  return { DIR, lockName, readMeta, writeMeta, updateMeta, getFile, list, remove, playableLength };
})();
