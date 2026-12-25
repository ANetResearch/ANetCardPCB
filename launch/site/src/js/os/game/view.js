// The picture of "Small things": 160 x 86 pixels. A sky with the light of the day, hills and roofs far behind, the five places
// as calm shapes, the ground, and on it the smiley, the only thing in red. Layers move at different speeds.
import { Pen, mix } from './pen.js';
import { smiley } from './smiley.js';
import { thing, number } from './things.js';
import { light } from './light.js';
import { random } from './day.js';

export const VW = 160, VH = 86, GY = 70;
const FAR = 0.22, BACK = 0.6;
const REST = 55, MOON = 84;               // the last picture: the smiley sits at x 55, the moon stands over the table
const wave = (t) => Math.sin(t);
// a number of its own for every place in a pattern
const at = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// a small bird, looking to the right: it sits, picks, and flies up when somebody comes
const BIRD = {
  sit: ['..kk...', '.kkkkb.', 'kkkk...', '.kkk...', '..k.k..'], pick: ['.......', '.kk....', 'kkkkk..', '.kkkkb.', '..k.k..'],
  up: ['k...k..', '.k.kk..', '.kkkkkb', '..kkk..', '.......'], down: ['.......', '..kkk..', '.kkkkkb', '.k.kk..', 'k...k..'],
};
// a cat on the window sill; its tail hangs down and is never quite still
const CAT = ['k..k....', 'kkkk....', 'kykyk...', 'kkkkk...', '.kkkkk..', '.kkkkkk.', '.kkkkkk.', '.kkkkkkk'];

export class View {
  constructor(walk) {
    this.w = walk;
    this.pen = new Pen(VW, VH);
    this.r = random(walk.day.seed ^ 0x2f6e2b1);
    this.cam = Math.max(0, walk.x - 62);
    this.t = 0;
    this.bits = [];                      // dust and drops
    this.rings = [];
    this.flying = [];                    // things on their way to the counter
    this.pop = 9; this.joy = 9; this.shown = walk.found.length;
    this.blink = 2; this.tail = 0; this.lean = 0; this.look = [0, 0];
    this.train = null;
    this.birds = {};                     // where they sit; they are met on the way
    this.lamps = 0;                      // of the terrace: they go on one after the other
    this.brolly = 0;                     // 0 closed, 1 open
  }

