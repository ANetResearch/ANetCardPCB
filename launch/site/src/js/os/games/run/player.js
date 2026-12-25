// The one who plays when nobody touches the card, and, in three grades, the one who tests the courses. It sees what the picture shows and
// nothing else, needs a quarter of a second to take it in, thinks ahead with the physics of the game itself (`move`), and then presses
// a little too early or too late, too short or too long, as a thumb does; now and then it slips.
import { random } from '../../game/day.js';
import { move, body, copy } from './run.js';
import { abs, ceil, max, min, round } from './course.js';

// Places on the ground: where one is after a step without a press, and where a jump leads that begins there. The course does not change,
// so every place is looked at once: a step costs no more than a few jumps.
export class Ways {
  constructor(course, holds) { this.c = course; this.holds = holds; this.all = new Map(); this.b = body(); this.old = 0; }
  // the place at step n, feet at height h
  at(n, h) {
    const k = n * 512 + round((h + 24) * 8);
    let p = this.all.get(k);
    if (!p) this.all.set(k, p = { k, n, h, run: undefined, end: 0, jumps: this.holds.map(() => null), land: false, ok: false, seen: -1 });
    return p;
  }
  // from a place: hold 0 runs on, else A is held for so many steps. To: the next place, or null and the step at which it ends
  go(p, hold) {
    const { c, b } = this;
    c.ahead(p.n + 170);
    b.h = p.h; b.v = 0; b.ground = true; b.up = false; b.held = 0; b.grace = 6; b.early = 0; b.was = false; b.i0 = b.f0 = 0;
    while (c.items[b.i0] && c.items[b.i0].n < p.n - 40) b.i0++;
    while (c.floors[b.f0].x1 < c.xs[p.n] - 20) b.f0++;
    for (let i = 0; i < 160; i++) {
      const n = p.n + 1 + i, f = c.flights[0];
      if (f && n >= f.n0 && n < f.n1) return { to: this.at(ceil(f.n1) + 14, 0), end: n };       // the paper plane takes over
      if (move(c, b, n, i < hold)) return { to: null, end: n };
      if (b.ground && (!hold || i > 1)) return { to: this.at(n, b.h), end: n };
    }
    return { to: null, end: p.n + 160 };
  }
  run(p) { if (p.run === undefined) { const g = this.go(p, 0); p.run = g.to; p.end = g.end; } return p.run; }
  jump(p, i) { const j = p.jumps[i] ??= this.go(p, this.holds[i]); if (j.to) j.to.land = true; return j; }
  forget(n) { if (n < this.old + 60) return; this.old = n; for (const [k, p] of this.all) if (p.n < n) this.all.delete(k); }
}

const VIEW = 112;                                            // so far it sees, from the front of the smiley to the edge of the picture
const HOLDS = [4, 7, 10, 14], FAR = 44, NEED = 4, EARLY = 2;
// react: steps until something seen is understood, and its spread; off: how far a press misses its moment (steps); like: how long it presses
// when it does not matter, long: how far that misses (a share); slip: how often it goes really wrong; greed: how often it jumps for something in
// the air; deep: jumps it thinks ahead; feel: how often it notices in the air that it has to hold on longer
export const GRADES = {
  first: { react: 16.5, spread: 1.6, off: 3.4, like: 7.5, long: 0.28, slip: 0.04, greed: 0.45, deep: 1, feel: 0.1 },
  practised: { react: 14.4, spread: 1.4, off: 2, like: 6.5, long: 0.18, slip: 0.012, greed: 0.8, deep: 2, feel: 0.4 },
  good: { react: 12.6, spread: 1, off: 1.4, like: 5.5, long: 0.12, slip: 0.004, greed: 0.95, deep: 9, feel: 0.8 },
};

