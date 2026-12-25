// Rounds of "Quiet", played by the player of the card in three grades, with the cross key and with a mouse:
//   node src/js/os/test/quiet-rounds.mjs [rounds] [grade] [--keys|--mouse] [--ways] [-v]
// How long they last, where they end, what is collected. --ways: for every hit, was there still a way out a second before it, or half a
// second? (Tried with some hundred ways of the cross key against a copy of the round, balloons and all.)
import { Quiet, STEP, FIELD } from '../games/quiet/rules.js';
import { Player } from '../games/quiet/player.js';
import { random } from '../game/day.js';

// steps until it sees, with spread; thinks so often; looks so far ahead; how far off the mark; how often it overlooks something, slips; what it knows; the room it keeps; its courage; steps until it thinks of A
export const GRADES = {
  first: { sees: 17, spread: 3, every: 13, ahead: 10, blur: 2.6, dreams: 0.16, slips: 0.07, knows: 0.15, wide: 5, dares: 0.9, sleeps: 150 },
  practised: { sees: 15, spread: 2, every: 10, ahead: 14, blur: 1.4, dreams: 0.05, slips: 0.025, knows: 0.7, wide: 3.4, dares: 1.2, sleeps: 24 },
  good: { sees: 12, spread: 1.4, every: 8, ahead: 19, blur: 0.7, dreams: 0.012, slips: 0.008, knows: 1, wide: 2.6, dares: 1.5, sleeps: 10 },
};

const MAX = 600;
// The same head, another hand: it leads a pointer to a place instead of holding a key. The pointer gets there like a hand does, in about a
// quarter of a second, and not exactly.
export class Mouse extends Player {
  constructor(g, seed, grade) { super(g, seed, grade); Object.assign(this, { mx: g.x, my: g.y, mvx: 0, mvy: 0, ax: g.x, ay: g.y }); this.keys.point = { x: g.x * 2, y: g.y * 2, down: false, touch: false }; }
  think() {
    const { g, o } = this, N = o.ahead; this.imagine(o); this.goal();
    const { tx, ty, pull } = this; let best = 1e9, bx = this.ax, by = this.ay;
    for (let i = -1; i < 26; i++) {
      const a = (i % 8) * Math.PI / 4, l = i < 0 ? 0 : [9, 20, 38][i >> 3] ?? 0;
      const u = i < 0 ? this.ax : i >= 24 ? (i === 24 ? tx : 80) : g.x + Math.cos(a) * l, v = i < 0 ? this.ay : i >= 24 ? (i === 24 ? ty : 46) : g.y + Math.sin(a) * l;
      const px = Math.min(FIELD.x1, Math.max(FIELD.x0, u)), py = Math.min(FIELD.y1, Math.max(FIELD.y0, v));
      let x = g.x, y = g.y, c = i < 0 ? 0 : 1.1;
      for (let s = 0; s < N && c < best; s++) { x += (px - x) * 0.34; y += (py - y) * 0.34; c += this.price(x, y, s, o.wide) * (1.25 - (s + 1) / N * 0.75); }
      c += Math.hypot(px - tx, py - ty) * pull + (px < 16 || px > 144 ? 1.6 : 0) + (py < 14 ? 1.4 : 0) + Math.hypot(px - g.x, py - g.y) * 0.02;
      if (c < best) { best = c; bx = px; by = py; }
    }
    this.fear = best;
    if (this.r() < o.slips) { bx = g.x + (this.r() - 0.5) * 60; by = g.y + (this.r() - 0.5) * 50; this.slipTo = this.n + 9; }
    const far = Math.hypot(bx - this.mx, by - this.my); this.ax = bx + this.bell() * far * 0.07; this.ay = by + this.bell() * far * 0.07;
  }
  step() {
    const k = super.step(), p = k.point; k.left = k.right = k.up = k.down = false;
    this.mvx += (this.ax - this.mx) * 0.055 - this.mvx * 0.42; this.mvy += (this.ay - this.my) * 0.055 - this.mvy * 0.42; this.mx += this.mvx; this.my += this.mvy;
    p.x = this.mx * 2; p.y = this.my * 2; p.down = k.a;
    return k;
  }
}

// a copy of a round that can be played on without touching the first one
export function copy(g) {
  const { r, out, gone, ...o } = g, by = [...gone], c = structuredClone({ o, by });
  return Object.assign(Object.create(Quiet.prototype), c.o, { out: [], gone: new Set(c.by), r: random(1) });
}
const WAYS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]], K = { left: false, right: false, up: false, down: false, a: false, b: false, point: null };
// Is there a way from here (with the cross key, without A) that is not hit for `steps` steps? First straight ways and ways with one turn, then by lot.
export function wayOut(g, steps, r, tries = 400) {
  for (let i = 0; i < tries; i++) {
    const c = copy(g), a = [], legs = i < 9 ? 1 : i < 200 ? 2 : 4;
    for (let k = 0; k < legs; k++) a.push([i < 9 ? WAYS[i] : WAYS[Math.floor(r() * 9)], Math.floor(4 + r() * steps / legs * 1.6)]);
    let k = 0, left = a[0][1], ok = true;
    for (let s = 0; s < steps && ok; s++) {
      if (--left < 0 && k < legs - 1) left = a[++k][1];
      const w = a[k][0]; K.left = w[0] < 0; K.right = w[0] > 0; K.up = w[1] < 0; K.down = w[1] > 0;
      for (const e of c.step(K)) if (e.type === 'hit') ok = false;
    }
    if (ok) return i + 1;
  }
  return 0;
}

