// Can a course of "Run" be passed, and with how much room? Every moment on the ground is a place; from each, every length of a jump is tried
// with the physics of the game itself (move). Then it is asked from the end backwards: is there always a moment ahead at which a press may
// come anywhere within W steps, and be a step or two too long or too short, and one comes down where the same is true again? A press up to
// EARLY steps before the landing counts at the landing, as in the game.
//   node src/js/os/test/run-proof.mjs [courses] [hundreds]     the window for every hundred of many courses
import { move, body } from '../games/run/run.js';
import { Course, steps } from '../games/run/course.js';

export const HOLDS = [4, 5, 6, 7, 8, 10, 12, 14];
const EARLY = 8;

export class Proof {
  // from step a (on the ground, at height h) to step z
  constructor(c, a, z, h = 0) {
    this.c = c; this.z = z; this.all = new Map(); this.todo = [];
    c.ahead(z + 80);
    this.b = body();
    this.start = this.place(a, h);
    while (this.todo.length) {
      const p = this.todo.pop();
      if (p.n >= z) continue;
      p.run = this.go(p, 0);
      p.jumps = HOLDS.map((k) => { const q = this.go(p, k); if (q) q.land = true; return q; });
    }
    this.list = [...this.all.values()].sort((p, q) => q.n - p.n);
  }
  place(n, h) { const k = n * 512 + Math.round((h + 24) * 8); let p = this.all.get(k); if (!p) { p = { n, h, run: null, jumps: null, land: false }; this.all.set(k, p); this.todo.push(p); } return p; }
  // goes on until the feet are on something again; hold 0: no press
  go(p, hold) {
    const { c, b, z } = this;
    Object.assign(b, body(), { h: p.h, was: false });
    while (c.items[b.i0] && c.items[b.i0].n < p.n - 40) b.i0++;
    while (c.floors[b.f0].x1 < c.xs[p.n] - 20) b.f0++;
    for (let i = 0; i < 160; i++) {
      const n = p.n + 1 + i, f = c.flights.find((q) => n >= q.n0 && n < q.n1);
      if (f) return this.place(Math.ceil(f.n1) + 14, 0);                                   // the paper plane carries it
      if (move(c, b, n, i < hold)) return null;
      if (b.ground && (hold === 0 || i > 1)) return this.place(n, b.h);
      if (n >= z) return this.place(n, 0);
    }
    return null;
  }
  passable(W, spread = 1) {
    const good = new Map(), { z } = this;
    for (const p of this.list) {
      if (p.n >= z) { good.set(p, true); continue; }
      let ok = !!p.run && good.get(p.run) === true;
      for (let k = spread; !ok && k < HOLDS.length - spread; k++) {
        let q = p, left = W, all = true;
        const fine = (o) => { for (let d = -spread; d <= spread; d++) { const l = o.jumps[k + d]; if (!l || !good.get(l)) return false; } return true; };
        if (p.land && fine(p)) left -= EARLY;
        while (all && left > 0) { if (!q) all = false; else if (q.n >= z) break; else if (!fine(q)) all = false; else { q = q.run; left--; } }
        ok = all;
      }
      good.set(p, ok);
    }
    this.last = good;
    return good.get(this.start);
  }
  // the widest window that is there again and again; 0: cannot be passed at all
  widest(most = 16) { if (!this.passable(1, 0)) return 0; let W = 1; while (W < most && this.passable(W + 1)) W++; return W; }
}
// the window of one hundred, on to the second beat of the next, so that nothing falls between two pieces
export function hundred(c, k, most) {
  while (c.k <= k + 1) c.write();
  const a = c.starts[k] + 1, x = c.xs[a], f = c.floors.findLast((q) => q.x0 <= x);
  return new Proof(c, a, c.starts[k + 1] + steps(k + 1 + c.skip) - 2, f.h).widest(most);
}

if (process.argv[1]?.endsWith('run-proof.mjs')) {
  const N = +(process.argv[2] || 24), H = +(process.argv[3] || 24), wide = Array.from({ length: H }, () => []); let bad = 0;
  for (let s = 1; s <= N; s++) {
    const from = [0, 1, 3, 5, 8][s % 5], c = new Course(s * 104729, { from, skip: s % 3 });
    for (let k = 0; k < H; k++) {
      c.ahead(1); while (c.k <= k + 1) c.write();
      if (c.place(k) === 'flight') continue;
      const W = hundred(c, k); wide[k].push(W);
      if (W < 6) { bad += !W; console.log(W ? 'narrow ' + W : 'IMPOSSIBLE', 'seed', s * 104729, 'from', from, 'hundred', k, c.place(k), c.items.filter((q) => q.n > c.starts[k] && q.n < c.starts[k + 1]).map((q) => q.kind + '@' + c.beats[Math.round(q.n)].toFixed(1)).join(' ')); }
    }
  }
  console.log(N, 'courses of', H, 'hundreds,', bad, 'that cannot be passed; steps within which a press may come (least, one in ten, half):');
  console.log(wide.map((a, k) => { a.sort((x, y) => x - y); return `${k}: ${a[0]} ${a[Math.floor(a.length / 10)]} ${a[a.length >> 1]}`; }).join('   '));
}
