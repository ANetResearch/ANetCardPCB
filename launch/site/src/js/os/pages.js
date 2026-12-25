// The pages of the software, drawn in 320 x 172 with the type, colours and measures of the firmware (launch/studio/ui/screens.js,
// firmware/main/look.h): a margin of 12, cards with a hairline and a radius of 10, white on black, and the chosen thing turned
// round to black on white. o: the software (index.js), now: ms. Every page draws itself whole; index.js moves them.
import { W, H, C } from '../screen.js';
import { face } from './face.js';
import { T, fill, dayLine, word } from './strings.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t) => 1 - (1 - clamp(t)) ** 3.4;          // cubic-bezier(0.22, 1, 0.36, 1), near enough
export const clock = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const G5 = '#A1A5AA', G6 = '#6F747A';

// strokes in the manner of the Lucide icons (24 x 24, two wide); book, users: Lucide, ISC
const ICON = {
  book: 'M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3.128a4 4 0 0 1 0 7.744M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0a4 4 0 0 1 8 0',
  mute: 'M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298zM22 9l-6 6M16 9l6 6',
};
const paths = {};
function icon(g, name, x, y, size, col, lw = 2) {
  g.save(); g.translate(x, y); g.scale(size / 24, size / 24);
  g.strokeStyle = col; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round';
  g.stroke(paths[name] ??= new Path2D(ICON[name])); g.restore();
}
// the arms of the cross key, as in the hints of the page: a small triangle. dir: 0 right, 1 down, 2 left, 3 up
function arm(g, x, y, dir, col, r = 4) {
  g.save(); g.translate(x, y); g.rotate(dir * Math.PI / 2); g.fillStyle = g.strokeStyle = col; g.lineWidth = 1.4; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-r * 0.55, -r * 0.8); g.lineTo(r * 0.7, 0); g.lineTo(-r * 0.55, r * 0.8); g.closePath(); g.fill(); g.stroke(); g.restore();
}
// The line at the head of a page, as in the firmware, and the line of keys at its foot. LEFT: the pages of the page stand 6 px further in
// than those of the device: the window of the glass has a cut corner, and at a slant it would nip the dot.
const LEFT = 18;
function head(s, title, meta = '', dot = '#fff') {
  s.disc(LEFT + 5, 15, 5, dot); s.text('title', LEFT + 18, 5, title, '#fff');
  if (meta) s.right('small', W - 12, 10, meta, G5);
  s.g.fillStyle = C.border; s.g.fillRect(0, 31, W, 1);
}
const foot = (s, l, r, col = '#C9CCD1') => { if (l) s.text('small', LEFT, 150, l, G6); if (r) s.right('small', W - 13, 150, r, col); };
// what is chosen is turned round: fn(true) draws it black on white, inside r = [x, y, w, h, radius]
export function turned(g, r, fn, inset = 0) {
  const [x, y, w, h, q] = r;
  g.save(); g.beginPath(); g.roundRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset, q); g.clip();
  g.fillStyle = C.fg; g.fillRect(x, y, w, h); fn(true); g.restore();
}
// a rectangle on its way from one place to the next
export const slide = (a, b, t) => { const k = ease(t); return b.map((v, i) => a[i] + (v - a[i]) * k); };

// ---- clock ------------------------------------------------------------------------------------------------------------------
export function clockPage(g, s, o) {
  const f = o.face;
  face(g, 22 + f.dx, 48 + 3.366 + f.dy, 76, { open: f.open, look: f.look, smile: f.smile });
  const y = (H - 78) / 2;
  s.text('clock', 129, y - 12, o.time());
  s.text('ui', 132, y + 46 + 6 + 4, o.date(), C.muted);
}

