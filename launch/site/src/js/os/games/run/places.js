// What passes behind the run: a year in one day. Five places in calm tones, the lighter the farther away, so that the way in front of
// them can always be read: the street in the morning, the park in blossom, the harbour in the evening, the roofs by night, the snow at
// first light; and between the roofs and the snow the sky. Far things move slowly, near ones faster; what moves by itself, moves on the beat.
import { Pen, mix } from '../../game/pen.js';
import { abs, cos, floor, max, min, round, sin, PI } from './course.js';

export const VW = 160, VH = 86, GY = 70, SX = 38;
const FAR = 0.16, BACK = 0.5;
// a number of its own for every place in a pattern
export const at = (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };
// where a border lies on the screen in a layer that moves f times as fast as the ground: it comes in together with that of the ground
const edge = (s, f) => round(VW - (VW - s) * f);

// a pen that can be told where to stop: nothing is drawn right of `end`, so that each place keeps to its own ground
export class Frame extends Pen {
  constructor(w, h) { super(w, h); this.end = w; }
  dot(x, y, c) { if (x < this.end) super.dot(x, y, c); }
  rect(x, y, w, h, c) { super.rect(x, y, min(w, this.end - x), h, c); }
}
// The picture that is being drawn: its pen, its colours, its time in beats. Set by scene(), so that the small functions here and in view.js do
// not have to hand them on to one another.
export let p, L, t;
export function scene(pen, tones, beat) { p = pen; L = tones; t = beat; }

// A drawing of rectangles, each with the letter of its colour (tones.js), x, y, width and height; a capital letter is a line between two points
export const plan = (s) => s.split(' ').map((q) => { const c = q[0].toLowerCase(); return [c, c !== q[0], ...q.slice(1).split(',').map(Number)]; });
export function stamp(a, x, y = 0, C = L) {
  for (let i = 0; i < a.length; i++) { const q = a[i], u = x + q[2], v = y + q[3]; if (q[1]) p.line(u, v, x + q[4], y + q[5], C[q[0]]); else p.rect(u, v, q[4], q[5], C[q[0]]); }
}
export function smoke(x, y, t, wide, high, c) { for (let k = 0; k < 4; k++) { const s = (t + k / 4) % 1; p.rect(x + round(s * wide + sin(t * 3 + k) * 1.3), y - round(s * high), s > 0.4 ? 4 : 3, 2, c); } }

// ---- sky ---------------------------------------------------------------------------------------------------------------------------
export function sky() {
  for (let i = 0; i < 9; i++) { p.rect(0, i * 8, VW, 8, L.sky[i]); if (i) p.veil(0, i * 8 - 1, VW, 1, L.sky[i]); }
  // stars, when it is dark enough; now and then one blinks
  if (L.dark > 0.2) for (let i = 0; i < 26; i++) { const on = L.dark * 1.5 - at(i + 3); if (on > 0) p.dot(3 + at(i + 40) * 154, 2 + at(i + 80) * 42, (t * 0.5 + at(i) * 7) % 7 < 0.4 ? L.sky[4] : on > 0.5 ? L.star : L.star2); }
}
// day: 0 first light ... 1 night, on to 1.15: the next first light
export function lights(day) {
  if (day < 0.9) { const s = (day + 0.02) / 0.9, x = round(18 + s * 128), y = round(57 - sin(min(1, s) * PI) * 45); p.disc(x, y, 10.5, L.halo); p.disc(x, y, 7.5, L.sun); }
  if (day > 0.86) {
    const y = round(46 - min(1, (day - 0.86) / 0.08) * 28 + max(0, day - 1.02) * 260);
    if (y < 80) for (let j = -8; j < 9; j++) for (let i = -8; i < 9; i++) if (i * i + j * j < 70 && (i + 4) ** 2 + (j + 2) ** 2 > 47) p.dot(112 + i, y + j, L.moon);
  }
}

