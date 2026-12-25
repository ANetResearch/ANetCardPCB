// The label of "Small things": the first light over the roofs. The smiley walks, and on every beat something small comes along that is worth a hop.
import { Pen, mix } from './pen.js';
import { light } from './light.js';
import { smiley } from './smiley.js';
import { thing } from './things.js';
import { picture } from './picture.js';

const W = 72, H = 48, GY = 39, BEAT = 1.3, KINDS = ['loaf', 'bell', 'leaf', 'cup', 'candle', 'ticket'];
const L = light(0.13), wrap = (v, n) => ((v % n) + n) % n;
// roofs: x, width, height; the far ones come round after 96, the near ones after 120
const FAR = [[0, 14, 9], [14, 9, 13], [23, 17, 7], [40, 12, 11], [52, 20, 8], [72, 8, 14], [80, 16, 9]];
const NEAR = [[4, 22, 10], [40, 15, 15], [58, 26, 8], [96, 18, 12]];
let p, c;

export function cover(g, t) {
  p ??= new Pen(W, H);
  const cam = t * 26, u = t / BEAT, n = Math.floor(u), k = u - n, a = wrap(cam * 0.12, 96), b = wrap(cam * 0.42, 120);
  // the sky in bands, their edges set by hand; the sun comes up behind the roofs
  p.rect(0, 0, W, 12, L.top); p.rect(0, 12, W, 11, L.mid); p.rect(0, 23, W, GY - 23, L.low);
  for (let x = 0; x < W; x += 2) { p.dot(x, 12, L.top); p.dot(x + 1, 22, L.low); }
  p.disc(51, 24, 7, mix(L.low, 0xffffff, 0.45)); p.disc(51, 24, 5, 0xffffff);
  for (const [x, w, h] of FAR) for (const o of [0, 96]) p.rect(Math.round(x + o - a), GY - h - 3, w, h + 3, L.far);
  const wall = mix(L.back, L.far, 0.25), pane = mix(L.low, 0xffffff, 0.25);
  for (const [x, w, h] of NEAR) for (const o of [0, 120]) { const q = Math.round(x + o - b); p.rect(q, GY - h, w, h, wall); p.rect(q - 1, GY - h - 1, w + 2, 1, L.back2); p.rect(q + 3, GY - h - 5, 3, 4, wall); if (h > 9) { p.rect(q + 5, GY - h + 3, 2, 3, pane); p.rect(q + 10, GY - h + 3, 2, 3, x & 4 ? L.back2 : pane); } }
  // the wall it walks on
  p.rect(0, GY, W, H - GY, L.ground); p.rect(0, GY, W, 1, L.edge); p.rect(0, GY + 1, W, 1, mix(L.edge, L.ground, 0.55));
  for (let i = -1; i < 7; i++) { const x = i * 14 - wrap(Math.round(cam), 14); p.rect(x, GY + 5, 9, 1, L.ground2); p.rect(x + 7, GY + 7, 1, 2, L.ground2); }
  // what comes along is taken at the top of the hop
  const hop = k > 0.36 && k < 0.8 ? Math.sin((k - 0.36) / 0.44 * Math.PI) * 11 : 0;
  if (k < 0.56) thing(p, KINDS[n % KINDS.length], Math.round(33 + (0.58 - k) * BEAT * 40), GY - 27 + Math.round(Math.sin(t * 5)));
  else { const q = (k - 0.56) * 5; if (q < 1) for (let i = 0; i < 6; i++) { const r = i * Math.PI / 3 + 0.4; p.dot(Math.round(33 + Math.cos(r) * (5 + q * 7)), Math.round(GY - 27 + Math.sin(r) * (4 + q * 6)), 0xffffff); } }
  smiley(p, 27, GY - Math.round(hop), hop > 0.5 ? { pose: k < 0.58 ? 'jump' : 'fall', mouth: 'open', eyes: k > 0.56 && k < 0.7 ? 'shut' : 'open', tail: -1 } : { frame: Math.floor(t * 9) & 7, tail: -1, squash: k >= 0.8 && k < 0.84 ? 1 : 0 });
  c = picture(p, c); g.drawImage(c, 0, 0);
}
