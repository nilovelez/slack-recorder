// Live preview of the composition: a small floating button in the huddle
// window opens a popup that plays canvas.captureStream().
// A button is needed because Chrome only opens popups on a user gesture.
globalThis.SR = globalThis.SR || {};

SR.createPreviewButton = (compositor) => {
  const POPUP_NAME = 'sr-preview';
  let popup = null;
  let stream = null;

  function openPreview() {
    if (popup && !popup.closed) {
      popup.focus();
      return;
    }
    popup = window.open('', POPUP_NAME, 'popup,width=980,height=580');
    if (!popup) return;
    const doc = popup.document;
    doc.title = 'Slack Huddle Recorder: preview';
    doc.body.style.cssText = 'margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh';
    const video = doc.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.style.cssText = 'max-width:100%;max-height:100%;aspect-ratio:16/9';
    if (!stream) stream = compositor.canvas.captureStream(30);
    video.srcObject = stream;
    doc.body.appendChild(video);
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Preview composition';
  button.title = 'Slack Huddle Recorder: open a live preview of the composed video';
  button.style.cssText = [
    'position:fixed',
    'top:8px',
    'left:50%',
    'transform:translateX(-50%)',
    'z-index:2147483647',
    'padding:4px 12px',
    'border:0',
    'border-radius:999px',
    'background:#e01e5a',
    'color:#fff',
    'font:600 12px system-ui,sans-serif',
    'cursor:pointer',
    'opacity:0.85',
  ].join(';');
  button.addEventListener('click', openPreview);
  document.body.appendChild(button);

  return { button, openPreview };
};
