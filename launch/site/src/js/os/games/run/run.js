// The runner and the rules. The smiley runs by itself; where it is depends only on the time, so all that a player decides is when it
// leaves the ground and how long it stays away. `move` is the whole physics: the game, the player that plays by itself and the proof that
// every course can be passed (../../test/run.test.mjs) use the same function.
import { STEP, JUMP as J, HALF, EDGE, arc, abs, floor, max, min, round, sqrt } from './course.js';

export const BODY = { half: HALF, tall: 18, foot: 3 };    // narrower than the picture: a graze is not a hit
const GRACE = 6, EARLY = 8;                                // steps: a jump counts just after the edge, and just before the landing
const TAKE = 13;
export const SCORE = 6.25;                                 // points a beat: sixteen beats are a hundred

export const body = () => ({ h: 0, v: 0, ground: true, up: false, held: 0, grace: GRACE, early: 0, was: true, jumped: false, landed: 0, i0: 0, f0: 0 });
export const copy = (b, to = {}) => { to.h = b.h; to.v = b.v; to.ground = b.ground; to.up = b.up; to.held = b.held; to.grace = b.grace; to.early = b.early; to.was = b.was; to.jumped = false; to.landed = 0; to.i0 = b.i0; to.f0 = b.f0; return to; };

// the highest thing one can stand on at x between two heights; -99: nothing
function under(c, b, x, n, from, to, safe) {
  let best = -99;
  const F = c.floors, foot = BODY.foot;
  for (let i = b.f0; i < F.length && F[i].x0 - foot <= x; i++) { const f = F[i]; if (x <= f.x1 + foot && f.h <= from && f.h >= to && f.h > best) best = f.h; }
  const Q = c.items;
  for (let i = b.i0; i < Q.length && Q[i].n < n + 40; i++) {
    const q = Q[i]; if (!q.top) continue;
    const t = q.base + q.top; if (t > from || t < to || t <= best) continue;
    const l = c.left(q, n); if (x >= l + q.hit[0] - foot && x <= l + q.hit[1] + foot) best = t;
  }
  return best;
}

// One step to step n of the course c. a: A is held; down: the quick way down; safe: nothing can happen (a friend has just helped).
// Returns what one has run into, a hole ('fall'), or null.
export function move(c, b, n, a, down = false, safe = false) {
  const x = c.xs[n], u = c.us[n], press = a && !b.was;
  b.was = a; b.jumped = false; b.landed = 0;
  while (c.items[b.i0] && c.items[b.i0].n < n - 40) b.i0++;
  while (c.floors[b.f0].x1 < x - 20) b.f0++;
  b.early = press ? EARLY : b.early > 0 ? b.early - 1 : 0;
  if (b.early && b.grace > 0) { b.v = J.V; b.ground = false; b.up = true; b.held = 0; b.early = b.grace = 0; b.jumped = true; }
  if (b.ground) {
    const t = under(c, b, x, n, b.h + EDGE, b.h - EDGE, safe);
    if (t > -99) { b.h = t; b.grace = GRACE; } else if (safe) b.grace = GRACE; else { b.ground = false; b.v = 0; b.up = false; b.grace = GRACE - 1; }
  } else {
    if (b.grace > 0) b.grace--;
    if (b.up && !a && b.held >= J.MIN) { b.up = false; if (b.v > J.CUT) b.v = J.CUT; }
    b.held += u;
    if (b.v <= 0) b.up = false;
    if (down) { b.up = false; if (b.v > -J.DOWN) b.v = max(-J.DOWN, b.v - J.DOWN * 0.34); }
    b.v -= (b.v > 0 ? J.G : J.F) * STEP * u;
    const from = b.h;
    b.h += b.v * STEP * u;
    if (b.v <= 0) {
      let t = under(c, b, x, n, from + 0.01, b.h, safe);
      if (t === -99 && safe && b.h <= 0) t = 0;
      if (t > -99) { b.landed = -b.v; b.h = t; b.v = 0; b.ground = true; b.up = false; b.grace = GRACE; }
    }
  }
  if (safe) return null;
  // what is in the way
  const l = x - BODY.half, r = x + BODY.half, F = c.floors, Q = c.items;
  for (let i = b.f0; i < F.length && F[i].x0 < r; i++) {
    const f = F[i];
    if (f.x1 < x || f.h <= b.h) continue;
    if (f.h - b.h <= EDGE) { if (b.v <= 0) { b.h = f.h; b.v = 0; b.ground = true; b.up = false; b.grace = GRACE; } } else if (f.x0 > x - 8) return 'fall';
  }
  if (b.h < -9) return 'fall';
  for (let i = b.i0; i < Q.length && Q[i].n < n + 40; i++) {
    const q = Q[i], k = q.hit;
    if (!k) { if (b.ground && b.h === q.base && x + 2 > q.x + 3 && x - 2 < q.x + q.w - 3) return q; continue; }
    const p = c.left(q, n);
    if (r <= p + k[0] || l >= p + k[1]) continue;
    const top = q.base + k[3];
    if (b.h >= top - 0.01 || b.h + BODY.tall <= q.base + k[2]) continue;
    if (q.top && top - b.h <= EDGE) { if (b.v <= 40) { b.h = top; if (!b.ground) b.landed = 1; b.v = 0; b.ground = true; b.up = false; b.grace = GRACE; } continue; }
    return q;
  }
  return null;
}

