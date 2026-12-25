// The display over the posters. Every poster of a live area says where its display is; a small canvas is laid over it, so that the picture shows
// what the display shows: before the live card is there, where there is no WebGL, and in every area that the live card is not in.
// Each area has a display of its own, and only the one that is current follows the display of the card; the others keep what they showed last.
// So the live card can come and go without anybody seeing it. No three.js in here: this is part of main.js.
//
//   const over = flat(card, { on, slots });      card: the model (display.js); slots: the live areas
//   over.show(slot)         this area follows the display from now on; null: none does
//   over.keep(slot)         what the display shows now stays there
//   over.back()             the live card is gone: draws again what had been left out while it was there
//   over.toDisplay(slot, x, y)    a place in the window in px of the display (320 x 172), also beyond its edges; null when it has no place yet
//   over.near(slot, rect)   without the live card: picture and display come nearer, until the display fills rect (x, y, w, h, px of the window); null: back
//   over.remove()
//
// In the markup (build.mjs, from the sidecar of the poster): data-display="u1 v1 … u4 v4", the corners of the display in the picture, 0..1, clockwise
// from the upper left one, a second set after ";" for the second card; data-window="x0 y0 x1 y1 r c", the window of the cover glass in the display's
// own picture as this camera sees it, r its radius, c the cut of its upper left corner, in shares of the height; data-frame, where the 4:3 frame is.
// Nothing is measured here but the size and the place of the frames, when the browser tells that they have changed (ResizeObserver, right after its own
// layout): no layout is asked for, ever, while the page moves.
const W = 320, H = 172, ASLEEP = '#020203';
const DARK = new Set(['gesture', 'asks']);            // their scenes begin with a display that is asleep

// ---- planes: a map of the plane onto itself, [a, b, c, d, e, f, g, h]: x' = (a x + b y + c) / (g x + h y + 1), y' = (d x + e y + f) / (g x + h y + 1)
// the unit square onto four points, clockwise from the upper left one
function plane([x0, y0, x1, y1, x2, y2, x3, y3]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}
const apply = ([a, b, c, d, e, f, g, h], x, y) => { const w = g * x + h * y + 1; return [(a * x + b * y + c) / w, (d * x + e * y + f) / w]; };
function inverse([a, b, c, d, e, f, g, h]) {
  const m = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h], k = a * e - b * d;
  return m.map((v) => v / k);
}
// first q, then p
function after([a, b, c, d, e, f, g, h], q) {
  const [A, B, C, D, E, F, G, I] = q, k = g * C + h * F + 1;
  return [a * A + b * D + c * G, a * B + b * E + c * I, a * C + b * F + c, d * A + e * D + f * G, d * B + e * E + f * I, d * C + e * F + f, g * A + h * D + G, g * B + h * E + I].map((v) => v / k);
}
// as CSS, for an element of w x h px whose upper left corner is the origin
const css = ([a, b, c, d, e, f, g, h], w = 1, i = 1) => `matrix3d(${[a / w, d / w, 0, g / w, b / i, e / i, 0, h / i, 0, 0, 1, 0, c, f, 0, 1].map((v) => +v.toFixed(9)).join()})`;

// the window of the cover glass: a rounded rectangle, its upper left corner cut
function pane(g, w, h, win) {
  const [x0, y0, x1, y1, r = 0, c = 0] = win ?? [0, 0, 1, 1], X = x0 * w, Y = y0 * h, U = x1 * w, V = y1 * h, R = r * h, K = c * h;
  g.beginPath(); g.moveTo(X + K, Y); g.lineTo(U - R, Y); g.arcTo(U, Y, U, Y + R, R); g.lineTo(U, V - R); g.arcTo(U, V, U - R, V, R);
  g.lineTo(X + R, V); g.arcTo(X, V, X, V - R, R); g.lineTo(X, Y + K); g.closePath();
}
const numbers = (s) => (s || '').split(';').map((q) => q.trim()).filter(Boolean).map((q) => q.split(/\s+/).map(Number));