export class Player {
  constructor(run, seed, grade = 'practised') {
    this.w = run; this.r = random(seed ^ 0x3c6ef372); this.g = GRADES[grade] ?? grade;
    this.keys = { left: false, right: false, up: false, down: false, a: false, b: false, point: null };
    this.ways = new Ways(run.c, HOLDS);
    this.plan = null; this.wait = 4; this.given = new Set(); this.stamp = 0;
    this.miss();
  }
  // about normal, sigma 1
  bell() { return (this.r() + this.r() + this.r() + this.r() + this.r() + this.r() - 3) * 1.414; }
  // how the next press will miss
  miss() {
    const g = this.g, slip = this.r() < g.slip;
    this.off = this.bell() * g.off + (slip ? (this.r() < 0.5 ? -1 : 1) * (6 + this.r() * 7) : 0);
    this.long = 1 + this.bell() * g.long; this.swap = slip && this.r() < 0.4;
    this.late = g.react + this.bell() * g.spread;
  }

  step() {
    const w = this.w, k = this.keys;
    k.down = false;
    if (w.over) { k.a = false; return k; }
    if (w.mode === 'flight') { this.plan = null; this.glide(k); return k; }
    const p = this.plan;
    if (p && p.at <= 0) {
      if (p.hold-- > 0) { k.a = true; if (!p.hold && p.more && this.longer()) { p.hold = 5; p.more--; } return k; }
      this.plan = null; this.wait = 2; this.miss();
    }
    k.a = false;
    if (this.plan) this.plan.at--;
    // it thinks while it runs, and a little before it comes down
    if (--this.wait <= 0 && (!this.plan || this.plan.at > 7)) { this.wait = 3; this.think(); }
    return k;
  }

  // in the air, about to let go: would one come down in the wrong place now, and not when A is held a little longer?
  longer() { return this.ends(1) && !this.ends(6); }
  ends(hold) {
    const w = this.w, c = w.c, b = copy(w.b, this.ways.b), seen = this.seen();
    for (let i = 1; i < 60; i++) { if (move(c, b, w.n + i, i <= hold)) return c.xs[w.n + i] < seen; if (b.ground && i > 1) return false; }
  }
  // to where it has seen the way; of what is marked as wide, the beginning is enough
  seen() {
    const { xs, items, floors } = this.w.c; let s = xs[max(0, round(this.w.n - this.late))] + VIEW;
    for (const q of items) if (q.wide && q.x < s) s = max(s, q.x + q.w + 9);
    for (let i = 0; i < floors.length - 1; i++) if (floors[i].wide && floors[i].x1 < s) s = max(s, floors[i + 1].x0 + 9);
    return s;
  }

  // on the paper plane: up when the next thing is higher
  glide(k) {
    if (--this.wait > 0) return;
    this.wait = 4 + this.r() * 5;
    const w = this.w, q = w.c.things.find((t) => !t.taken && t.x > w.x + 4 && t.x < w.x + VIEW);
    k.a = q ? q.h - 12 > w.b.h + w.b.v * 0.16 + this.bell() * 3 : w.b.h < 22;
  }

  // is one safe here, so far as one can see? deep: so many jumps ahead are thought through
  safe(p, seen, deep) {
    if (this.w.c.xs[p.n] > seen) return true;
    if (p.seen === this.stamp) return p.ok;
    p.seen = this.stamp; p.ok = false;
    const W = this.ways, on = W.run(p);
    if (on ? this.safe(on, seen, deep) : this.w.c.xs[p.end] > seen) return (p.ok = true);
    if (!deep) { let q = p, i = 0; while (q && i < 7) { q = W.run(q); i++; } return (p.ok = i > 6); }
    for (let i = 0; i < HOLDS.length; i++) {
      let q = p, n = p.land ? EARLY : 0;
      while (q && n < NEED && this.fine(q, i, seen, deep)) { n++; q = W.run(q); }
      if (n >= NEED) return (p.ok = true);
    }
    return false;
  }
  fine(p, i, seen, deep) { const j = this.ways.jump(p, i); return j.to ? this.safe(j.to, seen, deep - 1) : this.w.c.xs[j.end] > seen; }

