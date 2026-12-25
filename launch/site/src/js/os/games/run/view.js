// The picture of "Run": 160 x 86 pixels, drawn twice as large. The smiley keeps its place and the world comes; the only red is the smiley.
// What may be taken has a white edge, what must be jumped over a dark one, what is only there has none.
import { mix } from '../../game/pen.js';
import { smiley, RED } from '../../game/smiley.js';
import { thing, number } from '../../game/things.js';
import { random } from '../../game/day.js';
import { KINDS, arc, abs, cos, floor, max, min, round, sin, sqrt, PI } from './course.js';
import { ART } from './sprites.js';
import { tones } from './tones.js';
import { Frame, VW, VH, GY, SX, p, L, t, scene, plan, stamp, smoke, sky, lights, far, behind, at } from './places.js';

const LAMPS = [37, 57, 76, 95, 115], LY = 79;                  // above the lamps of the card
const FRIEND = 0xc9c3c7, WHITE = 0xfbf9f6, INK = 0x1c1b1f, BERRY = 0x8d3751;
const swing = (t, a = 0.9) => round(sin(t * PI / 2) * a);      // to and fro in four beats
const over = (a, b, k) => a + (b - a) * k;

// The light of a year: where it stands when a hundred begins. In the next year every place has another light; the day between flies by.
const DAY = [0.02, 0.13, 0.26, 0.46, 0.6, 0.875, 0.955, 1, 1.09, 0, 0.11];
const hour = (k, end) => { const i = (k + floor(k / 10) * 4) % 10; return end ? (i === 8 ? 1.15 : DAY[i + 1]) : i || k < 10 ? DAY[i] : 0.11; };
export function dayAt(beat, from) {
  const h = floor(beat / 16), k = h + from, s = beat / 16 - h, now = over(hour(k), hour(k, 1), s), was = h ? hour(k - 1, 1) : now, e = min(1, s * 5);
  return was > 1.14 ? now : over(was, now, abs(was - now) < 0.02 ? 1 : e * e * (3 - 2 * e));
}

