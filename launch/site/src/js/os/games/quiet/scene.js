// What stands still behind it all: the sky with the light of the day (that of "Small things"), the town, and the roof on which the
// little face has its chair. One picture for the day as it is, one for the night that "do not disturb" brings before its time.
import { Pen, mix } from '../../game/pen.js';
import { light } from '../../game/light.js';

export const GY = 81;                                                // the roof: its edge
// The day of "Small things" has a long pale noon, on which paper is hard to see, and a grey hour in which it rains. Here the noon is short and a
// little deeper, and the golden afternoon goes over into the red evening without the rain.
const HOURS = [[0, 0.02], [0.14, 0.09], [0.34, 0.2], [0.5, 0.56], [0.78, 0.81], [0.93, 0.9], [1, 1]], GOLD = light(0.56), ROSE = light(0.81), NIGHT = light(1), DAWN = light(0.02);
const between = (A, B, t) => { const L = {}; for (const k in A) L[k] = k === 'warm' ? A.warm + (B.warm - A.warm) * t : mix(A[k], B[k], t); return L; };
// d: 0 first light, 1 night, and on from there to 2, which is first light again
function hour(d) {
  if (d > 1) return between(NIGHT, DAWN, d - 1);
  let i = 0; while (i < HOURS.length - 2 && d > HOURS[i + 1][0]) i++;
  const [a, x] = HOURS[i], [b, y] = HOURS[i + 1], t = Math.min(1, Math.max(0, (d - a) / (b - a)));
  return i === 3 ? between(GOLD, ROSE, t) : light(x + (y - x) * t);
}
const at = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// clouds: rows of [from, length]
const CLOUDS = [[[9, 9], [5, 19], [1, 30], [0, 35], [6, 24]], [[6, 7], [2, 17], [0, 23], [4, 14]], [[12, 8], [8, 15], [3, 26], [0, 31], [0, 27]]];
// the town, from left to right: [x, width, height, roof: 0 flat, 1 gable, 2 a tower with a point, 3 a mill]
const NEAR = [[-6, 22, 12, 1], [16, 15, 8, 0], [31, 24, 14, 1], [55, 13, 9, 0], [68, 9, 20, 2], [77, 22, 10, 1], [99, 17, 7, 0], [116, 25, 13, 1], [141, 12, 9, 0], [153, 20, 15, 1]];
const BRICKS = [5, 9, 9, 6, 6, 3, 10, 11], GREEN = [45, 8, 47, 10, 49, 9, 51, 7, 48, 7, 46, 6, 50, 6];                    // the chimney, the pot: x, height above the roof

