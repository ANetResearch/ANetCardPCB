// Where everything lies when the whole window is the card (index.js): px of the window. The parts are those of the front of the case (enclosure/E4), as
// large as thumbs need them. A phone upright has the display above the keys ("tall"); on its side it keeps the order of the card ("flat").
//
//   const L = layout(390, 664);        window; { top, right, bottom, left }: what the phone itself covers at the edges
//   L.box, L.frame, L.glass, L.lit     the case, the frame round the glass, the glass, the lit area: { x, y, w, h, r: radius, cut: legs of the upper left corner }
//   L.cross { x, y, r, arm, ring }     r: half its length; ring: radius of the groove
//   L.a, L.b, L.select, L.start        { x, y, r, ring };  L.pill: radius of the groove round A and B
//   L.power, L.wheel                   at the left and the right edge: { x, y, h }
//   L.lamps [five], L.status           { x, y, s };  L.leave { x, y }: the way out, in the corner that the case leaves free
//   part(L, x, y)                      what a thumb means there: leave lit power wheel select start cross ab. Every place of the case means something
//   arms(dx, dy, was, eight)           the arms of the cross under a thumb
export const RATIO = 172 / 320;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), round = Math.round;

export function layout(w, h, safe = {}) {
  const a = tall(w, h, safe), b = flat(w, h, safe);
  return a.lit.w >= b.lit.w * (h >= w ? 0.8 : 1.2) ? a : b;
}

const EDGE = 7;                        // the ground that is seen round the case
function shell(w, h, { top = 0, right = 0, bottom = 0, left = 0 }, s) {
  const x = left + EDGE, y = top + EDGE;
  return { x, y, w: w - left - right - 2 * EDGE, h: h - top - bottom - 2 * EDGE, r: round(26 * s), cut: round(60 * clamp(s, 0.9, 1.15)) };
}
// the lit area with its glass and its frame; dw: its width, x, y: the middle of its upper edge, frame included
function lens(dw, x, y, s) {
  const rim = round(5 * s), edge = round(7 * s), dh = round(dw * RATIO), r = dh * 0.105, cut = dh * 0.118;
  const lit = { x: round(x - dw / 2), y: y + edge + rim, w: dw, h: dh, r, cut }, out = (q, d, more) => ({ x: q.x - d, y: q.y - d, w: q.w + 2 * d, h: q.h + 2 * d, r: q.r + d * 0.8, cut: q.cut + d * 0.586 + more });
  const glass = out(lit, rim, 0);
  return { lit, glass, frame: out(glass, edge, 0) };
}
const HEAD = 48, LAMPS = 42, FOOT = 70, KEYS = 128;      // tall, for a window of 390 px: above the display, the lights, SELECT and START, the least for the cross key
function tall(w, h, safe) {
  const s = clamp(Math.min(w / 390, h / 600), 0.78, 1.45), box = shell(w, h, safe, s), end = box.y + box.h, rims = 2 * (round(5 * s) + round(7 * s));
  const free = round(4 * s), lw = Math.floor(clamp(Math.min(box.w - 2 * free - rims, (box.h - (HEAD + LAMPS + FOOT + KEYS) * s - rims) / RATIO, 760), 60, 2000));
  const mid = box.x + box.w / 2, view = lens(lw, mid, round(box.y + HEAD * s), s), under = view.frame.y + view.frame.h, row = round(under + LAMPS * s / 2);
  const from = under + LAMPS * s, room = end - FOOT * s - from, R = round(clamp(Math.min(room / 2 - 3, box.w * 0.196), 44, 100)), y = round(from + room / 2);
  return { form: 'tall', w, h, s, box, ...view, ...keys(box, R, y, clamp((box.w - 390) / 14, 8 * s, 34)), ...pair(mid, round(end - 43 * s), s), ...sides(box, row, s), lamps: lamps(mid, row, s, view.frame.w), status: { x: round(box.x + box.w - 24 * s), y: round(box.y + 24 * s), s: round(12 * s) }, leave: leave(box) };
}
function flat(w, h, safe) {
  const s = clamp(Math.min(h / 340, w / 760), 0.78, 1.4), box = shell(w, h, safe, s), end = box.y + box.h, rims = 2 * (round(5 * s) + round(7 * s));
  const R = round(clamp(Math.min(box.h * 0.19, box.w * 0.078), 46, 92)), r = R * 0.47, side = Math.ceil(Math.max(2.32 * R, 5.1 * r) + 16 * s), row = 30 * s, foot = 62 * s;
  const lw = Math.floor(clamp(Math.min((box.h - 18 * s - row - rims) / RATIO, box.w - 2 * side - rims, 900), 60, 2000)), mid = box.x + box.w / 2, lh = round(lw * RATIO) + rims;
  // SELECT and START stand under the lights, as on the card, where there is room; else at the inner lower ends of the two sides
  const below = box.h - lh - row - 14 * s >= foot, block = lh + row + (below ? foot : 0), top = round(box.y + Math.max(9 * s, (box.h - block) / 2)), view = lens(lw, mid, top, s), line = round(top + lh + row / 2);
  const y = round(below ? box.y + box.h * 0.56 : box.y + 42 * s + (box.h - 42 * s - 56 * s) / 2), k = keys(box, R, y, side, true);
  const low = round(end - 36 * s), two = below ? pair(mid, round(top + lh + row + foot - 36 * s), s) : { select: small(round(box.x + side - 24 * s), low, s), start: small(round(box.x + box.w - side + 24 * s), low, s) };
  return { form: 'flat', w, h, s, box, ...view, ...k, ...two, ...sides(box, round(box.y + box.h * 0.36), s), lamps: lamps(mid, line, s, view.frame.w), status: { x: round(box.x + box.w - 22 * s), y: round(box.y + 22 * s), s: round(12 * s) }, leave: leave(box) };
}
// off: what is free between them and the edge of the case; column: they stand in the middle of a column that is so wide
function keys(box, R, y, off, column = false) {
  const ring = round(R * 1.16), r = round(R * 0.46), pill = round(r * 1.5), dx = round(r * 2.15), dy = round(r * 1.3), of = (wide) => (column ? (off - wide) / 2 : off), right = box.x + box.w - of(2 * pill + dx) - pill;
  return { cross: { x: round(box.x + of(2 * ring) + ring), y, r: R, arm: round(R * 0.363), ring }, a: { x: round(right), y: round(y - dy * 0.44), r, ring: pill }, b: { x: round(right - dx), y: round(y + dy * 0.56), r, ring: pill }, pill };
}
const small = (x, y, s) => ({ x, y, r: round(17 * s), ring: round(22 * s) });
const pair = (x, y, s) => ({ select: small(round(x - 40 * s), y, s), start: small(round(x + 40 * s), y, s) });
const sides = (box, y, s) => ({ power: { x: box.x, y, h: round(42 * s) }, wheel: { x: box.x + box.w, y, h: round(48 * s) } });
const lamps = (x, y, s, w) => Array.from({ length: 5 }, (_, i) => ({ x: round(x + (i - 2) * clamp(w * 0.104, 24, 44)), y, s: round(12 * s) }));
const leave = (box) => ({ x: round(box.x + box.cut * 0.27), y: round(box.y + box.cut * 0.27) });

