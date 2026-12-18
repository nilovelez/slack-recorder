// Hint in the main Slack tab: when the person is in a huddle but has not opened
// it in its own window (the only place the extension can record), a small
// bubble above Slack's huddle bar says so, with a button that opens it.
//
// The huddle window holds the Web Lock "slack-recorder:huddle-window" (see
// main.js); Slack's huddle bar is there whether or not the window is open.
globalThis.SR = globalThis.SR || {};

(() => {
  if (window.top !== window || window.opener || location.hostname !== 'app.slack.com') return;

  const S = SR.selectors;
  const CHECK_MS = 1000;
  let bubble = null;
  let dismissedBar = null; // The huddle bar the person dismissed the hint for.

  setInterval(check, CHECK_MS);

  async function check() {
    const bar = document.querySelector(S.huddleBottomBar);
    const openButton = document.querySelector(S.openInNewWindowButton);
    let windowOpen = false;
    try {
      const { held } = await navigator.locks.query();
      windowOpen = held.some((lock) => lock.name === SR.HUDDLE_WINDOW_LOCK);
    } catch {
      windowOpen = true; // Unknown: better no hint than a wrong one.
    }
    const show = bar && openButton && !windowOpen && dismissedBar !== bar;
    if (!show) {
      if (bubble) bubble.remove();
      bubble = null;
      return;
    }
    if (!bubble) bubble = create();
    place(openButton);
  }

  function create() {
    const el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.dataset.srHint = '';
    el.style.cssText = [
      'position:fixed',
      'z-index:2147483647',
      'display:flex',
      'align-items:center',
      'gap:8px',
      'max-width:360px',
      'padding:8px 30px 8px 12px',
      'border-radius:8px',
      'background:#1d1c1d',
      'color:#fff',
      'font:13px/1.35 system-ui,sans-serif',
      'box-shadow:0 4px 14px rgba(0,0,0,0.4)',
    ].join(';');
    const icon = document.createElement('img');
    icon.src = chrome.runtime.getURL('icons/icon-32.png');
    icon.width = 24;
    icon.height = 24;
    icon.alt = '';
    const body = document.createElement('div');
    const text = document.createElement('div');
    text.textContent = SR.t('hintText');
    const open = document.createElement('button');
    open.type = 'button';
    open.textContent = SR.t('hintButton');
    open.style.cssText =
      'margin-top:6px;padding:4px 10px;border:0;border-radius:4px;background:#007a5a;color:#fff;font:600 12px system-ui,sans-serif;cursor:pointer';
    // Clicking Slack's own button inside this click keeps the user gesture
    // Chrome needs to open a window.
    open.addEventListener('click', () => {
      const slackButton = document.querySelector(S.openInNewWindowButton);
      if (slackButton) slackButton.click();
    });
    body.append(text, open);
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.title = SR.t('close');
    close.setAttribute('aria-label', SR.t('close'));
    close.style.cssText =
      'position:absolute;top:4px;right:6px;border:0;background:none;color:#fff;font:18px/1 system-ui,sans-serif;cursor:pointer';
    close.addEventListener('click', () => {
      dismissedBar = document.querySelector(S.huddleBottomBar);
      el.remove();
      bubble = null;
    });
    el.append(icon, body, close);
    document.body.appendChild(el);
    return el;
  }

  // Above Slack's "open in a new window" button, kept inside the viewport.
  function place(anchor) {
    const rect = anchor.getBoundingClientRect();
    const width = bubble.offsetWidth;
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    bubble.style.left = `${left}px`;
    bubble.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 10)}px`;
  }
})();
