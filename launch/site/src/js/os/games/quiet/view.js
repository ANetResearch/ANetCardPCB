// The picture of "Quiet": 160 x 86 pixels, each of them four of the display. Behind: sky, town and roof (scene.js); before it what comes, the
// face, and as few signs as possible: the moon that fills, the number at the upper right, and the red badge that everybody knows.
import { Pen, mix } from '../../game/pen.js';
import { number, THINGS } from '../../game/things.js';
import { random } from '../../game/day.js';
import { VW, VH, groove } from './rules.js';
import { Scene, moon, GY } from './scene.js';
import { S, PLAIN, stamp, put, little, badge, figures, large, dots, whole } from './art.js';

const W = PLAIN[1], B = PLAIN[2], HONEY = 0xffe2b0, WARM = PLAIN.slice(); WARM[1] = 0xfff1d8; WARM[2] = 0xb87a45;      // WARM: paper that wants nothing any more
const TAU = 2 * Math.PI, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (k) => k * k * (3 - 2 * k);
// quiet things: the drawings of "Small things" in the light of honey
const QUIET = { W, k: PLAIN[5], b: 0xe2a862, r: 0xecb36a, f: PLAIN[6] }, LEAF = { W, b: 0xb87a45, r: 0xe9b066 };
const ASKS = '.###.#...#....#..##...#.........#..';                    // a small window: are you sure?
const STAR = whole(['.....WW', '....Wrr', '....Wrr', '.WWWWrr', 'Wrrrrrr', 'Wrrrrrr', '.Wrrrrr', '..Wrrrr', '..Wrrrr', '.Wrrrrr', '.WrrrbW', '.WrbWW.', '..WW...']);
const MOON = [13, 12, 6.4];
// The night draws what has been collected last: two letters for each star, x and y from the middle of the sky (N is 0), a gap where the pencil is lifted.
const SIGNS = { cup: '[SgTjI^EY[<[7E^E  D<  P:', leaf: 'i;R=@KBYTYbKi;8a', cat: '7:AE[Ee:fSN_6S7:  DO  XO', star: 'AB  [B  2P:ZF`V`bZjP' };
// The end, seconds after the last hit: from FALLS on they come down, one in each tenth; the cat is there, STRIKES, and LIES down
export const FALLS = 0.3, STRIKES = 2.45, LIES = 3;
const HEAP = [['bell', 61, 70, 0], ['letter', 60, 78, 2], ['letter', 91, 78, 0], ['letter', 70, 83, 1], ['letter', 84, 83, 2]], COUNTS = [3, 8, 17, 46, 99];

// from behind to before: rings; what looks out from behind the large letter; windows, telephone and large letter; (what is quiet;) all that moves
const layer = (q, b) => (q.way === 'ring' ? 0 : q.by && q.way === 'go' && b < q.go ? 1 : q.way === 'window' || q.way === 'still' ? 2 : 3);

export class View {
  constructor(game) {
    this.w = game;
    this.pen = new Pen(VW, VH);
    this.day = new Scene(VW, VH); this.dark = new Scene(VW, VH);
    this.r = random(game.seed ^ 0x3c6ef35f);
    this.t = 0; this.side = 0; this.light = 0;
    this.bits = [];                                                 // sparks, dust, steam: { x, y, vx, vy, g, t, life, c, s }
    this.ghosts = [];                                               // what has been put to sleep
    this.circles = [];                                              // rings of calm
    this.sips = [];                                                 // small lights on their way to the moon: it is they that fill it
    this.cat = null;                                                // the cat on the roof, when it goes by
    this.iris = 0;                                                  // the night that comes before its time: how far it has spread
    this.shake = 0; this.pop = 9; this.joy = 9; this.phew = 9; this.wince = 9; this.blink = 2; this.tail = 0; this.vx = this.vy = 0;
    this.moon = game.moon; this.waits = 0; this.asleep = 0; this.beam = 9;
    this.num = new Pen(44, 12); this.shown = -1;
    this.no = 9; this.ends = -1; this.catT = 9; this.wind = 9; this.woken = false; this.paw = 0; this.form = this.formT = 0;
    this.has = 'star'; this.from = []; this.night = 9;               // what was collected last, where its stars come from, and since when they are there
    this.faded = PLAIN.slice(); this.rim = PLAIN.slice(); this.pale = PLAIN.slice(); this.pale[3] = W;                 // pale: the mouse with its key up
    this.lamps = [0, 0, 0, 0, 0, 0]; this.flash = 0; this.runs = 9;
  }
  spark(x, y, vx, vy, life, c = 'w', g = 0, s = 1) { if (this.bits.length < 90) this.bits.push({ x, y, vx, vy, g, t: 0, life, c, s }); }
  // n sparks from (x, y) into all directions, or from the direction a on, one each d
  rays(n, x, y, r, v, life, c, a = 0.3, d = TAU / n) { for (let i = 0; i < n; i++, a += d) { const k = Math.cos(a), z = Math.sin(a); this.spark(x + k * r, y + z * r, k * v, z * v, life, c); } }
  // what is over and still to be seen: a copy of the thing, with a time of its own
  leaves(q, how, vx, vy, o) { this.ghosts.push({ ...q, how, vx, vy, t: 0, wait: 0, life: 1, ...o }); }