// the view that is being drawn, its round, and how far the picture has moved
let v, w, cam;
export class View {
  constructor(run) {
    this.pen = new Frame(VW, VH); this.w = run; this.r = random(run.c.seed ^ 0x2f6e2b1);
    this.bits = Array.from({ length: 64 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, g: 0, t: 9, life: 0, s: 1, c: 0 })); this.nb = 0;
    this.fly = LAMPS.map(() => ({ t: 9, kind: '', x: 0, y: 0, to: 0 }));
    this.places = []; this.kept = LAMPS.map(() => ({ place: '', s: 0 })); this.o = { look: [0, 0], face: 1 };
    Object.assign(this, { day: 0, land: 9, fell: 0, joy: 9, blink: 2, pop: 9, shake: 0, friendX: -30, gone: null, lead: 24, paper: 9, away: 0, hole: 0, sat: 0 });
  }
  bit(x, y, vx, vy, g, life, s, c) { Object.assign(this.bits[this.nb = (this.nb + 1) & 63], { t: 0, x, y, vx, vy, g, life, s, c }); }
  dust(n, x, h, k = 1) { const r = this.r; while (n--) this.bit(x + (r() - 0.5) * 8, GY - 1 - h, (r() - 0.7) * 38 * k, -r() * 18 * k, 24, 0.2 + r() * 0.2, r() < 0.5 ? 2 : 1, 0); }
  drops(n, x, h) { const r = this.r; for (let i = 0; i < n; i++) { const a = -PI * (0.12 + 0.76 * (i + r() * 0.6) / n); this.bit(x, GY - 1 - h, cos(a) * (28 + r() * 26), sin(a) * (60 + r() * 45), 260, 0.7, r() < 0.4 ? 2 : 1, 1); } }
  sparks(x, y, n = 6, k = 34, c = 2, life = 0.22, g = 0) { for (let i = 0; i < n; i++) { const a = i * 2 * PI / n + 0.4; this.bit(x + cos(a) * 7, y + sin(a) * 7, cos(a) * k, sin(a) * k, g, life, c > 2 ? 2 : 1, c); } }

  // one step of 1/60 s: what has happened becomes dust, drops and light
  update(dt, out) {
    const w = this.w, r = this.r, { x, h } = w;
    this.land += dt; this.joy += dt; this.pop += dt; this.paper += dt;
    for (const e of out) switch (e.type) {
      case 'jump': this.dust(3, x - 3, h, 0.9); break;
      case 'land': this.fell = e.speed; if (e.speed > 60) { this.land = 0; this.dust(min(6, 1 + e.speed / 45 | 0), x, h); } break;
      case 'near': this.sparks(x, GY - h, 4, 26); break;
      case 'take': { const q = e.q, y = GY - q.h; this.joy = 0; Object.assign(this.fly.find((f) => f.t > 1) ?? this.fly[0], { t: 0, kind: q.kind, x: q.x - x + SX, y, to: (w.lamps + 4) % 5 }); this.sparks(q.x, y); break; }
      case 'hundred': this.pop = 0; if (e.n % 10 === 0) this.paper = 0; break;
      case 'record': this.joy = 0; this.sparks(x + 6, GY - 24, 14, 50, 3, 0.7, 60); break;
      case 'friend': this.friendX = -14; this.joy = 0; break;
      case 'off': this.away = 0.01; break;
      case 'saved': this.gone = { x, h: e.h }; this.friendX = -30; this.shake = 0.12; break;
      case 'hit': {
        const q = e.hit, F = w.c.floors; this.shake = 0.2; this.sat = q.kind === 'puddle' ? max(0, min(12, q.x + q.w / 2 - x - 2)) : -5;
        if (q.kind === 'puddle') this.drops(16, x, h); else if (q !== 'fall') { this.dust(6, x + 5, h + 6, 1.4); this.sparks(x + 9, GY - h - 10, 5, 46, 0); } else {
          let i = 0; while (F[i + 2] && F[i + 1].x0 < x - 9) i++;
          this.hole = (F[i].x1 + F[i + 1].x0) / 2; if (F[i].place === 'harbour') this.drops(18, x, -4);
        }
      }
    }
    for (const b of this.bits) if (b.t < b.life) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.c === 1 && b.y > GY + 6) b.t = 9; }
    for (const f of this.fly) f.t += dt;
    if (this.away) this.away += dt;
    if ((this.blink -= dt) < -0.12) this.blink = 1.4 + r() * 3;
    this.shake = max(0, this.shake - dt);
    if (w.friend) this.friendX += (SX - 17 - this.friendX) * min(1, dt * 5);
    // the friend who shows the way: ahead, off and away after the first hundred; or, when it is over before, back again
    if (w.c.guide && this.lead < 140) this.lead += w.over ? w.modeT < 0.7 ? 0 : max(-70 * dt, this.sat + 29 - this.lead) : w.beat < 13.5 ? (40 - this.lead) * dt * 2 : (this.lead - 30) * dt * 1.6;
    if (w.b.ground && w.speed > 2.2 && !w.over && w.n % 14 === 0) this.dust(1, x - 5, h, 0.7);
  }

  draw() {
    v = this; w = v.w;
    const c = w.c, day = v.day = dayAt(w.beat, c.from), P = v.places;
    scene(v.pen, tones(day), w.beat + (w.over ? w.modeT * 2 : 0)); cam = floor(w.x) - SX + (v.shake > 0 ? (floor(v.shake * 60) >> 1) % 2 * 2 - 1 : 0);
    // the places in view, from left to right
    P.length = 0;
    for (const f of c.floors) if (!P.length || P[P.length - 1].place !== f.place) { const k = v.kept[P.length]; k.place = f.place; k.s = X(f.x0); P.push(k); }
    sky(); lights(day);
    if (L.dark > 0.5 && v.pop < 0.5) for (let i = 0; i < 9; i++) p.dot(150 - v.pop * 150 + i, 8 + v.pop * 34 - (i >> 1), i ? L.star2 : L.star);      // a shooting star for every hundred
    far(P); behind(P);
    ground();
    for (const x of c.posts) if (seen(X(x))) { post(X(x), under(x)); birds(x); }
    for (const a of c.arches) if (seen(X(a.x)) && c.place(a.k) !== 'flight') arch(X(a.x), a);
    if (w.bestAt) flag(X(c.at(w.bestAt)));
    shadow(w.x, w.h);
    for (const q of c.items) { const x = X(c.left(q, w.n)); if (seen(x)) item(q, x); }
    for (const q of c.things) {
      const x = X(q.x), y = GY - round(q.h) + round(sin(t * PI + q.id) * 1.1); if (q.taken || !seen(x)) continue;
      thing(p, q.kind, x, y); if ((t + at(q.id) * 4) % 4 < 0.25) p.dot(x - 4 + floor((t * 4 % 1) * 8), y - 4, 0xffffff);
    }
    flight(); friends(); figure();
    for (const b of v.bits) if (b.t < b.life) p.rect(X(b.x), round(b.y), b.s, b.s, L.bits[b.c]);
    weather(); board();
  }
}
const X = (x) => round(x) - cam, seen = (x) => x > -40 && x < VW + 40;
// what one stands on at x
function under(x) { const F = w.c.floors; let i = F.length - 1; while (i && F[i].x0 > x) i--; return F[i]; }

