// The course of "Run", written like music. A hundred points are sixteen beats: four bars of four, and at their end a string of lamps
// across the way. Each bar is a figure of one to four presses, and every press that is wanted falls on a beat or between two: the thing
// in the way stands where a jump that begins there is right above it. So the course is made of numbers of the run itself (how fast it
// is, how long a beat lasts, how long a jump) and fits every speed. A seed gives the course; nothing here asks a clock.
//
// Lengths in pixels of the picture (160 x 86), heights upwards from the ground, times in steps of 1/60 s.
import { random } from '../../game/day.js';

export const { abs, ceil, cos, floor, max, min, round, sin, sqrt, PI } = Math;
export const STEP = 1 / 60;
// a year: ten times a hundred points
export const YEAR = ['street', 'park', 'park', 'harbour', 'harbour', 'roofs', 'roofs', 'flight', 'snow', 'snow'];
// Everything grows like a root: quickly at first, then less and less. For the hundred k: pixels in a step, steps in a beat (120 to 150 beats a
// minute), how hard the figures are (0 .. 5)
export const pace = (k) => min(2.75, 1.5 + 0.27 * sqrt(k)), steps = (k) => max(24, round(30 - k * 0.3)), level = (k) => min(5, sqrt(max(0, k - 1)));

// The jump. Its clock is the beat: at every tempo a tap lasts three quarters of one, a press of a tenth of a second a little less than one, and the
// longest a fifth more; so whoever hops in time is in time again after each hop. V: at the start; G: while it rises; F: while it falls; CUT: what
// is left when A is let go; MIN: no jump is shorter.
export const JUMP = { V: 212, G: 600, F: 1300, CUT: 84, MIN: 4, DOWN: 230 };
export const HALF = 5, EDGE = 3.6;             // half the width of the smiley that counts; so much too low, and the toes still catch the edge
const arcs = {};
// the heights of a jump, step by step, for a beat of B steps and A held for `hold` steps
export function arc(B, hold) {
  return arcs[B * 100 + hold] ??= (() => {
    const u = 30 / B, a = [0], J = JUMP;
    for (let h = 0, v = J.V, held = 0, up = true; ;) {
      if (up && held >= J.MIN && a.length > hold) { up = false; v = min(v, J.CUT); }
      held += u; if (v <= 0) up = false;
      v -= (v > 0 ? J.G : J.F) * STEP * u; h += v * STEP * u;
      a.push(h);
      if (h < -40) return a;
    }
  })();
}

// What stands, lies, walks and flies in the way. w: width of the drawing; hit: [from, to, bottom, top] of what counts, always smaller than
// what is seen; top: one can stand on it; by: pixels a step towards the smiley; from: the first hundred of a run in which it comes
export const KINDS = {
  parcel: { w: 14, top: 10, hit: [1, 13, 0, 10] },
  tower: { w: 14, top: 19, hit: [1, 13, 0, 19] },
  cat: { w: 13, hit: [3, 11, 0, 8], from: 1 },
  cats: { w: 25, hit: [3, 22, 0, 8], from: 3 },
  bike: { w: 26, hit: [5, 21, 0, 10], from: 1 },
  comes: { w: 26, hit: [5, 21, 0, 13], by: 0.5, from: 2 },
  log: { w: 30, top: 9, hit: [1, 29, 0, 9] },
  hedgehog: { w: 13, hit: [3, 10, 0, 6], by: 0.12, from: 1 },
  hedgehogs: { w: 27, hit: [3, 23, 0, 6], by: 0.12, from: 3 },
  bush: { w: 18, hit: [4, 14, 0, 12], from: 1 },
  crate: { w: 16, top: 13, hit: [0, 16, 0, 13] },
  bollard: { w: 9, hit: [1, 8, 0, 9], from: 1 },
  bollards: { w: 24, hit: [1, 23, 0, 9], from: 3 },
  chimney: { w: 12, hit: [2, 10, 0, 14], from: 1 },
  chimneys: { w: 22, hit: [2, 20, 0, 14], from: 4 },
  sledge: { w: 20, top: 7, hit: [1, 19, 0, 7] },
  fir: { w: 15, hit: [4, 11, 0, 11], from: 1 },
  firs: { w: 28, hit: [4, 24, 0, 11], from: 3 },
  snowman: { w: 15, hit: [3, 12, 0, 15], from: 1 },
  snowball: { w: 11, hit: [2, 9, 0, 9], by: 0.6, from: 1 },
  high: { w: 17, hit: [3, 14, 28, 33], by: 0.25 },                       // over the head: stay down
  low: { w: 17, hit: [3, 14, 5, 11], by: 0.25, from: 1 },                // before the knees: jump
};
// what the signs of the figures mean in each place
const MEANS = {
  street: { o: ['parcel', 'cat', 'cats'], O: ['tower', 'bike'], c: ['comes'] },
  park: { o: ['log', 'hedgehog', 'hedgehogs', 'cat'], O: ['bush', 'log'], c: ['hedgehog', 'hedgehogs'] },
  harbour: { o: ['crate', 'bollard', 'bollards'], O: ['crate', 'bollards'], c: ['bollard'] },
  roofs: { o: ['cat', 'cats'], O: ['chimney', 'chimneys'], c: ['cat'] },
  snow: { o: ['sledge', 'fir', 'firs'], O: ['snowman', 'firs'], c: ['snowball'] },
};
const GAPS = { harbour: 1, roofs: 1 };                    // here a "_" is a hole; elsewhere it is water on the ground