export function round(seed, grade, { max = MAX, Hand = Player, ways = false } = {}) {
  const g = new Quiet(seed), p = new Hand(g, seed * 31 + 7, grade), hits = [], met = {}, c = { near: 0, take: 0, hush: 0, closed: 0, friends: 0, paw: 0, saved: 0 }, past = [], r = random(seed);
  let thought = 0;
  while (!g.over && g.t < max) {
    if (ways && g.n % 15 === 0) { past.push(copy(g)); if (past.length > 6) past.shift(); }
    const a = performance.now(), k = p.step(); thought = Math.max(thought, performance.now() - a);
    for (const e of g.step(k)) {
      if (e.type in c) c[e.type]++;
      if (e.type === 'wave' || e.type === 'night') met[e.name] = (met[e.name] || 0) + 1;
      if (e.type === 'hit') {
        const h = { wave: g.name, kind: e.q.kind, t: +g.t.toFixed(1), x: Math.round(g.x), y: Math.round(g.y) };
        if (ways) for (const back of [30, 60]) { const from = past.findLast((q) => q.n <= g.n - back && !q.freeze); h[`way${back}`] = from ? wayOut(from, g.n - from.n + 24, r) : -1; }
        hits.push(h);
      }
    }
  }
  return { seed, sec: g.t, over: g.over, score: g.score, wave: g.day * 10 + g.wave, name: g.name, hits, met, thought, ...c };
}
if (process.argv[1]?.endsWith('quiet-rounds.mjs')) {
  const words = process.argv.slice(2), N = +(words.find((w) => /^\d+$/.test(w)) ?? 60), only = words.find((w) => w in GRADES), loud = words.includes('-v'), ways = words.includes('--ways');
  const hands = Object.entries({ keys: Player, mouse: Mouse }).filter(([n]) => !words.some((w) => w === '--keys' || w === '--mouse') || words.includes(`--${n}`));
  for (const [name, grade] of Object.entries(GRADES)) for (const [hand, Hand] of hands) {
    if (only && only !== name) continue;
    const t0 = performance.now(), all = []; for (let s = 1; s <= N; s++) all.push(round(s, grade, { Hand, ways }));
    const row = (f) => all.map(f).sort((a, b) => a - b), sec = row((r) => r.sec), at = (q) => sec[Math.min(N - 1, Math.floor(q * N))].toFixed(0), mean = (f) => (all.reduce((a, r) => a + f(r), 0) / N).toFixed(1), secs = all.reduce((a, r) => a + r.sec, 0);
    const by = {}, kinds = {}, met = {}, ends = {}, hits = all.flatMap((r) => r.hits);
    for (const h of hits) { by[h.wave] = (by[h.wave] || 0) + 1; kinds[h.kind] = (kinds[h.kind] || 0) + 1; }
    for (const r of all) { for (const [w, n] of Object.entries(r.met)) met[w] = (met[w] || 0) + n; if (r.over) ends[r.wave] = (ends[r.wave] || 0) + 1; }
    console.log(`\n${name}, ${hand}, ${N} rounds: seconds  10% ${at(0.1)}  25% ${at(0.25)}  half ${at(0.5)}  75% ${at(0.75)}  90% ${at(0.9)}   points  half ${row((r) => r.score)[N >> 1]}  most ${Math.max(...all.map((r) => r.score))}`);
    console.log(`  a round: near ${mean((r) => r.near)}  taken ${mean((r) => r.take)}  A ${mean((r) => r.hush)}  closed ${mean((r) => r.closed)}  friends ${mean((r) => r.friends)}  paw ${mean((r) => r.paw)}  saved ${mean((r) => r.saved)}   hits a minute ${(hits.length / secs * 60).toFixed(1)}`);
    console.log('  hits a wave:', Object.keys(met).map((w) => `${w} ${((by[w] || 0) / met[w]).toFixed(2)}`).join('  '));
    console.log('  hit by:', JSON.stringify(kinds), ' ends in wave (day * 10 + wave):', JSON.stringify(ends));
    if (ways) for (const back of [60, 30]) { const k = `way${back}`, n = hits.filter((h) => h[k] >= 0); console.log(`  ${back / 60} s before the hit there was a way out: ${n.filter((h) => h[k] > 0).length} of ${n.length}`, JSON.stringify(n.filter((h) => !h[k]).map((h) => `${h.wave}/${h.kind}`))); }
    console.log(`  longest thought ${Math.max(...all.map((r) => r.thought)).toFixed(1)} ms, ${Math.round((performance.now() - t0) / 1000)} s`);
    if (loud) for (const r of all) console.log('   ', r.seed, r.sec.toFixed(1), r.score, JSON.stringify(r.hits));
  }
}