// ---- the ground ------------------------------------------------------------------------------------------------------------------------
function ground() {
  const F = w.c.floors;
  p.rect(0, GY, VW, 16, L.near2);
  for (let i = 0; i < F.length; i++) {
    const f = F[i], n = F[i + 1], q = f.place, a = X(f.x0), b = min(999, X(f.x1)), x0 = max(0, a), x1 = min(VW, b), k = x1 - x0, y = GY - f.h, snow = q === 'snow', top = snow ? L.snow : L.edge;
    if (n && b < VW && X(n.x0) > 0 && q !== 'flight') gap(b, X(n.x0), q === 'harbour', f.wide);
    if (k <= 0) continue;
    p.rect(x0, y, k, 16, snow ? L.snow2 : L.ground); p.rect(x0, y, k, 1, top); p.rect(x0, y + 1, k, 1, snow ? top : mix(top, L.ground, 0.55));
    if (q === 'harbour') { p.rect(a, y, 5, 2, L.edge); p.rect(a, y + 2, 2, 14, L.ground3); p.rect(b - 5, y, 5, 2, L.edge); p.rect(b - 2, y + 2, 2, 14, L.ground3); }
    if (q === 'roofs') { p.rect(x0, y + 1, k, 4, L.tile); p.rect(x0, y + 5, k, 1, L.near); p.rect(x0, y + 6, k, 30, L.wall); }
    for (let x = x0; x < x1; x++) {
      const u = x + cam, r = at(u);
      if (q === 'street') { const j = u % 8, l = (u + 4) % 8; if (j > 1 && j < 6) p.dot(x, y + 3, L.ground3); if (l > 1 && l < 6) p.dot(x, y + 6, L.ground3); if (u % 30 === 0) p.rect(x, y + 9, 1, 7, L.ground2); p.dot(x, y + 9, L.ground2); }
      if (q === 'park') { if (r < 0.1) p.dot(x, y - 1, L.b); else if (r < 0.2) p.rect(x, y + 3 + floor(at(u + 9) * 3), 2, 1, L.bloom); else if (r < 0.3) p.dot(x, y + 8 + floor(at(u + 5) * 7), L.ground3); }
      if (snow) { p.rect(x, y - (at(u >> 2) < 0.4 ? 1 : 0), 1, 7 + round(1.6 * sin(u * 0.11) + sin(u * 0.043)), top); if (r < 0.05) p.rect(x, y + 10 + floor(at(u + 3) * 5), 3, 1, top); }
      if (q === 'harbour') { if (u % 19 === 0) p.rect(x, y + 2, 1, 6, L.ground2); if ((u + 9) % 19 === 0) p.rect(x, y + 9, 1, 7, L.ground2); p.dot(x, y + 8, L.ground2); if ((u * 5) % 23 < 2) p.dot(x, y + 4, L.ground3); }
      // tiles, the gutter, and the wall below with the windows of those who are still awake
      if (q === 'roofs') { const j = u % 21; if (u % 5 === 0) p.rect(x, y + 1, 1, 3, L.tile2); if (u % 5 < 3) p.dot(x, y + 4, L.tile2); if (j < 6 && j !== 3 && u - j > f.x0 + 8 && u - j < f.x1 - 14) p.rect(x, y + 9, 1, 7, at(u - j) < 0.5 ? L.pane : L.near); }
    }
  }
}
// between two roofs, between two quays; in a wide one something swims or hangs, so that one sees at its beginning that it is wide
function gap(a, b, water, wide) {
  const s = floor(t * 2);
  if (water) p.rect(a, GY + 4, b - a, 16, L.sea); else { p.rect(a, GY, b - a, 16, L.h); p.rect(a, GY + 8, b - a, 8, mix(L.h, L.low, 0.5)); }
  for (let x = max(0, a); x < min(VW, b); x++) {
    const u = x + cam, i = x - a, y = GY + 1 + round(4 * sin(i / (b - a) * PI)), k = i >> 3;
    if (water) { if (sin(u * 0.55 + t * PI) > 0.3) p.dot(x, GY + 4, L.low); if ((u + s) % 11 < 4) p.dot(x, GY + 8, L.h); if ((u + 5 - s) % 13 < 4) p.dot(x, GY + 12, L.f); continue; }
    if (u % 9 < 2) p.dot(x, GY + 11, L.l);
    if (wide) { p.dot(x, y, L.b); if (i & 7 && k * 8 < b - a - 8) p.rect(x + swing(t + k), y + 1, 1, 4 + k % 3 * 2, k & 1 ? L.r : L.c); }
  }
  if (wide && water) put('boat', a + 7, GY + 6 + swing(t));
}
// the clouds under the paper plane, a whale in them, and the plane: it waits at the end of the roof, and flies on alone
function flight() {
  const f = w.c.flights[0], y = GY - round(w.h), s = v.away; if (!f) return;
  const a = X(f.x0), b = X(f.x1), k = (w.n - f.n0) / (f.n1 - f.n0) * 2 - 0.5;
  if (k > 0 && k < 1) for (let i = 0; i < 40; i++) for (let j = 0; j < 12; j++) { const c = WHALE[j][i]; if (c !== '.') p.dot(170 - k * 210 + i, GY + 4 + j - round(26 * sin(min(1, max(0, k * 1.6 - i / 66)) * PI)), c === 'a' ? L.whale : c === 'k' ? L.d : L.shine); }
  for (let x = max(0, a); x < min(VW, b + 28); x++) for (let i = 0; i < 3; i++) { const u = x + cam * (1 + i * 0.35), e = max(0, x - b), h = GY + i * 7.5 + e * e / 18 - round(3 + 4 * abs(sin(u * 0.06 + i * 2)) + 3 * abs(sin(u * 0.137 + i))); p.rect(x, h, 1, 30, L.cloud[i]); if (!i) p.dot(x, h, L.shine); }
  if (w.mode === 'flight') p.art(ART.wing, SX - 19, y - 4, L.ink); else if (w.n < f.n0) p.art(ART.wing, a - 23, GY - 4, L.ink); else if (s < 3) p.art(ART.wing, SX - 19 + s * s * 60, y - 4 - s * 40, L.ink);
}
const WHALE = [
  '......aaaaaaaaaaaaa.....................',
  '...aaaaaaaaaaaaaaaaaaaa..............aa.',
  '..aaaaaaaaaaaaaaaaaaaaaaaaa.........aaa.',
  '.aaaaaaaaaaaaaaaaaaaaaaaaaaaaa....aaaa..',
  '.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa...',
  'aaaaakaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa....',
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa...',
  'wwwwwaaaaaaaaaaaaaaaaaaaaaaaaaa...aaaa..',
  '.wawawwwwaaaaaaaaaaaaaaaaaa.........aaa.',
  '.wawawawawwwwaaaaaaaa.................a.',
  '..wawawawawww...........................',
  '....wwwwwww.............................'];