// The figures: eight signs a bar, one for every half beat.  _ water or a hole   = a wide one   o something low   O something high
// c something that comes towards one   ^ over the head: no jump now   v in the air, low   . nothing
export const FIGURES = [
  ['_.......', 'o.......'],
  ['_...o...', 'o...o...', 'o..._...', 'O.......', '=.......', '..o.....', '^...o...'],
  ['o...O...', 'O...o...', '_..o....', 'o...^...', '=...o...', 'v.......', '_...O...', 'c...o...'],
  ['o.o.....', '_.o.....', 'o..O....', 'O..o....', '^...O...', 'v...o...', '=..._...', 'o..o..o.', 'c..o....'],
  ['o.o.o...', '_.o..o..', 'O..O....', '=..=....', 'o..^..o.', 'v..O....', 'o.o..O..', 'c..c....', 'o.o..^..'],
  ['o.o.o.o.', 'O..O..o.', '=..o.o..', 'o.o.=...', 'v..v..o.', 'o..^.O..', '_.o._.o.', 'c.o..O..'],
];
// how hard each bar of a hundred is: it begins, says it again, goes further, comes home
const WAVE = [0, 0, 1, -1];
// how much room there is for a press that comes too early or too late: the whole width of the window in steps, for each level
const room = (l) => 18 - 2.4 * l;

// how much of a place lies behind one when a run begins there: so that the first picture is a good one
const START = { street: 1400, park: 1580, harbour: 1400, roofs: 1580, flight: 1200, snow: 1460 };
const LIKES = { street: ['loaf', 'ticket', 'cup', 'bell'], park: ['leaf', 'paw', 'bell'], harbour: ['ticket', 'cup', 'leaf'], roofs: ['candle', 'cup', 'candle'], flight: ['candle', 'leaf', 'cup', 'paw', 'bell', 'loaf'], snow: ['cup', 'candle', 'loaf', 'paw'] };

// between which steps a jump is above y: [the first, the first that is below again]
const above = (a, y) => { const i = a.findIndex((h) => h >= y); return [i, i + a.filter((h) => h >= y).length]; };
// so high one has to be above a kind; on what has a top one can come down, if the toes catch it
const need = (K) => (K.top ? K.top - EDGE : K.hit[3]);
// how wide the window for a press is before a kind: the steps at which a jump may begin and all goes well
export function windowOf(kind, hold, v, B) {
  const K = KINDS[kind], [i, z] = above(arc(B, hold), need(K));
  return z - i - (K.top ? 1 : (K.hit[1] - K.hit[0] + 2 * HALF) / (v + (K.by ?? 0)));
}

