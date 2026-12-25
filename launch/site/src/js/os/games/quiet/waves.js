// What comes, and when: the score of "Quiet", written in beats. A wave is made from a seed and a grade (0 the first morning, 0.9 the
// first evening, 1.9 the most) and never asks where the face is, except where `aim` says so; so a wave can be looked at, and proved
// passable, before anybody has played it (test/quiet-proof.mjs). Whoever changes a number here lets the proof run again.
//
// Every entry: { at, go, kind, way, ... }. at: the beat at which it shows itself (it looks in, or its place is marked), go: the beat at
// which it moves; lengths in pixels of the picture (160 x 86), speeds in pixels a beat. Ways (rules.js):
//   go      along (dx, dy) from (x, y) with v; it sways s pixels to the side, p beats there and back, f where in it
//   belt    down with v, sideways with w, and round again
//   hop     jumps of p beats and h pixels, from beat to beat, along v
//   ring    a circle round (x, y) that opens with v; holes: where one can pass, [middle, half width] in radians
//   window  opens at (x, y), as wide as w and as high as h, for `stay` beats
//   chase   follows the face with v for `stay` beats, then falls into words
//   still   stands at (x, y) for `stay` beats (the telephone, the letter box)
// mute: it comes with others that already sound.
export const COLS = 9, col = (k) => 8 + 18 * k;                      // places beside each other at the upper edge, 18 apart
const pick = (r, a) => a[Math.floor(r() * a.length)];
const lerp = (a, b, k) => a + (b - a) * k;

// a hole that wanders from row to row: far enough to make one move, near enough to be reached
function wander(r, from, least, most, last) {
  const to = [];
  for (let k = 0; k <= last; k++) { const d = Math.abs(k - from); if (d >= least && d <= most) to.push(k); }
  return to.length ? pick(r, to) : from;
}
const letter = (w, at, x, o) => w.add(at, { kind: 'letter', way: 'go', x, y: -3, dx: 0, dy: 1, v: lerp(17, 25, w.k), s: 3, p: 2, ...o });
// one that is meant for whoever plays: it has a red dot
const yours = (w, at, side = 0, go0 = 1) => (side ? letter(w, at, 80 - side * 83, { y: 40, dx: side, dy: 0, v: lerp(20, 28, w.k), aim: 'y', go0 }) : letter(w, at, 80, { aim: 'x', go0 }));

