// The one who plays when nobody touches the card: two thumbs with human speed. It looks ahead by walking a copy of the smiley a
// second into the future, chooses when to jump and how long to hold A, and then does it a little too early, too late or too short,
// as people do; now and then clearly so. It stops to look about where a place begins, and sometimes goes back for what it has missed.
//
// A thought takes time: 36 ways to jump are tried, four in a step, so that no picture waits for it, and the jump comes a fifth of a
// second after the thought began at the earliest, like that of a person.
import { random } from './day.js';

const FAR = 46;                                    // steps it looks ahead
const WHEN = [11, 14, 17, 20, 23, 26, 29, 32, 35], LONG = [4, 9, 15, 24];      // steps until the jump; steps A is held
const THUMB = 6, PRESS = 5;                        // a thumb does not change its mind faster than this; no press is shorter

export class Player {
  constructor(walk, seed, { slip = 0.06, dream = 0.28 } = {}) {
    this.w = walk;
    this.r = random(seed ^ 0x5bd1e995);
    this.slip = slip;
    this.dream = dream; this.sees = new Map();     // what hangs in the air is sometimes overlooked
    this.keys = { left: false, right: false, a: false };
    this.moved = { left: -99, right: -99, a: -99 };
    this.n = 0;
    this.rest = 36;                                // steps before the next move: it looks first
    this.plan = this.idea = this.back = null;      // plan: { at, hold }; idea: a thought in the making; back: the thing it returns for
    this.think = 0;
    this.seen = new Set();
    this.lastPlace = walk.place;
  }
  bell() { return this.r() + this.r() + this.r() + this.r() - 2; }     // about normal, sigma 0.58

  // walks on from the copy c: what is found, what gets wet, how far it comes
  run(c, dir, n, hold) {
    const x0 = c.x, s0 = c.splashes, keys = { left: dir < 0, right: dir > 0, a: false };
    let taken = 0, down = -1;
    for (let i = 0; i < n; i++) {
      keys.a = i < hold;
      for (const e of c.step(keys)) { if (e.type === 'take') taken++; else if (e.type === 'land' && i > 3) down = i; }
      if (c.splashes > s0) return { score: taken * 8 - (down < 0 ? 60 : 26) + i * 0.05, taken, wet: true, way: 0 };      // wet at once, or soon after
      if (hold && down >= 0 && i > down + 18) break;
    }
    const way = (c.x - x0) * dir;
    return { score: taken * 12 + way * 0.12 + c.h * 0.16 - (hold ? 1.6 + hold * 0.03 : 0), taken, wet: false, way };      // higher is on the way, too
  }

  // is there something ahead that asks for a jump? then a thought begins
  look(dir) {
    const w = this.w, near = w.near();
    near.things = near.things.filter((q) => { if (!this.sees.has(q.id)) this.sees.set(q.id, q.h < 24 || this.r() >= this.dream); return this.sees.get(q.id); });
    const on = this.run(w.ahead(near), dir, FAR, 0);
    const air = near.things.some((q) => (q.x - w.x) * dir > 0 && (q.x - w.x) * dir < 38 && q.h > w.h + 24);
    if (!on.wet && !air && on.way > 24) return;
    this.idea = { dir, near, from: w.ahead(near), i: 0, step: 0, tried: 0, best: { score: on.score + 0.5, hold: 0, at: 0 } };
  }
  // four more ways to jump
  ponder() {
    const d = this.idea;
    d.step++;
    for (let k = 0; k < 4 && d.tried < WHEN.length * LONG.length; k++, d.tried++) {
      const at = WHEN[Math.floor(d.tried / LONG.length)], hold = LONG[d.tried % LONG.length];
      while (d.i < at) { d.from.step({ left: d.dir < 0, right: d.dir > 0, a: false }); d.i++; }
      const taken = d.near.things.map((q) => q.taken), c = Object.assign(Object.create(Object.getPrototypeOf(d.from)), d.from);
      if (d.from.splashes > this.w.splashes) { d.tried = 99; break; }           // too late for a jump from here on
      const got = d.from.found.length;
      c.found = [];
      const r = this.run(c, d.dir, 72, hold);
      r.score += got * 12 + (d.from.x - this.w.x) * d.dir * 0.12;
      d.near.things.forEach((q, i) => { q.taken = taken[i]; });
      if (r.score > d.best.score) d.best = { ...r, at, hold };
    }
    if (d.tried < WHEN.length * LONG.length) return;
    this.idea = null;
    this.think = 5;
    if (!d.best.hold) return;
    const miss = this.r() < this.slip;
    this.plan = {
      at: Math.max(0, Math.round(d.best.at - d.step + this.bell() * 1.9 + (miss ? 5 + this.r() * 6 : 0))),
      hold: Math.max(4, Math.round(d.best.hold * (1 + this.bell() * 0.18) * (miss ? 0.55 : 1))),
    };
  }

  // the keys for the next step
  step() {
    this.n++;
    const w = this.w, k = this.keys, want = this.want();
    for (const n of ['left', 'right']) if (want[n] !== k[n] && this.n - this.moved[n] >= THUMB) { k[n] = want[n]; this.moved[n] = this.n; }
    if (k.left && k.right) k[want.right ? 'left' : 'right'] = false;
    // a press lasts, even when the jump has already ended in the water
    const a = want.a || (k.a && this.n - this.moved.a < PRESS);
    if (a !== k.a) { k.a = a; this.moved.a = this.n; }
    return k;
  }
  want() {
    const w = this.w, no = { left: false, right: false, a: false };
    if (w.mode === 'home' || w.mode === 'sit' || w.over) return no;
    if (w.mode === 'wet' || w.mode === 'under' || w.mode === 'hop') { this.plan = this.idea = null; this.rest = 10 + this.r() * 16; return no; }
    // a new place: it stands still for a moment and looks
    if (w.place !== this.lastPlace && w.ground && w.h === 0 && !this.plan && !this.idea) { this.lastPlace = w.place; if (this.r() < 0.75) this.rest = 36 + this.r() * 50; }
    if (this.rest > 0 && !this.plan) { this.idea = null; if (w.ground) this.rest--; return no; }
    let dir = 1;
    // something left behind: sometimes it turns round for it
    if (this.back) {
      const q = this.back;
      if (q.taken || --this.patience < 0 || w.x < q.x - 30) { this.back = this.plan = this.idea = null; } else dir = -1;
    } else if (w.ground && !this.plan && !this.idea && w.h === 0) {
      const q = w.day.things.find((t) => !t.taken && t.x < w.x - 12 && t.x > w.x - 44 && !this.seen.has(t.id) && this.sees.get(t.id) !== false);
      if (q) { this.seen.add(q.id); if (this.r() < 0.4) { this.back = q; this.patience = 200; this.rest = 9; return no; } }
    }
    const go = { left: dir < 0, right: dir > 0, a: false };
    if (this.plan) {
      const p = this.plan;
      if (p.at > 0) p.at--;
      else if (p.hold > 0) { go.a = true; p.hold--; } else if (w.ground) { this.plan = null; this.think = 2; }
      return go;
    }
    if (this.idea) { if (this.idea.dir !== dir || !w.ground) this.idea = null; else this.ponder(); } else if (w.ground && --this.think <= 0) { this.think = 5; this.look(dir); }
    return go;
  }
}