  update(dt, events) {
    const w = this.w, r = this.r;
    this.t += dt;
    for (const e of events) this.happens(e);
    for (const b of this.bits) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    keep(this.bits);
    for (const c of this.circles) c.t += dt;
    keep(this.circles);
    for (const g of this.ghosts) this.sleeps(g, dt);
    keep(this.ghosts);
    for (const q of this.sips) if ((q.t += dt) >= q.life) this.beam = 0;
    keep(this.sips);
    if (this.cat) this.strolls(this.cat, dt);
    this.no += dt; this.beam += dt; this.pop += dt; this.joy += dt; this.phew += dt; this.wince += dt; this.catT += dt; this.wind += dt; this.runs += dt; this.night += dt;
    this.shake = Math.max(0, this.shake - dt); this.paw = Math.max(0, this.paw - dt);
    if ((this.blink -= dt) < -0.12) this.blink = 1.6 + r() * 3;
    // the shape of the face follows its way
    this.vx += (w.vx - this.vx) * 0.35; this.vy += (w.vy - this.vy) * 0.35; if (Math.abs(this.vx) + Math.abs(this.vy) > 0.3) this.woken = true;
    this.tail += (clamp(-this.vx * 2.2, -2, 2) - this.tail) * 0.25;
    // 0 at rest, 1 wide, 2 high; it takes five steps to change its mind
    const v = Math.abs(this.vx), u = Math.abs(this.vy), k = this.form ? 0.55 : 0.85, form = v > k && v > u * 1.3 ? 1 : u > k && u > v * 1.3 ? 2 : 0;
    if (form === this.form) this.formT = 0; else if (++this.formT > 4) { this.form = form; this.formT = 0; }
    // the light goes on, never back: after the night comes the morning
    if (this.light > 1 || w.light < this.light - 0.5) { this.light += dt * 0.28; if (this.light >= 2) this.light -= 2; } else this.light += clamp(w.light - this.light, -dt * 0.1, dt * 0.12);
    this.moon += clamp(w.moon - this.moon, -dt * 3, dt * 0.7);
    this.waits = w.moon >= 1 && this.moon > 0.99 ? this.waits + dt : 0;
    const night = w.b < w.hushB + 4 && w.hushB >= 0;
    this.iris = night ? Math.min(1, this.iris + dt * 2.4) : Math.max(0, this.iris - dt * 1.5);
    this.asleep += ((w.night ? 0.55 : 0) - this.asleep) * dt * 0.4;
    this.side += ((80 - w.x) * 0.05 - this.side) * 0.06;
    if (this.ends >= 0) this.ends += dt;
    this.lights(dt);
  }

  happens(e) {
    const w = this.w, r = this.r;
    if (e.type === 'near') {
      this.phew = this.pop = 0; this.rays(3, w.x, w.y, 8, 46, 0.16, 'w', Math.atan2(e.q.y - w.y, e.q.x - w.x) - 0.5, 0.5); this.sip(w.x, w.y, 1);
    } else if (e.type === 'take') {
      this.has = e.q.kind; this.joy = 0; this.pop = 0; this.sip(e.q.x, e.q.y, 5); this.circles.push({ x: w.x, y: w.y, t: 0, life: 0.7, v: 260 });
      if (e.healed) this.leaves({ kind: 'dot', n: w.badge + 1, x: w.x + 7, y: w.y - 6 }, 'struck', 34, -90);                    // the red number falls off
      if (e.q.kind === 'cat') this.catT = 0; else if (e.q.kind === 'leaf') { this.wind = 0; this.gust = e.q.x < 80 ? 1 : -1; }
    }
    else if (e.type === 'clear') { this.toSleep(e.things, e.how); this.from = e.things.length ? e.things : [w]; }
    else if (e.type === 'hush') this.runs = this.joy = this.night = 0;
    else if (e.type === 'full') { this.flash = 1; this.rays(8, MOON[0], MOON[1], 9, 16, 0.4, 'h'); }
    else if (e.type === 'hit') { this.shake = 0.18; this.wince = 0; this.flash = 0.6; }
    else if (e.type === 'shake') { this.burst(e.q); for (const q of e.near) this.burst(q); }
    else if (e.type === 'closed') { this.pop = 0; this.fold(e.q, 1); } else if (e.type === 'shut') this.fold(e.q, 0);
    else if (e.type === 'friends') { this.pop = 0; const x = (e.q.x + e.o.x) / 2, y = (e.q.y + e.o.y) / 2; this.leaves({ x, y }, 'friends', 0, 0, { life: 4 }); this.circles.push({ x, y, t: 0, life: 0.35, v: 60 }); }
    else if (e.type === 'paw') { this.catT = 5; this.pawX = e.q.x < w.x ? -1 : 1; this.paw = 0.16; this.leaves(e.q, 'struck', this.pawX * 90, -60); if (!w.cat && !this.cat) this.cat = { x: w.x, y: w.y - 6, v: w.x < 80 ? -1 : 1, vy: -60, t: 0, sits: 9 }; }
    else if (e.type === 'land') { for (let i = 0; i < 4; i++) this.spark(e.q.x + (i - 1.5) * 4, GY - 1, (i - 1.5) * 16, -6 - r() * 8, 0.25, 'd', 30, i % 2 + 1); }
    else if (e.type === 'words' || e.type === 'split') this.rays(6, e.q.x, e.q.y, 6, 40, 0.16);
    else if (e.type === 'come') this.woken = true;
    else if (e.type === 'notyet') this.no = 0;
    else if (e.type === 'wave') { if (!this.cat && !w.cat && w.wave % 3 === 1 && w.day + w.wave > 1) this.cat = { x: w.wave % 2 ? -14 : VW + 14, y: GY, v: w.wave % 2 ? 1 : -1, vy: 0, t: 0, sits: 0 }; }
    else if (e.type === 'over') { this.ends = 0; this.fromY = w.y; this.fromX = w.x; this.burst(e.q); this.toSleep(w.things, 'fall'); w.things.length = w.quiet.length = 0; this.cat = null; }
  }
  // n small lights leave (x, y) for the moon
  sip(x, y, n) { for (let i = 0; i < n; i++) this.sips.push({ x, y, t: -i * 0.06, life: 0.5, s: (this.r() - 0.5) * 30 }); }
  // the cat goes along the roof, sits down for a moment, looks up, goes on
  strolls(c, dt) {
    c.t += dt;
    if (c.y < GY || c.vy < 0) { c.vy += 420 * dt; c.y = Math.min(GY, c.y + c.vy * dt); if (c.y === GY) c.vy = 0; c.x += c.v * 26 * dt; return; }
    if (!c.sits && Math.abs(c.x - 62) < 1) { c.sits = 1; c.t = 0; }
    if (c.sits === 1 && c.t < 3.2) return;
    if (c.sits === 1) c.sits = 2;
    c.x += c.v * 17 * dt;
    if (c.x < -16 || c.x > VW + 16) this.cat = null;
  }
  burst(q) { this.leaves(q, 'struck', (q.x - this.w.x) * 5, -70); }
  fold(q, byHand) { this.leaves(q, byHand ? 'closed' : 'shut', 0, 0, { life: 0.22 }); if (byHand) this.rays(6, q.x + q.w / 2, q.y - q.h / 2, 0, 40, 0.22); }
  toSleep(things, how) {
    for (const q of things) {
      const d = Math.hypot(q.x - this.w.x, q.y - this.w.y);
      this.leaves(q, how, 0, 0, { wait: how === 'fall' ? 0 : d / (how === 'hush' ? 330 : 240), life: how === 'leaf' ? 1.4 : 1.1, s: this.r() * 6.28 });
    }
  }
  sleeps(g, dt) {
    g.t += dt;
    const t = g.t - g.wait; if (t < 0) return;
    if (g.how === 'leaf') { g.vx += this.gust * 420 * dt; g.vy += Math.sin(t * 9 + g.s) * 160 * dt; } else if (g.how === 'struck' || g.how === 'fall') g.vy += 320 * dt; else if (g.how === 'friends') g.vy = t > 1.2 ? g.vy - 26 * dt : 0; else g.vy += (14 - g.vy) * dt * 3;
    g.x += g.vx * dt; g.y += g.vy * dt;
  }

