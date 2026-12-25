// The one who plays when nobody touches the card: a thumb on the cross key. It sees everything a quarter of a second late, sometimes
// overlooks something, thinks six times a second, holds a key for a tenth of a second at least and now and then presses the wrong one.
// It judges like a person: where will this be when I am there? Of things it has met often it knows the way, for others it
// goes on in a straight line. The grades of the tests (test/quiet-rounds.mjs) are the same player with other numbers.
import { random } from '../../game/day.js';
import { FIELD, CORE, place, groove } from './rules.js';

const PACE = 1.36, KEEP = 40, EACH = 4, MOST = 48, LOOKS = 20;       // pixels a step on the cross key; steps of memory; one look ahead each four steps
const WAYS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]];
const FIRST = [2, 4, 8], THEN = [0, 1, 2, 3, 4];                     // how many looks along the first way, and what follows (stop, right, left, down, up)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// The one whom visitors watch: better than most. It shows what there is: what A does, when the moon is full and the air as well (shows: from so many
// things on), that a window has a cross, that two balloons can be led to each other.
export const SHOWN = { sees: 13, spread: 2, every: 10, ahead: 14, blur: 1, dreams: 0.02, slips: 0.012, knows: 0.9, wide: 3.4, dares: 1.2, sleeps: 40, shows: 5 };
// where everything will be, look by look: worked out once for each thought
const X = new Float32Array(MOST * LOOKS), Y = new Float32Array(MOST * LOOKS), ON = new Uint8Array(MOST * LOOKS), S = {};

export class Player {
  constructor(game, seed, grade = SHOWN) {
    this.g = game; this.o = grade;
    this.r = random((seed ^ 0x5bd1e995) >>> 0);
    this.keys = { left: false, right: false, up: false, down: false, a: false, b: false, point: null };
    this.moved = { left: -99, right: -99, up: -99, down: -99 };
    this.n = 0; this.next = 20; this.want = 0; this.known = new Map(); this.seen = []; this.aAt = -99; this.fullAt = -1; this.slipTo = 0; this.fear = 0;
  }
  bell() { return this.r() + this.r() + this.r() + this.r() - 2; }     // about normal, sigma 0.58

  // what it knows of a thing: since when, and where it has been in the last steps
  watch() {
    const { g, n, o } = this;
    for (const q of g.things) {
      let m = this.known.get(q);
      if (!m) {
        const sees = clamp(o.sees + this.bell() * o.spread * 1.7, 9, 28), dreams = this.r() < o.dreams && !q.w;
        this.known.set(q, m = { q, from: n, sees: Math.round(sees), dreams, knows: this.r() < o.knows, x: new Float32Array(KEEP), y: new Float32Array(KEEP), ex: this.bell() * o.blur, ey: this.bell() * o.blur, last: 0 });
      }
      m.x[n % KEEP] = q.x; m.y[n % KEEP] = q.y; m.last = n;
      if (m.dreams && Math.hypot(q.x - g.x, q.y - g.y) < 22 && this.r() < 0.12) { m.dreams = false; m.from = n - 6; }        // close by it is noticed after all
    }
    if (n % 60 === 0) for (const [q, m] of this.known) if (m.last !== n) this.known.delete(q);
  }