// ---- menu --------------------------------------------------------------------------------------------------------------------
const TILE = (i) => [8 + (i % 2) * 156, 8 + (i >> 1) * 80, 148, 76, 14];
export function menuPage(g, s, o, now) {
  const m = o.menu;
  const tiles = (inv) => T.menu.forEach((name, i) => {
    const [x, y, w, h, r] = TILE(i), ink = inv ? C.bg : C.fg;
    if (!inv) s.round(x, y, w, h, r, C.card, C.border);
    s.text('big', x + 15, y + 40, name, ink);
    if (i === 0) icon(g, 'book', x + 15, y + 13, 24, inv ? C.bg : C.muted);
    if (i === 1) icon(g, 'users', x + 15, y + 13, 24, inv ? C.bg : C.muted);
    if (i === 2) o.walker(g, x + w - 60, y + h - 60, now, m.at === 2);
    if (i === 3) ['#E3D9CF', '#8F8A88', '#B4ABB0', '#5C5958'].forEach((c, k) => { s.disc(x + 23 + k * 21, y + 25, 8.5, c); if (k === 1) { g.save(); g.beginPath(); g.rect(x + 14 + 21, y + 16, 9, 18); g.clip(); s.disc(x + 23 + 21, y + 25, 8.5, '#E3D9CF'); g.restore(); } if (inv) s.ring(x + 23 + k * 21, y + 25, 8.5, '#fff', 1, 0.8); });
  });
  tiles(false);
  turned(g, slide(TILE(m.from), TILE(m.at), (now - m.t0) / 150), tiles, o.pressed('a') || o.pressed('start') ? 2 : 0);
}

// ---- diary --------------------------------------------------------------------------------------------------------------------
const ROW = (i, first) => [8, 38 + (i - first) * 44, W - 16, 41, 10];
export function diaryPage(g, s, o, now) {
  const d = o.diary, list = o.entries, n = list.length;
  const first = d.first0 + (d.first - d.first0) * ease((now - d.t0) / 150);
  const rows = (inv) => list.forEach((e, i) => {
    const [x, y, w] = ROW(i, first);
    if (y > H || y < -44) return;
    s.text('read', x + 12, y - 1.5, e.title, inv ? C.bg : C.fg);
    const right = e.own ? clock(e.ms) : e.time;
    s.right('small', x + w - 12, y + 5, right, inv ? '#4a4d52' : C.muted);
    s.text('ui', x + 12, y + 21, cut(s, 'ui', e.line, w - 24), inv ? '#33363b' : C.muted);
  });
  g.save(); g.beginPath(); g.rect(0, 33, W, H - 33); g.clip();
  rows(false);
  const at = slide(ROW(d.from, first), ROW(d.at, first), (now - d.t0) / 150);
  turned(g, at, rows, o.pressed('a') || o.pressed('start') ? 2 : 0);
  g.restore();
  g.fillStyle = C.bg; g.fillRect(0, 0, W, 32);
  head(s, T.diary.title, fill(T.diary.count, { n }));
}
const cutCache = new Map();
export const measureAgain = () => cutCache.clear();          // the fonts have come
function cut(s, f, text, w) {
  const key = f + w + text;
  if (cutCache.has(key)) return cutCache.get(key);
  let t = text;
  if (s.width(f, t) > w) { while (t && s.width(f, t + '…') > w) t = t.slice(0, -1); t = t.replace(/[\s,.;:]+$/, '') + '…'; }
  cutCache.set(key, t);
  return t;
}

