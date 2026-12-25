// The card's display: 320 x 172, drawn by launch/studio/ui/screens.js (the redraw of the firmware 0.6.2 pages),
// which build.mjs copies at build time. This wrapper loads its pictures from hashed URLs, keeps one canvas,
// redraws only on change and tells listeners (the 3D scene, the poster display, the live region).
// The only pages not taken from the firmware are the two Kindred pages (drawn here, marked on the page as a design).
import { Screen, W, H, C } from 'anet:screens';
import { icons, smiley, boot } from 'anet:ui-assets';

// Words the page must never show (brief, section 5), as the firmware's English still writes them.
// "A Send to phone" (the record page) names the phone portal of 0.6.2, which the page does not offer (facts.md): left out.
const WORDS = [[/\bthe TF card\b/g, 'the microSD card'], [/\bTF card\b/g, 'microSD card'], [/^A Send to phone$/, '']];
const clean = (s) => (typeof s === 'string' ? WORDS.reduce((v, [a, b]) => v.replace(a, b), s) : s);

const img = (src) => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + src)); i.src = src; });

export { W, H, C };

export async function createScreen({ scale = 2 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  const s = new Screen(g);
  const text = s.text.bind(s);
  const width = s.width.bind(s);
  s.text = (f, x, y, str, ...rest) => text(f, x, y, clean(str), ...rest);
  s.width = (f, str) => width(f, clean(str));

  await Promise.all(Object.entries(icons).map(async ([n, url]) => {
    const svg = (await (await fetch(url)).text()).replaceAll('currentColor', '#fff').replace(/width="24"/, 'width="192"').replace(/height="24"/, 'height="192"');
    s.icons[n] = await img('data:image/svg+xml;utf8,' + encodeURIComponent(svg));
  }));
  [s.icons.smiley, s.icons.boot] = await Promise.all([img(smiley), img(boot)]);
  await Promise.all(['500 14px Inter', '600 17px Inter', '700 24px Inter', '560 25px Inter', '500 18px Inter', '500 11px Inter']
    .map((f) => document.fonts.load(f, 'ANet 0123')));

  const listeners = new Set();
  let version = 0;
  let current = { page: 'boot', opts: {} };
  const api = {
    canvas, screen: s, W, H, scale,
    get page() { return current.page; },
    get version() { return version; },
    // page: a method of Screen (boot, lock, talk, record, approval, contact, chat, capture, answer, listen)
    // or 'kindredLeft' / 'kindredRight'; opts as screens.js documents. toast: optional notice rising from below.
    draw(page, opts = {}, toast = null, toastT = 1) {
      current = { page, opts };
      g.save();
      if (page === 'kindredLeft' || page === 'kindredRight') kindred(s, page === 'kindredLeft' ? 'left' : 'right', opts);
      else if (typeof s[page] === 'function') s[page]({ lang: 'en', ...opts });
      else s.boot();
      if (toast) s.toast(clean(toast), toastT);
      g.restore();
      version++;
      listeners.forEach((f) => f(api));
    },
    on(f) { listeners.add(f); return () => listeners.delete(f); },
  };
  api.draw('boot');
  return api;
}

// Kindred (design of a future page): the same four digits on both cards, and half of the smiley on each display, at
// the upper edge, where the two cards touch. Card 2 lies turned half round beyond the seam, so its half is drawn upside
// down: seen from card 1's side, its upper half of the face stands over card 1's lower half, one face across the seam.
// The display does not sit in the middle of the card but 5.6 mm to the right of it. Both halves, and the digits under them,
// stand on the middle of the card (AXIS), or the halves would miss each other by twice that.
// side 'left': card 1 (the reader's), 'right': card 2 (the friend's). t = 0..1: how far the halves have slid in.
const AXIS = 105;                      // px on the display: 160 - 5.575 mm x 9.877 px/mm
function kindred(s, side, { title = 'Kindred', code = '7316', ask = '', keys = '', t = 1, face = true } = {}) {
  s.clear();
  const g = s.g;
  const fw = 184, fh = fw * 1210 / 1194;
  const k = face ? t : 0;
  // the half face at the upper edge: it slides in from beyond the edge, large, so that the two halves read as one face
  if (k > 0) {
    g.save();
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    if (side === 'left') {
      // card 1: the lower half (the smile), the middle of the face on the upper edge
      s.picture('smiley', AXIS - fw / 2, -fh / 2 - (1 - k) * fh / 2, fw, fh);
    } else {
      // card 2: the upper half, turned half round in the display's own frame
      g.translate(AXIS, 0); g.rotate(Math.PI);
      s.picture('smiley', -fw / 2, -k * fh / 2, fw, fh);
    }
    g.restore();
  }
  // the name of the page, the digits, the question and the keys; question and keys give way to the face as it comes in, and
  // the digits step under it
  s.right('title', W - 22, 10, title, C.muted);
  s.center('big', W / 2 + (AXIS - W / 2) * k, 52 + 64 * k, code);
  const rest = Math.max(0, 1 - 2.6 * k);
  if (rest > 0) {
    s.wrap('ui', W - 40, ask).slice(0, 2).forEach((l, i) => s.center('ui', W / 2, 90 + i * 19, l, C.fg, rest));
    s.center('small', W / 2, 150, keys, C.faint, rest);
  }
}