  think() {
    const w = this.w, c = w.c, g = this.g, W = this.ways, n = w.n, seen = this.seen();
    this.stamp = n; W.forget(n);
    // where one stands, or where one will come down
    let p = null, before = 0;
    if (w.b.ground) p = W.at(n, w.b.h);
    else {
      const b = W.b; Object.assign(b, w.b); b.i0 = b.f0 = 0;
      while (c.items[b.i0] && c.items[b.i0].n < n - 40) b.i0++;
      while (c.floors[b.f0].x1 < c.xs[n] - 20) b.f0++;
      for (let i = 1; i < 14 && !p; i++) { if (move(c, b, n + i, false)) return; if (b.ground) { p = W.at(n + i, b.h); before = i; } }
      if (!p) return;
    }
    let thing = null;
    for (const t of c.things) if (!t.taken && t.h > 30 && t.x > w.x + 6 && t.x < seen && !this.given.has(t.id)) { thing = t; break; }
    // the moments ahead, and which of them end well with which length of a jump
    const chain = []; let q = p, open = false;
    for (let d = 0; d <= FAR && q; d++) { if (c.xs[q.n] > seen) { open = true; break; } chain.push(q); const e = W.run(q); if (!e) { open = c.xs[q.end] > seen; break; } q = e; }
    if (chain.length > FAR) open = true;
    // what it has made up its mind to do, it does, unless something new speaks against it
    const o = this.plan;
    if (o && o.aim !== undefined) { const q = chain.find((q) => q.n === o.aim); if (q && (open === o.open) && this.fine(q, o.i, seen, g.deep)) return; }
    let best = null;
    // a jump that comes down again before what is in the way is no answer to it
    const last = open ? 0 : chain.at(-1)?.n, good = (q, i) => this.fine(q, i, seen, g.deep) && !(W.jump(q, i).to?.n <= last);
    for (let i = 0; i < HOLDS.length; i++) for (let d = 0; d < chain.length;) {
      if (!good(chain[d], i)) { d++; continue; }
      let e = d, a = -1, z = -1;
      while (e < chain.length && good(chain[e], i)) { if (thing && this.gets(chain[e], i, thing)) { if (a < 0) a = e; z = e; } e++; }
      const got = z - a > 1, from = got ? a : d || -min(before, 6), to = got ? z : e - 1, m = round((from + to) / 2), s = min(to - from, 12) - abs(HOLDS[i] - g.like) * 0.3 + (got ? 6 : 0);
      if (!best || s > best.s) best = { s, q: chain[max(0, m)], m: min(0, m), i, got };
      d = e;
    }
    if (open) {
      // nothing in the way: only something in the air makes it jump
      if (!thing || !best?.got) { this.plan = null; return; }
      if (thing.want === undefined) thing.want = this.r() < g.greed;
      if (!thing.want) { this.given.add(thing.id); return; }
    }
    if (!best) { if (chain.length < 8) this.plan = { at: before, hold: 13 }; return; }                 // no way out: it jumps all the same
    let hold = HOLDS[best.i] * this.long;
    if (this.swap) hold = hold > 8 ? 4 : 13;
    this.plan = { at: max(0, round(best.q.n - n - 1 + best.m + this.off)), hold: max(3, round(hold - best.m)), aim: best.q.n, i: best.i, open, more: this.r() < g.feel ? 2 : 0 };
  }
  // does a jump from here find the thing?
  gets(p, i, t) {
    const c = this.w.c, hs = this.w.arc(c.us[p.n + 1], HOLDS[i]);
    for (let k = 1; k < hs.length; k++) { const d = c.xs[p.n + k] - t.x; if (d > 12) return false; if (d > -12 && abs(t.h - p.h - hs[k] - 12) < 13) return true; }
    return false;
  }
}