// ---- a written page -------------------------------------------------------------------------------------------------------------
// the text in the reading size of the pager, three lines at a time; while it is written the lines move up
// p: { entry, typed, first, first0, t0, writing, at, rate }: letters that stand; the first line in view, the one before, since when
const inView = (p, now) => p.first0 + (p.first - p.first0) * ease((now - p.t0) / 160);
// the lines of a page; a word that is wider than the page is cut
function linesOf(s, text, w = W - 40) {
  return s.wrap('pager', w, text).flatMap((l) => {
    const out = [];
    for (let c = [...l]; ; ) {
      let n = c.length;
      while (n > 1 && s.width('pager', c.slice(0, n).join('')) > w) n--;
      out.push(c.slice(0, n).join('')); c = c.slice(n);
      if (!c.length) return out;
    }
  });
}
export function typeOn(p, now) {
  p.typed = Math.max(0, Math.floor((now - p.at) / 1000 * p.rate));
  if (p.lines) {
    let n = p.typed, i = 0;
    while (i < p.lines.length - 1 && n > p.lines[i].length) n -= p.lines[i++].length + 1;
    const first = Math.max(0, i - 2);
    if (first !== p.first) { p.first0 = inView(p, now); p.first = first; p.t0 = now; }
  }
  return p.typed > p.entry.line.length + 2;          // finished
}
export function entryPage(g, s, o, now) {
  const p = o.pageOpen, e = p.entry;
  if (!e) return;
  p.lines ??= linesOf(s, e.line);
  const first = inView(p, now);
  g.save(); g.beginPath(); g.rect(0, 35, W, 108); g.clip();
  let n = p.typed;
  p.lines.forEach((l, i) => {
    const y = 38 + (i - first) * 33 - 1;
    const part = n >= l.length ? l : l.slice(0, Math.max(0, n));
    if (y > -34 && y < 146 && part) { const x = s.text('pager', LEFT, y, part, '#fff'); if (n < l.length && p.writing) { g.fillStyle = '#fff'; g.fillRect(x + 2, y + 7, 2, 21); } }
    n -= l.length + 1;
  });
  g.restore();
  g.fillStyle = C.bg; g.fillRect(0, 0, W, 32);
  head(s, e.title, e.own ? clock(e.ms) : e.time);
  if (p.lines.length > 3) { s.round(W - 7, 38, 3, 104, 1.5, '#1A1C1F'); const h = Math.max(12, 104 * 3 / p.lines.length); s.round(W - 7, 38 + (104 - h) * first / (p.lines.length - 3), 3, h, 1.5, G5); }
  if (p.writing) return;
  const playing = o.playing === e;
  foot(s, e.own || e.written ? T.diary.written : e.fresh ? T.diary.example : '', e.play ? (playing ? T.diary.stop : T.diary.listen) : '');
  if (playing) { const k = clamp((now - o.playingAt) / Math.max(300, e.ms)); g.fillStyle = C.fg; g.fillRect(0, 31, W * k, 2); }
}

// ---- friends --------------------------------------------------------------------------------------------------------------------
export function friendsPage(g, s, o, now) {
  const f = o.chat, t = T.friends;
  // bubbles: [text, mine, since, state]
  let y = 38;
  const bubble = (text, mine, at, { hollow = false, state = '' } = {}) => {
    const ls = s.wrap('read', 206, text), w = Math.max(...ls.map((l) => s.width('read', l))) + 22, h = 12 + ls.length * 23;
    const k = ease((now - at) / 220), x = mine ? W - 12 - w : 12, yy = y + (1 - k) * 8;
    g.save(); g.globalAlpha = k;
    s.round(x, yy, w, h, 10, hollow ? C.fg : mine ? C.secondary : C.card, hollow || mine ? null : C.border);
    ls.forEach((l, i) => s.text('read', x + 11, yy + 5 + i * 23, l, hollow ? C.bg : C.fg));
    if (state) s.right('small', x + w - 2, yy + h + 1, state, C.faint);
    g.restore();
    y += h + 7;
    return [x, yy, w, h];
  };
  const lift = ease((now - f.t0) / 260) * (f.lift - f.lift0) + f.lift0;
  g.save(); g.beginPath(); g.rect(0, 32, W, 114); g.clip(); g.translate(0, -lift);
  if (f.step === 'typing0') dots(s, 24, y + 17, now); else bubble(t.asks, false, f.at[0]);
  if (f.step === 'choose') {
    const [x, yy, , h] = bubble(t.replies[f.at0], true, f.at[1], { hollow: true });
    arm(g, x - 12, yy + h / 2, 2, C.muted);
    g.save(); g.fillStyle = C.faint; t.replies.forEach((_, i) => { g.globalAlpha = i === f.at0 ? 1 : 0.45; s.disc(x - 13 - 9 - (2 - i) * 9 - 4, yy + h / 2, 2, C.fg); }); g.restore();
  } else if (f.step !== 'typing0') {
    bubble(t.replies[f.at0], true, f.at[1], { state: f.step === 'sent' ? '' : t.sent });
    y += 9;
    if (f.step === 'typing') dots(s, 24, y + 13, now); else if (f.step === 'done') bubble(t.answers[f.at0], false, f.at[2]);
  }
  g.restore();
  g.fillStyle = C.bg; g.fillRect(0, 0, W, 32);
  s.disc(LEFT + 10, 16, 11, C.secondary); s.center('ui', LEFT + 10, 7, 'L', C.fg);
  s.text('title', LEFT + 30, 5, t.name, '#fff'); g.fillStyle = C.border; g.fillRect(0, 31, W, 1);
  if (f.step === 'choose') { arm(g, LEFT + 3, 158, 2, G6, 3.2); arm(g, LEFT + 12, 158, 0, G6, 3.2); s.text('small', LEFT + 21, 150, t.choose, G6); s.right('small', W - 13, 150, t.send, '#C9CCD1'); } else if (f.step === 'done') foot(s, '', t.back);
}
function dots(s, x, y, now) { for (let i = 0; i < 3; i++) { const k = Math.max(0, Math.sin(now / 150 - i * 0.9)); s.disc(x + i * 11, y - k * 2.5, 3, k > 0.3 ? C.muted : C.faint); } }

