// Records the composed canvas plus the mixed audio with MediaRecorder.
//
// Chunks go to the origin private file system (OPFS) as they arrive, written
// by a worker with a sync access handle, which writes in place: unlike
// createWritable(), nothing waits for a final close, so what was recorded
// survives if the window goes away. The recording's sidecar and Web Lock (see
// store.js) tell the main Slack tab how it ended; the main tab saves it to
// Downloads (see saver.js), because this window may be gone by then.
globalThis.SR = globalThis.SR || {};

SR.createRecorder = async ({ canvas, audioTrack, fps = 30, title = 'huddle' }) => {
  const MIME_TYPES = [
    { type: 'video/mp4;codecs=avc1.640028,mp4a.40.2', ext: 'mp4' },
    { type: 'video/mp4', ext: 'mp4' },
    { type: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { type: 'video/webm', ext: 'webm' },
  ];
  const format = MIME_TYPES.find((m) => MediaRecorder.isTypeSupported(m.type));
  if (!format) throw new Error('MediaRecorder supports none of the formats');

  const store = SR.recordingStore;
  // Never reuse the name of a recording still in OPFS (one started in the same
  // minute may not be downloaded yet).
  const base = fileBase(title);
  let fileName = `${base}.${format.ext}`;
  for (let n = 2; (await store.getFile(fileName)) || (await store.readMeta(fileName)); n += 1) {
    fileName = `${base}-${n}.${format.ext}`;
  }

  // Hold the recording's lock until it stops (or this window goes away), and
  // write the sidecar only once the lock is held, so the main tab never sees a
  // "recording" file without its lock while it is being recorded.
  let releaseLock = null;
  await new Promise((locked, failed) => {
    navigator.locks
      .request(store.lockName(fileName), () => {
        locked();
        return new Promise((resolve) => {
          releaseLock = resolve;
        });
      })
      .catch(failed);
  });
  await store.writeMeta(fileName, {
    file: fileName,
    title,
    mimeType: format.type,
    state: 'recording',
    startedAt: Date.now(),
  });

  // Writer worker ---------------------------------------------------------------

  const WRITER_SOURCE = `
    let handle = null;
    let offset = 0;
    let writes = 0;
    onmessage = async (event) => {
      const m = event.data;
      try {
        if (m.type === 'open') {
          const root = await navigator.storage.getDirectory();
          const dir = await root.getDirectoryHandle(m.dir, { create: true });
          const file = await dir.getFileHandle(m.name, { create: true });
          handle = await file.createSyncAccessHandle();
          handle.truncate(0);
          offset = 0;
          postMessage({ type: 'opened' });
        } else if (m.type === 'write') {
          offset += handle.write(new Uint8Array(m.buffer), { at: offset });
          writes += 1;
          if (writes % 10 === 0) handle.flush();
          postMessage({ type: 'written', bytes: offset });
        } else if (m.type === 'close') {
          handle.flush();
          handle.close();
          handle = null;
          postMessage({ type: 'closed', bytes: offset });
        }
      } catch (error) {
        postMessage({ type: 'error', message: String(error && error.message ? error.message : error) });
      }
    };
  `;
  const url = URL.createObjectURL(new Blob([WRITER_SOURCE], { type: 'text/javascript' }));
  const writer = new Worker(url);
  URL.revokeObjectURL(url);

  let bytesWritten = 0;
  let writerError = null;
  let onClosed = null;
  const opened = new Promise((resolve, reject) => {
    writer.onmessage = (event) => {
      const m = event.data;
      if (m.type === 'opened') resolve();
      else if (m.type === 'written') bytesWritten = m.bytes;
      else if (m.type === 'closed') {
        bytesWritten = m.bytes;
        if (onClosed) onClosed();
      } else if (m.type === 'error') {
        writerError = m.message;
        reject(new Error(m.message));
      }
    };
  });
  writer.postMessage({ type: 'open', dir: store.DIR, name: fileName });
  try {
    await opened;
  } catch (error) {
    writer.terminate();
    await store.remove(fileName);
    releaseLock();
    throw error;
  }

  // MediaRecorder ---------------------------------------------------------------

  const videoTrack = canvas.captureStream(fps).getVideoTracks()[0];
  const stream = new MediaStream([videoTrack, audioTrack]);
  const recorder = new MediaRecorder(stream, {
    mimeType: format.type,
    // 3 Mb/s target: Chrome's encoder overshoots by about a quarter on moving
    // content (5 Mb/s measured with a 4 Mb/s target), and 5 Mb/s is the usual
    // ceiling for uploads such as WordPress.tv. About 1 GB for a 40-minute talk.
    videoBitsPerSecond: 3_000_000,
    audioBitsPerSecond: 128_000,
  });

  // Chunks are converted and posted in order.
  let queue = Promise.resolve();
  recorder.ondataavailable = (event) => {
    if (!event.data || !event.data.size) return;
    const blob = event.data;
    queue = queue.then(async () => {
      const buffer = await blob.arrayBuffer();
      writer.postMessage({ type: 'write', buffer }, [buffer]);
    });
  };

  // Elapsed recording time, excluding pauses.
  let startedAt = 0;
  let pausedTotal = 0;
  let pausedAt = 0;

  recorder.start(1000);
  startedAt = performance.now();

  async function stop() {
    if (recorder.state === 'inactive') return null;
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    recorder.stop();
    await stopped;
    await queue;
    const closed = new Promise((resolve) => {
      onClosed = resolve;
    });
    writer.postMessage({ type: 'close' });
    await closed;
    writer.terminate();
    videoTrack.stop();
    // The main tab is waiting for this lock: once released, it sees the
    // "finished" state and saves the file to Downloads.
    await store.updateMeta(fileName, { state: 'finished', stoppedAt: Date.now(), bytes: bytesWritten });
    releaseLock();
    return { fileName, bytes: bytesWritten };
  }

  return {
    fileName,
    mimeType: format.type,
    get state() {
      return recorder.state;
    },
    get bytes() {
      return bytesWritten;
    },
    get error() {
      return writerError;
    },
    get elapsedMs() {
      if (!startedAt) return 0;
      const end = pausedAt || performance.now();
      return end - startedAt - pausedTotal;
    },
    pause() {
      if (recorder.state !== 'recording') return;
      recorder.pause();
      pausedAt = performance.now();
    },
    resume() {
      if (recorder.state !== 'paused') return;
      recorder.resume();
      pausedTotal += performance.now() - pausedAt;
      pausedAt = 0;
    },
    stop,
  };

  // Helpers -------------------------------------------------------------------

  function fileBase(text) {
    const slug = text
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'huddle';
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    return `huddle-${slug}-${stamp}`;
  }
};