export class Scene {
  constructor(w, h) { this.pen = new Pen(w, h); this.key = ''; }
  // day: 0 first light, 1 night, 2 first light again; t: seconds; side: how far the town has moved, by where the face is; asleep: 0..1 how many windows are dark
  draw(day, t, side, asleep) {
    const drift = Math.floor(t * 1.4), k = Math.round(day * 480);
    if (this.k === k && this.drift === drift && this.side === side && this.asleep === asleep) return this.pen;
    Object.assign(this, { k, drift, side, asleep });
    const p = this.pen, L = this.L = hour(day), W = p.w;
    // the sky, in bands
    for (let i = 0; i < 10; i++) {
      const q = i / 9, c = mix(q < 0.55 ? mix(L.top, L.mid, q / 0.55) : mix(L.mid, L.low, (q - 0.55) / 0.45), L.far, 0.3 * (1 - L.warm));
      p.rect(0, i * 8, W, i === 9 ? 14 : 8, c); if (i) p.veil(0, i * 8 - 1, W, 1, c);
    }
    // The sun goes from left to right, large and low behind the town: the sky above it, and all light of honey, belong to what is to be fetched. At night there are stars
    const rise = Math.max(0, day - 1), s = rise ? 0.0215 : (day + 0.02) / 0.93;
    if (s < 1.02) {
      const x = Math.round(26 + s * 108), y = Math.round(66 - Math.sin(Math.min(1, s) * Math.PI) * 14 + (rise ? (1 - rise) * 24 : 0));
      p.disc(x, y, 18.5, mix(mix(L.mid, L.low, 0.7), 0xf08a6a, 0.36));
    }
    const n = Math.min(1, Math.max(0, rise ? 1 - rise * 1.6 : (day - 0.84) / 0.12));
    if (n) for (let i = 0; i < 26; i++) { const on = n * 1.6 - at(i + 3); if (on > 0) p.dot(3 + at(i + 40) * 154, 2 + at(i + 80) * 50, mix(L.top, 0xffffff, Math.min(i % 4 ? 0.5 : 0.95, on))); }
    // clouds, flat and slow
    for (let i = 0; i < 3; i++) {
      const rows = CLOUDS[i], x = ((30 + i * 71 + drift * (i === 1 ? 1.4 : 1)) % 210) - 42 | 0, y = 12 + i * 11 - (i === 1 ? 4 : 0), c = mix(L.mid, L.shine, 0.42 - 0.3 * n), d = mix(L.mid, L.shine, 0.2 - 0.12 * n);
      for (let j = 0; j < rows.length; j++) p.rect(x + rows[j][0], y + j, rows[j][1], 1, j === rows.length - 1 ? d : c);
    }
    // hills and roofs, far away
    const o = Math.round(side * 0.4), c = L.far, c2 = mix(L.far, L.low, 0.4);
    for (let x = 0; x < W; x++) {
      const u = x + 60 - o;
      p.rect(x, GY - 15 - Math.round(4 * Math.sin(u * 0.041) + 3 * Math.sin(u * 0.083 + 1)), 1, 30, c2);
      p.rect(x, GY - 10 - Math.round(3 * Math.sin(u * 0.063 + 2) + 2 * Math.sin(u * 0.13)), 1, 20, c);
    }
    // the town
    const b = mix(L.back, L.far, 0.38), b3 = mix(L.back, L.far, 0.1), z = side;
    for (let i = 0; i < NEAR.length; i++) {
      const [x0, w, h, roof] = NEAR[i], x = x0 + z, y = GY - h;
      p.rect(x, y, w, h, b);
      if (roof === 1) { for (let q = 0; q <= w / 2; q++) p.rect(x + q - 1, y - 1 - Math.floor(q * 0.5), w + 2 - 2 * q, 1, b3); p.rect(x + w - 6, y - Math.floor(w / 5) - 3, 3, 6, b3); }
      else if (roof === 2) { for (let q = 0; q < 9; q++) p.rect(x + Math.floor(q / 2), y - 1 - q, w - 2 * Math.floor(q / 2), 1, b3); p.disc(x + 4, y + 4, 2, L.edge); p.rect(x + 4, y + 3, 1, 2, b3); p.rect(x + 4, y + 4, 2, 1, b3); }
      else { p.rect(x - 1, y - 1, w + 2, 2, b3); if (i % 2) { p.rect(x + 3, y - 6, 1, 5, b3); p.rect(x + 1, y - 6, 5, 1, b3); p.rect(x + 2, y - 4, 3, 1, b3); } }
      for (let q = 0; q < Math.floor((w - 3) / 5); q++) { const e = at(i * 7 + q), on = L.warm > e * 0.9 + 0.08 && at(i * 11 + q + 5) > asleep; p.rect(x + 3 + q * 5, roof === 2 ? y + 9 : y + 3, 2, 3, on ? L.lamp : b3); }
    }
    this.roof(p, L);
    return p;
  }
  // the roof of the house: a chimney at each side, a chair to lie in, a table, pots with something green
  roof(p, L) {
    const d = L.near, c = mix(L.near2, L.back, 0.35), e = L.edge, z = mix(0x8d3751, L.back, 0.5);
    p.rect(0, GY, p.w, 5, L.ground); p.rect(0, GY, p.w, 1, e); p.rect(0, GY + 1, p.w, 1, mix(e, L.ground, 0.55));
    for (let x = 5; x < p.w; x += 13) p.dot(x, GY + 3, L.ground3);
    p.rect(4, GY - 14, 9, 14, c); p.rect(3, GY - 15, 11, 2, d); p.rect(6, GY - 18, 2, 3, d); p.rect(10, GY - 18, 2, 3, d); for (let i = 0; i < 8; i += 2) p.rect(BRICKS[i], GY - BRICKS[i + 1], 3, 1, L.near2);
    // the chair, and a small table beside it
    p.line(98, GY - 1, 108, GY - 9, d); p.line(99, GY - 1, 109, GY - 9, d); p.line(100, GY - 6, 110, GY - 1, d); p.line(101, GY - 4, 95, GY - 11, z, 2); p.line(101, GY - 4, 111, GY - 4, z, 2); p.dot(94, GY - 12, d);
    p.rect(114, GY - 6, 8, 1, d); p.rect(117, GY - 5, 2, 5, d); p.rect(116, GY - 9, 4, 3, e); p.dot(120, GY - 8, e); p.dot(117, GY - 11, mix(L.mid, e, 0.5));
    // pots
    p.rect(46, GY - 4, 5, 4, d); p.rect(45, GY - 5, 7, 1, d); for (let i = 0; i < 14; i += 2) p.rect(GREEN[i], GY - GREEN[i + 1], 2, 2, c);
    p.rect(55, GY - 3, 4, 3, d); p.line(57, GY - 3, 57, GY - 9, c); p.rect(55, GY - 8, 2, 2, c); p.rect(58, GY - 7, 2, 2, c);
    // an antenna
    p.rect(151, GY - 17, 1, 17, d); p.rect(147, GY - 16, 9, 1, d); p.rect(148, GY - 13, 7, 1, d); p.rect(149, GY - 10, 5, 1, d);
  }
}
// The moon: it fills as the face finds its rest, and when it is full, A works. full: 0..1
export function moon(p, x, y, r, full, dark, lit, halo) {
  if (halo) p.disc(x, y, r + 2.5, halo);
  p.disc(x, y, r, dark);
  if (full <= 0.01) return;
  for (let j = -Math.floor(r); j <= r; j++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - j * j)) + 0.35), a = Math.round(w * Math.cos(Math.PI * full)); if (w - a >= 0) p.rect(x + a, y + j, w - a + 1, 1, lit); }
}