// a post at every bar: the beat of the way; on the roofs it is an aerial
const POST = plan('n0,26,2,44 n-1,67,4,3 n-3,21,8,1 n-1,20,4,1'), MAST = plan('n-4,24,10,1 n-6,28,14,1 n-8,32,18,1');
function post(x, f) {
  if (f.place === 'flight') return;
  if (f.place === 'roofs') { stamp(MAST, x); p.rect(x, 20, 2, GY - 20 - f.h, L.n); return; }
  stamp(POST, x); p.rect(x - 2, 22, 6, 4, L.warm > 0.25 ? L.l : L.b); if (f.place === 'snow') p.rect(x - 3, 21, 8, 1, L.snow);
}
// small birds beside every second post; they fly up when somebody comes running
function birds(x) {
  for (let i = 0; i < 4 && at(floor(x)) > 0.4; i++) {
    const r = at(floor(x) + i), b = floor(x + 9 + i * 7 + r * 4), f = under(b), d = SX + 34 + i * 3 - b + cam, s = d > 0 ? d + (w.over ? w.modeT * 90 : 0) : 0, u = X(b) + round(s * 1.4), y = GY - f.h - 2 - round(s * (0.6 + r * 0.4)), k = floor(s / 5) & 1 ? 1 : -1;
    if (f.place === 'flight' || f.x1 < b + 4) continue;
    if (s) { p.rect(u, y, 2, 1, L.n); p.dot(u - 1, y + k, L.n); p.dot(u + 2, y + k, L.n); } else { p.rect(u, y, 3, 2, L.n); p.dot(u + 3, y - ((t * 2 + r * 8 | 0) % 4 ? 1 : -1), L.n); }
  }
}
// every hundred: a string of lamps, which go on as the smiley passes
const POLES = plan('n-27,14,2,56 n-28,67,4,3 n26,14,2,56 n25,67,4,3');
function arch(x, a) {
  const k = w.beat - a.k * 16 - 16, n = a.n > 999 ? 23 : 18, l = x - (n >> 1), y = 22 + (v.pop < 0.5 && abs(k) < 1.2 ? round(sin(v.pop * 25)) : 0);
  stamp(POLES, x);
  for (let u = 0; u < 53; u++) {
    const s = round(17 + u * (52 - u) / 113), q = x - 26 + u; p.dot(q, s, L.n);
    if (u % 7 === 3 && abs(u - 26) > 9) { const on = k > u / 52 - 0.5; if (on) { p.rect(q - 2, s + 1, 5, 2, L.glow); p.rect(q - 1, s, 3, 4, L.glow); } p.rect(q, s + 1, 1, 2, on ? 0xffefcf : L.b); }
  }
  p.rect(l, y, n, 10, BERRY); p.rect(l + 1, y + 1, n - 2, 8, WHITE); number(p, a.n, l + 2, y + 2, INK, WHITE);
}
// where the best round of this visit ended
function flag(x) { if (!seen(x)) return; p.rect(x, GY - 27, 1, 27, INK); for (let i = 0; i < 9; i++) p.rect(x + 1 + i, GY - 26 + round(sin(t * PI + i * 0.7) * 0.8 + i * 0.15), 1, 6 - (i >> 1 & 1), i < 8 ? BERRY : INK); p.dot(x, GY - 28, WHITE); }
// where one will come down
function shadow(x, h) { const f = under(x), s = h - f.h, r = max(3, 8 - s / 8 | 0); if (s > 2 && x < f.x1 && f.place !== 'flight') p.rect(X(x) - r, GY - f.h, 2 * r + 1, 1, L.ground3); }