  // imagines the next second or so
  imagine(o) {
    const { g, n, seen } = this;
    seen.length = 0;
    for (const m of this.known.values()) if (m.last === n && !m.dreams && n - m.from >= m.sees && seen.length < MOST) seen.push(m);
    seen.forEach((m, k) => {
      const q = m.q, d = m.sees, back = Math.min(8, n - m.from - d), i = (n - d + KEEP) % KEEP, j = (n - d - back + KEEP) % KEEP, vx = back > 1 ? (m.x[i] - m.x[j]) / back : 0, vy = back > 1 ? (m.y[i] - m.y[j]) / back : 0;
      Object.assign(S, q);                                                  // place() works on a copy
      for (let s = 0; s < o.ahead; s++) {
        const a = (s + 1) * EACH, b = g.b + a / g.beat, c = k * LOOKS + s;
        ON[c] = 1;
        if (q.way === 'window' || q.way === 'still') { X[c] = q.x; Y[c] = q.y; ON[c] = b >= q.go - 0.2 && b < q.go + q.stay ? 1 : 0; }
        else if (q.way === 'ring') { X[c] = q.r0 + q.v * Math.max(0, groove(b) - groove(q.go)); ON[c] = b < q.go - 0.5 ? 0 : 1; }
        else if (m.knows && q.way !== 'chase') { place(S, b); X[c] = S.x + m.ex; Y[c] = S.y + m.ey; }
        else { X[c] = m.x[i] + vx * (a + d) + m.ex; Y[c] = m.y[i] + vy * (a + d) + m.ey; }
      }
    });
  }
  // how bad is it to be at (x, y) at look s?
  price(x, y, s, wide) {
    let c = 0;
    for (let k = 0, i = s; k < this.seen.length; k++, i += LOOKS) {
      if (!ON[i]) continue;
      const q = this.seen[k].q;
      if (q.way === 'ring') {
        const dx = x - q.x, dy = y - q.y, d = Math.sqrt(dx * dx + dy * dy) + 0.01, e = Math.abs(d - X[i]);
        if (e > 9) continue;
        const a = Math.atan2(Math.min(0, dy), dx); let free = -9;
        for (const h of q.holes) { let u = Math.abs(a - h[0]); if (u > Math.PI) u = 2 * Math.PI - u; free = Math.max(free, (h[1] - u) * d); }
        if (free < 4 + wide * 0.5) c += (e < 5 ? 60 : 14) * (free < 2.5 ? 1 : 0.4);
        continue;
      }
      const ex = Math.abs(x - X[i]) - q.hx - CORE; if (ex > wide + 6) continue;
      const ey = Math.abs(y - Y[i]) - q.hy - CORE; if (ey > wide + 6) continue;
      const e = ex > ey ? ex : ey;
      c += e < 0 ? 60 - e * 4 : e < wide ? 26 - 22 * e / wide : 1.2 * (1 - (e - wide) / 6);
    }
    return c;
  }
  // What draws it: a quiet thing; else, when somebody watches, the cross of a window, the middle between two balloons or a stroll; else a place with room.
  // The nearer it gets, the better (haste), or it would always go later.
  goal() {
    const { g, o } = this;
    this.tx = 80; this.ty = 46; this.pull = 0.028; this.haste = 0;
    const go = (x, y, pull, haste = 0.02) => { this.tx = clamp(x, FIELD.x0, FIELD.x1); this.ty = clamp(y, FIELD.y0, FIELD.y1); this.pull = pull; this.haste = haste; };
    if (o.shows) {
      let a = null;
      go(80 + 40 * Math.sin(g.b * 0.7), 46 + 14 * Math.sin(g.b * 0.5), 0.07, 0);           // it strolls rather than waits
      for (const q of g.things) {
        if (q.way === 'window' && g.b > q.go && g.b < q.go + q.stay - 1) go(q.x + q.w / 2 + 5, q.y - q.h / 2 - 5, 0.12, 0.1);
        if (q.kind === 'talk' && g.b > q.go) { if (a && Math.abs(a.y - q.y) < 30) go((a.x + q.x) / 2, (a.y + q.y) / 2, 0.08, 0.05); a = q; }
      }
    }
    for (const q of g.quiet) if (g.b - q.go > 1.2 && q.y < 72) go(q.x, q.y + q.v * Math.min(50, Math.hypot(q.x - g.x, q.y - g.y) / PACE) / g.beat, 0.11 * o.dares);
  }
  think() {
    const { g, o } = this, N = o.ahead;
    this.imagine(o); this.goal();
    const { tx, ty, pull, haste } = this, cost = (x, y, s) => this.price(x, y, s, o.wide) * (1.25 - (s + 1) / N * 0.75) + (haste && Math.hypot(x - tx, y - ty) * haste);
    let best = 1e9, way = 0;
    const end = (x, y, c, i, j) => { c += Math.hypot(x - tx, y - ty) * pull + (i || j ? 0.5 : o.shows ? 1.5 : 0) + (x < 16 || x > 144 ? 1.6 : 0) + (y < 14 ? 1.4 : 0); if (c < best) { best = c; way = i; } };
    for (let i = 0; i < 9; i++) {
      let x = g.x, y = g.y, c = i === this.want ? 0 : 1.1;
      for (let s = 0; s < N && c < best; s++) {
        const w = WAYS[i];
        x = clamp(x + w[0] * PACE * EACH, FIELD.x0, FIELD.x1); y = clamp(y + w[1] * PACE * EACH, FIELD.y0, FIELD.y1);
        c += cost(x, y, s);
        if (s === N - 1) end(x, y, c, i, i);
        if (s + 1 === FIRST[0] || s + 1 === FIRST[1] || s + 1 === FIRST[2]) for (const j of THEN) {
          if (j === i) continue;
          let u = x, v = y, d = c; const z = WAYS[j];
          for (let t = s + 1; t < N && d < best; t++) { u = clamp(u + z[0] * PACE * EACH, FIELD.x0, FIELD.x1); v = clamp(v + z[1] * PACE * EACH, FIELD.y0, FIELD.y1); d += cost(u, v, t); }
          if (d < best) end(u, v, d, i, j);
        }
      }
    }
    this.fear = best;
    if (this.r() < o.slips) { way = 1 + Math.floor(this.r() * 8); this.slipTo = this.n + 7 + Math.floor(this.r() * 5); }
    this.want = way;
  }

  // the keys for the next step
  step() {
    const { g, keys: k, o } = this, n = ++this.n;
    this.watch();
    if (n >= this.next && n >= this.slipTo) { this.think(); this.next = n + Math.max(5, Math.round(o.every * (1 + this.bell() * 0.35))); }
    const w = WAYS[g.over ? 0 : this.want];
    this.thumb('left', w[0] < 0); this.thumb('right', w[0] > 0); this.thumb('up', w[1] < 0); this.thumb('down', w[1] > 0);
    if (k.left && k.right) k[w[0] > 0 ? 'left' : 'right'] = false;
    if (k.up && k.down) k[w[1] > 0 ? 'up' : 'down'] = false;
    // the moon is full: when it gets tight, A
    if (g.moon < 1) this.fullAt = -1; else if (this.fullAt < 0) this.fullAt = n;
    const ready = this.fullAt > 0 && n - this.fullAt > o.sleeps;
    if (!k.a && ready && n - this.aAt > 30 && ((this.fear > 70 && g.things.length > 2) || (g.badge > 1 && this.fear > 40) || (g.things.length >= o.shows && g.name !== 'talk'))) { k.a = true; this.aAt = n; } else if (k.a && n - this.aAt > 6) k.a = false;
    return k;
  }
  // a thumb does not change its mind faster than ten times a second
  thumb(name, on) { if (this.keys[name] !== on && this.n - this.moved[name] >= 6) { this.keys[name] = on; this.moved[name] = this.n; } }
}