export const WAVES = {
  // the morning after: two alarm clocks hop over the roof
  alarm(w) {
    for (const i of [0, 1]) { const s = i ? -w.side : w.side; w.add(i * 3, { kind: 'clock', way: 'hop', x: 80 - s * 88, y: 73, v: 24 * s, h: 34, p: 2, split: 9 }); }
    return 9;
  },

  // letters: a few single ones, a flight of stairs, and the same back
  post(w) {
    const m = w.side > 0 ? (c) => c : (c) => COLS - 1 - c;
    let c = 4, b = 0;
    // The first wave of all: four letters play the four notes of the card (what comes sounds its place, index.js), and the third of them comes
    // down on the chair. Then, one on each beat, up the stairs, and down again.
    if (w.k < 0.1) {
      for (const n of [0, 3, 6, 7]) letter(w, b++, 8 + 16 * n);
      for (let i = 0; i < 4; i++) { letter(w, 5 + i, col(m(2 * i))); letter(w, 10 + i, col(m(8 - 2 * i))); }
      yours(w, 9);
      return 15;
    }
    for (let i = 0; i < 2; i++, b++) { c = wander(w.r, c, 2, 3, COLS - 1); letter(w, b, col(c)); }
    for (let i = 0; i < 7; i++) letter(w, b + i * 0.5, col(m(i)));
    b += 4;
    yours(w, b - 1);
    for (let i = 0; i < 7; i++) letter(w, b + i * 0.5, col(m(8 - i)));
    b += 4;
    yours(w, b);
    // from both sides to the middle, and from the middle to both sides
    for (let i = 0; i < 4; i++) { letter(w, b + i * 0.5, col(i)); letter(w, b + i * 0.5, col(8 - i), { mute: true }); }
    if (w.k > 0.9) { b += 3.5; for (let i = 0; i < 4; i++) { letter(w, b + i * 0.5, col(3 - i)); letter(w, b + i * 0.5, col(5 + i), { mute: true }); } yours(w, b + 1.5); }
    return b + 3;
  },

  // bells: a curtain, a hole in it, and all of it swings
  bells(w) {
    const v = lerp(17, 24, w.k), every = w.k < 0.3 ? 4 : 3, rows = w.k < 0.3 ? 3 : w.k < 0.9 ? 4 : 5, wide = w.k < 0.2 ? 3 : 2, s = lerp(5, 10, w.k);
    let c = Math.floor(w.r() * (COLS - wide + 1));
    for (let i = 0; i < rows; i++) {
      for (let k = 0; k < COLS; k++) if (k < c || k >= c + wide) w.add(i * every, { kind: 'bell', way: 'go', x: col(k), y: -4, dx: 0, dy: 1, v, s, p: 4, f: i % 2 ? 0.5 : 0, mute: k !== c - 1 && k !== c + wide });
      c = wander(w.r, c, 3, 5, COLS - wide);
    }
    if (w.k > 0.75) for (let i = 0; i < rows - 1; i++) yours(w, i * every + 1.5);
    return rows * every;
  },

  // numbers on conveyor belts: each belt runs the other way, its holes run with it
  belts(w) {
    const n = w.k < 0.4 ? 4 : w.k < 0.9 ? 5 : 6, every = w.k < 0.9 ? 2.5 : 2, v = lerp(13, 18, w.k), speed = lerp(12, 22, w.k), len = 12 * 15;
    let dir = w.side, no = 0;
    for (let i = 0; i < n; i++, dir = -dir) {
      const hole = Math.floor(w.r() * 12), at = i * every;
      for (let k = 0; k < 12; k++) {
        const q = (k - hole + 12) % 12;
        if (q % 6 < 2) continue;
        w.add(at, { kind: 'dot', way: 'belt', x: k * 15 - 10, y: -4, v, w: speed * dir, len, n: no++ % 9 + 1, tray: q % 6 === 3, mute: q !== 2 && q !== 8 });
      }
    }
    return n * every + 2;
  },

  // the telephone: it rings twice, waits, rings twice; the sound has two holes, and they wander
  phone(w) {
    const x = pick(w.r, [30, 80, 130]), y = 74, v = lerp(21, 24, w.k), half = lerp(0.44, 0.4, w.k), bars = w.k < 0.5 ? 3 : 4, by = w.group(), go0 = w.day > 1 ? 2 : w.day ? 1.5 : 1;
    w.add(0, { kind: 'phone', way: 'still', x, y, stay: bars * 4 + 1, by });
    // a hole that comes near the roof goes on down to it: no crumbs of sound below it
    const hole = (c) => { const lo = c - half < -2.94 ? -4 : c - half, hi = c + half > -0.2 ? 0.9 : c + half; return [(lo + hi) / 2, (hi - lo) / 2]; };
    // the middle between the holes, seen from the telephone; -PI / 2 is upwards. From a telephone at the side the way is to the other side
    const mid = -Math.PI / 2 + (x < 50 ? 0.42 : x > 110 ? -0.42 : 0);
    let a = (w.r() - 0.5) * 0.6, s = w.side;
    for (let i = 0; i < bars; i++, s = -s) {
      for (let j = 0; j < 2; j++) { const m = mid + a + s * (j ? 0.08 : -0.08); w.add(2 + i * 4 + j - go0, { kind: 'ring', way: 'ring', x, y: y - 3, v, r0: 11, holes: [hole(m - 0.66), hole(m + 0.66)], by, n: j, go0 }); }
      a = Math.max(-0.4, Math.min(0.4, a + s * lerp(0.4, 0.6, w.r())));
    }
    // and one letter in each of its pauses, when the sound has gone by; on later days it is quicker and shows itself earlier
    const early = w.day > 1 ? 3 : 2;
    for (let i = 0; i < bars - 1; i++) yours(w, 7 + i * 4 - early, 0, early);
    return bars * 4 + 1.5;
  },

  // windows that open in the way; each can be closed at its corner
  windows(w) {
    const n = w.k < 0.5 ? 4 : 5, every = 3;                             // so that at most one other stands open while one gets out of the way
    for (let i = 0; i < n; i++) { const [a, b] = pick(w.r, [[46, 30], [58, 26], [38, 34]]); w.add(i * every, { kind: 'window', way: 'window', w: a, h: b, stay: w.day > 2 ? 3 : 3.5, go0: w.day > 2 ? 3 : 2.5, aim: 'xy', look: i % 3 }); }
    // letters from the side, between them
    for (let i = 0; i < Math.min(7, 2 + w.k * 4); i++) yours(w, 2.5 + i * 2, i % 2 ? w.side : -w.side, w.day > 2 ? 2 : 1.5);
    return n * every + 3;
  },

  // the leaves of a calendar sail down, all to the same side, all to the other: one goes with them
  days(w) {
    const v = lerp(16, 21, w.k), rows = w.k < 0.5 ? 6 : 8, every = w.k < 1.2 ? 2 : 1.5, gap = lerp(52, 40, Math.min(1, w.k * 0.8)), s = lerp(6, 14, Math.min(1, w.k * 0.8)), first = 1 + Math.floor(w.r() * 12);
    for (let i = 0; i < rows; i++) for (let k = -1; k < 6; k++) {
      const x = 80 + (k - 2 + (i % 2) * 0.5) * gap;
      if (x > -14 && x < 174) w.add(i * every, { kind: 'day', way: 'go', x, y: -4, dx: 0, dy: 1, v, s, p: 4, n: first + i, mute: k > 0 });
    }
    return rows * every + 2;
  },

  // somebody is writing: balloons that come after the face; led to each other, they talk to each other
  talk(w) {
    const v = Math.min(21, lerp(14, 20, w.k)), stay = 7;                  // on the beat they are still slower than the face
    const from = [[-9, 18], [169, 18], [-9, 64], [169, 64]], a = Math.floor(w.r() * 2);
    const one = (at, i, more = 0) => w.add(at, { kind: 'talk', way: 'chase', x: from[i][0], y: from[i][1], v: v + more, stay });
    one(0, a); one(1, 1 - a); one(5, a + 2, 1); one(6, 3 - a, 1);
    if (w.k > 0.7) { one(10, a, 2); one(11, 1 - a, 2); }
    const long = w.k > 0.7 ? 17 : 13;
    for (let i = 0; i < 3 + w.k * 2 && 3 + i * 3 < long; i++) yours(w, 3 + i * 3);
    return long;
  },

  // "reply all": a large letter opens in the middle and gives out letters in a spiral
  all(w) {
    const arms = w.k < 0.6 ? 2 : 3, v = lerp(18, 24, w.k), by = w.group(), go0 = w.day > 2 ? 1.5 : 1, n = w.k < 0.5 ? 18 : 22, spin = w.side * lerp(0.42, 0.33, w.k), a0 = w.r() * 6.28;
    w.add(0, { kind: 'box', way: 'still', x: 80, y: 40, stay: 1 + n * 0.5, go0: 2, by });
    for (let i = 0; i < n; i++) for (let j = 0; j < arms; j++) { const a = a0 + i * spin * (w.k > 0.9 && i > n / 2 ? -1 : 1) + j * 2 * Math.PI / arms; letter(w, 2 + i * 0.5, 80 + Math.cos(a) * 9, { y: 40 + Math.sin(a) * 6, dx: Math.cos(a), dy: Math.sin(a), v, by, go0, mute: j > 0 }); }
    return n * 0.5 + 4.5;
  },

  // a large number hops from beat to beat and falls apart: nine, three times three, nine times one
  hops(w) {
    const v = lerp(20, 27, w.k), n = w.k < 0.4 ? 3 : 4, every = w.k < 1 ? 4 : 3;
    for (let i = 0; i < n; i++) { const s = (i % 2 ? -1 : 1) * w.side; w.add(i * every, { kind: 'big', way: 'hop', x: 80 - s * 90, y: 71, v: v * s, h: 46, p: 2, n: 9, split: 2 + (i % 2), go0: w.day > 2 ? 1.5 : 1 }); }
    for (let i = 0; i < n; i++) yours(w, 2.5 + i * every);
    return n * every + 5;
  },

  // the night: a few late ones, far apart, slow
  late(w) {
    let y = 2;
    for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1; y = wander(w.r, y, 1, 3, 4); w.add(i * 2.5, { kind: 'late', way: 'go', x: 80 - s * 84, y: 11 + y * 14, dx: s, dy: 0, v: lerp(14, 20, w.k), s: 6, p: 8, f: w.r(), aim: i % 3 === 2 ? 'y' : '' }); }
    return 20;
  },
};

// The first day: one of each group. The first ones teach, the last are the evening; two stay away. From the second day on the alarm clocks begin,
// then comes what was not there the day before, and others by lot.
const FIRST = [['post'], ['bells', 'days'], ['windows'], ['phone', 'belts'], ['talk'], ['days', 'bells'], ['all', 'hops']], ALL = [...new Set(FIRST.flat())];
export const DAY = FIRST.length;
const mixed = (r, a) => { const left = [...a], out = []; while (left.length) out.push(left.splice(Math.floor(r() * left.length), 1)[0]); return out; };
export function order(r, was) {
  if (was) return ['alarm', ...mixed(r, [...ALL.filter((n) => !was.includes(n)), ...mixed(r, ALL.filter((n) => was.includes(n)))].slice(0, DAY - 1))];
  const day = [];
  for (const g of FIRST) { const left = g.filter((n) => !day.includes(n)); day.push(pick(r, left.length ? left : g)); }
  return day;
}
