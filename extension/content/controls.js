// Floating control bar in the huddle window: Record, Pause/Resume, Stop, the
// elapsed time and size, and the live preview.
globalThis.SR = globalThis.SR || {};

SR.createControls = ({ compositor, preview }) => {
  const PREFIX = '[slack-recorder]';
  let mixer = null;
  let recorder = null;
  let busy = false;
  let message = '';

  const bar = document.createElement('div');
  bar.style.cssText = [
    'position:fixed',
    'top:8px',
    'left:50%',
    'transform:translateX(-50%)',
    'z-index:2147483647',
    'display:flex',
    'align-items:center',
    'gap:6px',
    'padding:4px 6px',
    'border-radius:999px',
    'background:rgba(29,28,29,0.92)',
    'color:#fff',
    'font:600 12px system-ui,sans-serif',
    'box-shadow:0 2px 8px rgba(0,0,0,0.4)',
  ].join(';');

  function button(label, title, onClick, color = '#3f3f3f') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.title = title;
    b.style.cssText = `padding:4px 10px;border:0;border-radius:999px;background:${color};color:#fff;font:inherit;cursor:pointer`;
    b.addEventListener('click', onClick);
    return b;
  }

  const recordButton = button('● Record', 'Start recording this huddle', startRecording, '#e01e5a');
  const pauseButton = button('❚❚ Pause', 'Pause the recording', togglePause);
  const stopButton = button('■ Stop', 'Stop and save the recording', stopRecording);
  const previewButton = button('Preview', 'Open a live preview of the composed video', () => preview.open());
  const status = document.createElement('span');
  status.style.cssText = 'padding:0 6px;font-variant-numeric:tabular-nums;white-space:nowrap';

  bar.append(recordButton, pauseButton, stopButton, status, previewButton);
  document.body.appendChild(bar);

  function huddleTitle() {
    // Huddle window title: "<channel or person> - <workspace> - Slack".
    return (document.title || 'huddle').split(' - ')[0];
  }

  function formatTime(ms) {
    const s = Math.floor(ms / 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }

  function render() {
    const state = recorder ? recorder.state : 'inactive';
    recordButton.style.display = state === 'inactive' ? '' : 'none';
    pauseButton.style.display = state === 'inactive' ? 'none' : '';
    stopButton.style.display = state === 'inactive' ? 'none' : '';
    pauseButton.textContent = state === 'paused' ? '▶ Resume' : '❚❚ Pause';
    recordButton.disabled = busy;
    stopButton.disabled = busy;
    if (state !== 'inactive') {
      const mb = (recorder.bytes / 1e6).toFixed(1);
      const dot = state === 'recording' ? '🔴' : '⏸';
      status.textContent = `${dot} ${formatTime(recorder.elapsedMs)} · ${mb} MB`;
    } else {
      status.textContent = message;
    }
    status.style.display = status.textContent ? '' : 'none';
    if (SR.debug) {
      document.documentElement.dataset.srRecording = JSON.stringify({
        state,
        elapsedMs: recorder ? Math.round(recorder.elapsedMs) : 0,
        bytes: recorder ? recorder.bytes : 0,
        file: recorder ? recorder.fileName : null,
        mimeType: recorder ? recorder.mimeType : null,
        audio: mixer ? mixer.status : null,
        error: recorder ? recorder.error : null,
        message,
      });
    }
  }

  // Closing the huddle window ends the recording; ask first.
  function guardUnload(event) {
    event.preventDefault();
    event.returnValue = '';
  }

  async function startRecording() {
    if (busy || recorder) return;
    busy = true;
    message = '';
    render();
    try {
      mixer = await SR.createAudioMixer();
      recorder = await SR.createRecorder({
        canvas: compositor.canvas,
        audioTrack: mixer.track,
        title: huddleTitle(),
      });
      window.addEventListener('beforeunload', guardUnload);
      console.info(PREFIX, 'recording', recorder.fileName, recorder.mimeType, mixer.status);
    } catch (error) {
      console.error(PREFIX, 'could not start recording', error);
      message = `Could not start: ${error.message}`;
      if (mixer) mixer.stop();
      mixer = null;
      recorder = null;
    }
    busy = false;
    render();
  }

  function togglePause() {
    if (!recorder) return;
    if (recorder.state === 'recording') recorder.pause();
    else recorder.resume();
    render();
  }

  async function stopRecording() {
    if (busy || !recorder) return;
    busy = true;
    message = 'Saving…';
    render();
    try {
      const saved = await recorder.stop();
      // The main Slack tab downloads it (see saver.js).
      message = saved ? `Saving to Downloads: ${saved.fileName} (${(saved.bytes / 1e6).toFixed(1)} MB)` : '';
      console.info(PREFIX, 'saved', saved);
    } catch (error) {
      console.error(PREFIX, 'could not save the recording', error);
      message = `Could not save: ${error.message}`;
    }
    window.removeEventListener('beforeunload', guardUnload);
    if (mixer) mixer.stop();
    mixer = null;
    recorder = null;
    busy = false;
    render();
  }

  render();
  setInterval(render, 1000);

  return {
    get recorder() {
      return recorder;
    },
  };
};
