// Composes the huddle on a canvas, following the director's shots.
//
// It is clocked from a worker: the huddle window's requestAnimationFrame stops
// when the window is covered or minimized (see docs/phase-0-recon.md), while
// its videos keep receiving frames.
globalThis.SR = globalThis.SR || {};

SR.createCompositor = ({
  width = 1920,
  height = 1080,
  fps = 30,
  transitionMs = 400,
  holdEmptyMs = 1000,
} = {}) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const director = SR.createDirector();
  const huddle = SR.huddleState;

  const BACKGROUND = '#121212';
  const CARD = '#2b2b2b';
  const TEXT = '#ffffff';
  const SPEAKING = '#2bac76';
  const GAP = 16;
  const MARGIN = 32;

  let current = null;
  let previous = null;
  let transitionStart = 0;
  let lastContentAt = 0;
  let frozenFrames = 0;
  let clock = null;
  let clockKind = null;
  const listeners = new Set();

  // Drawing helpers ---------------------------------------------------------

  function usable(video) {
    return Boolean(video && video.readyState >= 2 && video.videoWidth > 0);
  }

  // Fills the rect with the video, cropping what does not fit.
  function drawCover(video, x, y, w, h) {
    const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (video.videoWidth - sw) / 2;
    const sy = (video.videoHeight - sh) / 2;
    ctx.drawImage(video, sx, sy, sw, sh, x, y, w, h);
  }

  // Fits the whole video inside the rect, letterboxed. With `edge`, that many
  // source pixels on each side are covered in black instead of drawn; the rest
  // keeps the same scale, so a video the size of the canvas stays pixel for
  // pixel.
  function drawContain(video, x, y, w, h, edge = 0) {
    const scale = Math.min(w / video.videoWidth, h / video.videoHeight);
    const dw = video.videoWidth * scale;
    const dh = video.videoHeight * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    if (!edge) {
      ctx.drawImage(video, dx, dy, dw, dh);
      return;
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(dx, dy, dw, dh);
    const e = edge * scale;
    ctx.drawImage(
      video,
      edge, edge, video.videoWidth - edge * 2, video.videoHeight - edge * 2,
      dx + e, dy + e, dw - e * 2, dh - e * 2
    );
  }

  // Sharing indicator frame ---------------------------------------------------

  // The Slack desktop app on Windows draws a 3 px #00F533 frame around a shared
  // screen, and the screen capture sends it along (5 px with H.264 chroma
  // bleeding). It is looked for every couple of seconds on a few edge pixels,
  // and covered only when it is there.
  const SHARING_FRAME_PX = 5;
  const SHARING_FRAME_CHECK_MS = 2000;
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const probeCtx = probe.getContext('2d', { willReadFrequently: true });
  let sharingFrame = { video: null, checkedAt: 0, found: false };

  function hasSharingFrame(video) {
    const now = performance.now();
    if (sharingFrame.video === video && now - sharingFrame.checkedAt < SHARING_FRAME_CHECK_MS) {
      return sharingFrame.found;
    }
    const W = video.videoWidth;
    const H = video.videoHeight;
    const points = [];
    for (const f of [0.2, 0.4, 0.6, 0.8]) {
      const px = Math.round(W * f);
      const py = Math.round(H * f);
      points.push([px, 1], [px, H - 2], [1, py], [W - 2, py]);
    }
    let green = 0;
    for (const [px, py] of points) {
      probeCtx.drawImage(video, px, py, 1, 1, 0, 0, 1, 1);
      const [r, g, b] = probeCtx.getImageData(0, 0, 1, 1).data;
      if (g > 170 && r < 90 && b < 120) green += 1;
    }
    // All four edges, allowing a couple of misses from compression.
    sharingFrame = { video, checkedAt: now, found: green >= points.length - 2 };
    return sharingFrame.found;
  }

  function initials(name) {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join('');
  }

  // Card for a participant without a usable camera: their Slack profile photo
  // in a circle, or their initials while it loads or if it cannot be loaded.
  function drawCard(participant, x, y, w, h) {
    ctx.fillStyle = CARD;
    ctx.fillRect(x, y, w, h);
    const radius = Math.min(w, h) * 0.18;
    const photo = SR.avatars.get(participant.avatarUrl);
    if (photo) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(photo, x + w / 2 - radius, y + h / 2 - radius, radius * 2, radius * 2);
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#4a4a4a';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TEXT;
    ctx.font = `600 ${Math.round(radius * 0.8)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials(participant.name), x + w / 2, y + h / 2);
  }

  function drawName(participant, x, y, w, h) {
    const size = Math.max(16, Math.round(Math.min(w, h) * 0.05));
    ctx.font = `500 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const padding = size * 0.6;
    const textWidth = ctx.measureText(participant.name).width;
    const boxH = size * 1.8;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + padding, y + h - boxH - padding, textWidth + padding * 2, boxH);
    ctx.fillStyle = TEXT;
    ctx.fillText(participant.name, x + padding * 2, y + h - boxH / 2 - padding);
  }

  function drawParticipant(participant, x, y, w, h, { highlight = false } = {}) {
    const video = huddle.videoFor(participant.userId);
    if (usable(video)) drawCover(video, x, y, w, h);
    else drawCard(participant, x, y, w, h);
    drawName(participant, x, y, w, h);
    if (highlight && participant.speaking) {
      ctx.strokeStyle = SPEAKING;
      ctx.lineWidth = 6;
      ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    }
  }

  // Shots -------------------------------------------------------------------

  function drawGrid(state) {
    const people = state.participants;
    const n = people.length;
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const areaW = width - MARGIN * 2;
    const areaH = height - MARGIN * 2;
    // 16:9 cells, as large as fit.
    let cellW = (areaW - GAP * (cols - 1)) / cols;
    let cellH = cellW * 9 / 16;
    if (cellH * rows + GAP * (rows - 1) > areaH) {
      cellH = (areaH - GAP * (rows - 1)) / rows;
      cellW = cellH * 16 / 9;
    }
    const totalH = cellH * rows + GAP * (rows - 1);
    const top = (height - totalH) / 2;
    people.forEach((p, i) => {
      const row = Math.floor(i / cols);
      const inRow = row === rows - 1 ? n - row * cols : cols;
      const rowW = cellW * inRow + GAP * (inRow - 1);
      const left = (width - rowW) / 2;
      const col = i - row * cols;
      drawParticipant(p, left + col * (cellW + GAP), top + row * (cellH + GAP), cellW, cellH, {
        highlight: true,
      });
    });
  }

  function drawSpeaker(state, shot) {
    const p = state.participants.find((x) => x.userId === shot.userId);
    if (p) drawParticipant(p, 0, 0, width, height);
  }

  function drawScreenshare(state, shot) {
    const video = huddle.screenshareVideo();
    if (usable(video)) {
      drawContain(video, 0, 0, width, height, hasSharingFrame(video) ? SHARING_FRAME_PX : 0);
    }
    if (!shot.pipUserId) return;
    // Looked up by user ID, not through the participants: in the compact view
    // there are none, only a floating camera tagged by react-peers.js.
    const pipVideo = huddle.videoFor(shot.pipUserId);
    if (!usable(pipVideo)) return;
    const w = Math.round(width * 0.2);
    const h = Math.round(w * 9 / 16);
    const x = width - w - MARGIN;
    const y = height - h - MARGIN;
    ctx.fillStyle = '#000';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    drawCover(pipVideo, x, y, w, h);
  }

  function drawShot(shot, state) {
    if (!shot || shot.kind === 'empty') return;
    if (shot.kind === 'grid') drawGrid(state);
    else if (shot.kind === 'speaker') drawSpeaker(state, shot);
    else if (shot.kind === 'screenshare') drawScreenshare(state, shot);
  }

  // Frame -------------------------------------------------------------------

  function frame() {
    const now = performance.now();
    const state = huddle.get();
    // When Slack re-renders the huddle view (for example when a screen share
    // stops) the participant tiles disappear for an instant. Hold the last
    // frame instead of fading through an empty shot, unless it lasts.
    if (state && (state.hasTiles || state.screenshare)) {
      lastContentAt = now;
    } else if (lastContentAt && now - lastContentAt < holdEmptyMs) {
      frozenFrames += 1;
      return;
    }
    const shot = director.update(state, now);
    if (!current || shot.key !== current.key) {
      previous = current;
      current = shot;
      transitionStart = now;
      for (const fn of listeners) fn(shot);
    } else {
      current = shot;
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, width, height);
    const t = Math.min(1, (now - transitionStart) / transitionMs);
    if (previous && t < 1) {
      drawShot(previous, state);
      ctx.globalAlpha = t;
      ctx.fillStyle = BACKGROUND;
      ctx.fillRect(0, 0, width, height);
      drawShot(current, state);
      ctx.globalAlpha = 1;
    } else {
      previous = null;
      drawShot(current, state);
    }
  }

  // Performance -------------------------------------------------------------

  // Frames drawn per second and average drawing time, over ~2 s windows.
  const perf = { windowStart: 0, frames: 0, drawMs: 0, last: null };
  const perfListeners = new Set();

  function measuredFrame() {
    const start = performance.now();
    frame();
    const end = performance.now();
    if (!perf.windowStart) perf.windowStart = start;
    perf.frames += 1;
    perf.drawMs += end - start;
    const elapsed = end - perf.windowStart;
    if (elapsed >= 2000) {
      perf.last = {
        fps: +(perf.frames * 1000 / elapsed).toFixed(1),
        drawMs: +(perf.drawMs / perf.frames).toFixed(2),
      };
      perf.windowStart = end;
      perf.frames = 0;
      perf.drawMs = 0;
      for (const fn of perfListeners) fn(perf.last);
    }
  }

  // Clock -------------------------------------------------------------------

  const WORKER_SOURCE = `
    let timer = null;
    onmessage = (event) => {
      clearInterval(timer);
      if (event.data && event.data.interval) {
        timer = setInterval(() => postMessage(0), event.data.interval);
      }
    };
  `;

  function startClock() {
    const interval = Math.round(1000 / fps);
    try {
      const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }));
      const worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = measuredFrame;
      worker.postMessage({ interval });
      clock = { stop: () => worker.terminate() };
      clockKind = 'worker';
    } catch (error) {
      // Fallback: page timers, throttled when the window is hidden.
      const timer = setInterval(measuredFrame, interval);
      clock = { stop: () => clearInterval(timer) };
      clockKind = `interval (worker failed: ${error.message})`;
    }
  }

  return {
    canvas,
    start() {
      if (!clock) startClock();
    },
    stop() {
      if (clock) clock.stop();
      clock = null;
    },
    get clockKind() {
      return clockKind;
    },
    get shot() {
      return current;
    },
    // Frames held because the huddle view was empty for an instant.
    get frozenFrames() {
      return frozenFrames;
    },
    // fn(shot) is called on every shot change.
    onShot(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    // fn({ fps, drawMs }) is called about every 2 s.
    onPerf(fn) {
      perfListeners.add(fn);
      return () => perfListeners.delete(fn);
    },
  };
};