// ---- what a thumb means at a place -----------------------------------------------------------------------------------------------------------
const within = (q, x, y, d = 0) => x >= q.x - d && x <= q.x + q.w + d && y >= q.y - d && y <= q.y + q.h + d;
export function part(L, x, y) {
  const { box, s } = L, cut = x - box.x + y - box.y;
  if (cut < box.cut * 0.94 && x < box.x + box.cut && y < box.y + box.cut) return 'leave';
  if (within(L.lit, x, y)) return 'lit';
  // on a key it is the key, whatever else is near
  if ([L.a, L.b].some((q) => Math.hypot(x - q.x, y - q.y) < q.r * 1.12)) return 'ab';
  if (Math.abs(x - L.cross.x) + Math.abs(y - L.cross.y) < L.cross.r * 1.3 && Math.max(Math.abs(x - L.cross.x), Math.abs(y - L.cross.y)) < L.cross.r * 1.04) return 'cross';
  for (const k of ['power', 'wheel']) { const q = L[k]; if (Math.abs(x - q.x) < 40 && Math.abs(y - q.y) < Math.max(26, q.h * 0.72)) return k; }
  for (const k of ['select', 'start']) { const q = L[k]; if (Math.abs(x - q.x) <= Math.max(24, 39 * s) && y > q.y - Math.max(25, 30 * s) && y < q.y + Math.max(28, 44 * s)) return k; }
  if (within(L.frame, x, y)) return 'lit';
  return x < box.x + box.w / 2 ? 'cross' : 'ab';
}

// The arms of the cross under a thumb. dx, dy: from its middle, in parts of its half length; was: the arms that are down; eight: two at a time, for
// games in which one moves freely (else a thumb would press two where one is meant). What is down keeps a little ground, so that it does not flutter.
const ARMS = [['right'], ['right', 'down'], ['down'], ['left', 'down'], ['left'], ['left', 'up'], ['up'], ['right', 'up']];
export function arms(dx, dy, was = [], eight = false) {
  if (Math.hypot(dx, dy) < (was.length ? 0.13 : 0.17)) return [];
  const at = Math.atan2(dy, dx) * 180 / Math.PI, now = was.join();
  let best = null, least = Infinity;
  for (let i = 0; i < 8; i += eight ? 1 : 2) {
    const d = Math.abs(((at - i * 45 + 540) % 360) - 180) - (eight ? (i % 2 ? 15 : 30) : 45) - (ARMS[i].join() === now ? 5 : 0);
    if (d < least) { least = d; best = ARMS[i]; }
  }
  return best;
}
