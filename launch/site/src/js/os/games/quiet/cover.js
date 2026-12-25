// The label of its cartridge, 72 x 48: dusk, the smiley of the logo in its chair with closed eyes, a dome of calm over it, and on every
// beat something that wants something bounces off.
import { Pen, mix } from '../../game/pen.js';
import { light } from '../../game/light.js';
import { smiley } from '../../game/smiley.js';
import { picture } from '../../game/picture.js';
import { S, PLAIN, put, badge, figures } from './art.js';
import { moon } from './scene.js';

const W = 72, H = 48, GY = 43, X = 37, Y = 41, R = 24, BEAT = 0.62, L = light(0.86), HONEY = 0xffe2b0;
// where each of them meets the dome (radians), and what it is
const COMES = [[-1.95, 'letter'], [-0.85, 'dot'], [-2.35, 'bell'], [-1.3, 'day'], [-2.05, 'talk'], [-0.95, 'letter'], [-2.4, 'dot'], [-1.2, 'bell']];
// the town: [x, width, height]
const TOWN = [[-2, 13, 9], [11, 8, 14], [19, 12, 8], [31, 16, 11], [47, 7, 7], [54, 11, 12], [65, 9, 9]];
// a pixel of the pen (ABGR) with a sixth of honey light in it
const warm = (v) => (0xff000000 | (((v >> 16 & 255) * 5 + 176) / 6 << 16) | (((v >> 8 & 255) * 5 + 226) / 6 << 8) | (((v & 255) * 5 + 255) / 6)) >>> 0;
let p, c;

export function cover(g, t) {
  p ??= new Pen(W, H);
  const b = t / BEAT, grow = Math.min(1, t / 0.45), r = R * grow * (2 - grow) + (b % 1 < 0.14 && t > 0.6 ? 1 : 0);
  for (let i = 0; i < 8; i++) { const q = i / 7, k = q < 0.55 ? mix(L.top, L.mid, q / 0.55) : mix(L.mid, L.low, (q - 0.55) / 0.45); p.rect(0, i * 6, W, 6, k); if (i) p.veil(0, i * 6 - 1, W, 1, k); }
  moon(p, 9, 9, 4.4, 1, 0, 0xfff6e2, mix(L.top, HONEY, 0.3));
  p.disc(60, 33, 5.4, mix(L.low, 0xffe0b4, 0.55));
  const wall = mix(L.back, L.far, 0.3);
  for (let i = 0; i < TOWN.length; i++) { const [x, w, h] = TOWN[i]; p.rect(x, GY - h, w, h, wall); if (i & 1) for (let k = 0; k <= w / 2; k++) p.rect(x + k - 1, GY - h - 1 - (k >> 1), w + 2 - 2 * k, 1, L.back2); else p.rect(x - 1, GY - h - 1, w + 2, 1, L.back2); p.rect(x + 3, GY - h + 3, 2, 3, i % 3 ? L.lamp : L.back2); if (w > 9) p.rect(x + 8, GY - h + 3, 2, 3, i % 3 === 1 ? L.back2 : L.lamp); }
  // the dome: inside it all is a little lighter
  for (let j = -1; j <= r && Y - j >= 0; j++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - j * j))); for (let i = (Y - j) * W + X - w, e = i + 2 * w; i <= e; i++) p.data[i] = warm(p.data[i]); }
  for (let i = 0, n = Math.ceil(r * 2.2); i <= n && r > 1; i++) { const a = -Math.PI * i / n; if ((i + (b * 2 | 0)) % 4 < 3) p.dot(Math.round(X + Math.cos(a) * r), Math.round(Y + Math.sin(a) * r), HONEY); }
  p.rect(0, GY, W, H - GY, L.ground); p.rect(0, GY, W, 1, L.edge); p.rect(0, GY + 1, W, 1, mix(L.edge, L.ground, 0.55));
  // the chair, a table, a cup
  const d = 0x8d3751; p.line(27, GY - 5, 19, GY - 17, d, 2); p.line(27, GY - 5, 44, GY - 5, d, 2); p.line(24, GY - 1, 38, GY - 9, L.near); p.line(30, GY - 9, 42, GY - 1, L.near);
  p.rect(48, GY - 7, 9, 1, L.near); p.rect(52, GY - 6, 1, 6, L.near); p.rect(50, GY - 11, 5, 4, 0xfbf9f6); p.dot(55, GY - 10, 0xfbf9f6); p.dot(52 + (Math.sin(t * 3) > 0 ? 1 : 0), GY - 13, mix(L.mid, 0xffffff, 0.6));
  smiley(p, 33, GY - 2 - (Math.sin(t * 2.2) > 0.5 ? 1 : 0), { pose: 'sit', leg: Math.round(Math.sin(t * 1.4)), eyes: t > 0.35 && t < 0.95 ? 'open' : 'shut', look: [0, -1], mouth: 'smile' });
  // what comes: it falls towards the dome, meets it on the beat, hops, and runs down on the outside like rain from an umbrella
  for (let i = Math.max(1, Math.floor(b) - 2); i <= b + 2; i++) {
    const [a, kind] = COMES[i % COMES.length], u = b - i, s = a > -Math.PI / 2 ? 1 : -1, far = R + 6;
    let x = X + Math.cos(a) * far, y = Y + Math.sin(a) * far;
    if (u < 0) { x -= Math.cos(a) * 7 * u; y += (28 + 6 * -u) * u; } else { const g = a + s * (0.1 * u + 0.4 * u * u), q = far + Math.max(0, 14 * u - 14 * u * u); x = X + Math.cos(g) * q; y = Y + Math.sin(g) * q; }
    if (y < -10 || y > H + 10 || x < -12 || x > W + 12) continue;
    x = Math.round(x); y = Math.round(y);
    const m = u > 0.15 ? 1 + s : 1 + Math.round(Math.sin(b * Math.PI + i));
    if (kind === 'dot') badge(p, i % 9 + 1, x, y, 3.4, PLAIN); else if (kind === 'talk') { put(p, S.talk, x, y, PLAIN); for (let k = 0; k < 3; k++) p.rect(x - 5 + k * 4, y - 2, 2, 2, PLAIN[2]); } else { put(p, S[kind][m], x, y, PLAIN); if (kind === 'day') figures(p, 1 + i % 30, x, y - 2, PLAIN[2]); }
    if (u >= 0 && u < 0.3) for (const k of [-0.25, 0, 0.25]) p.dot(Math.round(X + Math.cos(a + k) * (R + 2 + u * 8)), Math.round(Y + Math.sin(a + k) * (R + 2 + u * 8)), 0xffffff);
  }
  c = picture(p, c); g.drawImage(c, 0, 0);
  return p;
}