export class Run {
  constructor(course, best = 0) {
    this.c = course;
    this.b = body();
    Object.assign(this, { n: 0, t: 0, x: course.xs[0], mode: 'run', modeT: 0, stop: 0, best, bestAt: 0, record: false, safe: 0, cause: null, over: false, lamps: 0, friend: false, taken: 0, near: 0, saves: 0 });
    this.trail = new Float32Array(64);                    // the heights of the last steps: the friend goes the same way
    this.out = [];
  }
  say(type, o) { this.out.push(o ? { type, ...o } : { type }); }
  get h() { return this.b.h; }
  get beat() { return this.c.beats[this.n]; }
  get score() { return floor(this.beat * SCORE + 1e-6); }
  // the heights of a jump, for whoever thinks ahead; u: how fast its clock goes
  arc(u, hold) { return arc(round(30 / u), hold); }
  get place() { return this.c.place(floor(this.beat / 16)); }
  get speed() { return this.n ? this.c.xs[this.n] - this.c.xs[this.n - 1] : 0; }

  step(a, down) {
    this.out.length = 0;
    this.t += STEP; this.modeT += STEP;
    if (this.stop > 0) { this.stop--; this.b.was = a; return this.out; }
    if (this.over) return this.out;
    const c = this.c, b = this.b, n = ++this.n;
    c.ahead(n);
    this.x = c.xs[n];
    const f = c.flights[0];
    if (this.mode === 'run' && f && n >= f.n0 && n < f.n1) { this.mode = 'flight'; b.v = 40; b.ground = false; b.h = max(0, b.h); this.say('fly'); }
    if (this.mode === 'flight') this.fly(f, n, a);
    else {
      const was = b.ground, hit = move(c, b, n, a, down, this.safe > 0);
      if (b.jumped) this.say('jump');
      if (b.landed) this.say('land', { speed: b.landed });
      else if (!b.ground && !this.safe) this.graze(n);
      if (this.safe > 0 && b.ground && --this.safe === 0 && this.inside(n)) this.safe = 1;
      if (hit) this.mistake(hit);
    }
    this.trail[n & 63] = b.h;
    this.gather();
    // the best of this visit has a flag where it ended
    if (this.best > 60 && !this.bestAt && c.beats.at(-1) * SCORE > this.best) { let i = n; while (c.beats[i] * SCORE < this.best) i++; this.bestAt = i; }
    if (n === this.bestAt) { this.record = true; this.say('record'); }
    if (floor(c.beats[n] + 1e-9) > floor(c.beats[n - 1] + 1e-9)) {
      const k = round(c.beats[n]); this.say('beat', { n: k });
      if (k % 16 === 0) { this.say('hundred', { n: k / 16 }); if (c.place(k / 16) !== c.place(k / 16 - 1) && c.place(k / 16) !== 'flight') this.say('place'); }
    }
    for (const q of c.items) if (q.kind === 'comes' && !q.rung && q.n < n + 75) { q.rung = true; this.say('bell'); }
    // what is left behind is forgotten; the ground later than the rest, because its hills are still in the picture
    while (c.items.length && c.items[0].n < n - 300) { c.items.shift(); b.i0 = max(0, b.i0 - 1); }
    while (c.things.length && c.things[0].x < this.x - 260) c.things.shift();
    while (c.floors.length > 1 && c.floors[0].x1 < this.x - 900) { c.floors.shift(); b.f0 = max(0, b.f0 - 1); }
    while (c.arches.length && c.arches[0].x < this.x - 260) c.arches.shift();
    if (f && f.x1 < this.x - 260) c.flights.shift();
    return this.out;
  }

