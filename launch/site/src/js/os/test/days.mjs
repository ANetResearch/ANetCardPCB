// A hundred days of "Small things", played by the card itself: node src/js/os/test/days.mjs [days] [v]
import { makeDay } from '../game/day.js';
import { Walk, STEP } from '../game/walk.js';
import { Player } from '../game/player.js';
const N = +(process.argv[2] || 100), V = process.argv[3];
const rows = [];
const t0 = performance.now();
let worst = 0;
for (let seed = 1; seed <= N; seed++) {
  const day = makeDay(seed), w = new Walk(day), p = new Player(w, seed);
  let presses = 0, was = { ...p.keys }, stuck = 0, sx = 0, minHold = 1e9, held = {}; const at = {};
  let i = 0;
  for (; i < 60 * 240 && !w.over; i++) {
    const a = performance.now(); const k = p.step(); worst = Math.max(worst, performance.now() - a);
    for (const n of ['left', 'right', 'a']) if (k[n] !== was[n]) { if (k[n]) { presses++; at[n] = i; } else minHold = Math.min(minHold, i - at[n]); was[n] = k[n]; }
    w.step(k);
    if (i % 60 === 0) { if (Math.abs(w.x - sx) < 1) stuck = Math.max(stuck, (stuck || 0) + 1); sx = w.x; }
  }
  rows.push({ seed, sec: i * STEP, over: w.over, found: w.found.length, of: day.things.length, wet: w.splashes, len: day.length, presses, minHold, x: Math.round(w.x) });
}
const avg = (f) => rows.reduce((a, r) => a + f(r), 0) / rows.length, min = (f) => Math.min(...rows.map(f)), max = (f) => Math.max(...rows.map(f));
const line = (n, f, d = 1) => console.log(n.padEnd(12), 'mean', avg(f).toFixed(d), ' min', min(f).toFixed(d), ' max', max(f).toFixed(d));
line('seconds', (r) => r.sec); line('length px', (r) => r.len, 0); line('found', (r) => r.found); line('of', (r) => r.of); line('splashes', (r) => r.wet); line('presses', (r) => r.presses, 0); line('min hold', (r) => r.minHold, 0);
console.log('finished', rows.filter((r) => r.over).length, 'of', N, ' days without a splash', rows.filter((r) => !r.wet).length, ' in', Math.round(performance.now() - t0), 'ms, longest thought', worst.toFixed(1), 'ms');
if (V) rows.forEach((r) => console.log(JSON.stringify(r)));