// ---- what is in the way --------------------------------------------------------------------------------------------------------------------
// what one has run into comes to sit on one's head; and what stays where it was. All others send a bird
const FINDS = { puddle: ['boat', 'puddle'], cat: ['asleep'], cats: ['kitten', 'cat'], hedgehog: ['small'], hedgehogs: ['small', 'hedgehog'], parcel: ['parcel'], tower: ['present', 'parcel'], high: ['plane'], low: ['plane'], snowman: ['hat', 'bald'], comes: ['asleep', 'bike'], fir: ['cap', 'fir'], firs: ['cap', 'firs'], snowball: ['cap'] };
// a drawing whose feet stand at y
function put(a, x, y) { const r = ART[a]; p.art(r, x, y - r.length, L.ink); }
// two or three of a kind: who else, and where
const MORE = { cats: ['kitten', 15], hedgehogs: ['small', 13, 20], bollards: ['bollard', 15], chimneys: ['chimney', 10], firs: ['fir', 13] };
function item(q, x) {
  let k = q === w.cause && w.modeT > 0.07 && FINDS[q.kind] ? FINDS[q.kind][1] : q.kind;
  const y = GY - q.base, two = floor(t * 2) & 1, n = q.w, more = MORE[k];
  if (more) { for (let i = 1; i < more.length; i++) put(more[0], x + more[i], y); if (k === 'bollards') for (let i = 0; i < 7; i++) p.dot(x + 8 + i, y - 7 + round(3 * sin(i / 6 * PI)), INK); k = k.slice(0, -1); }
  if (k === 'puddle') {
    // water: a dark rim, a cool face, and a light that runs over it
    const g = round((sin(t * PI / 2 + q.id) + 1) * (n - 11) / 2);
    p.rect(x + 1, y - 1, n - 2, 1, L.water2); p.rect(x - 1, y, n + 2, 4, INK); p.rect(x, y, n, 3, L.water); p.rect(x + 2, y + 3, n - 4, 1, L.water); p.rect(x + 2, y + 4, n - 4, 1, INK);
    p.rect(x + 3 + g, y + 2, 5, 1, L.water2); p.rect(x + 2 + (g + (n >> 1)) % (n - 6), y + 1, 3, 1, L.water2); if (q.wide) put('boat', x + 5, y + 1 + swing(t + q.id));
  } else if (k === 'snowball') { p.disc(x + 5, y - 6, 5.4, INK); p.disc(x + 5, y - 6, 4.4, L.ink.W); for (let i = 0; i < 3; i++) p.dot(x + 5 + round(cos(i * 2.1 - t * 3) * 2.6), y - 6 + round(sin(i * 2.1 - t * 3) * 2.6), L.ink.g); }
  else if (k === 'bike' || k === 'comes') bike(x, y - 6, k === 'comes');
  else if (k === 'high' || k === 'low') put(w.c.place(floor(w.c.beats[round(q.n)] / 16)) === 'harbour' ? two ? 'gull' : 'gull2' : 'plane', x, y - KINDS[k].hit[2] + 2 - round(sin(t * PI) * 0.9));
  else if (k) { put(k === 'cat' && floor(t + q.id) & 1 || k === 'hedgehog' && two ? k + 2 : k, x, y); if (k === 'chimney') smoke(x + 4, y - 18, t * 0.5, 10, 14, L.g2); }
}
const BIKE = plan('U5,0,8,-8 U6,0,9,-8 U8,-6,17,-6 U8,-5,13,0 U13,0,17,-7 U13,0,20,0 U17,-6,20,0 k15,-9,6,2 k6,-10,4,1 k5,-9,1,1 k12,-1,3,3'), BASKET = plan('k-3,-9,9,6 c-2,-8,7,4 d-1,-8,1,4 d1,-8,1,4 d3,-8,1,4');
function bike(x, y, comes) {
  for (let u = 5; u < 21; u += 15) { p.ring(x + u, y, 5, INK); for (let i = 0; i < 2; i++) { const s = i * 1.57 - (comes ? t * 4 : 0.6), c = round(cos(s) * 4), d = round(sin(s) * 4); p.line(x + u - c, y - d, x + u + c, y + d, L.ink.s); } p.dot(x + u, y, INK); }
  stamp(BIKE, x, y, L.ink); if (comes) { put('cat', x - 5, y - 8); stamp(BASKET, x, y, L.ink); }
}

