// What stands over a game: its name at the start, the signs for the hands, the pause, the end. The letters are those of the pixel face, two
// (small) or four (large) pixels of the display for one of theirs, with a dark edge, so that they can be read on every picture.
// g: the display, 320 x 172 px; p: a pen of 160 x 86 that comes over the picture afterwards.
import { mix } from '../game/pen.js';

const W = 320, H = 172, FACE = '"Fusion Pixel"';
const INK = 0x1c1b1f, WHITE = 0xfbf9f6, GREY = 0x8a8388, GOLD = 0xe8b866;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - (1 - clamp(t)) ** 3.4;
const RING = {};
const around = (e) => (RING[e] ??= [[-e, 0], [e, 0], [0, -e], [-e, -e], [e, -e], [-e, e], [e, e], [0, e], [-e, e + 2], [0, e + 2], [e, e + 2]]);

// the blank of the face is as wide as a letter: here it is four of its pixels
const spread = (g, text, k, fn) => { let x = 0; for (const w of String(text).split(' ')) { fn?.(w, x); x += g.measureText(w).width + 4 * k; } return x - 5 * k; };
export const widthOf = (g, text, k) => { g.font = `${12 * k}px ${FACE}`; return spread(g, text, k); };
// y: the line the letters stand on; e: the width of the edge, 0: none
export function letters(g, text, x, y, k, { ink = '#fbf9f6', edge = '#1c1b1f', e = k > 2 ? 4 : 2, align = 'center' } = {}) {
  g.save(); g.font = `${12 * k}px ${FACE}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const w = spread(g, text, k);
  x = 2 * Math.round((align === 'center' ? x - w / 2 : align === 'right' ? x - w : x) / 2); y = 2 * Math.round(y / 2);
  if (e) { g.fillStyle = edge; for (const [u, v] of around(e)) spread(g, text, k, (l, i) => g.fillText(l, x + i + u, y + v)); }
  g.fillStyle = ink; spread(g, text, k, (l, i) => g.fillText(l, x + i, y));
  g.restore();
  return w;
}
// a name in one line, or in two when it is too wide for large letters
function lines(g, text, k, most) {
  if (widthOf(g, text, k) <= most || !/\s/.test(text)) return [text];
  const w = text.split(/\s+/), n = Math.ceil(w.length / 2);
  return [w.slice(0, n).join(' '), w.slice(n).join(' ')];
}

// the name of the game: it falls into its place, and leaves upwards. at: 0..1, away: 0..1
export function name(g, text, at, away) {
  const dy = Math.round((1 - ease(at)) * -7 - away * away * 60) * 2;
  lines(g, text, 4, 292).forEach((l, i) => letters(g, l, W / 2, 58 + i * 46 + dy, 4));
}
export function turn(g, text, t) { letters(g, text, W / 2, 26 - Math.round((1 - ease(t / 160)) * 12 + (t > 940 ? ((t - 940) / 160) ** 2 * 14 : 0)) * 2, 2); }

// ---- signs for the hands ---------------------------------------------------------------------------------------------------------
// a round key of the card, 9 x 9, with its letter; or, for a finger, the finger, and the way back
const LETTER = { a: ['.w.', 'w.w', 'www', 'w.w', 'w.w'], b: ['ww.', 'w.w', 'ww.', 'w.w', 'ww.'] };
export function sign(p, what, x, y, down = 0) {
  if (what === 'finger') { finger(p, x, y, down); return; }
  if (what === 'back') { p.art(BACK, x, y + 1, { k: INK, w: WHITE }); return; }
  p.disc(x + 4, y + 5, 4.4, 0x2b181d); p.disc(x + 4, y + 4 + down, 3.9, 0x8d3751);
  if (!down) p.rect(x + 2, y, 5, 1, 0xb4576f);
  p.art(LETTER[what], x + 3, y + 2 + down, { w: 0xfbefea });
}
const BACK = ['...kk...', '..kwk...', '.kwwkkk.', 'kwwwwwwk', 'kwwwwwwk', '.kwwkkk.', '..kwk...', '...kk...'];
// the cross key, 11 x 11; lit: 0 none, 1 left, 2 right, 3 up, 4 down
function cross(p, x, y, lit) {
  p.rect(x + 3, y - 1, 5, 13, INK); p.rect(x - 1, y + 3, 13, 5, INK); p.rect(x + 2, y + 2, 7, 7, INK);
  p.rect(x + 4, y, 3, 11, GREY); p.rect(x, y + 4, 11, 3, GREY);
  if (lit === 1) p.rect(x, y + 4, 4, 3, WHITE); else if (lit === 2) p.rect(x + 7, y + 4, 4, 3, WHITE); else if (lit === 3) p.rect(x + 4, y, 3, 4, WHITE); else if (lit === 4) p.rect(x + 4, y + 7, 3, 4, WHITE);
}
// a mouse, 9 x 12, its key up or down; a finger that comes down
const MOUSE = ['..kkkkk..', '.kllkrrk.', 'klllkrrrk', 'klllkrrrk', 'kkkkkkkkk', 'kwwwwwwwk', 'kwwwwwwwk', 'kwwwwwwwk', 'kwwwwwwwk', '.kwwwwwk.', '..kkkkk..'];
const mouse = (p, x, y, down) => p.art(MOUSE, x, y, { k: INK, w: WHITE, r: WHITE, l: down ? 0xe93024 : WHITE });
const FINGER = ['...kk.....', '..kwwk....', '..kwwk....', '..kwwkkk..', '..kwwkwwkk', 'kkkwwkwwkw', 'kwkwwwwwww', 'kwwwwwwwww', '.kwwwwwwwk', '..kwwwwwwk', '..kkkkkkk.'];
function finger(p, x, y, down) { p.art(FINGER, x, y + (down ? 1 : 0), { k: INK, w: WHITE }); p.rect(x + 9, y + 5 + (down ? 1 : 0), 1, 3, WHITE); if (down) { p.dot(x, y, WHITE); p.dot(x + 3, y - 1, WHITE); p.dot(x + 4, y - 1, WHITE); p.dot(x + 7, y, WHITE); } }
// What the hands can do, in the lower left corner until they do it. kind: 'a' one key, 'cross' a direction, 'both'; by: 'keys' | 'mouse' | 'touch'
export function hint(p, kind, by, t) {
  const b = Math.floor(t / 180), y = 72, taps = b % 5 === 3, way = Math.sin(t / 420);
  if (by === 'keys') {
    let x = 11;
    if (kind !== 'a') { cross(p, x, y - 1, kind === 'both' ? (b % 5 < 3 ? 2 : 0) : [2, 2, 0, 4, 4, 0, 1, 1, 0, 3, 3, 0][b % 12]); x += 15; }
    if (kind !== 'cross') sign(p, 'a', x, y + 1, taps ? 1 : 0);
  } else if (kind === 'a') { if (by === 'mouse') mouse(p, 11, y - 1, taps); else finger(p, 11, y + 1, taps); }
  else { const x = 13 + Math.round(way * 3); if (by === 'mouse') mouse(p, x, y - 1, kind === 'both' && taps); else finger(p, x, y + 1, true); }
}

// ---- pause and end ---------------------------------------------------------------------------------------------------------------
// the two keys at the foot, each with its word: B leads back to the shelf. at 0..1: they come up from below; down(key): is it down, down('touch'): a finger plays
export function foot(g, p, T, right, down, at = 1, e = 2) {
  if (at <= 0) return;
  const y = Math.round((1 - ease(at)) * 14);
  const touch = down('touch');
  sign(p, touch ? 'finger' : 'a', 143, 73 + y, down('a') || down('start') ? 1 : 0); letters(g, right, 278, 164 + 2 * y, 2, { align: 'right', e });
  sign(p, touch ? 'back' : 'b', 9, 73 + y, down('b') ? 1 : 0); letters(g, T.shelf, 42, 164 + 2 * y, 2, { align: 'left', e });
}
export function paused(g, p, T, t, down) {
  g.save(); g.fillStyle = `rgba(12,11,14,${0.62 * ease(t / 160)})`; g.fillRect(0, 0, W, H); g.restore();
  letters(g, T.paused, W / 2, 74, 4);
  foot(g, p, T, T.on, down);
}
// three beats before it goes on
export function count(p, b) { for (let i = 0; i < 3; i++) { const x = 66 + i * 11, on = b >= i; p.rect(x - 1, 33, 8, 8, INK); p.rect(x, 34, 6, 6, on ? WHITE : GREY); if (on && b - i < 0.3) p.rect(x - 1, 33, 8, 8, WHITE); } }

const CROWN = ['g...g...g', 'gg.ggg.gg', 'ggggggggg', 'ggggggggg', '.ggggggg.'];
// The end: the score, counted up; under it the best of this visit, with a crown when it is a new one. shown: the last beat of the counting that
// was heard; returned is the one that stands now
export function end(g, p, T, { t, n, text, best, fresh, down, still, shown, tick }) {
  const k = still ? 1 : clamp((t - 60) / 360), up = ease(k), now = Math.round(n * up), beat = n ? Math.floor(Math.min(1, k) * Math.min(6, n)) : 0;
  const dy = Math.round((1 - ease(t / 180)) * 6) * 2, size = widthOf(g, text(n), 6) > 280 ? 4 : 6;
  letters(g, text(now), W / 2, 78 + dy, size);
  if (k >= 1) {
    const q = still ? 1 : clamp((t - 420) / 160), hop = fresh && !still ? Math.round(Math.abs(Math.sin(clamp((t - 420) / 420) * Math.PI * 2)) * 3 * (1 - clamp((t - 420) / 420))) : 0;
    if (best) {
      const w = letters(g, best, W / 2 + (fresh ? 12 : 0), 108 + (q < 0.4 && !still ? 2 : 0), 2, { ink: fresh ? '#f6d28d' : '#d8d2d5' });
      if (fresh) { const x = Math.round((W / 2 - w / 2) / 2) - 6, y = 46 - hop; for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 2]]) p.art(CROWN, x + u, y + v, { g: INK }); p.art(CROWN, x, y, { g: GOLD }); p.rect(x + 1, y + 4, 7, 1, mix(GOLD, INK, 0.3)); }
    }
    foot(g, p, T, T.again, down, q);
  }
  if (beat > shown) tick(beat);
  return Math.max(shown, beat);
}
