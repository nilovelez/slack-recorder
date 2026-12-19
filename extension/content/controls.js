// Floating control bar in the huddle window: Record, Pause/Resume, Stop, the
// recording status and the live preview. When recording starts, a reminder
// that goes away on its own; after stopping, whether the file reached
// Downloads (the main Slack tab saves it, see saver.js).
globalThis.SR = globalThis.SR || {};

SR.createControls = ({ compositor, preview }) => {
  const PREFIX = '[slack-recorder]';
  const t = SR.t;
  const REMINDER_MS = 12_000;
  let mixer = null;
  let recorder = null;
  let busy = false;
  // Status shown when not recording: { text, tone } with tone '', 'ok' or 'error'.
  let message = { text: '', tone: '' };
  let watchTimer = null;

  // Top left, inside the purple header strip of the huddle window (about 32 px
  // tall), so it covers neither the video nor the window title in the middle.
  const bar = document.createElement('div');
  bar.style.cssText = [
    'position:fixed',
    'top:3px',
    'left:8px',
    'z-index:2147483647',
    'display:flex',
    'align-items:center',
    'gap:4px',
    'padding:2px 4px',
    'box-sizing:border-box',
    'height:26px',
    'border-radius:999px',
    'background:rgba(29,28,29,0.92)',
    'color:#fff',
    'font:600 12px system-ui,sans-serif',
    'box-shadow:0 2px 8px rgba(0,0,0,0.4)',
    'max-width:calc(100vw - 32px)',
  ].join(';');

  function button(label, title, onClick, color = '#3f3f3f') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.title = title;
    b.style.cssText = `padding:3px 10px;border:0;border-radius:999px;background:${color};color:#fff;font:inherit;line-height:16px;cursor:pointer;white-space:nowrap`;
    b.addEventListener('click', onClick);
    return b;
  }

  const recordButton = button(t('record'), t('recordTitle'), startRecording, '#e01e5a');
  const pauseButton = button(t('pause'), t('pauseTitle'), togglePause);
  const stopButton = button(t('stop'), t('stopTitle'), stopRecording);
  const previewButton = button(t('preview'), t('previewTitle'), () => preview.open());
  const status = document.createElement('span');
  status.style.cssText =
    'padding:2px 8px;border-radius:999px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';

  bar.append(recordButton, status, pauseButton, stopButton, previewButton);
  document.body.appendChild(bar);

  // Reminder ----------------------------------------------------------------

  const reminder = document.createElement('div');
  reminder.setAttribute('role', 'status');
  reminder.style.cssText = [
    'position:fixed',
    'top:36px',
    'left:8px',
    'z-index:2147483647',
    'display:none',
    'width:min(420px,calc(100vw - 32px))',
    'box-sizing:border-box',
    'padding:10px 34px 10px 14px',
    'border-radius:8px',
    'border-left:4px solid #e01e5a',
    'background:rgba(29,28,29,0.95)',
    'color:#fff',
    'font:13px/1.4 system-ui,sans-serif',
    'box-shadow:0 2px 10px rgba(0,0,0,0.45)',
  ].join(';');
  const reminderTitle = document.createElement('div');
  reminderTitle.style.cssText = 'font-weight:700;margin-bottom:4px';
  reminderTitle.textContent = t('reminderTitle');
  const reminderList = document.createElement('ul');
  reminderList.style.cssText = 'margin:0;padding-left:18px';
  for (const key of ['reminderAnnounce', 'reminderVisible']) {
    const li = document.createElement('li');
    li.textContent = t(key);
    reminderList.append(li);
  }
  const reminderClose = document.createElement('button');
  reminderClose.type = 'button';
  reminderClose.textContent = '×';
  reminderClose.title = t('close');
  reminderClose.setAttribute('aria-label', t('close'));
  reminderClose.style.cssText =
    'position:absolute;top:4px;right:6px;border:0;background:none;color:#fff;font:20px/1 system-ui,sans-serif;cursor:pointer';
  reminderClose.addEventListener('click', hideReminder);
  reminder.append(reminderTitle, reminderList, reminderClose);
  document.body.appendChild(reminder);
  let reminderTimer = null;

  // Does not block anything: the recording is already running.
  function showReminder() {
    reminder.style.display = '';
    clearTimeout(reminderTimer);
    reminderTimer = setTimeout(hideReminder, REMINDER_MS);
  }

  function hideReminder() {
    clearTimeout(reminderTimer);
    reminder.style.display = 'none';
  }

  // Rendering ---------------------------------------------------------------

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
    const active = state !== 'inactive';
    recordButton.style.display = active ? 'none' : '';
    pauseButton.style.display = active ? '' : 'none';
    stopButton.style.display = active ? '' : 'none';
    pauseButton.textContent = state === 'paused' ? t('resume') : t('pause');
    pauseButton.title = state === 'paused' ? t('resumeTitle') : t('pauseTitle');
    recordButton.disabled = busy;
    stopButton.disabled = busy;
    if (active) {
      const mb = (recorder.bytes / 1e6).toFixed(1);
      const label = state === 'recording' ? `● ${t('statusRecording')}` : `❚❚ ${t('statusPaused')}`;
      status.textContent = `${label} ${formatTime(recorder.elapsedMs)} · ${mb} MB`;
      status.style.background = state === 'recording' ? '#e01e5a' : '#b07800';
    } else {
      status.textContent = message.text;
      status.style.background =
        message.tone === 'ok' ? '#007a5a' : message.tone === 'error' ? '#8f1d1d' : 'transparent';
    }
    status.title = status.textContent;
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
        message: message.text,
        reminder: reminder.style.display !== 'none',
      });
    }
  }

  // Closing the huddle window ends the recording; ask first. (The main tab
  // saves what was recorded anyway.)
  function guardUnload(event) {
    event.preventDefault();
    event.returnValue = '';
  }

  // Actions -----------------------------------------------------------------

  async function startRecording() {
    if (busy || recorder) return;
    busy = true;
    message = { text: '', tone: '' };
    clearInterval(watchTimer);
    render();
    try {
      mixer = await SR.createAudioMixer();
      recorder = await SR.createRecorder({
        canvas: compositor.canvas,
        audioTrack: mixer.track,
        title: huddleTitle(),
      });
      window.addEventListener('beforeunload', guardUnload);
      showReminder();
      console.info(PREFIX, 'recording', recorder.fileName, recorder.mimeType, mixer.status);
    } catch (error) {
      console.error(PREFIX, 'could not start recording', error);
      message = { text: t('startFailed', error.message), tone: 'error' };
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
    hideReminder();
    message = { text: t('saving'), tone: '' };
    render();
    let saved = null;
    try {
      saved = await recorder.stop();
      console.info(PREFIX, 'stopped', saved);
    } catch (error) {
      console.error(PREFIX, 'could not stop the recording', error);
      message = { text: t('saveFailed'), tone: 'error' };
    }
    window.removeEventListener('beforeunload', guardUnload);
    if (mixer) mixer.stop();
    mixer = null;
    recorder = null;
    busy = false;
    if (saved) watchSave(saved.fileName);
    render();
  }

  // The main tab deletes the recording from OPFS once Chrome confirms its
  // download, and marks it "failed" if the download fails.
  function watchSave(fileName) {
    clearInterval(watchTimer);
    watchTimer = setInterval(async () => {
      const meta = await SR.recordingStore.readMeta(fileName);
      if (!meta) {
        clearInterval(watchTimer);
        message = { text: t('savedTo', fileName), tone: 'ok' };
      } else if (meta.state === 'failed') {
        clearInterval(watchTimer);
        message = { text: t('saveFailed'), tone: 'error' };
      }
      render();
    }, 1000);
  }

  render();
  setInterval(render, 1000);

  return {
    get recorder() {
      return recorder;
    },
  };
};