  // ---- the lights under the display: they fill with the moon ----------------------------------------------------------------------
  lights(dt) {
    const v = this.lamps, full = this.moon > 0.99;
    this.flash = Math.max(0, this.flash - dt * 2.2);
    for (let i = 0; i < 5; i++) {
      let x = 0.45 * clamp(this.moon * 5 - i);
      if (full) x = 0.5 + 0.35 * Math.max(0, Math.cos(TAU * this.w.b));
      if (this.runs < 1.4) x = Math.max(x, 1 - Math.abs(this.runs * 9 - Math.abs(i - 2) * 1.6) * 0.5);
      if (this.phew < 0.25) x = Math.max(x, i === 2 ? 0.8 - this.phew * 3 : 0);
      if (this.ends >= 0) x *= clamp(1 - this.ends);                                       // and in the end they go out
      v[i] = clamp(x + (this.wince < 0.4 ? 0.8 - this.wince * 2 : 0));
    }
    v[5] = clamp(this.flash);
  }

  // ---- the picture -------------------------------------------------------------------------------------------------------------------
  draw() {
    const p = this.pen, w = this.w, side = Math.round(this.side);
    this.day.draw(this.light, this.t, side, Math.round(this.asleep * 20) / 20);
    p.data.set(this.day.pen.data);
    let L = this.day.L;
    if (this.iris > 0) L = this.spread(p, side);
    this.L = L;
    for (let i = 1; i < 11; i++) { this.faded[i] = mix(PLAIN[i], L.mid, 0.55); this.rim[i] = mix(L.mid, 0xffffff, 0.65); }
    // the moon
    const [mx, my, mr] = MOON, full = this.waits > 0, puls = full ? Math.max(0, Math.cos(TAU * w.b)) : 0;
    moon(p, mx + (this.no < 0.24 ? ((this.no * 34) | 0) % 2 * 2 - 1 : 0), my, mr + (this.beam < 0.1 ? 0.5 : 0), this.moon, mix(L.back, L.top, 0.25), full ? 0xfff6e2 : mix(L.shine, 0xffffff, 0.55), full ? mix(L.top, HONEY, 0.28 + 0.3 * puls) : mix(L.back, L.top, 0.55));
    // the beat runs along the edge of the roof as lamps, four to a bar; when it is quiet they are out
    if (w.b > w.still && !w.night && !w.over) for (let i = 0; i < 12; i++) if ((i & 3) === (w.b & 3)) p.rect(5 + i * 13, GY + 2, 2, 2, w.b % 1 < 0.5 ? HONEY : mix(L.ground, HONEY, 0.4));
    this.count(p);                                                  // the number and the sign for A stand behind all that comes: they never hide anything
    if (this.waits > 0.5 && this.ends < 0) this.key(p, mx, my + 16);
    if (this.cat) this.walks(p, this.cat);
    for (let i = 0; i < this.circles.length; i++) this.circle(p, this.circles[i]);
    for (let k = 0; k < 4; k++) {
      if (k === 3) for (let i = 0; i < w.quiet.length; i++) this.quietly(p, L, w.quiet[i]);
      for (let i = 0; i < w.things.length; i++) if (layer(w.things[i], w.b) === k) this.thing(p, w.things[i], PLAIN);
    }
    for (let i = 0; i < this.ghosts.length; i++) this.ghost(p, this.ghosts[i]);
    this.stars(p);
    if (this.wind < 0.9) this.blow(p, L);
    if (this.ends >= 0) this.heap(p); else this.face(p, L);
    for (const b of this.bits) p.rect(Math.round(b.x), Math.round(b.y), b.s, b.s, b.c === 'w' ? (b.t > b.life * 0.6 ? mix(L.mid, 0xffffff, 0.6) : 0xffffff) : b.c === 'h' ? HONEY : mix(L.shine, L.back, 0.4 * b.t / b.life));
    for (let i = 0; i < this.sips.length; i++) { const q = this.sips[i]; if (q.t <= 0) continue; const k = q.t / q.life, e = k * k * (3 - 2 * k), z = Math.sin(k * Math.PI); p.rect(Math.round(q.x + (mx - q.x) * e + z * q.s * 0.4), Math.round(q.y + (my - q.y) * e - z * 9), 2, 2, k > 0.85 ? 0xffffff : HONEY); }
    if (this.shake > 0) this.jolt(p);
    return p;
  }
  // the night spreads from the face as a circle, and goes back into it
  spread(p, side) {
    const N = this.dark, k = soft(this.iris), R = k * 176;
    N.draw(1, this.t, side, 0.75);
    if (this.iris >= 1) { p.data.set(N.pen.data); return N.L; }
    const x = Math.round(this.w.x), y = Math.round(this.w.y), d = p.data, n = N.pen.data;
    for (let j = 0; j < VH; j++) {
      const q = R * R - (j - y) * (j - y); if (q <= 0) continue;
      const h = Math.floor(Math.sqrt(q)), a = Math.max(0, x - h), b = Math.min(VW, x + h + 1);
      for (let i = j * VW + a, e = j * VW + b; i < e; i++) d[i] = n[i];
      if (x - h >= 0) p.dot(x - h, j, HONEY); if (x + h < VW) p.dot(x + h, j, HONEY);
    }
    return k > 0.4 ? N.L : this.day.L;
  }
  // What was in the air has become stars. They wander to their places, a thread runs from one to the next, and there it is, what was collected last.
  stars(p) {
    const s = SIGNS[this.has], R = soft(this.iris) * 176, t = this.night, w = this.w, c = mix(this.L.mid, HONEY, 0.75), dot = (x, y, a, b, k) => { if (Math.hypot(x - w.x, y - w.y) < R) p.rect(Math.round(x) - a, Math.round(y) - b, 2 * a + 1, 2 * b + 1, k); };
    if (t < 0.25 || !R) return;
    for (let i = 0, k = 0, on = 0, u = 0, v = 0; i < s.length; i += 2) {
      if (s[i] === ' ') { on = 0; continue; }
      const f = soft(clamp((t - 0.25) / 0.6)), a = this.from[k++ * 5 % this.from.length], x = a.x + (s.charCodeAt(i) + 2 - a.x) * f, y = a.y + (s.charCodeAt(i + 1) - 42 - a.y) * f;
      if (on) { const d = Math.hypot(x - u, y - v), n = d * clamp((t - 0.8 - i * 0.03) * 9); for (let j = 4; j < n - 3; j += 2) dot(u + (x - u) * j / d, v + (y - v) * j / d, 0, 0, c); }
      dot(x, y, 2, 0, c); dot(x, y, 0, 2, c); dot(x, y, 1, 1, 0xffffff);
      on = 1; u = x; v = y;
    }
  }
  circle(p, c) { const R = c.t * c.v, n = Math.ceil(R * 2.4); for (let i = 0; i < n; i++) { const a = i * TAU / n; if ((i & 3) < 3) p.dot(Math.round(c.x + Math.cos(a) * R), Math.round(c.y + Math.sin(a) * R), c.t < c.life * 0.6 || i & 1 ? HONEY : W); } }