// ---- the smiley and its friend ---------------------------------------------------------------------------------------------------------------
// line: the colour of its edge
function who(line) { const o = v.o; o.frame = null; o.pose = 'stand'; o.eyes = v.blink < 0 ? 'shut' : 'open'; o.mouth = v.joy < 0.5 ? 'open' : 'smile'; o.lean = o.squash = o.leg = o.look[0] = o.look[1] = 0; o.tail = -1; o.line = line; o.face = 1; o.front = false; return o; }
const show = (x, h, o) => smiley(p, x, GY - round(h), o);
// it runs, or it is in the air: fast is how fast upwards, null on the ground
function runs(x, h, fast, beat, o, land = 9) {
  if (fast !== null) { o.pose = fast > 25 ? 'jump' : 'fall'; o.squash = fast > 100 ? -1 : 0; o.look[1] = fast > 25 ? -1 : 1; if (fast < -200) o.mouth = 'o'; }
  else if (land < 0.09) o.squash = land < 0.04 ? 3 : 1;
  else { o.frame = floor(beat * 16) & 7; o.lean = 1; }
  o.look[0] = 1; show(x, h, o);
}
function sits(x, h, beat, o) { o.pose = 'sit'; o.leg = floor(beat * 2) & 1 ? 1 : -1; o.lean = 1; o.mouth = 'open'; show(x, h, o); }
// flat on the ground, the legs before it
function rests(x, y, o) { if (!o.squash) o.squash = 3; smiley(p, x, y, o); for (let i = 0, c = o.line, f = o.face; i < 2; i++) p.rect(x + f * (i ? 13 : 11) - (i ? 1 : 3), y - 2 - i * 2, i ? 2 : 6, 2, c); }
function waves(x, h, beat, o) { o.front = true; o.pose = 'wave'; o.leg = floor(beat * 4) & 1 ? 3 : 0; o.mouth = 'open'; show(x, h, o); }
function figure() {
  const b = w.b, o = who(w.safe > 0 && (w.n >> 2) & 1 ? 0xffb9a8 : RED);
  if (w.over) ends(o); else if (w.mode === 'flight') sits(SX + 3, b.h, t, o); else if (w.speed < 0.2 && b.ground) show(SX, b.h, o); else runs(SX, b.h, b.ground ? null : b.v, t, o, v.fell > 60 ? v.land : 9);
}
function friends() {
  const c = w.c, g = v.gone, tr = w.trail, x = round(v.friendX), late = max(1, min(60, round((SX - x) / max(0.5, w.speed)))), h = tr[(w.n - late) & 63], up = (h - tr[(w.n - late - 1) & 63]) * 60;
  // the one who has taken one's place sits there and waves
  if (g && X(g.x) > -14) waves(X(g.x), g.h, t, who(FRIEND));
  // the one who runs along goes the same way, a little later
  if (w.friend && !w.over) if (w.mode === 'flight') sits(SX - 14, w.h - 1, t + 0.5, who(FRIEND)); else runs(x, h, w.n > late && abs(up) > 12 ? up : null, t + 0.2, who(FRIEND));
  // the very first time a friend runs ahead and shows how it is done
  if (c.guide && v.lead < 130) {
    const a = arc(30, 9), o = who(FRIEND), s = w.x + v.lead, X = SX + v.lead; let q = c.cues.length; while (q > 0 && c.cues[q - 1] > s) q--;
    const i = q ? round((s - c.cues[q - 1]) / 1.5) : 99, y = i < a.length - 4 ? max(0, a[i]) : 0;
    if (w.over && w.modeT > 0.7) { o.face = -1; if (v.lead > v.sat + 29) runs(X, 0, null, w.modeT * 2.4, o); else rests(X, GY, o); }
    else if (w.beat < 0.4) waves(X, 0, t * 3, o); else runs(X, y, y > 0 ? a[i + 1] > y ? 60 : -60 : null, t + 0.1, o);
  }
}