export class Course {
  // from: where in the year the run begins (0..9); guide: the very first run, with a friend who shows how it is done; skip: 1 for those who
  // know the way: it begins a little quicker; bars: for tests: k -> the four figures of a hundred
  constructor(seed, { from = 0, skip = 0, guide = false, bars = null } = {}) {
    this.seed = seed; this.r = random(seed); this.from = from; this.skip = skip; this.guide = guide; this.bars = bars;
    this.xs = [0];                        // where the smiley is after each step
    this.beats = [0];                     // which beat it is
    this.us = [1];                        // and how fast the clock of the jump goes: 1 at 120 beats a minute
    this.starts = [0];                    // the step at which each hundred begins
    this.k = 0;                           // hundreds that are finished
    this.items = []; this.things = []; this.floors = []; this.arches = []; this.flights = []; this.posts = []; this.cues = [];
    this.level = 0;                       // the height of the ground: roofs
    this.ids = 0; this.liked = 0; this.recent = ''; this.before = '';
    this.pave(0); this.pave(1);
    this.open = { x0: -START[this.place(0)], x1: 1e9, h: 0, place: this.place(0) };
    this.floors.push(this.open);
    this.write();
  }
  place(k) { return YEAR[(this.from + k) % 10]; }
  // the way of the next hundred, step by step; the first beat takes the speed from the one before to the new one
  pave(k) {
    const s = this.skip, B = steps(k + s), v0 = k ? pace(k + s - 1) : 0, v1 = pace(k + s), n = 16 * B, xs = this.xs, m = xs.length - 1;
    for (let i = 1; i <= n; i++) { xs.push(xs[m + i - 1] + v0 + (v1 - v0) * min(1, i / B)); this.beats.push(k * 16 + i / B); this.us.push(30 / B); }
    this.starts.push(m + n);
  }
  // where the smiley is at a time between two steps
  at(n) { const i = floor(n), a = this.xs[i], b = this.xs[i + 1] ?? a; return a + (b - a) * (n - i); }
  // enough for the next steps?
  ahead(n) { while (this.starts[this.k] < n + 260) this.write(); }

  // ---- one hundred -----------------------------------------------------------------------------------------------------------------
  write() {
    const k = this.k++, r = this.r, place = this.place(k), B = steps(k + this.skip), n0 = this.starts[k], x0 = this.xs[n0];
    this.pave(k + 2);
    if (place !== this.open.place) this.ground(x0, 0, place);
    this.arches.push({ x: this.xs[this.starts[k + 1]], n: (k + 1) * 100, k });
    if (place === 'flight') { this.fly(k, B, n0); return; }
    for (let j = 1; j < 4; j++) this.posts.push(this.xs[n0 + j * 4 * B]);                        // a post at the beginning of every bar
    const pick = (a) => a[floor(r() * a.length)], hard = (j) => max(0, level(k + this.skip / 2) + (k + this.skip ? WAVE[j] : 0));
    const figure = (j) => { const h = hard(j), a = FIGURES[min(5, floor(h) + (r() < h % 1 ? 1 : 0))]; let f; do f = pick(a); while (f === this.recent); return (this.recent = f); };
    let bars = this.bars?.(k);
    if (!bars) { const a = figure(0); bars = [k ? a : '........', k && r() < 0.5 ? a : figure(1), figure(2), figure(3)]; }
    // two small things in a hundred, three in the first: one that is easy to get and one that asks for something; in the second year only this one
    this.wants = [];
    const t = k ? r() < 0.5 ? [floor(r() * 2), 2] : [0, 2 + floor(r() * 2)] : [1, 2, 3];
    t.forEach((j, i) => { if (i || k + this.skip < 10) this.wants[j] = k && i ? 'high' : 'easy'; });
    // One line of 32 signs. It begins a beat after the lamps, and what does not fit before the next lamps is left out; and where a bar ends
    // with a jump on its last beat, the next one begins with a rest, so that never more than four follow one another without a breath.
    let line = '';
    for (const f of bars) line += (line.at(-2) > '.' ? '.' : f[0]) + f.slice(1);
    if (k) line = line.slice(0, 28) + '....';
    [...line].forEach((c, e) => {
      const j = e >> 3, n = n0 + (e / 2 + (k ? 1 : 0)) * B;
      if (!(e & 7)) this.want = this.wants[j];
      if (c === '.') return;
      if (!k) this.cues.push(this.at(n));
      this.put(c, n, B, place, hard(j), k, line, e);
    });
  }