  quietly(p, L, q) {
    const x = Math.round(q.x), y = Math.round(q.y), g = 10.4 + (Math.sin(this.t * 2.4) > 0.3 ? 1 : 0);
    p.disc(x, y, g + 2, mix(L.mid, HONEY, 0.24)); p.disc(x, y, g, mix(L.mid, HONEY, 0.5));
    if (q.kind === 'cup') { p.art(THINGS.cup, x - 7, y - 4, QUIET); for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) p.dot(x - 4 + i * 4 + Math.round(Math.sin(this.t * 4 + k * 0.9 + i) * 0.9), y - 6 - k, mix(L.mid, 0xffffff, 0.8 - k * 0.18)); }
    else if (q.kind === 'leaf') p.art(THINGS.leaf, x - 6, y - 6, LEAF, Math.sin(this.t * 1.6) > 0);
    else if (q.kind === 'star') { for (let i = 1; i < 7; i++) if ((i + (this.t * 12 | 0)) % 3) p.dot(x + Math.round(Math.sin(this.t * 2 + i * 0.7)), y - 9 - i * 2, mix(L.mid, HONEY, 0.95 - i * 0.12)); p.art(STAR, x - 6, y - 6, LEAF); }
    else { this.umbrella(p, x, y - 8); stamp(p, S.sit, x - 5, y - 4, PLAIN); }
  }
  umbrella(p, x, y) { const c = 0xe9b066; p.rect(x, y - 1, 1, 6, W); for (let j = 0; j < 6; j++) { const q = [2, 5, 7, 8, 9, 9][j]; p.rect(x - q - 1, y - 7 + j, 2 * q + 3, 1, W); p.rect(x - q, y - 7 + j, 2 * q + 1, 1, j < 5 ? c : 0xb87a45); } p.rect(x, y - 9, 1, 2, W); }

  // what comes. q: from the rules, or one of the sleepers
  thing(p, q, I, a = 1, still = false) {
    const x = q.x, y = q.y, b = this.w.b, m = still ? 1 : 1 + Math.round(Math.sin(TAU * (b * 0.5 + (q.f || 0))) * 0.8);
    switch (q.kind) {
      case 'letter': put(p, S.letter[m], x, y, I, false, a); if (q.aim && !still) this.dot(p, x + 5, y - 4, I); break;
      case 'bell': put(p, S.bell[m], x, y, I, false, a); break;
      case 'day': { const s = S.day[m]; put(p, s, x, y, I, false, a); if (a > 0.7) figures(p, (q.n - 1) % 31 + 1, Math.round(x), Math.round(y) - 2, I[2]); break; }
      case 'late': put(p, S.letter[1], x, y, I, false, a); break;
      case 'dot': if (q.tray && a > 0.6) this.tray(p, q, I); badge(p, Math.max(1, (q.n || 1) % 100), Math.round(x), Math.round(y), q.n > 9 ? 4.4 : 3.4, I); break;
      case 'big': case 'mid': this.number(p, q, I, still); break;
      case 'clock': { const s = ((this.t * 26) | 0) % 2; stamp(p, S.clock, x - 7 + (still ? 0 : s), Math.round(y) - 7, I); if (!still) for (const d of [-1, 1]) p.line(x + d * 9, y - 7 - s, x + d * 11, y - 9 - s, I[2]); break; }
      case 'word': put(p, S.word, x, y, I, false, a); break;
      case 'talk': this.talk(p, q, I, a, still); break;
      case 'phone': this.phone(p, q, I, still); break;
      case 'box': this.box(p, q, I, still); break;
      case 'window': this.window(p, q, I); break;
      case 'ring': this.ring(p, x, y, q.r, q.holes, I[1], I[2]); break;
      default:
    }
  }
  // the belt under the numbers: as long as the four that stand on it, its marks run
  tray(p, q, I) {
    const n = 54, x0 = Math.round(q.x) - 19, y = Math.round(q.y) + 5, o = ((Math.round(q.x) % 4) + 4) % 4;
    for (let i = 0; i < n; i++) { const x = x0 + i; if (x < 0 || x >= VW) continue; p.dot(x, y, I[2]); if (i && i < n - 1) p.dot(x, y + 1, I[(x - o) & 2 ? 1 : 2]); }
  }
  dot(p, x, y, I) { x = Math.round(x); y = Math.round(y); p.rect(x - 1, y - 2, 3, 5, I[1]); p.rect(x - 2, y - 1, 5, 3, I[1]); p.rect(x - 1, y - 1, 3, 3, I[3]); }
  number(p, q, I, still) {
    const r = q.kind === 'big' ? 8.4 : 5.4, u = q.f ?? 0.5, x = Math.round(q.x), w = Math.round(6 + 10 * (1 - 4 * u * (1 - u)));
    if (!still) p.rect(x - (w >> 1), GY + 1, w, 1, mix(this.L.ground, 0, 0.4));                 // its shadow on the roof: wide when it is near
    badge(p, q.n, x, Math.round(q.y), r, I);
  }
  talk(p, q, I, a, still) {
    const w = this.w, b = w.b, end = q.go + q.stay, puffs = !still && b > end, x = Math.round(q.x) + (puffs ? ((b * 16) | 0) % 2 * 2 - 1 : 0), y = Math.round(q.y);
    const flip = this.w.x < q.x;
    put(p, S.talk, x, y, I, flip, a);
    if (a < 0.7) return;
    if (q.met) { this.smiles(p, x, y, I[2]); return; }                    // it has seen another one
    // three points that hop one after the other: somebody is writing
    for (let k = 0; k < 3; k++) { const h = still ? 0 : Math.max(0, Math.sin(TAU * (b - k * 0.18))) > 0.6 ? 1 : 0; p.rect(x - 5 + k * 4, y - 2 - h, 2, 2, puffs ? I[3] : I[2]); }
  }
  phone(p, q, I, still) {
    const b = this.w.b - q.go, x = Math.round(q.x), up = b < 0 ? Math.round(18 * (1 - soft(clamp((this.w.b - q.at) / (q.go - q.at))))) : 0, rings = !still && b >= -0.02 && (b % 4) < 1.9, k = b % 1;
    const hop = rings ? (k < 0.12 ? 3 : k < 0.3 ? 2 : k < 0.42 ? 1 : 0) : 0, sway = rings && k < 0.7 ? ((k * 16) | 0) % 2 : 0;
    stamp(p, S.phone, x - 9, GY - 10 + up, I); stamp(p, S.hand, x - 9 + sway, GY - 15 - hop + up, I);
  }
  box(p, q, I, still) {
    const w = this.w, k = clamp((w.b - q.at) / (q.go - q.at)), x = Math.round(q.x), y = Math.round(q.y), beat = still ? 0 : Math.max(0, Math.cos(TAU * w.b * 2)) > 0.7 ? 1 : 0;
    if (k < 1 && !still) this.dashes(p, x - 10, y - 7, 20, 15, I[2]);
    if (k > 0.75 || still) stamp(p, S.box, x - 10, y - 7 - beat, I, false, still ? 1 : clamp((k - 0.75) * 5));
  }
  dashes(p, x, y, w, h, c) { const o = (this.t * 9 | 0) % 6, n = 2 * (w + h) - 4; for (let i = 0; i < n; i++) if ((i + o) % 6 < 3) { if (i < w) p.dot(x + i, y, c); else if (i < w + h - 1) p.dot(x + w - 1, y + i - w + 1, c); else if (i < 2 * w + h - 2) p.dot(x + 2 * w + h - 3 - i, y + h - 1, c); else p.dot(x, y + n - i, c); } }
  window(p, q, I) {
    const w = this.w, x0 = Math.round(q.x - q.w / 2), y0 = Math.round(q.y - q.h / 2);
    if (!q.open) {
      // its place is marked, quicker towards the end
      const k = (w.b - q.at) / (q.go - q.at), c = k > 0.5 && ((w.b * 8) | 0) % 2 ? I[1] : I[2];
      this.dashes(p, x0, y0, q.w, q.h, c); this.cross(p, x0 + q.w - 1, y0 + 1, I, false); return;
    }
    const age = clamp((w.b - q.go) * 6), W1 = Math.round(q.w * (0.4 + 0.6 * age)), H1 = Math.round(q.h * (0.4 + 0.6 * age));
    this.sheet(p, Math.round(q.x - W1 / 2), Math.round(q.y - H1 / 2), W1, H1, I, age < 1 ? -1 : q.look || 0);
    if (age >= 1) this.cross(p, x0 + q.w - 1, y0 + 1, I, w.b > q.go + q.stay - 1 ? ((w.b * 6) | 0) % 2 : true);
  }
  // a window of a computer, as everybody has closed a thousand of them
  sheet(p, x, y, w, h, I, look) {
    p.rect(x + 1, y, w - 2, h, I[2]); p.rect(x, y + 1, w, h - 2, I[2]);
    if (w < 12 || h < 12) { p.rect(x + 1, y + 1 + (h > 7 ? 3 : 0), w - 2, h - 2 - (h > 7 ? 3 : 0), I[1]); return; }
    p.rect(x + 1, y + 6, w - 2, h - 7, I[1]); p.rect(x + 3, y + 2, 2, 2, I[9]); p.rect(x + 6, y + 2, 2, 2, I[9]);
    if (look < 0) return;                                             // on its way: nothing in it yet
    const l = w - 14;
    if (look === 0) { p.rect(x + 7, y + 10, l, 2, I[4]); p.rect(x + 7, y + 14, Math.round(l * 0.7), 2, I[4]); if (h > 27) p.rect(x + (w >> 1) - 8, y + h - 9, 16, 5, I[2]); }
    else if (look === 1) { p.disc(x + 11, y + 14, 4, I[4]); p.rect(x + 19, y + 11, w - 26, 2, I[4]); p.rect(x + 19, y + 15, w - 32, 2, I[4]); if (h > 27) { p.rect(x + 7, y + h - 8, 11, 4, I[2]); p.box(x + 21, y + h - 8, 11, 4, I[2]); } }
    else if (look === 3) dots(p, ASKS, 5, x + (w >> 1) - 2, y + 8, I[3]);
    else { p.box(x + 7, y + 11, l, 6, I[2]); p.rect(x + 9, y + 13, Math.round((l - 4) * 0.99 * clamp((this.t * 0.6) % 1.4)), 2, I[3]); p.rect(x + 7, y + 20, Math.round(l * 0.5), 2, I[4]); }
  }
  cross(p, x, y, I, on) { const r = this.w.b % 1 < 0.24 ? 4 : 3; p.disc(x, y, r + 1, on ? I[1] : I[2]); p.disc(x, y, r, on ? I[3] : I[1]); const c = on ? I[1] : I[2]; for (let k = -1; k < 2; k++) { p.dot(x + k, y + k, c); p.dot(x + k, y - k, c); } }
  // The sound of the telephone: strips of paper with a line of berry all around, and two gaps between them. Only upwards: below is the roof.
  ring(p, x, y, R, holes, c, d) {
    if (R < 5) return;
    const g = holes[0], h = holes[1];
    for (let i = 0, n = Math.ceil(R * 6.4); i <= n; i++) {
      const a = Math.PI * i / n - Math.PI, e = R * Math.min(Math.abs(a - g[0]) - g[1], Math.abs(a - h[0]) - h[1]), u = Math.cos(a), v = Math.sin(a);       // e: how far to the next gap
      if (e > 0) for (let k = -2; k < 2; k++) p.dot(Math.round(x + u * (R + k)), Math.round(y + v * (R + k)), e < 1 || k === -2 || k === 1 ? d : c);
    }
  }
  // what sleeps: it grows pale, sinks, and at night it becomes a star
  ghost(p, g) {
    const t = g.t - g.wait;
    if (g.how === 'closed' || g.how === 'shut') { const k = 1 - clamp(g.t / g.life), w = Math.round(g.w * (g.how === 'closed' ? k : 0.3 + 0.7 * k)), h = Math.max(1, Math.round(g.h * k * k)); if (w > 1) this.sheet(p, Math.round(g.x - w / 2), Math.round(g.y - h / 2), w, h, PLAIN, -1); return; }
    if (g.how === 'friends') { this.friends(p, g); return; }
    if (t < 0) { this.thing(p, g, PLAIN, 1, true); return; }
    if (g.way === 'ring' || g.how === 'hush') { if (t < (g.r > 1 ? 0.25 : 0.55) && g.way !== 'window') this.thing(p, g, this.faded, 1 - t / 0.55, true); return; }
    const k = 1 - clamp(t / (g.life - g.wait)); if (g.x < -20 || g.x > VW + 20 || g.y > VH + 14) return;
    if (g.way === 'window') { const w = Math.round(g.w * k), h = Math.round(g.h * k); if (g.open && w > 3 && h > 3) this.sheet(p, Math.round(g.x - w / 2), Math.round(g.y - h / 2), w, h, this.faded, -1); return; }
    this.thing(p, g, g.how === 'struck' || g.how === 'fall' ? PLAIN : this.faded, g.how === 'struck' || g.how === 'fall' ? 1 : Math.min(1, k * 1.5), true);
  }
  smiles(p, x, y, c) { p.rect(x - 4, y - 3, 2, 2, c); p.rect(x + 2, y - 3, 2, 2, c); p.rect(x - 2, y, 4, 1, c); }
  // two who have found each other want nothing any more: one speaks, the other listens, and up they go
  friends(p, g) {
    const t = g.t, x = Math.round(g.x), y = Math.round(g.y), who = (t * 2.2 | 0) % 2;
    for (const s of [0, 1]) { const u = x + (s ? 9 : -9), v = y + (s ? 2 : -2) + (who === s ? -1 : 0); put(p, S.talk, u, v, WARM, !!s); if (who === s) { p.rect(u - 5, v - 3, 9, 1, WARM[2]); p.rect(u - 5, v - 1, 6, 1, WARM[2]); } else this.smiles(p, u, v, WARM[2]); }
  }
  blow(p, L) { const c = mix(L.mid, 0xffffff, 0.6), t = this.wind; for (let i = 0; i < 9; i++) { const l = 14 + i % 3 * 9, x = Math.round((this.gust > 0 ? -40 : 200) + this.gust * (t * 340 - i * 17 % 60)), y = 8 + i * 8 + Math.round(Math.sin(t * 6 + i) * 2); p.rect(x - (this.gust > 0 ? l : 0), y, l, 1, c); } }

  walks(p, c) { if (c.sits === 1) stamp(p, S.sit, Math.round(c.x) - 5, GY - 11, PLAIN, this.w.x < c.x); else this.black(p, S.walk[c.y < GY ? 1 : (c.t * 6 | 0) % 2], Math.round(c.x) - 7, Math.round(c.y) - 8, c.v < 0); }
  // the cat is black: it has an edge of light, so that one sees it at night
  black(p, s, x, y, flip) { for (let i = -1; i < 2; i++) stamp(p, s, x + i, y - 1 + (i & 1), this.rim, flip); stamp(p, s, x, y, PLAIN, flip); }

  // ---- the face ------------------------------------------------------------------------------------------------------------------------------
  face(p, L) {
    const w = this.w, x = Math.round(w.x), v = Math.abs(this.vx), u = Math.abs(this.vy), k = w.b - Math.floor(w.b), still = v + u < 0.25;
    if (w.safe > 0.3 && w.freeze === 0 && this.wince > 0.35 && w.n % 6 > 3) return;              // a moment of grace: it flickers, but one never loses it
    let W1 = [13, 15, 11][this.form], H1 = [11, 10, 13][this.form];
    if (this.wince < 0.12) { W1 = 15; H1 = 9; } else if (still && k < 0.16 && !w.night && !this.iris) { W1 = 15; H1 = 10; } else if (this.joy < 0.18) { W1 = 13; H1 = 13; }
    const y = Math.round(w.y) - (still && Math.sin(this.t * 1.9) > 0.55 ? 1 : 0);                 // it breathes
    // it looks where it goes, or at what comes closest
    let lx = v > 0.35 ? Math.sign(this.vx) : 0, ly = u > 0.5 ? Math.sign(this.vy) : 0, fear = 0;
    let near = 26, nq = null;
    for (let i = 0; i < w.things.length; i++) { const q = w.things[i]; if (q.way === 'ring' || q.dead) continue; const dx = q.x - w.x, dy = (q.y - w.y) * 1.2, d = Math.sqrt(dx * dx + dy * dy); if (d < near) { near = d; nq = q; } }
    if (nq) { fear = 1; if (!lx && !ly) { lx = nq.x > w.x + 6 ? 1 : nq.x < w.x - 6 ? -1 : 0; ly = nq.y < w.y - 7 ? -1 : nq.y > w.y + 7 ? 1 : 0; } }
    for (const q of w.quiet) if (Math.hypot(q.x - w.x, q.y - w.y) < 40) { fear = -1; lx = q.x > w.x + 5 ? 1 : q.x < w.x - 5 ? -1 : 0; ly = q.y < w.y - 6 ? -1 : q.y > w.y + 6 ? 1 : 0; }
    const night = this.iris > 0.5 || (w.night && !fear) || !this.woken;
    const eyes = this.wince < 0.4 ? 'tight' : this.joy < 0.7 ? 'shut' : night ? (fear > 0 ? 'half' : 'shut') : this.blink < 0 ? 'shut' : this.phew < 0.25 ? 'wide' : 'open';
    const mouth = this.wince < 0.4 ? 'wave' : this.joy < 0.7 || fear < 0 ? 'open' : this.phew < 0.25 ? 'o' : night ? 'smile' : fear > 0 && near < 16 ? 'flat' : w.badge > 1 ? 'flat' : 'smile';
    little(p, x, y, W1, H1, lx, H1 < 11 && ly > 0 ? 0 : ly, eyes, mouth, this.tail, this.phew < 0.08 ? W : undefined);      // a near miss: its edge flashes
    if (w.badge) badge(p, w.badge, x + 7, y - 6 - (this.wince < 0.3 ? 1 : 0), 3.4, PLAIN);
    if (w.cat || this.catT < 0.3) { const c = this.catT < 0.12 ? 3 : 0; this.black(p, S.loaf, x - 6, y - (H1 >> 1) - 6 - c, this.tail > 0.6); const s = Math.round(Math.sin(this.t * 3)); p.rect(x - 7, y - (H1 >> 1) - 4 - (s > 0 ? 1 : 0), 1, 3, PLAIN[5]); }
    if (this.paw > 0) p.line(x + this.pawX * 3, y - 9, x + this.pawX * 9, y - 7, PLAIN[5], 2);
  }
  // The end: it could not say no to all of them. They fall on it, and with each of them its red number grows, until there are too many to count.
  // The shelf writes over it, so all of this keeps clear of the points in the middle, the line below them and the two words at the bottom. But the
  // words make a fine wall for a cat: it comes along on them, hops down, strikes the number off, and lies down. Then it is quiet.
  heap(p) {
    const t = this.ends, k = clamp(t / 0.35), x = Math.round(this.fromX + (77 - this.fromX) * k), y = Math.round(this.fromY + (74 - this.fromY) * k * k), n = clamp(Math.floor((t - FALLS) * 9), 0, 5), hop = n && n < 6 && t < 1 && (t - FALLS) * 9 % 1 < 0.4 ? 1 : 0;
    const off = t - STRIKES, calm = off > 0.55, near = t > 1.6, I = calm ? this.faded : PLAIN;
    for (let i = 0; i < 3; i++) this.lies(p, HEAP[i], t - FALLS - i / 9, I);
    little(p, x, y + hop, hop ? 15 : 13, hop ? 9 : off > 0 && !calm ? 13 : 11, calm ? 0 : off > 0 ? -1 : near ? 1 : 0, 0, t < 0.35 ? 'tight' : calm || (near && t % 1.7 < 0.12) ? 'shut' : near || t > 1.35 ? off > 0 ? 'wide' : 'open' : 'wide', t < 0.35 ? 'wave' : calm ? 'smile' : off > 0 ? 'o' : 'flat', 0);
    for (let i = 3; i < 5; i++) this.lies(p, HEAP[i], t - FALLS - i / 9, I);
    // the number: struck off, it falls out of the picture
    const o = Math.max(0, off), v = Math.round(y - 16 - o * 48 + o * o * 190) - hop;
    if (n < 5) badge(p, COUNTS[n], x + 7, y - 6 - (n >> 1) - hop, n < 2 ? 3.4 : 4.4 + n * 0.2, PLAIN); else if (v < VH) this.many(p, Math.round(x + 3 - o * 42), v);
    // the cat
    const c = (t - 0.9) / 1.05, h = clamp((t - 1.95) / 0.22);
    if (c < 0) return;
    if (c < 1) this.black(p, S.walk[(t * 11 | 0) % 2], Math.round(168 - 57 * c) - 7, 65, true);
    else if (h < 1) this.black(p, S.walk[1], Math.round(104 - 12 * h), Math.round(65 + 8 * h - 28 * h * (1 - h)), true);
    else if (t < LIES) stamp(p, S.sit, 97, 70, PLAIN, true); else this.black(p, S.loaf, 96, 75, true);
    if (off > -0.06 && off < 0.12) p.line(98, 74, 94, 69, PLAIN[5], 2);
    const z = off * 0.5 % 1; if (calm && z < 0.7) dots(p, '####..#..#..####', 4, x + 7 + z * 9, y - 7 - z * 12, this.light > 0.7 ? W : PLAIN[5]);          // it sleeps
  }
  // 99+
  many(p, x, y) {
    for (const [d, c] of [[0, W], [1, PLAIN[3]]]) for (let i = 0; i < 3; i++) p.rect(x + 2 - i + d, y + i + d, 19 + 2 * i - 2 * d, 11 - 2 * i - 2 * d, c);
    large(p, 9, x + 3, y + 2, W); large(p, 9, x + 9, y + 2, W); p.rect(x + 15, y + 5, 5, 1, W); p.rect(x + 17, y + 3, 1, 5, W);
  }
  lies(p, [kind, x, y, m], t, I) { if (t > -0.2) put(p, S[kind][m], x, y - Math.round((1 - clamp((t + 0.2) / 0.2) ** 2) * 80), I); }

  // ---- signs -----------------------------------------------------------------------------------------------------------------------------------
  key(p, x, y) {
    const d = this.w.b - Math.floor(this.w.b) < 0.35 ? 1 : 0, hand = this.w.hand;
    if (hand === 'mouse') { put(p, S.mouse, x, y + 1, d ? PLAIN : this.pale); return; }
    if (hand === 'finger') { const r = d ? 4 : 6; p.ring(x, y, r + 1, PLAIN[5]); p.ring(x, y, r, W); p.disc(x, y, 2, W); return; }
    p.disc(x, y + 1, 5, mix(B, 0, 0.45)); p.disc(x, y - 1 + d, 5, B); dots(p, '.#.#.#####.##.#', 3, x - 1, y - 3 + d, 0xf6d9cf);
  }
  count(p) {
    const w = this.w;
    if (this.shown !== w.score) { this.shown = w.score; this.num.clear(); this.numW = number(this.num, w.score, 1, 1, PLAIN[5], W) + 2; }
    if (!w.score || w.over) return;
    const x = VW - 10 - this.numW, y = (this.pop < 0.13 ? 5 : 6), n = this.num;
    for (let j = 0; j < 9; j++) for (let i = 0; i < this.numW; i++) { const c = n.data[j * n.w + i]; if (c) p.data[(y + j) * VW + x + i] = c; }
  }
  jolt(p) { const o = Math.round(Math.sin(this.shake * 90) * 1.4); p.data.copyWithin(Math.max(0, o), Math.max(0, -o)); }
}
// what is over leaves the row, without a new array
function keep(a) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i].t < a[i].life) a[n++] = a[i]; a.length = n; }