export function flat(card, { on, slots }) {
  const all = new Map(), offs = [];
  let now = null, gone = false, covered = false;

  // the picture of a poster in its area: the 4:3 frame fills it as far as it goes (contain), the rest of the picture lies round it
  const place = (o) => {
    if (!o.fw || !o.pics.length) return;
    const [x0, y0, x1, y1] = o.frame, bw = o.iw * (x1 - x0), bh = o.ih * (y1 - y0), k = Math.min(o.fw / bw, o.fh / bh), ox = (o.fw - bw * k) / 2 - x0 * o.iw * k, oy = (o.fh - bh * k) / 2 - y0 * o.ih * k;
    // the browser lays the picture itself on whole pixels of the screen
    const d = devicePixelRatio || 1, on = (v, by) => Math.round((v + by) * d) / d - by, l = on(ox, o.x), t = on(oy, o.y), w = on(ox + o.iw * k, o.x) - l, h = on(oy + o.ih * k, o.y) - t;
    for (const p of o.pics) {
      p.at = plane(p.quad.map((v, i) => (i % 2 ? t + v * h : l + v * w)));                        // from the display (0..1) to px of the frame
      p.el.style.transform = css(p.at, p.el.width, p.el.height);
    }
    if (o.rect) near(o.slot, o.rect);
    look(o);
  };
  // to be seen as soon as its poster is there: a display never hangs in the air
  const look = (o) => { for (const p of o.pics) p.el.style.visibility = o.painted && p.at && p.on ? '' : 'hidden'; };
  const draw = (o, dark = false) => {
    for (const p of o.pics) {
      const from = p.second ? card.d2 : card.d;
      if (!dark && !from) continue;
      const { g, el } = p;
      g.clearRect(0, 0, el.width, el.height);
      g.save(); pane(g, el.width, el.height, p.win); g.clip();
      if (dark) { g.fillStyle = ASLEEP; g.fillRect(0, 0, el.width, el.height); } else g.drawImage(from.canvas, 0, 0, el.width, el.height);
      g.restore();
      p.on = true;
    }
    o.behind = false;
    look(o);
  };
  // the display has a new picture. Where the live card stands, nobody would see it: it is drawn when the card leaves
  const fresh = () => { const o = all.get(now); if (!o) return; if (covered || o.slot.hasAttribute('data-live')) o.behind = true; else draw(o); };
  // nor where the whole window is the card (js/deck)
  offs.push(on('deck', (e) => { covered = e.on; const o = all.get(now); if (!covered && o?.behind && !o.slot.hasAttribute('data-live')) draw(o); }));

  const sizes = new ResizeObserver((list) => { for (const i of list) { const o = [...all.values()].find((q) => q.box === i.target); if (o) { const r = o.slot.getBoundingClientRect(); o.x = r.left; o.y = r.top + scrollY; o.fw = i.contentRect.width; o.fh = i.contentRect.height; place(o); } } });
  for (const slot of slots) {
    const pic = slot.querySelector('.slot__poster[data-display]');
    if (!pic) continue;
    const img = pic.querySelector('img'), quads = numbers(pic.dataset.display).filter((q) => q.length === 8), wins = numbers(pic.dataset.window), box = pic.parentElement;
    // the proportions as the build wrote them: naturalWidth is rounded
    const o = { slot, pic, box, img, iw: +img.getAttribute('width'), ih: +img.getAttribute('height'), x: 0, y: 0, frame: numbers(pic.dataset.frame)[0] ?? [0, 0, 1, 1], pics: [], painted: false, behind: false, rect: null };
    o.pics = quads.map((quad, i) => {
      const el = document.createElement('canvas');
      el.className = 'slot__display'; el.width = card.d.canvas.width; el.height = card.d.canvas.height;
      el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-own', ''); el.style.visibility = 'hidden';
      box.appendChild(el);
      return { el, g: el.getContext('2d'), quad, win: wins[i] ?? wins[0] ?? null, second: i > 0, on: false, at: null };
    });
    all.set(slot, o);
    if (DARK.has(slot.dataset.stage)) draw(o, true);
    sizes.observe(box);
    img.decoding = 'sync';                 // it comes back in the frame in which the live card leaves, never a frame later
    const there = () => img.decode().catch(() => {}).then(() => { o.painted = true; look(o); });
    if (img.complete && img.naturalWidth) there(); else img.addEventListener('load', there, { once: true });
  }
  offs.push(card.d.on(fresh));
  const second = (d) => { if (!gone) { offs.push(d.on(fresh)); fresh(); } };
  if (card.d2) second(card.d2); else offs.push(on('display', ({ which, screen }) => { if (which === 2) second(screen); }));

  // Without the live card: the whole picture is laid so that its display, seen a little from the side, becomes the upright rectangle
  function near(slot, rect) {
    const o = all.get(slot);
    if (!o) return;
    o.rect = rect;
    if (!rect) { o.map = null; o.box.style.transform = ''; return; }
    if (!o.pics[0]?.at) return;
    const s = slot.getBoundingClientRect(), x = rect.x - s.left - o.box.offsetLeft, y = rect.y - s.top - o.box.offsetTop;
    o.map = after(plane([x, y, x + rect.w, y, x + rect.w, y + rect.h, x, y + rect.h]), inverse(o.pics[0].at));
    o.box.style.transform = css(o.map);
  }

  return {
    show(slot) { now = slot; },
    // where the display of an area stands in the window, without its lean: { x, y, w, h }
    where(slot) {
      const o = all.get(slot), at = o?.pics[0]?.at;
      if (!at) return null;
      const s = slot.getBoundingClientRect(), x = s.left + o.box.offsetLeft, y = s.top + o.box.offsetTop, [a, b, c, d] = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => apply(at, u, v));
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.hypot(d[0] - a[0], d[1] - a[1]);
      return { x: x + (a[0] + b[0] + c[0] + d[0]) / 4 - w / 2, y: y + (a[1] + b[1] + c[1] + d[1]) / 4 - h / 2, w, h };
    },
    keep(slot) { const o = all.get(slot); if (o) draw(o); },
    back() { for (const o of all.values()) if (o.behind || o.slot === now) draw(o); },
    toDisplay(slot, x, y) {
      const o = all.get(slot);
      if (!o?.pics[0]?.at) return null;
      const s = slot.getBoundingClientRect(), p = [x - s.left - o.box.offsetLeft, y - s.top - o.box.offsetTop], [u, v] = apply(inverse(o.pics[0].at), ...(o.map ? apply(inverse(o.map), ...p) : p));
      return [u * W, v * H];
    },
    near,
    remove() { gone = true; for (const f of offs) f?.(); sizes.disconnect(); for (const o of all.values()) { near(o.slot, null); for (const p of o.pics) p.el.remove(); } all.clear(); },
  };
}