// ---- the end: never cruel. It sits where it has come to, what it has run into sits on its head, and it falls asleep ----------------------------------
function ends(o) {
  const m = w.modeT, hit = w.cause, k = hit.kind, sleep = m > 2.2, base = hit.base ?? 0;
  o.tail = 0; o.eyes = sleep || v.blink < 0 ? 'shut' : m < 0.35 ? 'tight' : 'open'; o.mouth = m < 0.35 ? 'o' : m < 1.5 ? 'open' : 'smile';
  let x = SX, y = GY - base;
  if (m < 0.07) { o.pose = 'fall'; show(x, w.h, o); return; }
  if (hit === 'fall') {
    x = round(over(SX, v.hole - cam, min(1, m * 4)));
    if (under(v.hole).place === 'harbour') {
      // it comes up again with a lifebelt
      const s = GY + 5 + swing(t); y = s + 5 + round(max(0, 0.45 - m) * 60);
      smiley(p, x, y, o); p.rect(x - 12, s - 3, 25, 5, INK); p.rect(x - 11, s - 2, 23, 3, WHITE); for (let u = -10; u < 7; u += 8) p.rect(x + u, s - 2, 4, 3, BERRY);
      p.rect(x - 13, s + 1, 27, 20, L.sea); p.rect(x - 13, s + 1, 27, 1, L.water2);
    } else {
      // an umbrella opens, and it hangs there and sways
      const r = 4 + 9 * min(1, m * 5); y = GY + 3 - round(min(1, m * 2) * 4) + swing(t); x += swing(t / 2 + 1, 2.4); o.pose = 'fall'; smiley(p, x, y, o); p.rect(x, y - 24, 1, 5, WHITE); p.rect(x, y - 33, 1, 2, INK);
      for (let j = 0; j < 7; j++) { const q = round(r * sqrt(1 - ((6 - j) / 7) ** 2)), s = y - 31 + j; p.rect(x - q - 1, s, 2 * q + 3, 1, INK); p.rect(x - q, s, 2 * q + 1, 1, BERRY); if (q > 3) p.rect(x - round(q * 0.35), s, round(q * 0.7) + 1, 1, 0xb4576f); }
    }
    y -= 4;
  } else {
    // it slides on into the middle of the puddle, or is thrown back a little; then the thing comes down on its head
    const wet = k === 'puddle', a = FINDS[k]?.[0] ?? 'bird', late = wet || a === 'bird', m0 = late ? 1 : 0.07, e = min(1, (m - m0) / (late ? 0.8 : 0.5)), hop = m < 0.3 ? round(max(sin(m / 0.3 * PI) * (wet ? 3 : 5), (w.h - base) * (1 - (m / 0.3) ** 2))) : 0;
    x += round(v.sat * min(1, m * (wet ? 3 : 8)));
    o.squash = hop ? 0 : e === 1 && m < m0 + (late ? 0.9 : 0.6) ? 4 : sleep ? 2 + (floor(t / 2) & 1) : 3; if (e === 1 && !sleep) o.look[1] = -1;
    if (hop) smiley(p, x, y - hop, o); else rests(x, y, o);
    if (wet) { p.rect(x - 12, y, 25, 2, L.water); p.rect(x - 11 + (floor(t) & 1), y, 7, 1, L.water2); p.rect(x + 5, y + 1, 8, 1, L.water2); }
    if (e > 0) { const top = y - 19 + o.squash - hop; put(a, round(over(x + (late ? 60 : 9), x - (ART[a][0].length >> 1), e) + (wet ? sin(e * 9) * 8 * (1 - e) : 0)), round(over(top - (late ? 40 : -14), top + 1, e) - sin(e * PI) * (late ? 0 : 24))); }
  }
  for (let i = 0; i < 2 && sleep; i++) { const s = (t * 0.25 + i / 2) % 1, u = w.c.guide && v.lead < 130 ? x - 16 - round(s * 8) : x + 12 + round(s * 8), z = y - 11 - round(s * 15); if (s < 0.9) { p.rect(u - 1, z - 1, 6, 6, WHITE); p.rect(u, z, 4, 1, INK); p.dot(u + 2, z + 1, INK); p.dot(u + 1, z + 2, INK); p.rect(u, z + 3, 4, 1, INK); } }
}