// ---- far away: hills, a sea, a town, mountains. A line of heights that changes from place to place, and a lower one before it ---------------
let low = 0;
const hills = {
  street(u) { low = 8 + 4 * sin(u * 0.063 + 2) + 2 * sin(u * 0.13); return 13 + 5 * sin(u * 0.041) + 3 * sin(u * 0.083 + 1); },
  park(u) { low = 10 + 3 * sin(u * 0.055); return 17 + 6 * sin(u * 0.035 + 2) + 2 * sin(u * 0.1); },
  harbour() { low = 0; return 15; },
  roofs(u) { const b = floor(u / 9), q = u - b * 9; low = 9 + floor(at(floor(u / 13) + 60) * 11); return 15 + floor(at(b) * 22) + (at(b + 5) < 0.3 && q > 3 && q < 6 ? 4 : 0); },
  flight(u) { low = 4 + 5 * abs(sin(u * 0.07 + 2)); return 10 + 5 * abs(sin(u * 0.09)) + 4 * abs(sin(u * 0.043 + 1)); },
  snow(u) { const a = (u + 871) % 58, b = (u + 930) % 37; low = 7 + (b < 18 ? b : 37 - b) * 0.5; return 14 + (a < 29 ? a : 58 - a) * 0.95; },
};
// places: [{ place, s }] with s: where its ground begins on the screen; seen from left to right
export function far(places) {
  for (let i = 0; i < places.length; i++) {
    const q = places[i].place, n = places[i + 1], o = edge(places[i].s, FAR), end = n ? edge(n.s, FAR) : 1e4, to = min(VW, end);
    if (o > VW || end < 0) continue;
    for (let x = max(0, o); x < to; x++) {
      let a = hills[q](x - o), b = low; const w = end - x;
      if (w < 24) { const k = 1 - w / 24; a += (hills[n.place](-w) - a) * k; b += (low - b) * k; }
      a = round(a); b = round(b); p.rect(x, GY - a, 1, a, L.h); if (b > 0) p.rect(x, GY - b, 1, b, L.f);
    }
    p.end = to; details[q]?.(o, end); p.end = VW;
  }
}
const CHURCH = plan('f0,43,7,20 f0,42,7,3 f1,39,5,3 f2,36,3,3 f3,27,1,9'), STEAMER = plan('f0,52,24,4 f6,48,12,4 f10,43,3,5 h14,42,4,2 h19,40,4,2 h24,38,4,2 h29,36,4,2 l8,49,1,1 l14,49,1,1');
const details = {
  // the roofs of a small town, a church
  street(o, end) {
    for (let i = 0; i < 40; i++) {
      const x = o + i * 17 + round(at(i) * 8), w = 9 + round(at(i + 9) * 6), y = GY - 8 - 8 - round(at(i + 5) * 7); if (x < -16 || x > VW || x + 16 > end) continue;
      if (i % 9 === 3) { stamp(CHURCH, x); p.rect(x + 3, 46, 1, 3, L.on(i)); continue; }
      p.rect(x, y, w, 56 - y + 8, L.f); for (let k = 0; k <= w / 2; k++) p.rect(x + k - 1, y - 1 - floor(k * 0.7), w + 2 - 2 * k, 1, L.f);
      p.rect(x + 2, y + 3, 2, 2, L.on(i)); p.rect(x + w - 4, y + 3, 2, 2, L.on(i + 1));
    }
  },
  // the big wheel turns, a cabin a beat
  park(o, end) {
    for (let x = o + 92; x < min(VW + 30, end - 26); x += 236) if (x > -30) {
      p.ring(x, 36, 20, L.f); p.ring(x, 36, 17, L.f); p.line(x, 36, x - 9, 62, L.f); p.line(x, 36, x + 9, 62, L.f); p.rect(x - 1, 35, 3, 3, L.f);
      for (let k = 0; k < 12; k++) { const a = (k + t * 0.25) * PI / 6, c = cos(a), s = sin(a); if (k % 2) p.line(x, 36, x + c * 17, 36 + s * 17, L.f); p.rect(round(x + c * 20) - 1, round(36 + s * 20), 3, 3, k % 3 ? L.f : L.rose); }
    }
  },
  // the lighthouse on its rock, a steamer far out
  harbour(o, end) {
    for (let i = 0; i < 40; i++) { const x = o + (i * 37 + round(sin(t * 0.7 + i) * 2)) % 420; if (x + 6 < end) p.rect(x, 56 + (i * 5) % 12, 3 + i % 4, 1, L.f); }
    for (let x = o + 88; x < min(VW + 40, end - 20); x += 260) if (x > -40) {
      p.rect(x - 11, 53, 26, 3, L.f); p.rect(x - 6, 51, 14, 3, L.f); for (let j = 0; j < 24; j++) { const k = j > 11 ? 3 : 2; p.rect(x - k + 1, 28 + j, 2 * k, 1, (j >> 2) % 3 === 1 ? L.h : L.f); }
      const on = t % 8 < 2; p.rect(x - 1, 24, 4, 4, on ? 0xfff4dc : L.l); p.rect(x - 2, 23, 6, 1, L.f);
      if (on) for (let s = -1; s < 2; s += 2) for (let k = 4; k < 36; k++) p.rect(x + 1 + s * k, 26 - (k >> 3), 1, 1 + 2 * (k >> 3), mix(L.sky[4], 0xfff4dc, 0.34 * (1 - k / 38)));
    }
    for (let i = 0; i < 3; i++) { const x = o + 190 + i * 240 - round(t * 0.4) % 60; if (x > -30 && x + 30 < end) stamp(STEAMER, x); }
  },
  // windows of the town: some go on, some go off
  roofs(o, end) {
    for (let i = 0; i < 90; i++) { const u = i * 9 + 2, x = o + u; if (x < 0 || x > VW - 3 || x + 6 > end) continue; const h = hills.roofs(u); for (let j = 0; j < h / 5 - 2; j++) for (let k = 0; k < 2; k++) if (at(i * 7 + j * 3 + k + floor((t + at(i + j) * 32) / 32)) < 0.42) p.rect(x + k * 3, GY - h + 3 + j * 5, 1, 2, L.l); }
  },
  // white tops
  snow(o, end) { for (let x = max(0, o); x < min(VW, end); x++) { const h = round(hills.snow(x - o)), n = h - 28 + round(at(x - o) * 2); if (n > 1) p.rect(x, GY - h, 1, n, L.white); } },
};

