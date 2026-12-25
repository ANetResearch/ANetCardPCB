// The card's display: 320 x 172, drawn by launch/studio/ui/screens.js (the redraw of the firmware 0.6.2 pages),
// which build.mjs copies at build time. This wrapper loads its pictures from hashed URLs, keeps one canvas,
// redraws only on change and tells listeners (the 3D scene, the poster display, the live region). Files that do not come
// leave a gap on the display and nothing else.
// Pages that are not in screens.js: the page of Kindred (here: s.kindred), and the software of the first screen, which draws
// itself with paint() (src/js/os/).
import { Screen, W, H, C } from 'anet:screens';
import { icons, smiley, boot } from 'anet:ui-assets';

// Words the page must never show (brief, section 5), as the firmware's English still writes them.
// "A Send to phone" (the record page) names the phone portal of 0.6.2, which the page does not offer (facts.md): left out.
// "Release to send" belongs to a message; what is held here becomes a page of the diary.
const WORDS = [[/\bthe TF card\b/g, 'the microSD card'], [/\bTF card\b/g, 'microSD card'], [/^A Send to phone$/, ''], [/^Release to send · B Cancel$/, 'Let go to write']];
const clean = (s) => (typeof s === 'string' ? WORDS.reduce((v, [a, b]) => v.replace(a, b), s) : s);

const img = (src) => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + src)); i.src = src; });

export { W, H, C };
const PATIENCE = 3000;                 // ms for pictures and fonts

// screens.js names the two fonts of the device and nothing behind them. A visitor's words may hold letters that the page's cut of Inter
// does not have, or Chinese on a machine without Noto Sans: then the fonts of the system stand in, and never a serif.
const BEHIND = [[/\bInter$/, 'Inter, "Inter Fallback", system-ui, "Helvetica Neue", Arial, sans-serif'],
  [/"Noto Sans CJK SC"$/, '"Noto Sans CJK SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif']];
function withFallbacks(g) {
  const own = globalThis.CanvasRenderingContext2D && Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font'), known = new Map();
  if (!own?.set) return;
  Object.defineProperty(g, 'font', {
    get() { return own.get.call(g); },
    set(v) {
      let full = known.get(v);
      if (!full) known.set(v, full = BEHIND.reduce((f, [a, b]) => f.replace(a, b), v));
      own.set.call(g, full);
    },
  });
}

export async function createScreen({ scale = 2 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  withFallbacks(g);
  const s = new Screen(g);
  const text = s.text.bind(s);
  const width = s.width.bind(s);
  s.text = (f, x, y, str, ...rest) => text(f, x, y, clean(str), ...rest);
  s.width = (f, str) => width(f, clean(str));
  s.kindred = (side, o) => kindred(s, side, o);
  // an icon in a colour, as in screens.js, but kept: the talk page draws it for every picture (and older Safari has no OffscreenCanvas)
  const tinted = new Map();
  s.icon = (name, x, y, size, col = C.fg, a = 1) => {
    const im = s.icons[name], key = `${name} ${size} ${col}`;
    if (!im) return;
    let c = tinted.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = size * 8;
      const q = c.getContext('2d');
      q.drawImage(im, 0, 0, size * 8, size * 8); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, size * 8, size * 8);
      tinted.set(key, c);
    }
    s.g.save(); s.g.globalAlpha *= a; s.g.drawImage(c, x, y, size, size); s.g.restore();
  };

  // Pictures and fonts. One that does not come (a blocker, a bad line) costs its place on the display, never the keys; and nobody waits
  // longer than PATIENCE: what arrives later is drawn as soon as it is there (late).
  const blank = document.createElement('canvas');
  blank.width = blank.height = 1;
  const late = new Set();
  let waiting = true;
  const files = [
    ...Object.entries(icons).map(async ([n, url]) => {
      s.icons[n] = blank;
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      const svg = (await r.text()).replaceAll('currentColor', '#fff').replace(/width="24"/, 'width="192"').replace(/height="24"/, 'height="192"');
      s.icons[n] = await img('data:image/svg+xml;utf8,' + encodeURIComponent(svg));
    }),
    ...[['smiley', smiley], ['boot', boot]].map(async ([n, url]) => { s.icons[n] = blank; s.icons[n] = await img(url); }),
    ...['500 14px Inter', '600 17px Inter', '700 24px Inter', '560 25px Inter', '500 18px Inter', '500 11px Inter', '900 26px Inter', '12px "Fusion Pixel"'].map((f) => document.fonts.load(f, 'ANet 0123')),
  ].map((p) => p.then(() => { if (!waiting) { tinted.clear(); late.forEach((f) => f()); } }, (e) => { console.info('display:', e.message); }));
  await Promise.race([Promise.all(files), new Promise((ok) => setTimeout(ok, PATIENCE))]);
  waiting = false;

  const listeners = new Set();
  let version = 0;
  let current = { page: 'boot', opts: {} };
  const api = {
    canvas, screen: s, W, H, scale,
    withFallbacks,                       // for a second canvas that s draws on for a while (os/turn.js)
    get page() { return current.page; },
    get version() { return version; },
    // page: a method of Screen (boot, lock, talk, record, approval, contact, chat, capture, answer, listen); opts as screens.js
    // documents. toast: optional notice rising from below.
    draw(page, opts = {}, toast = null, toastT = 1) {
      current = { page, opts };
      g.save();
      if (typeof s[page] === 'function') s[page]({ lang: 'en', ...opts });
      else s.boot();
      if (toast) s.toast(clean(toast), toastT);
      g.restore();
      version++;
      listeners.forEach((f) => f(api));
    },
    // draws freely in 320 x 172: fn(g, s) gets the context, scaled, and the Screen with its type and shapes; page: its name
    paint(fn, page = 'os') {
      current = { page, opts: {} };
      g.save();
      fn(g, s);
      g.restore();
      version++;
      listeners.forEach((f) => f(api));
    },
    on(f) { listeners.add(f); return () => listeners.delete(f); },
    // f is called when a picture or a font has come after all: time to draw again
    late(f) { late.add(f); return () => late.delete(f); },
  };
  api.draw('boot');
  return api;
}

