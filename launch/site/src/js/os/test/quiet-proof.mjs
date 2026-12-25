// Is there an impossible place in "Quiet"? node src/js/os/test/quiet-proof.mjs [seeds] [days] [hands] [--only=wave,wave] [-v]
//
// The question, exactly: somebody stands anywhere, sees what is there, and moves with the cross key a good deal slower than it can
// (67 of 84 pixels a second). Something new shows itself. They need 0.28 s to understand it. Can they still get through, from every
// place that was still good before the new thing came? If the answer is yes for every new thing of a wave, then by induction nobody
// who looks and moves is ever caught without a fault of their own, whatever they did before.
//
// How: each thing is moved by the real rules, and the places it takes are written down for every thirtieth of a second, pixel by pixel,
// with half a pixel to spare. For each moment at which something shows itself, the set of places from which one gets through is worked
// out backwards from the end of the wave, once with what was known before and once with the new things. The first set must lie
// inside the second. What is aimed at the face is aimed at a place drawn by lot from all the good ones (`hands`: how often each wave is
// done with other places), and then every place counts that the face can have reached until its player has understood.
// The balloons that follow the face have no way of their own: they are NOT part of this proof (nor are the words they fall into). What is known of
// them is only that they are slower than the face at any time, see the last line of the output. In the table, "talk" means the letters of that wave.
// The first window of a round opens beside the face, all others over it: both are done, turn by turn.
import { Quiet, STEP, FIELD, CORE, touches, makeWave, beatOf } from '../games/quiet/rules.js';
import { WAVES, DAY } from '../games/quiet/waves.js';
import { random } from '../game/day.js';

const DT = 2, REACT = 0.28, PACE = 84;                               // steps in one move of two pixels and a bit; seconds to understand; pixels a second
const X0 = FIELD.x0, Y0 = FIELD.y0, COLS = FIELD.x1 - X0 + 1, ROWS = FIELD.y1 - Y0 + 1, WORDS = Math.ceil(COLS / 32), N = ROWS * WORDS;
const LAST = COLS & 31 ? (2 ** (COLS & 31) - 1) >>> 0 : 0xffffffff, DELAY = Math.ceil(REACT / STEP / DT);
const FULL = new Uint32Array(N).fill(0xffffffff); for (let j = 0; j < ROWS; j++) FULL[j * WORDS + WORDS - 1] = LAST;
export const size = (a) => { let n = 0; for (let v of a) while (v) { v &= v - 1; n++; } return n; };

// the places that q takes, with half a pixel to spare
function shade(set, q) {
  if (q.way === 'window' && !q.open) return;
  if (q.way === 'ring') {
    if (q.r <= q.r0 || q.r > 190) return;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const dx = X0 + i - q.x, dy = Y0 + j - q.y, d = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(d - q.r) < CORE + 1.4 && touches(q, X0 + i, Y0 + j, 0.5)) set[j * WORDS + (i >> 5)] |= 1 << (i & 31);
    }
    return;
  }
  const ex = q.hx + CORE + 0.5, ey = q.hy + CORE + 0.5, i0 = Math.max(0, Math.floor(q.x - ex - X0) + 1), i1 = Math.min(COLS - 1, Math.ceil(q.x + ex - X0) - 1), j0 = Math.max(0, Math.floor(q.y - ey - Y0) + 1), j1 = Math.min(ROWS - 1, Math.ceil(q.y + ey - Y0) - 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) set[j * WORDS + (i >> 5)] |= 1 << (i & 31);
}
// one move back: every place from which one of the places of a can be reached (up to 2.24 pixels away)
const h1 = new Uint32Array(N), h2 = new Uint32Array(N);
function widen(a, out) {
  for (let j = 0; j < ROWS; j++) for (let k = 0; k < WORDS; k++) {
    const o = j * WORDS + k, v = a[o], l = k ? a[o - 1] : 0, r = k < WORDS - 1 ? a[o + 1] : 0;
    const one = v | (v << 1) | (l >>> 31) | (v >>> 1) | (r << 31);
    h1[o] = one; h2[o] = one | (v << 2) | (l >>> 30) | (v >>> 2) | (r << 30);
  }
  for (let j = 0; j < ROWS; j++) for (let k = 0; k < WORDS; k++) {
    const o = j * WORDS + k;
    out[o] = h2[o] | (j ? h2[o - WORDS] : 0) | (j < ROWS - 1 ? h2[o + WORDS] : 0) | (j > 1 ? h1[o - 2 * WORDS] : 0) | (j < ROWS - 2 ? h1[o + 2 * WORDS] : 0);
    if (k === WORDS - 1) out[o] &= LAST;
  }
}

// one thing alone, and what becomes of it: the places it takes, move by move from the one at which it shows itself
function trace(q, day, x, y, asked) {
  const g = new Quiet(1), out = []; g.asked = asked; g.day = day; g.wave = 1; g.to = 1e9; g.b = 0; g.still = -1; g.safe = 1e9; g.rate = 1;
  let s = 0;
  while (g.b < q.at) { g.b += 1 / g.beat; s++; }
  const start = Math.floor(s / DT); s = start * DT; g.b = s / g.beat;
  g.x = x; g.y = y;
  const c = { ...q }; let in_ = false;
  while (out.length < 1800) {
    let set = null;
    for (let i = 0; i < DT; i++) {
      g.b += 1 / g.beat; g.out.length = 0;
      if (!in_ && c.at <= g.b) { g.enter(c); in_ = true; g.x = g.y = -500; }
      g.move();
      for (const t of g.things) if (g.b >= t.go - 0.03) shade(set ??= new Uint32Array(N), t);
    }
    out.push(set);
    if (in_ && !g.things.length) break;
  }
  return { start, sets: out };
}