  fly(f, n, a) {
    const b = this.b, u = this.c.us[n], end = f.n1 - n < 45, goal = end ? (2 - b.h) * 3 : a ? 62 : -52, by = 300 * STEP * u;
    b.v += max(-by, min(by, goal - b.v));
    b.h += b.v * STEP * u;
    if (b.h < 6 && !end) { b.h = 6; b.v = max(0, b.v); }
    if (b.h > 46) { b.h = 46; b.v = min(0, b.v); }
    b.was = a;
    if (n >= f.n1 - 1) { this.mode = 'run'; b.v = 60; b.up = false; b.held = 9; b.grace = 0; this.say('off'); }
  }

  // so close that the feet nearly touched it
  graze(n) {
    const Q = this.c.items, b = this.b;
    for (let i = b.i0; i < Q.length && Q[i].n < n + 9; i++) {
      const q = Q[i], k = q.hit, d = k && b.h - q.base - k[3]; if (!k || q.near || q.top || d < 0 || d > 2.5) continue;
      const l = this.c.left(q, n); if (this.x + HALF > l + k[0] && this.x - HALF < l + k[1]) { q.near = true; this.say('near', { n: this.near++ % 5 }); }
    }
  }
  // still inside something after a friend has helped?
  inside(n) { const b = copy(this.b), h = move(this.c, b, n, false); return !!h; }

  mistake(hit) {
    if (this.friend) {
      // the friend takes one's place, and one runs on: a high jump, and nothing can happen until a little after it
      const b = this.b, h = b.h = max(0, b.h);
      b.v = sqrt(max(9e3, 2 * J.G * (44 - h))); b.ground = b.up = this.friend = false; b.held = 9; b.early = b.grace = 0;
      this.saves++; this.safe = 24; this.stop = 7;
      this.say('saved', { h });
      return;
    }
    this.mode = 'end'; this.modeT = 0; this.over = true; this.cause = hit; this.stop = 0;
    this.say('hit', { hit });
  }

  // the small things: five of them, and a friend comes
  gather() {
    const T = this.c.things, x = this.x, h = this.b.h;
    for (let i = 0; i < T.length && T[i].x < x + TAKE; i++) {
      const q = T[i];
      if (q.taken || q.x < x - TAKE || abs(q.h - h - 12) > 14) continue;
      q.taken = true; q.at = this.t; this.taken++;
      this.lamps = min(5, this.lamps + 1);
      this.say('take', { q, n: this.taken - 1 });
    }
    if (this.lamps === 5 && !this.friend && this.mode === 'run' && !this.over && this.safe === 0) { this.friend = true; this.lamps = 0; this.say('friend'); }
  }
}