// ---- colour ----------------------------------------------------------------------------------------------------------------------
const SWATCH = { cream: ['#E3D9CF'], 'two-tone': ['#E3D9CF', '#6B6766'], 'lilac-grey': ['#A89FA0'], smoke: ['#7A7674', '#4B4948'] };
export const COLOURS = Object.keys(SWATCH);
export function colourPage(g, s, o, now) {
  const c = o.hue, name = T.colour.names[COLOURS[c.at]], k = ease((now - c.t0) / 180);
  head(s, T.colour.title);
  const at = c.from + (c.at - c.from) * k, X = (i) => W / 2 + (i - 1.5) * 58;
  s.ring(X(at), 66, 23.5, C.fg, 1, 2);
  COLOURS.forEach((n, i) => {
    const [a, b] = SWATCH[n], x = X(i);
    s.disc(x, 66, 17, a);
    if (b) { g.save(); g.beginPath(); g.rect(x, 44, 20, 44); g.clip(); s.disc(x, 66, 17, b); g.restore(); }
  });
  g.save(); g.globalAlpha = k; s.center('big', W / 2, 97 + (1 - k) * 3, name); g.restore();
  arm(g, 18, 66, 2, C.faint, 4); arm(g, W - 18, 66, 0, C.faint, 4);
}