// Kindred: the same four digits on both cards; then one face over both displays, the eyes on the far one, the smile on the near one, at the
// upper edges, where the cards touch. The far card lies turned half round beyond the seam, so its half is drawn upside down.
// The display does not sit in the middle of the card but 5.6 mm to the right of it. Both halves, and the digits under them, stand on the
// middle of the card (AXIS), or the halves would miss each other by twice that.
// side: 'near' (the reader's card) or 'far' (the friend's). t = 0..1: how far the halves have slid in.
const AXIS = 105;                      // px on the display: 160 - 5.575 mm x 9.877 px/mm
const FACE = { half: 92, r: 28, line: 9, far: 16 };      // far: that half stands 16 px off the edge, so that the eyes clear the frame
function kindred(s, side, { title = 'Kindred', code = '7316', ask = '', keys = '', t = 0 } = {}) {
  s.clear();
  const g = s.g, k = t, { half: h, r, line, far } = FACE;
  if (k > 0) {
    // drawn around the middle of the face, y down; a plain face: large marks, two eyes and a smile
    g.save();
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.translate(AXIS, -(1 - k) * (h + 30));
    g.strokeStyle = C.logo; g.fillStyle = '#fff'; g.lineWidth = line; g.lineJoin = g.lineCap = 'round';
    g.beginPath();
    if (side === 'near') {
      g.moveTo(-h, -30); g.lineTo(-h, h - r); g.arcTo(-h, h, -h + r, h, r);
      g.lineTo(9, h); g.lineTo(28, h + 19); g.lineTo(47, h);          // the tip of the balloon, right of the middle as in the mark
      g.lineTo(h - r, h); g.arcTo(h, h, h, h - r, r); g.lineTo(h, -30); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 13; g.beginPath(); g.moveTo(-46, 14); g.quadraticCurveTo(0, 62, 46, 14); g.stroke();
    } else {
      g.rotate(Math.PI); g.translate(0, -far);
      g.moveTo(-h, 60); g.lineTo(-h, -h + r); g.arcTo(-h, -h, -h + r, -h, r); g.lineTo(h - r, -h); g.arcTo(h, -h, h, -h + r, r); g.lineTo(h, 60); g.stroke();
      for (const x of [-44, 16]) { g.beginPath(); g.roundRect(x, -44, 28, 28, 5); g.fill(); }
    }
    g.restore();
  }
  // the name of the page, the digits, the question and the keys; question and keys give way to the face as it comes in, and
  // the digits step under it
  s.right('title', W - 22, 10, title, C.muted);
  s.center('big', W / 2 + (AXIS - W / 2) * k, 52 + 70 * k, code);
  const rest = Math.max(0, 1 - 2.6 * k);
  if (rest > 0) {
    s.wrap('ui', W - 40, ask).slice(0, 2).forEach((l, i) => s.center('ui', W / 2, 90 + i * 19, l, C.fg, rest));
    s.center('small', W / 2, 150, keys, C.faint, rest);
  }
}
