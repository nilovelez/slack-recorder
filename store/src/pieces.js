// The pieces shared by the store and social images (see DESIGN.md):
//
// <div data-shot="grid|speaker|slide"> becomes a frame of the recorded video,
// as large as its box, with the names (and the presenter's camera on the slide).
// <div data-timeline='{...}'> becomes the timeline of a video editor.
//
// The pictures are frames of the website's videos, at full size.

const NAMES = ['Luis', 'Dani', 'Omar', 'Alex'];

const style = document.createElement('style');
style.textContent = `
  :where(.frame) { position: relative; }
  .frame { container-type: inline-size; overflow: hidden; aspect-ratio: 16 / 9; background: #121212; }
  .frame > img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .frame > .corner { inset: auto 2.5% 2.2% auto; width: 23.75%; height: 23.75%; outline: 0.16cqw solid #000; }
  .frame > .name { position: absolute; padding: 0 0.95cqw; background: rgba(0, 0, 0, 0.55); color: #fff; font-size: 2cqw; font-weight: 400; line-height: 3.3cqw; letter-spacing: 0; }
  .frame > .name.big { padding: 0 1.3cqw; font-size: 2.7cqw; line-height: 4.2cqw; }
  .timeline, .timeline * { position: absolute; }
  .timeline { left: 0; right: 0; bottom: 0; background: radial-gradient(circle at 80% 0%, #3b2a3e 0%, #1d1c1d 75%); }
  .timeline .clip { overflow: hidden; }
  .timeline .clip .frame, .timeline .frame > img { position: absolute; }
  .timeline .code { font-size: 12px; font-weight: 400; color: #b9aebc; font-variant-numeric: tabular-nums; }
`;
document.head.append(style);

function add(parent, tag, className = '', css = {}) {
  const el = document.createElement(tag);
  el.className = className;
  Object.assign(el.style, css);
  parent.append(el);
  return el;
}

const px = (n) => `${n}px`;

function shot(el, kind, names = true) {
  el.classList.add('frame');
  add(el, 'img').src = `img/${kind}.webp`;
  if (kind === 'slide') add(el, 'img', 'corner').src = 'img/speaker.webp';
  if (!names) return;
  if (kind === 'speaker') {
    add(el, 'span', 'name big', { left: '1.4cqw', bottom: '1.4cqw' }).textContent = NAMES[0];
  }
  if (kind === 'grid') {
    NAMES.forEach((name, i) => {
      add(el, 'span', 'name', {
        left: i % 2 ? '52cqw' : '3.7cqw',
        bottom: i < 2 ? '30.1cqw' : '2.4cqw',
      }).textContent = name;
    });
  }
}

// Sizes in px. clips: "kind width" pairs. head: where the playhead is.
function timeline(el, o) {
  el.className = 'timeline';
  el.style.height = px(o.height);
  const width = el.offsetWidth;
  for (let x = o.ruler.from, i = 0; x < width; x += o.ruler.step, i++) {
    const long = i % 10 === 0;
    add(el, 'i', '', {
      left: px(x), top: 0, width: '1px', background: '#fff',
      height: px(o.ruler.tick * (long ? 2.4 : 1)), opacity: long ? 0.5 : 0.25,
    });
    if (long && o.ruler.codes) {
      add(el, 'span', 'code', { left: px(x + 6), top: '5px' }).textContent = `00:${10 + i / 2}:00`;
    }
  }
  let x = o.from;
  for (const [kind, w] of o.clips) {
    const clip = add(el, 'div', 'clip', {
      left: px(x + 1), top: px(o.video.top), width: px(w - 2), height: px(o.video.height), borderRadius: px(o.radius),
    });
    const thumb = (o.video.height * 16) / 9;
    // One person is centered in a short clip; anything else repeats, like the
    // thumbnails of an editor.
    const start = kind === 'speaker' && w < thumb ? (w - 2 - thumb) / 2 : 0;
    for (let t = start; t < w; t += thumb) {
      shot(add(clip, 'div', '', { left: px(t), top: 0, width: px(thumb) }), kind, false);
    }
    x += w;
  }
  const audio = add(el, 'div', '', { left: 0, right: 0, top: px(o.audio.top), height: px(o.audio.height), background: '#574a5b' });
  for (let x = 2, i = 0; x < width; x += o.audio.step, i++) {
    const wave = 0.12 + 0.88 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.113 + 1) * (0.5 + 0.5 * Math.sin(i * 2.1)));
    const h = (o.audio.height - 6) * wave;
    add(audio, 'i', '', {
      left: px(x), top: px((o.audio.height - h) / 2), width: px(o.audio.step / 2), height: px(h),
      borderRadius: '1px', background: '#d9cfdb',
    });
  }
  const { at, size } = o.head;
  const line = size / 7;
  add(el, 'i', '', { left: px(at - line / 2), top: px(-size * 0.6), bottom: 0, width: px(line), background: '#ff4f6d' });
  add(el, 'i', '', {
    left: px(at - size / 2), top: px(-size * 0.6), width: px(size), height: px(size), background: '#ff4f6d',
    borderRadius: `${size / 5}px ${size / 5}px ${size / 2}px ${size / 2}px`,
  });
}

for (const el of document.querySelectorAll('[data-shot]')) shot(el, el.dataset.shot);
for (const el of document.querySelectorAll('[data-timeline]')) timeline(el, JSON.parse(el.dataset.timeline));
