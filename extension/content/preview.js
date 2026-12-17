// Live preview of the composition: a popup that plays canvas.captureStream().
// open() must run from a user gesture: Chrome only opens popups on one.
globalThis.SR = globalThis.SR || {};

SR.createPreview = (compositor) => {
  const POPUP_NAME = 'sr-preview';
  let popup = null;
  let stream = null;

  function open() {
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

  return { open };
};