// ---- behind the way: the places themselves ---------------------------------------------------------------------------------------------
// a house: windows n x m; what is drawn on it comes after
function house(x, w, y, c, n, m, id, gable = 0) {
  const d = L.d, s = (w - n * 7) / (n + 1);
  for (let k = 0; k < w / 2 && gable; k++) { const v = y - round(k * gable); p.rect(x - 2 + k, v, w + 4 - 2 * k, 1, k < 2 ? d : c); if (v < y) { p.dot(x - 2 + k, v, d); p.dot(x + w + 1 - k, v, d); } }
  p.rect(x, y, w, GY - y, c); if (!gable) p.rect(x - 1, y - 2, w + 2, 2, d);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = round(x + s + i * (7 + s)), v = y + 5 + j * 13; if (v > GY - 28) continue; p.rect(u, v, 7, 9, L.on(id + i * 3 + j * 5, mix(c, d, 0.75))); p.rect(u + 3, v, 1, 9, c); p.rect(u, v + 4, 7, 1, c); p.rect(u - 1, v + 9, 9, 1, L.b); }
}
// a tree: its crown is made of clusters, each with its shadow below and its light at the upper left
const CROWN = [[-0.85, 0.02, 0.5], [0.88, -0.02, 0.5], [0.05, 0.1, 0.55], [-0.5, -0.55, 0.62], [0.5, -0.6, 0.6], [0, -1.02, 0.6]];
function tree(x, y, r, a, b, c, d) {
  if (x < -30 || x > VW + 30) return;
  p.rect(x - 1, y, 3, GY - y, d); p.line(x, y + 7, x - 6, y - 1, d); p.line(x + 1, y + 5, x + 7, y - 2, d);
  for (let i = 0; i < 12; i++) {
    const e = CROWN[i % 6], m = round(x + e[0] * r), n = round(y + e[1] * r), q = e[2] * r;
    p.disc(m, n + 1, q, c); if (i < 6) continue;
    p.disc(m, n, q, a); p.disc(m - round(q * 0.2), n - round(q * 0.35), q * 0.55, b);
    for (let k = 0; k < 4; k++) p.dot(m + round(q * (0.45 - k * 0.3)), n + round(q * (0.02 + (k & 1) * 0.25)), k & 1 ? b : c);
  }
}
function boat(x, h, s, k, id, end) {
  if (x > VW + 24 || x < -s - 24 || x + s > end) return;
  const y = 58 + round(sin(t * PI / 2 + id) * 0.9), m = x + round(s * k), d = L.d;
  for (let j = 0; j < 7; j++) p.rect(x + round(j * 0.8), y + j, s - round(j * 1.5), 1, j === 1 ? L.a : d);
  p.rect(x + 3, y - 6, round(s * 0.36), 6, d); p.rect(x + 5, y - 4, 3, 2, L.l); p.rect(x + 10, y - 4, 2, 2, L.l);
  p.rect(m, y - h, 1, h, d); p.line(m, y - h, x + s - 2, y, L.a); p.line(m, y - h, x, y - 1, L.a); p.rect(m - 5, y - round(h * 0.72), 11, 1, L.a); p.rect(m + 1, y - h, 4 + (floor(t + id) % 2), 2, L.r);
  for (let i = 1; i < 6; i++) { const u = i / 6; p.rect(round(m + (x + s - 2 - m) * u), round(y - h + h * u) + 1, 2, 2, i % 2 ? L.c : L.r); }
}
function block(x, w, y, c, id) {
  if (x > VW || x + w < 0) return;
  p.rect(x, y, w, GY - y, c); p.rect(x, y, w, 1, L.b);
  for (let i = 0; i < (w - 4) / 5 - 0.5; i++) for (let j = 0; j < (GY - y - 6) / 7; j++) if (at(id + i * 3.1 + j * 7.3) < 0.5) p.rect(x + 3 + i * 5, y + 4 + j * 7, 2, 3, at(id + i + j * 5 + floor((t + at(i + j * 9) * 16) / 16)) < 0.55 ? L.l : L.d);
}
function fir(x, h, c, s, end) {
  if (x > VW + 14 || x < -14 || x + 8 > end) return;
  for (let j = 0; j < h - 3; j++) { const w = 1 + (j % 7) * 0.8 + j * 0.2, y = GY - h + j, u = round(x - w); p.rect(u, y, round(2 * w) + 1, 1, c); if (j % 7 > 4) p.rect(u, y, round(w * 0.9), 1, s); }
  p.rect(x - 1, GY - 3, 3, 3, L.d);
}
const nums = (s) => s.split(' ').map((q) => q.split(',').map(Number));