// ---- talking ------------------------------------------------------------------------------------------------------------------------
export function talkPage(g, s, o, now) {
  const t = o.talking, ms = now - t.at, l = t.level, cx = W / 2, cy = 76;
  for (let k = 0; k < 3; k++) { const f = (ms / 1000 * 0.9 + k / 3) % 1; s.ring(cx, cy, 25 + f * (28 + 20 * l), C.fg, (1 - f) * (0.25 + 0.6 * l), 1.4); }
  s.disc(cx, cy, 22 + 1.6 * l, C.fg);
  s.icon('mic', cx - 11, cy - 11, 22, '#000');
  s.center('title', cx, 118, clock(ms));
  const left = Math.ceil((t.max - ms) / 1000);
  s.center('small', cx, 149, left <= 5 ? fill(T.talk.left, { n: Math.max(0, left) }) : t.example ? T.talk.example : T.talk.hint, G6);
}
// the face at the left, words at the right: the pages that tell how the listening goes
function told(g, s, o, { word: big, lines, size = 'read', look, smile = 1, open = null, below }) {
  const f = o.face;
  face(g, 22, 48 + 3.366, 76, { open: open ?? f.open, look: look ?? f.look, smile });
  let y = big ? 42 : (H - lines.length * 26) / 2;
  if (big) { s.text('hero', 122, y, big); y += 40; }
  lines.forEach((l) => { s.text(size, 124, y, l, big ? C.muted : C.fg); y += size === 'read' ? 26 : 20; });
  below?.(y);
}
const thin = (s, y, v) => { s.round(124, y, 172, 4, 2, C.secondary); s.round(124, y, Math.max(4, 172 * clamp(v)), 4, 2, C.fg); };
export function askingPage(g, s, o) { told(g, s, o, { lines: s.wrap('read', 180, T.asking), look: [-0.9, -1] }); }      // it looks up to where the question stands
export function readyPage(g, s, o) {
  const p = o.progress();
  told(g, s, o, p < 1 ? { word: T.ready.word, lines: s.wrap('ui', 180, T.ready.coming), size: 'ui', below: (y) => thin(s, y + 10, p) } : { word: T.ready.word, lines: [T.ready.hint] });
}
export function writingPage(g, s, o, now) {
  const p = o.progress();
  told(g, s, o, { word: T.writing.word, lines: p < 1 ? [T.writing.coming] : [], size: 'ui', look: [0, 0.8], below: (y) => {
    if (p < 1) { thin(s, y + 10, p); return; }
    for (let i = 0; i < 25; i++) { const head = (now / 1200 % 1) * 33 - 4, k = Math.max(0, 1 - Math.abs(i - head) / 4), h = 1 + k * 4; g.save(); g.globalAlpha = 0.35 + 0.65 * k; s.round(124 + i * 7, y + 22 - h, 3, h * 2 + 1, 1.5, k > 0.05 ? C.fg : C.faint); g.restore(); }
  } });
}
export function nothingPage(g, s, o) { told(g, s, o, { lines: [...s.wrap('read', 180, T.nothing.line), T.nothing.again], smile: 0.25 }); }

// ---- thank you ---------------------------------------------------------------------------------------------------------------------
export function thanksPage(g, s, o, now) {
  const t = (now - o.since) / 1000, f = o.face;
  const hop = t > 0.05 && t < 0.75 ? Math.abs(Math.sin((t - 0.05) / 0.35 * Math.PI)) * (t < 0.4 ? 9 : 4) : 0;
  face(g, 22, 48 + 3.366 - hop, 76, { open: t > 0.5 && t < 1.5 ? 0.12 : f.open, look: [0, 0] });
  // the pixel letters of the save slots, four times their size, their upright strokes two pixels wide
  T.thanks.forEach((w, i) => { const q = t - 0.08 - i * 0.12; pixels(g, w, 122 + (1 - ease(q / 0.22)) * 8, 82 + i * 46, 4, C.fg, clamp(q / 0.12), true); });
}
export function pixels(g, text, x, y, k, col, a = 1, bold = false) {
  g.save(); g.font = `${12 * k}px "Fusion Pixel"`; g.fillStyle = col; g.globalAlpha *= a; g.textBaseline = 'alphabetic';
  for (const ch of text) { g.fillText(ch, x, y); if (bold) g.fillText(ch, x + k, y); x += g.measureText(ch).width + (bold ? k : 0); }
  g.restore(); return x;
}