// ---- petals in the park, flakes over the snow, a shower when the day is grey, and paper for a thousand ------------------------------------------------------------------
const wrap = (x) => floor(((x % 172) + 172) % 172) - 6;
function weather() {
  const wet = min(1, 5 - abs(v.day - 0.685) * 80), P = v.places, s = v.paper;
  if (s < 4) for (let i = 0; i < 60; i++) { const y = floor(s * (50 + at(i + 9) * 30) - at(i) * 80), k = floor(s * 9 + i) & 1; if (y < GY) p.rect(wrap(at(i + 13) * 220 + sin(s * 3 + i) * 6 - cam * 0.2), y, 3 - k, 1 + k, i & 1 ? BERRY : i & 2 ? WHITE : 0xf6c98a); }
  for (let i = 0; i < 44 * wet; i++) { const y = floor((at(i + 7) * 90 + t * (80 + at(i) * 30)) % 90) - 10, x = wrap(at(i + 13) * 220 - y * 0.5 - cam * 1.1); if (y < GY - 5) p.line(x, y, x - 2, y + 4, i & 1 ? L.star : L.shine); else if (y < GY + 3) { p.dot(x - 2, GY - 2, L.shine); p.dot(x + 1, GY - 1, L.shine); } }
  for (let j = 0; j < P.length; j++) {
    const q = P[j], snow = q.place === 'snow', end = P[j + 1]?.s ?? VW;
    for (let i = 0; i < (snow ? 22 : q.place === 'park' ? 9 : 0); i++) { const k = 0.9 + at(i) * 0.6, x = wrap(at(i + 7) * 400 - cam * k - t * 5 + sin(t * 1.3 + i) * 3), y = floor((at(i + 20) * 90 + t * (snow ? 9 : 5) * k) % 74); if (x > q.s && x < end) p.rect(x, y, snow && i % 3 ? 1 : 2, 1, snow ? L.white : i & 1 ? L.bloom2 : L.bloom); }
  }
}
// ---- what one has: the points at the upper right, the lamps at the lower edge; after the end the shelf has the place for itself -----------------------
function board() {
  const n = w.friend ? 5 : w.lamps, s = w.score, y = LY + (w.over ? round(w.modeT ** 2 * 90) : 0), q = v.pop;
  for (let i = 0; i < 5; i++) {
    const x = LAMPS[i], on = i < n !== (q < 0.7 && abs(q / 0.12 - i) < 1);
    p.rect(x - 2, y - 1, 5, 5, INK); p.rect(x - 1, y, 3, 3, on ? 0xffe9c4 : 0x5a5158); if (on) p.dot(x - 1, y, 0xffffff);
  }
  for (const f of v.fly) if (f.t < 0.36) { const k = f.t / 0.36, e = k * k * (3 - 2 * k); thing(p, f.kind, round(over(f.x, LAMPS[f.to], e)), round(over(f.y, LY, e) - sin(k * PI) * 9)); }
  if (!w.over && w.n) number(p, s, VW - 6 - (s > 999 ? 4 : s > 99 ? 3 : s > 9 ? 2 : 1) * 5, 7 - (q < 0.1 ? 1 : 0), w.record || (q < 1.1 && floor(q * 7) % 2 === 0) ? BERRY : INK, WHITE);
}