const BAKERY = plan('g8,46,26,16 d7,45,28,1 d7,62,28,1 d7,45,1,18 d34,45,1,18 d20,46,1,16 d10,58,4,2 d16,58,4,2 d22,58,4,2 d28,58,4,2 d9,60,24,1 d5,38,34,1 d42,46,11,24 g44,48,7,9 b50,60,1,2 d12,11,4,8');
const POST = plan('d175,19,1,4 d175,22,3,1 d164,48,22,22 e166,50,8,20 e176,50,8,20 c147,49,12,9 D147,49,153,54 D158,49,153,54 d146,48,14,1 d146,58,14,1 d146,48,1,11 d159,48,1,11 r192,50,10,11 d194,53,6,1 d196,61,2,9');
const WALL = plan('a256,60,98,10 d256,59,98,1 e270,54,7,16 d269,52,9,2 e338,54,7,16 d337,52,9,2 a91,58,50,12 d91,57,50,1');
const SWING = plan('D222,34,216,69 D266,34,272,69 d221,33,47,2 d326,40,2,30 d323,33,8,1 d325,31,4,2'), PAVILION = plan('a104,62,56,8 d102,61,60,1 d106,38,2,23 d122,38,2,23 d140,38,2,23 d156,38,2,23 d131,20,2,5 r133,20,4,2');
const CRANE = plan('d-1,6,2,60 d7,6,2,60 d-34,6,62,2 d-30,10,54,1 d20,8,8,6 l1,14,5,4');
const TOWN = plan('d74,32,16,10 b73,31,18,1 D75,42,73,47 D88,42,90,47 d81,42,1,4 a146,26,16,44 b145,25,18,1 a154,2,1,6 l152,44,5,8 a154,44,1,8 d216,14,1,10 d213,17,7,1 d240,40,5,8'), BLOCKS = nums('0,34,40 38,25,28 66,40,46 110,30,34 166,36,44 206,22,24 232,44,48 280,36,36');
const HUT = plan('d108,50,34,20 a108,53,34,1 a108,58,34,1 a108,63,34,1 a108,68,34,1 d132,37,5,8 w131,36,7,2 l113,55,9,8 d117,55,1,8 d113,58,9,1 a128,55,8,15 l130,57,4,4'), FIRS = nums('8,26 40,33 92,24 150,30 186,26 232,35 262,25 296,30 22,38 64,30 204,42 246,32 282,40');