// ---- the game ---------------------------------------------------------------------------------------------------------------------------
export function playPage(g, s, o, now) {
  const p = o.play;
  if (!p.game) { dots(s, W / 2 - 11, H / 2, now); return; }
  p.game.draw(g, W, H);
  // the name of the game over the first steps, and the keys for a visitor who has not begun
  const a = p.titleOut ? clamp(1 - (now - p.titleOut) / 400) : clamp((now - o.since) / 300);
  if (a > 0) {
    g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '48px "Fusion Pixel"';
    g.lineJoin = 'round'; g.strokeStyle = '#1C1B1F'; g.lineWidth = 9; g.strokeText(T.game.title, W / 2 + 2, 56 - 6 * (1 - a)); g.fillStyle = '#FBF9F6'; g.fillText(T.game.title, W / 2 + 2, 56 - 6 * (1 - a));
    g.restore();
    if (!o.own) {
      const t = `${T.game.walk}`, ww = 26 + s.width('small', t) + 16 + s.width('small', T.game.jump) + 24, x = (W - ww) / 2;
      g.save(); g.globalAlpha = a; s.round(x, 142, ww, 22, 11, '#000'); arm(g, x + 14, 153, 2, C.fg, 3.4); arm(g, x + 24, 153, 0, C.fg, 3.4); s.text('small', x + 32, 146, t, C.fg); s.right('small', x + ww - 12, 146, T.game.jump, C.fg); g.restore();
    }
  }
  if (p.paused) {
    const k = ease((now - p.pausedAt) / 180);
    g.save(); g.fillStyle = `rgba(0,0,0,${0.72 * k})`; g.fillRect(0, 0, W, H); g.globalAlpha = k;
    s.center('hero', W / 2, 66, T.game.paused, '#fff'); s.text('small', 18, 146, T.game.on, C.fg); s.right('small', W - 18, 146, T.game.leave, C.fg); g.restore();
  }
}
// the evening: what the day has brought, in rows, and the line for the diary
export function endPage(g, s, o, now) {
  const e = o.evening, t = now - o.since, n = e.found.length;
  // one row up to nine, then two of the same length; a rich day stands closer
  const rows = n > 9 ? 2 : 1, per = Math.ceil(n / rows) || 1, size = Math.min(30, 292 / per), y0 = rows > 1 ? 12 : 26;
  e.found.forEach((q, i) => {
    const k = clamp((t - 160 - i * e.each) / 160); if (!k) return;
    const c = o.sticker(q.kind), m = Math.floor(i / per), inRow = m < rows - 1 ? per : n - per * (rows - 1);
    const bounce = 1 + Math.sin(k * Math.PI) * 0.18;
    g.save(); g.imageSmoothingEnabled = false; g.translate((W - inRow * size) / 2 + (i % per + 0.5) * size, y0 + m * 28 + 14); g.scale(bounce, bounce); g.drawImage(c, -c.width, -c.height, c.width * 2, c.height * 2); g.restore();
  });
  const line = dayLine(n), k = Math.floor((t - 300 - n * e.each) / 34);
  if (k > 0) { let left = k; s.wrap('pager', W - 32, line).forEach((l, i) => { s.text('pager', 18, (rows > 1 ? 76 : n ? 70 : 46) + i * 33, l.slice(0, Math.max(0, left)), '#fff'); left -= l.length + 1; }); }
  if (k > line.length) { const a = clamp((k - line.length) / 6); g.save(); g.globalAlpha = a; foot(s, fill(T.game.best, { n: word(e.best) }), T.game.next); g.restore(); }
  e.done = k > line.length + 8;
}

// ---- above every page -------------------------------------------------------------------------------------------------------------------------
export function volumeBar(g, s, v, muted, a) {
  g.save(); g.globalAlpha = a;
  const y = 128 + (1 - a) * 6;
  s.round(12, y, W - 24, 36, 10, C.card, C.border);
  if (muted) icon(g, 'mute', 23, y + 9, 18, C.muted); else s.text('ui', 24, y + 9, T.volume, C.muted);
  const x0 = 24 + s.width('ui', T.volume) + 12, w = W - 12 - 44 - x0;
  s.round(x0, y + 16, w, 4, 2, C.secondary);
  if (v) s.round(x0, y + 16, Math.max(4, w * v / 10), 4, 2, muted ? C.faint : C.fg);
  s.right('ui', W - 24, y + 9, String(muted ? 0 : v), C.fg);
  g.restore();
}

// the start: the smiley draws itself, one part for each of the four notes, then the name. t: seconds
export function bootPage(g, s, t) {
  const k = clamp(t / 0.62);
  face(g, 123, 25, 74, { draw: 0.02 + 0.98 * k, open: t > 1.0 && t < 1.1 ? 0.1 : 1 });
  const n = clamp((t - 0.36) / 0.3);
  if (n) { g.save(); g.beginPath(); g.rect(50, 120, 220 * n, 40); g.clip(); s.picture('boot', 0, 0, W, H); g.restore(); }
}