  // one step of 1/60 s: what has happened becomes dust, drops and light
  update(dt, events) {
    const w = this.w, r = this.r;
    this.t += dt;
    const dust = (n, x, h, v = 1) => { for (let i = 0; i < n; i++) this.bits.push({ x: x + (r() - 0.5) * 8, y: GY - 1 - h, vx: (r() - 0.5) * 34 * v, vy: -r() * 16 * v, g: 20, t: 0, life: 0.22 + r() * 0.2, s: r() < 0.5 ? 2 : 1, c: 'dust' }); };
    const drops = (n, x, v = 1) => { for (let i = 0; i < n; i++) { const a = -Math.PI * (0.12 + 0.76 * (i + r() * 0.6) / n); this.bits.push({ x, y: GY - 1, vx: Math.cos(a) * (28 + r() * 26) * v, vy: Math.sin(a) * (60 + r() * 45) * v, g: 260, t: 0, life: 0.7, s: r() < 0.4 ? 2 : 1, c: 'drop' }); } };
    for (const e of events) {
      if (e.type === 'jump') dust(4, e.x - w.face * 3, e.h, 0.8);
      else if (e.type === 'land' && e.speed > 70) dust(Math.min(7, 2 + e.speed / 30 | 0), e.x, e.h, 1);
      else if (e.type === 'splash') { drops(12, e.x); this.rings.push({ p: e.p, t: 0 }); }
      else if (e.type === 'dip') { if (w.gap.place === 'harbour') drops(16, e.x, 1.15); else dust(10, e.x, -8, 1.7); }
      else if (e.type === 'hop') { if (w.gap.place === 'harbour') drops(7, e.x, 0.8); else dust(4, e.x, 0, 1); }
      else if (e.type === 'take') { this.flying.push({ kind: e.q.kind, x: e.q.x - this.cam, y: GY - e.q.h, t: 0 }); this.joy = 0; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.4; this.bits.push({ x: e.q.x + Math.cos(a) * 7, y: GY - e.q.h + Math.sin(a) * 7, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34, g: 0, t: 0, life: 0.2, s: 1, c: 'spark' }); } }
    }
    for (const b of this.bits) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.c === 'drop' && b.y > GY) b.t = 9; }
    this.bits = this.bits.filter((b) => b.t < b.life);
    for (const q of this.rings) q.t += dt;
    this.rings = this.rings.filter((q) => q.t < 0.9);
    for (const f of this.flying) { f.t += dt; if (f.t >= 0.5 && !f.in) { f.in = true; this.shown++; this.pop = 0; } }
    this.flying = this.flying.filter((f) => !f.in);
    this.pop += dt; this.joy += dt;
    if ((this.blink -= dt) < -0.13) this.blink = 1.6 + r() * 3.4;
    // the camera looks ahead, without haste
    const goal = Math.max(0, Math.min(w.day.length - VW, w.x - 66 + w.face * 9 + w.vx * 0.16));
    this.cam += (goal - this.cam) * Math.min(1, dt * 3.2);
    this.tail += (-w.vx * 0.022 - w.face * 0.2 - this.tail) * Math.min(1, dt * 9);
    this.lean += ((w.vx > 30 ? 1 : w.vx < -30 ? 1 : 0) - this.lean) * Math.min(1, dt * 8);
    // the train of the station leaves when the smiley comes near
    const s = w.day.places[1];
    if (!this.train && w.x > s.from + 130) this.train = { x: 0, v: 6 };
    if (this.train) { this.train.v = Math.min(95, this.train.v + dt * 34); this.train.x += this.train.v * dt; }
    for (const q of Object.values(this.birds)) {
      if (!q.v && Math.abs(q.x - w.x) < 30) q.v = [q.x > w.x - 6 ? 46 : -46, -30];
      if (q.v && q.h < 90) { q.x += q.v[0] * dt; q.h -= q.v[1] * dt; q.v[1] -= 34 * dt; }
    }
    if (w.x > w.day.home - 90) this.lamps = Math.min(1.4, this.lamps + dt * 0.75);
    const door = (w.day.places[3].from - VW) * BACK + VW - this.cam * BACK;            // the wall of the workshop ends here; outside it rains
    const wet = this.rain(w) > 0.2 && w.x - this.cam > door - 3 && w.mode !== 'under' && w.mode !== 'wet';
    this.brolly += ((wet ? 1 : 0) - this.brolly) * Math.min(1, dt * 11);
  }

  draw(o = {}) {
    const p = this.pen, w = this.w, cam = Math.round(this.cam), L = light(w.progress), P = w.day.places;
    this.L = L; this.camX = cam;
    this.sky(p, L, w.progress);
    this.far(p, L, cam);
    P.forEach((q, i) => {
      const o0 = Math.round((q.from - VW) * BACK + VW - cam * BACK), o1 = i < 4 ? Math.round((P[i + 1].from - VW) * BACK + VW - cam * BACK) : 9999;
      const first = i === 0 ? Math.round(-cam * BACK) : o0;
      if (first < VW && o1 > 0) this[q.name](p, L, first, o1, w);
    });
    const rain = this.rain(w);
    this.ground(p, L, cam, w);
    this.props(p, L, cam, w);
    for (const b of w.day.boards) this.board(p, L, b, b.x - cam);
    for (const b of w.day.boxes) if (b.x - cam < VW + 4 && b.x + b.w - cam > -4) this.crate(p, L, b, b.x - cam);
    for (const q of w.day.things) {
      const x = q.x - cam;
      if (q.taken || x < -10 || x > VW + 10) continue;
      thing(p, q.kind, x, GY - q.h + Math.round(wave(this.t * 2.4 + q.x) * 1.2));
      const g = (this.t * 0.45 + at(q.id)) % 1;                    // now and then a light runs over it
      if (g < 0.06) p.dot(x - 4 + Math.floor(g * 130), GY - q.h - 5, 0xffffff);
    }
    this.birdsUp(p, cam);
    if (o.friend !== false) this.friend(p, L, cam, w);
    if (o.smiley !== false) {
      if (this.brolly > 0.06) this.umbrella(p, Math.round(w.x - cam), GY - Math.round(w.h) + (w.land < 0.09 && w.fell > 70 ? 2 : 0), this.brolly, w.face);
      this.figure(p, cam, w);
    }
    this.front(p, L, cam, w, rain);
    this.counter(p, L);
  }

  // ---- sky ------------------------------------------------------------------------------------------------------------
  sky(p, L, day) {
    const bands = 9, h = 8;
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1), c = t < 0.55 ? mix(L.top, L.mid, t / 0.55) : mix(L.mid, L.low, (t - 0.55) / 0.45);
      p.rect(0, i * h, VW, h, c);
      if (i) p.veil(0, i * h - 1, VW, 1, c);
    }
    // the sun goes over the day; behind the rain it is a pale spot; then the moon
    const s = (day + 0.02) / 0.9;
    if (s < 1.02) {
      const x = Math.round(20 + s * 122), y = Math.round(57 - Math.sin(Math.min(1, s) * Math.PI) * 43), wet = Math.max(0, 1 - Math.abs(day - 0.69) / 0.08);
      const c = mix(mix(L.shine, 0xffffff, 0.35), L.mid, wet * 0.75);
      if (!wet) p.disc(x, y, 10.5, mix(L.low, c, 0.3));
      p.disc(x, y, 7.5, c);
    }
    if (day > 0.84) {
      const k = Math.min(1, (day - 0.84) / 0.1), y = Math.round(44 - k * 31);
      p.disc(MOON, y, 6, mix(L.mid, 0xfbf3e6, k)); p.disc(MOON - 3, y - 1, 5, mix(L.top, L.mid, y / 60));
      for (let i = 0; i < 16; i++) { const on = k * 1.6 - at(i + 3) - (at(i) + this.t * 0.35) % 1 * 0.25; if (on > 0) p.dot(4 + at(i + 40) * 152, 3 + at(i + 80) * 34, mix(L.top, 0xffffff, Math.min(0.85, on))); }
    }
  }

  // hills, roofs, the sea with its lighthouse: always the same tone, a little darker than the sky
  far(p, L, cam) {
    const off = Math.round(cam * FAR), P = this.w.day.places, last = Math.round((this.w.day.home - REST) * FAR);
    // from where to where one looks out on the sea
    const seas = [[Math.round((P[3].from - VW) * FAR) + 40, Math.round((P[4].from - VW) * FAR) + 120], [last + 26, 9999]];
    const sea = (u) => seas.some(([a, b]) => u > a && u < b);
    const c = L.far, c2 = mix(L.far, L.low, 0.35), o = -off;
    for (let x = 0; x < VW; x++) {
      const u = x + off;
      if (!sea(u)) {
        p.rect(x, GY - 13 - Math.round(5 * wave(u * 0.041) + 3 * wave(u * 0.083 + 1)), 1, 30, c2);
        p.rect(x, GY - 7 - Math.round(4 * wave(u * 0.063 + 2) + 2 * wave(u * 0.13)), 1, 20, c);
      } else p.rect(x, GY - 16, 1, 20, c2);
    }
    // roofs beyond the hills
    for (let i = 0; i < 34; i++) {
      const u = 6 + i * 24 + Math.round(at(i) * 9), x = u + o;
      if (x < -20 || x > VW || sea(u) || sea(u + 14)) continue;
      const w = 9 + Math.round(at(i + 9) * 7), h = 9 + Math.round(at(i + 5) * 8), y = GY - 9 - h;
      p.rect(x, y, w, h + 9, c);
      for (let k = 0; k <= w / 2; k++) p.rect(x + k - 1, y - 1 - Math.floor(k * 0.7), w + 2 - 2 * k, 1, c);
      if (at(i + 2) < 0.5) p.rect(x + w - 4, y - 7, 2, 5, c);
      const on = L.warm > at(i + 30) * 0.9 + 0.08;
      p.rect(x + 2, y + 3, 2, 2, on ? L.lamp : c2); if (w > 11) p.rect(x + w - 5, y + 3, 2, 2, L.warm > at(i + 31) * 0.9 + 0.08 ? L.lamp : c2);
    }
    // the lighthouse
    for (const u of [seas[0][0] + 74, last + 140]) {
      const lx = u + o;
      if (lx < -40 || lx > VW + 40) continue;
      p.rect(lx - 11, GY - 18, 26, 3, c); p.rect(lx - 6, GY - 20, 14, 3, c);
      for (let j = 0; j < 22; j++) { const k = 2 + (j > 10 ? 1 : 0); p.rect(lx - k + 1, GY - 41 + j, 2 * k, 1, (j >> 2) % 3 === 1 ? c2 : c); }
      const turn = (this.t * 0.24) % 1, on = turn < 0.24;
      p.rect(lx - 1, GY - 45, 4, 4, on ? 0xfff4dc : L.lamp); p.rect(lx - 2, GY - 46, 6, 1, c);
      if (on) { const s = turn < 0.12 ? -1 : 1, sky = mix(L.mid, L.top, 0.2); for (let k = 4; k < 34; k++) p.rect(lx + 1 + s * k, GY - 43 - (k >> 3), 1, 1 + 2 * (k >> 3), mix(sky, 0xfff4dc, 0.3 * (1 - k / 36))); }
      for (let i = 0; i < 9; i++) p.rect(lx - 40 + i * 9 + Math.round(wave(this.t + i) * 2), GY - 14 + (i * 5) % 7, 4, 1, c);
    }
  }

  // ---- the five places --------------------------------------------------------------------------------------------------
  // a wall with holes in it: list of [u, y, w, h]
  wall(p, c, x0, x1, holes, o) {
    x0 = Math.max(0, x0); x1 = Math.min(VW, x1);
    for (let x = x0; x < x1; x++) {
      let y = 0;
      const u = x - o;
      for (const [hu, hy, hw, hh] of holes) if (u >= hu && u < hu + hw) { p.rect(x, y, 1, hy - y, c); y = hy + hh; }
      p.rect(x, y, 1, GY - y, c);
    }
  }
  pane(p, L, x, y, w, h, nx = 2, ny = 2) {        // the frame of a window
    const c = L.back3;
    p.box(x - 1, y - 1, w + 2, h + 2, c);
    for (let i = 1; i < nx; i++) p.rect(x + Math.round(i * w / nx), y, 1, h, c);
    for (let i = 1; i < ny; i++) p.rect(x, y + Math.round(i * h / ny), w, 1, c);
  }

  kitchen(p, L, o, end) {
    const holes = [[14, 9, 52, 40], [196, 9, 52, 40]], c = L.back, d = L.back3, b = L.back2;
    this.wall(p, c, -1, end, holes, o);
    for (const [u, y, w, h] of holes) {
      this.pane(p, L, o + u, y, w, h);
      p.rect(o + u - 4, y + h + 1, w + 8, 2, b); p.rect(o + u - 4, y + h + 3, w + 8, 1, d);
      // curtains, tied at the sides
      for (let k = 0; k < 9; k++) { const q = Math.round(7 - 5 * Math.sin(k / 8 * 1.6)); p.rect(o + u, y + k * 3, q, 3, b); p.rect(o + u + w - q, y + k * 3, q, 3, b); }
      p.rect(o + u - 3, y - 3, w + 6, 2, d);
    }
    // a pot of herbs in the window
    p.rect(o + 26, 42, 9, 7, d); p.rect(o + 25, 41, 11, 2, d); for (let i = 0; i < 6; i++) p.line(o + 30, 41, o + 24 + i * 2.6, 34 + Math.abs(i - 2.5), L.near2);
    // the shelf: jars, bowls; and what hangs under it
    const s = o + 84;
    p.rect(s, 27, 92, 2, b); p.rect(s, 29, 92, 1, d); p.rect(s + 8, 30, 2, 4, d); p.rect(s + 82, 30, 2, 4, d);
    [[4, 9, 11], [16, 7, 14], [26, 10, 9], [42, 8, 12], [53, 13, 6], [69, 7, 13], [79, 9, 10]].forEach(([u, w, h], i) => { p.rect(s + u, 27 - h, w, h, i % 2 ? d : L.near2); p.rect(s + u + 1, 27 - h - 2, w - 2, 2, b); if (i % 2) p.rect(s + u + 1, 27 - h + 2, 1, h - 4, b); });
    p.rect(s + 14, 36, 62, 1, d);
    const hang = (u, f) => { p.rect(s + u, 36, 1, 4, d); f(s + u); };
    hang(20, (x) => { p.rect(x, 40, 1, 9, d); p.disc(x, 51, 3, d); });
    hang(32, (x) => { p.rect(x, 40, 1, 6, d); p.disc(x, 51, 5, d); p.disc(x, 51, 3, L.near2); });
    hang(46, (x) => { p.rect(x, 40, 1, 7, d); p.ring(x, 51, 4, d); p.rect(x, 47, 1, 8, d); });
    hang(59, (x) => { p.rect(x, 40, 1, 8, d); p.rect(x - 2, 47, 5, 7, d); });
    hang(70, (x) => { p.rect(x, 40, 1, 9, d); p.disc(x, 51, 2, d); });
    // the lamp over the table
    const l = o + 182;
    p.rect(l, 0, 1, 14, d); for (let k = 0; k < 6; k++) p.rect(l - 1 - k, 14 + k, 3 + 2 * k, 1, k ? L.near2 : d);
    p.rect(l - 5, 20, 11, 1, L.lamp); p.rect(l - 1, 21, 3, 2, L.lamp);
    if (L.warm > 0.2) for (let k = 0; k < 14; k++) p.rect(l - 5 - k, 21 + k, 11 + 2 * k, 1, mix(c, L.lamp, 0.16 * L.warm * (1 - k / 15)));
    // tiles above the counter
    for (let x = Math.max(0, o - 99); x < Math.min(VW, end); x++) { const u = x - o; if (!holes.some((h) => u >= h[0] - 4 && u < h[0] + h[2] + 4)) { if ((u + 900) % 9 === 0) p.rect(x, 58, 1, 12, d); p.dot(x, 57, d); p.dot(x, 63, d); } }
    // the refrigerator with its notes, a clock
    const f = o + 268;
    p.rect(f, 24, 32, GY - 24, d); p.rect(f + 1, 25, 30, 14, L.near2); p.rect(f + 1, 41, 30, GY - 43, L.near2); p.rect(f + 27, 29, 2, 7, b); p.rect(f + 27, 44, 2, 11, b); p.rect(f + 3, 68, 26, 2, d);
    p.rect(f + 5, 43, 8, 9, L.shine); p.rect(f + 7, 46, 1, 1, d); p.rect(f + 10, 46, 1, 1, d); p.rect(f + 7, 48, 4, 1, d); p.rect(f + 15, 47, 7, 6, mix(L.shine, 0x8d3751, 0.35)); p.rect(f + 8, 42, 2, 2, 0xe93024); p.rect(f + 6, 28, 6, 7, mix(L.shine, L.near2, 0.3)); p.rect(f + 7, 30, 4, 1, d); p.rect(f + 7, 32, 3, 1, d);
    const q = o + 252, h = 5 + this.w.progress * 17, z = h / 12 * 2 * Math.PI - Math.PI / 2, m = (h % 1) * 2 * Math.PI - Math.PI / 2;
    if (end > q + 10) { p.disc(q + 64, 22, 7, d); p.disc(q + 64, 22, 5.4, L.shine); p.line(q + 64, 22, q + 64 + Math.cos(z) * 2.6, 22 + Math.sin(z) * 2.6, d); p.line(q + 64, 22, q + 64 + Math.cos(m) * 4, 22 + Math.sin(m) * 4, d); }
    // the door frame: here the house ends
    if (end < VW + 6) { p.rect(end - 5, 0, 5, GY, d); p.rect(end - 7, 0, 1, GY, b); }
  }

  station(p, L, o, end) {
    const d = L.back, e = L.back3, x1 = Math.min(end, 9999), len = Math.min(300, end - o);
    // the train on the other track; it leaves
    const t0 = o + 70 - (this.train ? Math.round(this.train.x) : 0);
    for (let i = 0; i < 4; i++) {
      const x = t0 + i * 66;
      if (x > VW || x < -66 || x > x1 + 60) continue;
      p.rect(x, 37, 63, 26, L.near2); p.rect(x + 1, 35, 61, 2, L.near2); p.rect(x, 48, 63, 1, L.back2); p.rect(x + 63, 56, 3, 2, e);
      for (let k = 0; k < 5; k++) { p.rect(x + 5 + k * 11, 40, 8, 7, L.lamp); if (at(i * 7 + k) < 0.45) { p.rect(x + 7 + k * 11, 43, 3, 4, e); p.rect(x + 7 + k * 11, 41, 3, 2, e); } }
      p.rect(x + 3, 63, 57, 3, e); for (const q of [9, 18, 44, 53]) p.disc(x + q, 66, 3, e);
    }
    // the roof on its pillars
    const r0 = o + 34, r1 = o + 262;
    p.rect(r0, 9, r1 - r0, 3, e); p.rect(r0 - 3, 6, r1 - r0 + 6, 2, d);
    for (let x = r0; x < r1; x += 12) { p.line(x, 11, x + 6, 17, d); p.line(x + 6, 17, x + 12, 11, d); }
    p.rect(r0, 18, r1 - r0, 1, d);
    for (let x = r0 + 16; x < r1; x += 62) { p.rect(x, 12, 3, GY - 12, e); p.rect(x - 1, GY - 6, 5, 6, e); for (const [k, y] of [[1, 27], [2, 24], [3, 22], [4, 21], [6, 20], [9, 19]]) { p.rect(x - k, y, k > 4 ? 3 : 2, k < 3 ? 3 : 2, e); p.rect(x + 1 + k, y, k > 4 ? 3 : 2, k < 3 ? 3 : 2, e); } }
    // the clock shows the time of the day
    const cx = o + 113, h = 5 + this.w.progress * 17;
    p.rect(cx, 18, 1, 4, e); p.disc(cx, 28, 7.5, e); p.disc(cx, 28, 5.6, L.shine);
    const a = h / 12 * 2 * Math.PI - Math.PI / 2, m = (h % 1) * 2 * Math.PI - Math.PI / 2;
    p.line(cx, 28, cx + Math.cos(a) * 3, 28 + Math.sin(a) * 3, e); p.line(cx, 28, cx + Math.cos(m) * 4.6, 28 + Math.sin(m) * 4.6, e);
    // the sign
    p.rect(o + 172, 18, 1, 5, e); p.rect(o + 204, 18, 1, 5, e); p.rect(o + 168, 23, 41, 9, e); for (let k = 0; k < 3; k++) p.rect(o + 172, 25 + k * 2, [22, 31, 14][k], 1, L.lamp);
    // wires and a signal beyond the roof
    if (len > 260) { p.rect(o + 282, 14, 2, GY - 14, e); p.rect(o + 277, 18, 12, 1, e); p.rect(o + 279, 26, 7, 12, e); p.rect(o + 281, 28, 3, 3, 0xe93024); p.rect(o + 281, 33, 3, 3, d); }
  }

  workshop(p, L, o, end) {
    const c = L.back, d = L.back3, b = L.back2, holes = [[16, 6, 44, 20], [76, 6, 44, 20], [136, 6, 44, 20], [196, 6, 44, 20]];
    this.wall(p, c, o, end, holes, o);
    p.rect(o, 0, 5, GY, d);
    for (const [u, y, w, h] of holes) this.pane(p, L, o + u, y, w, h, 4, 2);
    // the sun comes in at a slant
    if (this.w.progress < 0.64) for (const [u, y, w, h] of holes) for (let k = 1; k < GY - y - h; k += 1) p.rect(Math.max(o + 5, o + u + 2 - Math.round(k * 0.55)), y + h + k, w - 6, 1, mix(c, L.low, 0.17 * (1 - k / 70)));
    // the board with the tools
    const s = o + 66;
    p.rect(s, 31, 66, 25, b); p.box(s, 31, 66, 25, d);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) p.dot(s + 5 + i * 6, 35 + j * 8, c);
    p.rect(s + 6, 35, 9, 4, d); p.rect(s + 9, 39, 3, 13, d);                                             // hammer
    p.rect(s + 21, 35, 4, 6, d); for (let k = 0; k < 12; k++) p.rect(s + 21, 41 + k, Math.max(2, 9 - Math.round(k * 0.6)), 1, d); // saw
    p.ring(s + 39, 38, 3, d); p.rect(s + 38, 41, 3, 9, d); p.ring(s + 39, 51, 2, d);                      // spanner
    p.rect(s + 50, 35, 2, 9, d); p.rect(s + 49, 44, 4, 8, d); p.rect(s + 57, 35, 2, 12, d); p.rect(s + 56, 47, 4, 5, d);
    // wheels on the wall
    const wheel = (x, y, r) => { p.ring(x, y, r, d); p.ring(x, y, r - 1, d); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 6; p.line(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r, d); } p.disc(x, y, 1, d); };
    wheel(o + 34, 44, 11); wheel(o + 158, 42, 12); wheel(o + 186, 47, 9);
    // a lamp on its arm
    const l = o + 224; p.line(l - 14, 56, l - 6, 42, d); p.line(l - 6, 42, l + 4, 38, d); p.rect(l + 1, 37, 8, 3, d); p.rect(l, 40, 10, 2, d); p.rect(l + 2, 42, 6, 1, L.lamp);
    p.rect(o + 200, 56, 52, 3, d); p.rect(o + 204, 59, 3, 11, d); p.rect(o + 245, 59, 3, 11, d);
    if (end < VW + 6) { p.rect(end - 6, 0, 6, GY, d); p.rect(end - 8, 0, 1, GY, b); }
  }

  harbour(p, L, o, end) {
    const d = L.back, e = L.back3, x0 = Math.max(0, o), x1 = Math.min(VW, end);
    const sea = mix(L.far, L.back, 0.45);
    p.rect(x0, 60, x1 - x0, 10, sea);
    for (let i = 0; i < 34; i++) { const x = o + (i * 23 + Math.round(wave(this.t * 0.8 + i) * 3)) % 300; if (x > x0 && x < x1 - 5) p.rect(x, 61 + (i * 3) % 9, 3 + (i % 3), 1, L.far); }
    const boat = (u, h, s, k) => {
      const x = o + u, y = 58 + Math.round(wave(this.t * 1.1 + u) * 0.9);
      if (x > VW + 30 || x < -40) return;
      for (let j = 0; j < 7; j++) p.rect(x + Math.round(j * 0.8), y + j, s - Math.round(j * 1.5), 1, e);
      p.rect(x + 3, y - 5, Math.round(s * 0.36), 5, e); p.rect(x + 5, y - 4, 3, 2, L.lamp);
      const m = x + Math.round(s * k); p.rect(m, y - h, 1, h, e); p.line(m, y - h, x + s - 2, y, d); p.line(m, y - h, x, y - 1, d); p.rect(m - 5, y - Math.round(h * 0.72), 11, 1, d);
      p.rect(m + 1, y - h, 4, 2, 0x8d3751);
    };
    boat(24, 44, 36, 0.55); boat(78, 34, 28, 0.5); boat(196, 48, 40, 0.6); boat(248, 36, 28, 0.5);
    // the crane
    const c = o + 140;
    for (let y = 8; y < 62; y += 6) { p.line(c, y, c + 7, y + 6, d); p.line(c + 7, y, c, y + 6, d); }
    p.rect(c - 1, 6, 2, 60, e); p.rect(c + 7, 6, 2, 60, e); p.rect(c - 34, 6, 62, 2, e); p.rect(c - 30, 10, 54, 1, e);
    for (let x = c - 34; x < c + 28; x += 6) p.line(x, 8, x + 3, 10, e);
    p.rect(c + 20, 8, 8, 6, e); p.rect(c - 27, 10, 1, 17 + Math.round(wave(this.t * 0.5) * 2), d); const hy = 27 + Math.round(wave(this.t * 0.5) * 2); p.rect(c - 32, hy, 11, 8, e); p.rect(c - 32, hy + 3, 11, 1, d);
  }

  // The café, two houses before it; behind the terrace, where the day ends, the view is open: the sea, the moon.
  cafe(p, L, o) {
    const d = L.back, e = L.back3, b = L.back2, q = this.w.day.places[4];
    const x0 = Math.round((this.w.day.home - REST - q.from) * BACK) - Math.round((VW - VW * BACK)) + 34 - 116;       // where the café begins, so that at the end its corner stands at x 34
    const house = (u, w, y, c, n) => {
      p.rect(o + u, y, w, GY - y, c); p.rect(o + u - 1, y - 2, w + 2, 2, e);
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const x = o + u + 6 + i * 15, yy = y + 6 + j * 16; if (yy > 52) continue; const on = L.warm > 0.3 + at(u + i * 3 + j) * 0.95; p.rect(x, yy, 7, 9, on ? L.lamp : e); p.rect(x + 3, yy, 1, 9, c); p.rect(x, yy + 4, 7, 1, c); p.rect(x - 1, yy + 9, 9, 1, b); }
    };
    let u = 4;
    for (let i = 0; u < x0 - 24; i++) { const w = Math.min(x0 - 4 - u, 50 - (i % 2) * 12); house(u, w, i % 2 ? 19 : 13, i % 2 ? mix(d, e, 0.3) : d, Math.floor((w - 4) / 15)); u += w + 2; }
    // the café: a large window, lit, people as shapes; the awning; the sign over it
    house(x0, 116, 5, mix(d, e, 0.35), 0);
    const x = o + x0 + 6;
    p.rect(x, 33, 74, 31, L.lamp); p.box(x - 1, 32, 76, 33, e); for (const k of [24, 49]) p.rect(x + k, 33, 1, 31, e);
    // people at their tables, turned to each other; now and then one nods
    const man = (v, y, k = 0.55) => { const c = mix(L.lamp, e, k), q = x + v; p.rect(q - 1, y - 3, 3, 1, c); p.rect(q - 2, y - 2, 5, 5, c); p.rect(q - 1, y + 3, 3, 1, c); p.rect(q - 3, y + 4, 7, 1, c); p.rect(q - 4, y + 5, 9, 64 - y - 5, c); };
    const nod = (n, m) => (this.t % n < m ? 1 : 0);
    man(7, 50 + nod(4.1, 0.5)); man(18, 51); p.rect(x + 9, 60, 7, 1, e); p.rect(x + 12, 61, 1, 3, e); p.rect(x + 11, 58, 2, 2, L.shine);
    man(37, 48 + nod(5, 2.2), 0.45); p.rect(x + 26, 58, 22, 6, mix(L.lamp, e, 0.75)); p.rect(x + 26, 58, 22, 1, mix(L.lamp, e, 0.35));
    man(61, 51); man(69, 50 + nod(3.6, 0.6));
    p.rect(x + 25, 40, 24, 1, mix(L.lamp, e, 0.5)); for (let k = 0; k < 6; k++) p.rect(x + 27 + k * 4, 36, 2, 4, mix(L.lamp, e, 0.5));
    p.art(CAT, x + 50, 56, { k: e, y: this.t % 4.3 < 0.14 ? e : 0xffe9c4 }, true); { const s = Math.round(wave(this.t * 1.7) * 1.4); p.rect(x + 50, 64, 1, 3, e); p.rect(x + 50 - (s < 0 ? 1 : 0), 66, 1, 2, e); p.dot(x + 50 + s, 68, e); }
    p.rect(x + 82, 34, 20, 36, e); p.rect(x + 85, 37, 14, 18, L.lamp); p.rect(x + 91, 37, 1, 18, e);
    for (let k = 0; k < 14; k++) { const c = k % 2 ? 0x8d3751 : L.shine; p.rect(x - 4 + k * 8, 22, 8, 8, mix(c, L.back, 0.25)); p.rect(x - 3 + k * 8, 30, 6, 1, mix(c, L.back, 0.25)); }
    p.rect(x - 4, 21, 112, 1, e);
    p.rect(x + 14, 9, 66, 9, e); [2, 2, 1, 3, 2, 0, 2, 1, 3, 2].forEach((h, i) => { if (h) p.rect(x + 20 + i * 6, 12, 4, 3, L.lamp); });
  }

  // ---- the ground --------------------------------------------------------------------------------------------------------
  ground(p, L, cam, w) {
    const P = w.day.places;
    p.rect(0, GY, VW, VH - GY, L.ground);
    P.forEach((q, i) => {
      const x0 = Math.max(0, q.from - cam), x1 = Math.min(VW, (i < 4 ? P[i + 1].from : 1e6) - cam);
      if (x1 <= x0) return;
      for (let x = x0; x < x1; x++) {
        const u = x + cam;
        if (q.name === 'kitchen') { const k = u % 58; if (k === 0) p.rect(x, GY + 4, 1, 12, L.ground2); if (k > 25 && k < 33) p.dot(x, GY + 8, L.ground3); p.dot(x, GY + 3, L.ground2); }
        else if (q.name === 'station') { if (u % 10 < 6) p.dot(x, GY + 3, L.ground3); if (u % 24 === 0) p.rect(x, GY + 6, 1, 10, L.ground2); p.dot(x, GY + 6, L.ground2); }
        else if (q.name === 'workshop') { if (u % 31 === 0) p.rect(x, GY + 2, 1, 14, L.ground2); if ((u * 7) % 31 < 9) p.dot(x, GY + 5 + (Math.floor(u / 31) * 5) % 9, L.ground2); }
        else if (q.name === 'harbour') { const j = Math.floor(u / 19); if (u % 19 === 0) p.rect(x, GY + 2, 1, 6, L.ground2); if ((u + 9) % 19 === 0) p.rect(x, GY + 9, 1, 7, L.ground2); p.dot(x, GY + 8, L.ground2); if ((u * 5 + j) % 23 < 2) p.dot(x, GY + 4, L.ground3); }
        else { const j = u % 8; if (j === 0) p.dot(x, GY + 3, L.ground2); if (j > 1 && j < 6) p.dot(x, GY + 2, L.ground3); if ((u + 4) % 8 === 0) p.rect(x, GY + 6, 1, 2, L.ground2); if ((u + 4) % 8 > 2 && (u + 4) % 8 < 6) p.dot(x, GY + 5, mix(L.ground3, L.ground, 0.5)); }
      }
    });
    p.rect(0, GY, VW, 1, L.edge); p.rect(0, GY + 1, VW, 1, mix(L.edge, L.ground, 0.55));
    for (const g of w.day.gaps) {
      const x = g.x - cam;
      if (x > VW || x + g.w < 0) continue;
      const wet = g.place === 'harbour';
      p.rect(x, GY, g.w, 16, wet ? mix(L.back, L.far, 0.4) : L.ground2);
      if (wet) { for (let j = 0; j < 3; j++) for (let i = 0; i < g.w; i += 7) p.rect(x + ((i + j * 3 + Math.round(wave(this.t * 1.7 + j) * 1.5) + 70) % (g.w - 3)), GY + 6 + j * 3, 4, 1, L.low); p.rect(x, GY, g.w, 4, mix(L.back, L.far, 0.75)); }
      else { p.rect(x, GY, g.w, 2, L.far); p.rect(x, GY + 11, g.w, 1, L.ground3); p.rect(x, GY + 14, g.w, 2, mix(L.ground2, L.low, 0.12)); for (let i = 2; i < g.w; i += 6) p.rect(x + i, GY + 12, 3, 2, L.ground); }
      p.rect(x - 1, GY, 1, 16, L.ground3); p.rect(x + g.w, GY, 1, 16, L.ground3);
    }
    for (const q of w.day.puddles) {
      const x = q.x - cam;
      if (x > VW || x + q.w < 0) continue;
      const milk = q.place === 'kitchen', a = milk ? 0xffffff : mix(L.edge, 0xffffff, 0.45), b = milk ? 0xe6ddd8 : mix(L.mid, L.edge, 0.5), c = mix(b, L.ground, 0.4);
      p.rect(x, GY, q.w, 1, L.ground2); p.rect(x - 1, GY + 1, q.w + 2, 3, b); p.rect(x + 1, GY + 4, q.w - 2, 1, c); p.rect(x + 4, GY + 5, q.w - 8, 1, mix(c, L.ground, 0.55));
      p.rect(x, GY + 1, q.w, 1, a);
      const g = Math.round((wave(this.t * 1.3 + q.x) + 1) * (q.w - 10) / 2); p.rect(x + 2 + g, GY + 3, 5, 1, a);
    }
    for (const q of this.rings) { const k = q.t / 0.9, x = q.p.x + q.p.w / 2 - cam, r = 4 + k * 14; p.rect(x - r, GY + 1, 4, 1, L.shine); p.rect(x + r - 4, GY + 1, 4, 1, L.shine); }
  }

  // what stands at the wayside: behind the smiley, in the way of nobody
  props(p, L, cam, w) {
    const P = w.day.places, c = L.near2, d = L.near, free = (x, a, b) => !w.day.boxes.some((q) => q.x < x + b && q.x + q.w > x - a) && !w.day.gaps.some((q) => q.x < x + b && q.x + q.w > x - a) && !w.day.boards.some((q) => q.x < x + b && q.x + q.w > x - a) && !w.day.puddles.some((q) => q.x < x + b && q.x + q.w > x - a);
    const put = (place, k, a, b, f) => { const q = P[place], x = Math.round(q.from + (q.to - q.from) * k); for (let i = 0; i < 9; i++) { const u = x + i * 13; if (free(u, a, b)) { const s = u - cam; if (s > -40 && s < VW + 40) f(s, u); return; } } };
    // kitchen: a kettle that steams, a bottle of milk, a rolling pin in a jar
    put(0, 0.12, 4, 24, (x) => { for (let j = 0; j < 14; j++) { const k = Math.round(8 - Math.abs(j - 9) * 0.45); p.rect(x + 9 - k, GY - 14 + j, 2 * k, 1, d); } p.rect(x + 6, GY - 16, 6, 2, d); p.rect(x + 8, GY - 18, 2, 2, d); p.line(x + 16, GY - 8, x + 21, GY - 13, d, 2); p.ring(x + 9, GY - 15, 6, d, 3.3, 6.1); p.rect(x + 4, GY - 10, 1, 6, L.back2);
      for (let k = 0; k < 7; k++) { const s = (this.t * 0.5 + k / 7) % 1; if (s < 0.9) p.rect(x + 21 + Math.round(wave(this.t * 2 + k) * 2 * s + s * 3), GY - 15 - Math.round(s * 22), s > 0.5 ? 2 : 1, 1, mix(L.back2, L.shine, 0.6 * (1 - s))); } });
    put(0, 0.42, 3, 12, (x) => { p.rect(x, GY - 15, 8, 15, L.back2); p.rect(x + 2, GY - 20, 4, 5, L.back2); p.rect(x + 1, GY - 21, 6, 2, d); p.rect(x + 1, GY - 13, 1, 10, L.shine); p.rect(x, GY - 9, 8, 9, mix(L.shine, L.back2, 0.25)); });
    put(0, 0.72, 3, 16, (x) => { p.rect(x, GY - 11, 12, 11, d); p.rect(x + 1, GY - 12, 10, 1, c); p.rect(x + 3, GY - 23, 2, 12, c); p.rect(x + 7, GY - 21, 2, 10, d); p.disc(x + 8, GY - 23, 2, d); p.rect(x + 2, GY - 25, 4, 3, c); p.rect(x + 2, GY - 8, 1, 6, c); });
    // station: a bench, a lamp
    put(1, 0.16, 2, 32, (x, u) => { p.rect(x, GY - 9, 30, 2, d); p.rect(x, GY - 17, 30, 2, d); p.rect(x, GY - 13, 30, 2, d); p.rect(x + 3, GY - 17, 2, 17, d); p.rect(x + 25, GY - 17, 2, 17, d); this.bird(p, 'bench', u + 21, 17, d, cam); });
    put(1, 0.62, 3, 8, (x) => { p.rect(x + 2, GY - 44, 2, 44, d); p.rect(x, GY - 3, 6, 3, d); p.rect(x - 2, GY - 49, 10, 2, d); p.rect(x, GY - 47, 6, 5, L.lamp); p.rect(x - 1, GY - 42, 8, 1, d); });
    // workshop: the blue bicycle, an oil can, a drum
    put(2, 0.3, 2, 40, (x) => { const u = 0x5d7f9e, y = GY - 9; for (const k of [9, 30]) { p.ring(x + k, y, 8, d); p.ring(x + k, y, 7, d); p.disc(x + k, y, 1, d); p.line(x + k - 6, y - 3, x + k + 6, y + 3, c); p.line(x + k, y - 7, x + k, y + 7, c); }
      p.line(x + 9, y, x + 18, y, u, 1); p.line(x + 9, y, x + 15, y - 11, u); p.line(x + 15, y - 11, x + 27, y - 11, u); p.line(x + 15, y - 10, x + 27, y - 10, u); p.line(x + 18, y, x + 27, y - 11, u); p.line(x + 19, y, x + 28, y - 11, u); p.line(x + 15, y - 11, x + 18, y, u); p.line(x + 30, y, x + 26, y - 15, u); p.rect(x + 12, y - 14, 7, 2, d); p.rect(x + 25, y - 17, 6, 2, d); p.disc(x + 18, y, 2, d); });
    put(2, 0.7, 3, 14, (x) => { p.rect(x, GY - 17, 13, 17, d); p.rect(x, GY - 14, 13, 1, c); p.rect(x, GY - 5, 13, 1, c); p.rect(x + 1, GY - 18, 11, 1, c); });
    // harbour: bollards, pots, a lamp
    for (const k of [0.1, 0.55, 0.9]) put(3, k, 2, 9, (x, u) => { p.rect(x + 1, GY - 7, 5, 7, d); p.rect(x, GY - 10, 7, 3, d); p.rect(x + 1, GY - 9, 3, 1, c); if (k > 0.5) this.bird(p, k, u + 3, 10, mix(L.shine, L.back, 0.12), cam); });
    put(3, 0.34, 2, 22, (x) => { for (const [a, b] of [[0, 0], [11, 0], [5, 8]]) { p.rect(x + a, GY - 8 - b, 10, 8, c); p.box(x + a, GY - 8 - b, 10, 8, d); p.line(x + a, GY - 8 - b, x + a + 9, GY - 1 - b, d); p.line(x + a + 9, GY - 8 - b, x + a, GY - 1 - b, d); } });
    // café: a tree in a tub, tables and chairs, a board with the cakes of the day
    put(4, 0.08, 3, 18, (x) => { p.rect(x + 2, GY - 9, 11, 9, d); p.rect(x + 1, GY - 10, 13, 2, d); p.rect(x + 7, GY - 20, 1, 10, d); p.disc(x + 7, GY - 27, 8, d); p.disc(x + 4, GY - 24, 5, d); p.disc(x + 4, GY - 31, 3, c); p.disc(x + 10, GY - 28, 2, c); });
    put(4, 0.36, 3, 14, (x) => { p.rect(x, GY - 17, 11, 15, d); p.box(x, GY - 17, 11, 15, c); p.line(x, GY - 2, x - 2, GY - 1, d); p.line(x + 10, GY - 2, x + 12, GY - 1, d); for (const j of [3, 6, 9]) p.rect(x + 2, GY - 17 + j, 4 + j % 4, 1, L.back2); });
  }

  // name: which one; x, h: where it sits when nobody has come yet
  bird(p, name, x, h, c, cam) {
    const q = (this.birds[name] ??= { x, h, v: null, c }), t = this.t + (name === 'bench' ? 0 : name * 7);
    if (q.v) return;                     // on its way: drawn above everything (birdsUp)
    p.art(t % 2.9 < 0.5 && (t * 7 | 0) % 2 ? BIRD.pick : BIRD.sit, Math.round(q.x - cam) - 3, GY - q.h - 5, { k: c, b: 0xd9a066 }, t % 7 > 3.6);
  }
  birdsUp(p, cam) { for (const q of Object.values(this.birds)) if (q.v && q.h < 90) p.art((this.t * 9 | 0) % 2 ? BIRD.up : BIRD.down, Math.round(q.x - cam) - 3, Math.round(GY - q.h - 5), { k: q.c, b: 0xd9a066 }, q.v[0] < 0); }

  // crates: each place has its own, all of 16 x 13; two on top of each other make a step
  crate(p, L, b, x) {
    const c = L.near, l = mix(L.near, L.low, 0.28), e = L.edge, m = mix(L.near, L.low, 0.14);
    for (let k = 0; k * 13 < b.h; k++) {
      const y = GY - b.h + k * 13;
      p.rect(x, y, 16, 13, c);
      if (b.place === 'kitchen') { p.rect(x + 2, y + 4, 12, 6, m); p.rect(x + 5, y + 6, 6, 2, l); p.rect(x, y + 2, 16, 1, l); }                       // a tin
      else if (b.place === 'station') { p.rect(x + 3, y + 2, 1, 11, l); p.rect(x + 12, y + 2, 1, 11, l); p.rect(x + 6, y + 5, 4, 2, m); p.rect(x, y + 2, 16, 1, m); if (k === 0) { p.rect(x + 6, y - 2, 4, 1, c); p.dot(x + 5, y - 1, c); p.dot(x + 10, y - 1, c); } }      // a suitcase
      else if (b.place === 'workshop') { p.box(x + 1, y + 2, 14, 10, l); p.line(x + 2, y + 3, x + 13, y + 10, m); p.line(x + 13, y + 3, x + 2, y + 10, m); }          // a crate
      else if (b.place === 'harbour') { for (const j of [3, 6, 9]) { p.rect(x + 1, y + j, 14, 2, m); } p.rect(x + 3, y + 2, 1, 10, l); p.rect(x + 12, y + 2, 1, 10, l); }   // slats
      else { p.rect(x, y + 4, 16, 1, l); for (const j of [2, 7, 12]) p.rect(x + j, y + 5, 1, 8, m); if (k === 0 && !b.leafless) for (const j of [1, 4, 7, 10, 13]) { p.dot(x + j, y - 1, c); p.dot(x + j + 1, y - 2, c); } }  // a box of plants
      p.rect(x, y, 16, 1, k === 0 ? e : l);
    }
  }
  // a board to stand on, and what holds it
  board(p, L, b, x) {
    if (x > VW || x + b.w < 0) return;
    const y = GY - b.h, c = L.near, m = mix(L.near, L.back, 0.45);
    if (b.place === 'harbour') { p.line(x + 4, y, x + b.w / 2, y - 26, m); p.line(x + b.w - 5, y, x + b.w / 2, y - 26, m); p.rect(x + b.w / 2, 0, 1, y - 26, m); }
    else for (const u of [5, b.w - 8]) { p.rect(x + u, y + 3, 2, b.h - 3, m); p.line(x + u, y + 14, x + u + (u < 9 ? 7 : -6), y + 3, m); }
    p.rect(x, y, b.w, 3, c); p.rect(x, y, b.w, 1, L.edge); p.rect(x, y + 3, b.w, 1, mix(L.back, 0, 0.3));
  }

  // ---- the smiley and its friend ----------------------------------------------------------------------------------------
  // the terrace at the end of the day: a rail, a table for two, a string of lamps that go on when the smiley comes
  friend(p, L, cam, w) {
    const x = w.day.home - cam;
    if (x > VW + 60) return;
    const lit = Math.min(1, this.lamps), d = mix(L.near, L.lamp, 0.16 * lit), top = mix(L.near, L.lamp, 0.2 + 0.5 * lit), rail = mix(L.near2, L.lamp, 0.06 * lit);
    // the rail of the quay
    p.rect(x - 24, GY - 15, 150, 1, rail); p.rect(x - 24, GY - 8, 150, 1, rail); for (let u = -24; u < 126; u += 15) p.rect(x + u, GY - 17, 2, 17, rail);
    // two posts and the string between them
    const a = x - 21, b = x + 94;
    for (const q of [a, b]) { p.rect(q, 13, 2, GY - 13, L.near); p.rect(q - 1, GY - 3, 4, 3, L.near); }
    const hang = (u) => Math.round(15 + 34 * (u - u * u));
    for (let u = 0; u < b - a; u++) p.dot(a + 1 + u, hang(u / (b - a)), L.near);
    for (let i = 0; i < 11; i++) {
      const u = (i + 0.5) / 11, q = Math.round(a + 1 + u * (b - a)), y = hang(u) + 1, on = this.lamps * 1.05 > u;
      if (on) { const h = mix(mix(L.top, L.mid, y / 50), 0xffe2b0, 0.32); p.rect(q - 2, y, 6, 2, h); p.rect(q - 1, y - 1, 4, 4, h); }
      p.rect(q, y, 2, 2, on ? 0xffefcf : rail);
    }
    const chair = (u, side) => { p.rect(u - 7, GY - 9, 14, 2, d); p.rect(u - 7, GY - 9, 14, 1, top); p.rect(u - 6, GY - 7, 1, 7, d); p.rect(u + 5, GY - 7, 1, 7, d); p.rect(side > 0 ? u + 6 : u - 8, GY - 23, 2, 23, d); p.rect(side > 0 ? u + 6 : u - 8, GY - 23, 2, 1, top); };
    chair(x, -1); chair(x + 58, 1);
    // the table: a cup, a candle, the loaf
    const m = x + 29;
    if (lit > 0.3) { const g = mix(L.far, L.low, 0.3); p.disc(m, GY - 24, 9, mix(g, 0xffb870, 0.1 * lit)); p.disc(m, GY - 24, 6, mix(g, 0xffb870, 0.26 * lit)); }
    p.rect(m - 17, GY - 14, 35, 2, d); p.rect(m - 17, GY - 14, 35, 1, top); p.rect(m, GY - 12, 2, 10, d); p.rect(m - 6, GY - 2, 14, 2, d);
    thing(p, 'cup', m - 11, GY - 19); thing(p, 'loaf', m + 11, GY - 19); thing(p, 'candle', m, GY - 20);
    const near = w.x > w.day.home - 110, sit = w.mode === 'sit', hop = near && !sit ? Math.max(0, Math.round(Math.sin(this.t * 7) * 1.4)) : 0;
    smiley(p, x + 58, GY - 9 - hop + 5, { face: -1, pose: 'sit', line: 0xc9c3c7, leg: Math.round(Math.sin(this.t * 3)), eyes: (this.t % 3.4) < 0.13 ? 'shut' : 'open', mouth: near && !sit ? 'open' : 'smile' });
  }

  figure(p, cam, w) {
    const x = w.x - cam, y = GY - Math.round(w.h), o = { face: w.face, tail: Math.max(-1, Math.min(1, this.tail)), eyes: this.blink < 0 ? 'shut' : 'open', look: [0, 0] };
    const moving = Math.abs(w.vx) > 6;
    if (w.mode === 'under') { smiley(p, x, y, { ...o, eyes: 'tight', mouth: 'o', pose: 'fall' }); return; }
    if (w.mode === 'wet') {
      const s = w.ground ? Math.round(Math.sin(w.modeT * 34) * 1.5) : 0;
      smiley(p, x + s, y, { ...o, eyes: 'tight', mouth: w.ground ? 'flat' : 'o', pose: w.ground ? 'stand' : 'jump', squash: w.ground && w.land < 0.06 ? 1 : 0 }); return;
    }
    if (w.mode === 'sit') { smiley(p, x, y + 5, { ...o, face: 1, pose: 'sit', leg: Math.round(Math.sin(this.t * 3.4)), mouth: 'open', eyes: this.blink < 0 ? 'shut' : 'open' }); return; }
    if (!w.ground) {
      const up = w.vh > 25;
      smiley(p, x, y, { ...o, pose: up ? 'jump' : 'fall', squash: w.vh > 60 ? -1 : 0, mouth: this.joy < 0.5 ? 'open' : up ? 'smile' : w.vh < -90 ? 'o' : 'smile', look: [0, up ? -1 : 1] }); return;
    }
    if (w.knees) { smiley(p, x, y, { ...o, squash: 2 }); return; }
    if (w.land < 0.11 && w.fell > 70) { smiley(p, x, y, { ...o, squash: w.land < 0.055 ? 3 : 1, mouth: this.joy < 0.5 ? 'open' : 'smile' }); return; }
    if (moving) { smiley(p, x, y, { ...o, frame: Math.floor(w.stride / 14 * 8) & 7, lean: this.lean > 0.6 ? w.face : 0, mouth: this.joy < 0.5 ? 'open' : 'smile' }); return; }
    // standing: it breathes, looks about, taps with a foot, and at last waves to whoever looks on
    const s = w.still, idle = { ...o };
    if (s > 5 && (s % 7) > 5) smiley(p, x, y, { ...idle, front: true, pose: 'wave', leg: (s * 5 | 0) % 2 ? 3 : 0, mouth: 'open' });
    else { idle.look = s > 1.6 && s % 4 < 0.8 ? [1, 0] : s > 1.6 && s % 4 < 1.6 ? [-1, 0] : [0, 0]; idle.leg = s > 2.4 && s % 4 > 2.4 ? Math.sin(s * 12) > 0 ? 1 : 0 : 0; smiley(p, x, y, { ...idle, bob: s % 1.6 < 0.8 ? 0 : 0 }); }
  }

  // ---- in front ------------------------------------------------------------------------------------------------------------
  rain(w) {
    const q = w.day.places[3], x = w.x;
    return Math.max(0, Math.min(1, Math.min((x - q.from + 70) / 90, (q.to - 60 - x) / 110)));
  }
  // the umbrella: it goes up when the rain begins
  umbrella(p, x, y, k, dir) {
    const c = 0x8d3751, l = 0xb4576f, i = 0x1c1b1f, w = Math.round(3 + 7 * k), h = Math.round(9 - 3 * k);
    p.rect(x + dir * 2, y - 24, 1, 6, 0xe9e4df);
    for (let j = 0; j < h; j++) { const q = Math.round(w * Math.sqrt(1 - ((h - 1 - j) / h) ** 2)); p.rect(x + dir * 2 - q - 1, y - 24 - h + j, 2 * q + 3, 1, i); p.rect(x + dir * 2 - q, y - 24 - h + j, 2 * q + 1, 1, c); if (k > 0.5 && q > 3) p.rect(x + dir * 2 - Math.round(q * 0.35), y - 24 - h + j, Math.round(q * 0.7) + 1, 1, l); }
    p.rect(x + dir * 2, y - 26 - h, 1, 2, i);
  }
  front(p, L, cam, w, rain) {
    if (rain > 0) {
      // it rains outside: from the wall of the workshop to the first house
      const P = w.day.places, b = (q) => Math.round((q.from - VW) * BACK + VW - cam * BACK), x0 = b(P[3]) + 1, x1 = b(P[4]) - 1;
      const n = Math.round(rain * 54), c = mix(L.low, 0xffffff, 0.4), c2 = mix(L.mid, L.low, 0.6), sx = w.x - cam, sy = GY - w.h;
      for (let i = 0; i < n; i++) {
        const v = 165 + at(i) * 60, y = Math.floor((at(i + 7) * 100 + this.t * v) % 100) - 12, x = Math.floor(((at(i + 13) * 220 - y * 0.5 - this.cam * (0.9 + at(i) * 0.3)) % 180 + 180) % 180) - 10;
        if (x < x0 || x > x1 || (Math.abs(x - sx) < 13 && y > sy - 34 && y < sy)) continue;         // it stays dry under its umbrella
        const len = i & 1 ? 6 : 4;
        if (y < GY - 2) for (let k = 0; k < len; k++) { if (y + k < GY) p.dot(x - (k >> 1), y + k, i & 1 ? c : c2); } else if (y < GY + 5) { p.dot(x - 2, GY - 2, c); p.dot(x + 1, GY - 2, c); p.dot(x, GY - 1, c); }
      }
    }
    for (const b of this.bits) {
      const x = Math.round(b.x - cam), y = Math.round(b.y), k = b.t / b.life;
      p.rect(x, y, b.s, b.s, b.c === 'drop' ? L.shine : b.c === 'spark' ? 0xffffff : mix(L.shine, L.back, 0.25 + 0.5 * k));
    }
  }
  // the counter at the upper right; what has been found flies there
  counter(p, L) {
    for (const f of this.flying) { const k = Math.min(1, f.t / 0.5), e = k * k * (3 - 2 * k); thing(p, f.kind, Math.round(f.x + (VW - 17 - f.x) * e), Math.round(f.y - Math.sin(k * Math.PI) * 12 + (10 - f.y) * e)); }
    if (!this.shown) return;
    const s = String(this.shown), hop = this.pop < 0.16 ? 1 : 0;
    number(p, this.shown, VW - 12 - (s.length * 5 - 1), 7 - hop, 0x1c1b1f, 0xfbf9f6);
  }
}