// how long the pattern of a place is, and one piece of it at x
const LONG = { street: 356, park: 340, harbour: 330, roofs: 320, snow: 310, flight: 1e5 };
const back = {
  // ---- the street: bread, post, washing between the houses
  street(x, end, q) {
    const { a, b, d, e } = L;
    house(x + 2, 56, 22, a, 3, 1, q * 40 + 1, 0.62); stamp(BAKERY, x);
    for (let k = 0; k < 7; k++) { const c = k % 2 ? L.r : L.c, n = k < 6 ? 5 : 4; p.rect(x + 5 + k * 5, 39, n, 5, c); p.rect(x + 6 + k * 5, 44, n - 2, 1, c); }
    smoke(x + 13, 9, t * 0.25, 5, 9, L.sky[1]);
    // a narrow house with flowers in the windows
    house(x + 61, 30, 8, e, 2, 3, q * 40 + 9); for (let j = 21; j < 48; j += 13) for (let i = 65; i < 79; i += 13) { p.rect(x + i, j, 9, 2, L.r); p.dot(x + i + 2, j - 1, L.bloom); p.dot(x + i + 6, j - 1, L.bloom); }
    p.rect(x + 70, 48, 12, 22, d); p.rect(x + 72, 50, 8, 7, L.on(q + 77)); p.rect(x + 68, 47, 16, 1, d);
    // a wall, a tree behind it, washing across; and further on the open sky
    tree(x + 116, 46, 12, e, a, d, d); stamp(WALL, x); tree(x + 306, 48, 9, e, a, d, d); p.disc(x + 273, 49, 2.4, d); p.disc(x + 341, 49, 2.4, d);
    for (let k = 0; k < 28; k++) if (k < 10) p.rect(x + 93 + (k * 23) % 46, 60 + (k * 7) % 9, 4, 1, b); else p.rect(x + 258 + (k * 31 + 58) % 92, 62 + (k * 5) % 7, 5, 1, b);
    for (let i = 0; i < 50; i++) { const y = round(20 + 5 * sin(i / 50 * PI)), k = i / 11 | 0, h = 6 + k * 5 % 7, u = i - k * 11; p.dot(x + 91 + i, y, d); if (k < 4 && u > 1 && u < 9) { const c = k & 1 ? L.r : L.c; p.rect(x + 91 + i, y + 1, 1, h, c); p.rect(x + 91 + i + round(sin(t * PI / 2 + k) * 0.8), y + 1 + h, 1, 2, c); } }
    // the post office
    house(x + 142, 66, 25, a, 4, 1, q * 40 + 20, 0.4); p.disc(x + 175, 22, 5, d); p.disc(x + 175, 22, 3.6, L.shine); stamp(POST, x); p.rect(x + 168, 53, 4, 6, L.on(q + 31)); p.rect(x + 178, 53, 4, 6, L.on(q + 32));
    // a tall one with a balcony, and a cat on it
    house(x + 212, 40, 10, e, 3, 2, q * 40 + 30); for (let k = 0; k < 15; k++) p.rect(x + 211 + k * 3, 41, 1, 6, d); p.rect(x + 210, 40, 44, 1, d); p.rect(x + 210, 47, 44, 2, d); p.rect(x + 224, 51, 13, 19, d); p.rect(x + 226, 53, 9, 6, L.on(q + 12));
    const s = floor(t) % 2; p.rect(x + 240, 35, 5, 5, d); p.rect(x + 239, 32, 4, 4, d); p.dot(x + 239, 31, d); p.dot(x + 242, 31, d); p.rect(x + 245, 38 + s, 1, 5 - s, d);
  },
  // ---- the park: blossom, a pavilion where somebody plays, a swing that goes to and fro in four beats
  park(x, end, q) {
    const d = L.d, s = sin(t * PI / 2) * 9, y = 56 - round(abs(s) * 0.25), u = x + s;
    for (let k = 0; k < 12; k++) { p.disc(x + k * 30 + 2, 66, 9, L.hedge); p.disc(x + k * 30 + 14, 67, 7, L.hedge); }
    for (let i = 0; i < 4; i++) { const e = GROVE[i]; tree(x + e[0], e[1], e[2], L.bloom, L.bloom2, L.bloom3, d); }
    for (let k = 0; k < 13; k++) p.rect(x + 102 + k * 2, 37 - k, 60 - 4 * k, 1, (k >> 1) % 2 ? L.r : L.c); stamp(PAVILION, x); p.rect(x + 100, 38, 64, 1, d);
    for (let k = 0; k < 3; k++) { const v = x + 112 + k * 17, n = (floor(t * 2) + k) % 2; p.rect(v, 49 + n, 5, 5, d); p.rect(v - 1, 55, 7, 6, d); }
    stamp(SWING, x); p.rect(x + 324, 34, 6, 6, L.on(q + 3, L.c)); p.line(x + 238, 35, u + 238, 56, d); p.line(x + 246, 35, u + 246, 56, d);
    p.rect(round(u + 236), y, 13, 2, d); p.rect(round(u + 239), y - 8, 7, 8, d); p.rect(round(u + 241), y - 12, 5, 5, d); p.rect(round(u + 245), y, 4 + round(s / 5), 2, d);
  },
  // ---- the harbour: boats that rock on the beat, a crane that swings its load
  harbour(x, end) {
    const d = L.d, a = L.a, c = x + 150, h = 26 + round(sin(t * PI / 4) * 4); p.rect(x, 60, LONG.harbour, 10, L.sea2);
    for (let i = 0; i < 34; i++) p.rect(x + (i * 53 + round(sin(t * 0.8 + i) * 3)) % 326, 61 + (i * 3) % 9, 3 + (i % 3), 1, L.f);
    boat(x + 24, 44, 38, 0.55, 0, end); boat(x + 76, 33, 28, 0.5, 1, end); boat(x + 206, 48, 42, 0.6, 2, end); boat(x + 262, 36, 30, 0.5, 3, end);
    if (c < -40 || c + 30 > end) return;
    for (let y = 8; y < 62; y += 6) { p.line(c, y, c + 7, y + 6, a); p.line(c + 7, y, c, y + 6, a); }
    stamp(CRANE, c); for (let u = c - 34; u < c + 28; u += 6) p.line(u, 8, u + 3, 10, d); p.rect(c - 27, 10, 1, h - 10, a); p.rect(c - 32, h, 11, 8, d); p.rect(c - 32, h + 3, 11, 1, a);
  },
  // ---- the roofs: the town by night, a tank on legs, the church with its clock
  roofs(x) {
    const a = L.a, d = L.d; for (let i = 0; i < 8; i++) { const e = BLOCKS[i]; block(x + e[0], e[1], e[2], i % 2 ? L.town : a, i + 1); }
    stamp(TOWN, x); for (let k = 0; k < 9; k++) { p.rect(x + 146 + k, 24 - k * 2, 16 - 2 * k, 2, a); if (k < 8) p.rect(x + 74 + k, 30 - (k >> 1), 16 - 2 * k, 1, d); }
    p.disc(x + 154, 33, 4.6, L.l); p.rect(x + 154, 30, 1, 4, d); p.rect(x + 154, 33, 3, 1, d); p.dot(x + 216, 13, t % 2 < 1 ? 0xe93024 : d); smoke(x + 241, 38, t * 0.2, 9, 14, L.sky[2]);
  },
  flight() {},
  // ---- the snow: firs, a hut with a light in it
  snow(x, end) {
    for (let i = 0; i < 13; i++) fir(x + FIRS[i][0], FIRS[i][1], i < 8 ? L.town : L.a, i < 8 ? L.v : L.w, end);
    stamp(HUT, x); for (let k = 0; k < 11; k++) p.rect(x + 104 + k * 2, 50 - k, 42 - 4 * k, 1, L.w); p.rect(x + 104, 50, 42, 2, L.v); smoke(x + 133, 34, t * 0.2, 8, 16, L.sky[1]);
  },
};
const GROVE = nums('28,44,15 74,50,11 196,40,17 300,47,13');
// what hides the border between two places: a gate, a tower, a tall house, a house
const SEAM = { park: plan('a-6,40,7,30 d-7,38,9,2 d-6,66,7,4 a14,40,7,30 d13,38,9,2 d14,66,7,4'), harbour: plan('a-10,34,22,36 d-12,31,26,3 a-6,24,14,7 d-7,22,16,2'), roofs: plan('a-14,18,26,52 d-15,16,28,2'), street: plan('a-10,20,24,50 d-11,18,26,2') };
function seam(x, to) {
  const d = L.d;
  if (x < -30 || x > VW + 30 || !SEAM[to]) return;
  stamp(SEAM[to], x);
  if (to === 'park') { p.disc(x - 3, 35, 2.6, d); p.disc(x + 17, 35, 2.6, d); for (let k = 0; k < 7; k++) p.rect(x + 1 + k * 2, 46 - round(sin(k / 6 * PI) * 4), 1, 24, d); }
  if (to === 'harbour') { for (let k = 0; k < 5; k++) p.rect(x - 8 + (k * 7) % 16, 38 + k * 6, 5, 1, L.b); p.rect(x - 3, 40, 7, 8, L.on(5)); }
  if (to === 'roofs') for (let i = 0; i < 15; i++) p.rect(x - 11 + (i / 5 | 0) * 8, 22 + i % 5 * 9, 4, 5, L.on((i / 5 | 0) * 3 + i % 5));
  if (to === 'street') for (let j = 0; j < 3; j++) p.rect(x - 2, 24 + j * 12, 7, 7, L.on(j + 8));
}
export function behind(places) {
  for (let i = 0; i < places.length; i++) {
    const q = places[i].place, D = LONG[q], n = places[i + 1], o = edge(places[i].s, BACK), end = n ? edge(n.s, BACK) : 1e4;
    if (o > VW || end < 0) continue;
    p.end = min(VW, end); for (let k = max(0, floor(-o / D)); k * D + o < p.end; k++) back[q](o + k * D, end, k); p.end = VW;
  }
  for (let i = 1; i < places.length; i++) seam(edge(places[i].s, BACK), places[i].place);
}