  // one sign: c begins at step p
  put(c, p, B, place, l, k, f, e) {
    const r = this.r, kk = k + this.skip, v = pace(kk), base = this.level, x = (n) => this.at(n);
    // half beats until the next one; where one jump follows hard upon another, both get more room
    const next = f.slice(e + 1).search(/[^.]/), rest = next < 0 ? 9 : next + 1, long = (q) => (q === '=' || q === 'O' ? 4 : 3);
    let was = e - 1; while (was >= 0 && f[was] === '.') was--;
    const space = room(l) + (rest < long(c) || (was >= 0 && e - was < long(f[was])) ? 3 : 0);
    // the press for which the place is measured; in a quick row a tap is enough for everything
    const hold = c === '=' ? 12 : c === 'O' || c === 'v' ? 9 : rest < 3 ? 4 : 6;
    if (c === '_' || c === '=') {
      // T: the step at which it is down again on the other side
      const up = place === 'roofs' ? this.nextLevel(r) - base : 0, down = (hold) => above(arc(B, hold), up)[1], T = down(hold), w = max(12, round(v * (T - space)) + 2), m = x(p + T / 2 + 0.5);
      // where a tap is not enough one sees it where the water begins (view.js): a paper boat, washing between two roofs
      const wide = w > v * (down(4) - 6);
      if (GAPS[place]) { this.open.wide = wide; this.ground(m + w / 2 + 2, base + up, place, m - w / 2 - 2); this.level = base + up; } else this.item('puddle', m - w / 2, p + T / 2, { w, wide });
      if (this.want) { const high = this.want === 'high'; this.thing(m, base + (high && rest > 2 ? 51 : 37), place); this.want = null; }
      return;
    }
    if (c === '^') { this.fits('high', p, base); if (this.want && rest > 7 - (e & 7)) { this.thing(x(p), base + 11, place); this.want = null; } return; }
    // of what may stand here one that leaves enough room, and not much more; if none does, the easiest. In the first hundred only what one can
    // stand on, or water; and nothing wide right after something with a top, because who is early comes down on it and is late for the next
    const wide = (q) => windowOf(q, hold, v, B), all = (c === 'v' ? ['low'] : MEANS[place][c]).filter((q) => (KINDS[q].from ?? 0) <= kk && (k || KINDS[q].top) && !(e - was < 3 && KINDS[this.before]?.top && KINDS[q].w > 22)).sort((q, o) => wide(q) - wide(o));
    if (!all.length) { this.put('_', p, B, place, l, k, f, e); return; }
    const good = all.filter((q) => wide(q) >= space - 1.5).slice(0, 3), i = floor(r() * good.length), kind = this.before = (good[i] === this.before ? good[(i + 1) % good.length] : good[i]) ?? all.at(-1);
    // it stands under the middle of the time in which a jump on the beat is above it
    const h = KINDS[kind].hit, [a, z] = above(arc(B, hold), h[3]), mid = p + (a + z - 1) / 2;
    this.fits(kind, mid, base);
    // something to take: right over it, or so high that only a long press gets there
    if (this.want) { const high = this.want === 'high' && rest > 2; this.thing(x(mid), base + (high ? 51 : max(37, h[3] + 24)), place); this.want = null; }
  }
  // puts a kind where the smiley is at step n
  fits(kind, n, base) { this.item(kind, this.at(n) - KINDS[kind].w / 2, n, { base }); }
  item(kind, x, n, o = {}) { const K = KINDS[kind]; this.items.push({ kind, x, n, w: K?.w ?? 0, base: 0, by: K?.by ?? 0, hit: K?.hit ?? null, top: K?.top ?? 0, id: this.ids++, ...o }); }
  thing(x, h, place) { const a = LIKES[place]; this.things.push({ x, h, kind: a[this.liked++ % a.length], taken: false, id: this.ids++ }); }
  nextLevel(r) { const a = [0, 7, -6].filter((q) => q !== this.level); return a[floor(r() * a.length)]; }
  // the ground goes on from x in another height or another place; to: where the one before ends
  ground(x, h, place, to = x) { this.open.x1 = to; this.open = { x0: x, x1: 1e9, h, place }; this.floors.push(this.open); this.level = h; }

  // ---- the flight: from the last roof to the snow on a paper plane; nothing can happen there -------------------------------------------
  fly(k, B, n0) {
    const a = this.at(n0 + 1.5 * B), b = this.at(n0 + 14.5 * B);
    this.ground(b, 0, 'snow', a);
    this.flights.push({ x0: a, x1: b, n0: n0 + 1.5 * B, n1: n0 + 14.5 * B, k });
    for (let i = 0; i < 6; i++) { const t = 4 + i * 1.75; this.thing(this.at(n0 + t * B), 30 + 17 * sin(i * 1.05 + this.r() * 0.6), 'flight'); }
  }

  left(q, n) { return q.x + (q.n - n) * q.by; }
}