const sum = Array.from({ length: 2400 }, () => new Uint32Array(N)), empty = new Uint8Array(2400);
// a wave, once: from how many places that were good before something new came is it too late afterwards? r: draws the places that are aimed at
export function prove(list, day, r, cache, asked = true) {
  const things = list.filter((q) => !q.quiet && q.way !== 'chase').sort((a, b) => a.at - b.at);
  for (let m = 0; m < sum.length; m++) if (!empty[m]) { sum[m].fill(0); empty[m] = 1; }
  let good = null, T = 0, traps = 0, worst = null, tight = 1e9, aimed = false;
  for (let i = 0; i < things.length;) {
    const at = things[i].at, m = Math.floor(Math.ceil(at * beatOf(day) - 1e-6) / DT), m0 = m + DELAY, now = [];
    while (i < things.length && things[i].at === at) now.push(things[i++]);
    // the place of the face at this moment: any good one
    let px = 80, py = 40; const aim = now.some((q) => q.aim);
    if (aim) { aimed = true; const set = good?.[m] ?? FULL; for (let n = 0; n < 4000; n++) { const u = Math.floor(r() * COLS), v = Math.floor(r() * ROWS); if (set[v * WORDS + (u >> 5)] >>> (u & 31) & 1) { px = X0 + u; py = Y0 + v; break; } } }
    for (const q of now) {
      let t = cache.get(q); if (!t) { t = trace(q, day, px, py, asked); if (q.way === 'window') asked = true; if (!q.aim) cache.set(q, t); }
      t.sets.forEach((s, k) => { if (!s) return; const o = sum[t.start + k]; empty[t.start + k] = 0; for (let n = 0; n < N; n++) o[n] |= s[n]; });
      T = Math.max(T, t.start + t.sets.length);
    }
    const next = new Array(T); let v = FULL;
    for (let k = T - 1; k >= Math.min(m0, T - 1); k--) { const u = new Uint32Array(N), s = sum[k]; if (k === T - 1) u.set(FULL); else widen(v, u); for (let n = 0; n < N; n++) u[n] &= ~s[n]; next[k] = u; v = u; }
    const before = good ? good[m0] ?? FULL : FULL, after = next[m0] ?? FULL, far = aim ? PACE * REACT + 1 : 1e9;
    let bad = 0;
    for (let j = 0; j < ROWS; j++) for (let k = 0; k < WORDS; k++) {
      let d = before[j * WORDS + k] & ~after[j * WORDS + k];
      while (d) { const b = 31 - Math.clz32(d & -d), x = X0 + k * 32 + b, y = Y0 + j; d &= d - 1; if (Math.hypot(x - px, y - py) <= far) { bad++; worst ??= { x, y, beat: at, kind: now[0].kind, aim: aim && [px, py] }; } }
    }
    traps += bad;
    for (let k = m0; k < T; k++) if (next[k]) tight = Math.min(tight, size(next[k]));
    good = next;
  }
  return { traps, worst, tight, aimed, seconds: T * DT * STEP };
}

const gradeOf = (name, day, q) => { const g = new Quiet(1); g.day = day; g.wave = q - 1; g.b = 0; g.next(); return { k: g.k, no: g.day * 16 + g.wave }; };
if (process.argv[1]?.endsWith('quiet-proof.mjs')) {
  const [seeds = 12, days = 3, hands = 12] = process.argv.slice(2).filter((a) => !a.startsWith('-')).map(Number), loud = process.argv.includes('-v'), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
  let done = 0, bad = 0; const t0 = performance.now(), rows = {};
  for (const name of Object.keys(WAVES)) {
    if (only && !only.includes(name)) continue;
    for (let day = name === 'alarm' ? 1 : 0; day < days; day++) for (const at of name === 'late' ? [DAY] : name === 'alarm' || (name === 'post' && !day) ? [0] : day ? [1, 3, DAY - 1] : { bells: [1, 5], days: [1, 5], windows: [2], phone: [3], belts: [3], talk: [4], all: [6], hops: [6] }[name]) for (let seed = 1; seed <= seeds; seed++) {
      const { k, no } = gradeOf(name, day, at), { list } = makeWave(name, seed, no, k, day), r = random(seed * 77 + day), cache = new Map();
      for (let h = 0; h < hands; h++) {
        const p = prove(list, day, r, cache, h % 2 > 0), w = rows[name === 'talk' ? 'talk (letters)' : name] ??= { waves: 0, trapped: 0, most: 0, tight: 1e9, seconds: 0, things: 0 };
        done++; if (p.traps) bad++;
        w.waves++; w.trapped += p.traps > 0; w.most = Math.max(w.most, p.traps); w.tight = Math.min(w.tight, p.tight); w.seconds = Math.max(w.seconds, +p.seconds.toFixed(1)); w.things = Math.max(w.things, list.length);
        if (loud && p.traps) console.log(name, 'seed', seed, 'day', day, 'k', k.toFixed(2), p.traps, 'places', JSON.stringify(p.worst));
        if (!p.aimed) break;
      }
    }
  }
  console.table(rows);
  console.log(`${done} waves, ${bad} with a place from which nobody gets through, of ${COLS * ROWS} places; ${Math.round((performance.now() - t0) / 1000)} s`);
  let fast = 0; for (let day = 0; day < days; day++) for (let at = 1; at < DAY; at++) { const { k, no } = gradeOf('talk', day, at); for (const q of makeWave('talk', 1, no, k, day).list) if (q.way === 'chase') fast = Math.max(fast, q.v * 1.55 * 60 / beatOf(day)); }
  console.log(`the balloons are not in the table; they are only slower: ${fast.toFixed(0)} pixels a second at their fastest, on the beat; the face: ${PACE}`);
  if (bad) process.exitCode = 1;
}
