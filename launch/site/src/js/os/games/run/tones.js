// The colours of a moment: the light of the day of "Small things" (../../game/light.js), and what this game needs besides. Made once for
// every four hundredth of a day and kept, so that nothing is made while pictures are drawn. day: 0 first light ... 1 night ... 1.15 the
// next first light.
import { mix } from '../../game/pen.js';
import { light } from '../../game/light.js';
import { INK } from './sprites.js';
import { floor, max, min, round, sin } from './course.js';

const kept = new Map();
const lum = (c) => ((c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
export function tones(day) {
  const k = round(day * 400);
  let L = kept.get(k);
  if (L) return L;
  L = light(min(1, k / 400));
  if (k > 400) { const m = light(0), t = min(1, (k - 400) / 60); for (const n in L) L[n] = n === 'warm' ? L[n] + (m[n] - L[n]) * t : mix(L[n], m[n], t); }
  L.dark = min(1, max(0, (0.44 - lum(L.top)) / 0.3));
  L.sky = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return t < 0.55 ? mix(L.top, L.mid, t / 0.55) : mix(L.mid, L.low, (t - 0.55) / 0.45); });
  L.far2 = mix(L.far, L.low, 0.38);
  L.sun = mix(L.shine, 0xffffff, 0.35); L.halo = mix(L.low, L.sun, 0.3);
  L.moon = mix(L.mid, 0xfbf3e6, min(1, L.dark * 1.3)); L.star = mix(L.top, 0xffffff, 0.8); L.star2 = mix(L.top, 0xffffff, 0.4);
  L.white = mix(L.low, 0xffffff, 0.55);
  L.rose = mix(L.far, 0x8d3751, 0.42); L.berry = mix(L.back, 0x8d3751, 0.6); L.cream = mix(L.back, 0xfbf3e6, 0.5);
  // the blossom of the park, three tones; snow, three tones
  L.bloom = mix(mix(L.back, L.low, 0.35), 0xd98a9c, 0.55); L.bloom2 = mix(L.bloom, L.low, 0.4); L.bloom3 = mix(L.bloom, L.back3, 0.35);
  L.snow = mix(L.edge, 0xffffff, 0.45); L.snow2 = mix(L.snow, L.back, 0.28); L.snow3 = mix(L.snow, L.back, 0.6);
  L.water = mix(mix(L.mid, 0x5d7f9e, 0.62), 0x1c1b1f, 0.12 * L.dark); L.water2 = mix(L.water, 0xffffff, 0.62);
  L.tile = mix(L.ground, 0x8d3751, 0.28); L.tile2 = mix(L.tile, 0x000000, 0.3); L.wall = mix(L.back, L.ground, 0.55); L.glow = mix(mix(L.top, L.mid, 0.4), 0xffe2b0, 0.38); L.pane = mix(L.lamp, L.wall, 0.45);
  L.cloud = [mix(L.low, 0xffffff, 0.3), mix(mix(L.low, L.mid, 0.5), 0xffffff, 0.16), mix(L.mid, L.low, 0.3)];
  // one letter for each colour of the drawings in places.js
  L.a = L.back; L.b = L.back2; L.c = L.cream; L.d = L.back3; L.e = mix(L.back, L.back3, 0.45); L.f = L.far; L.g = mix(L.back, L.lamp, 0.55); L.h = L.far2; L.l = L.lamp; L.n = L.near2; L.r = L.berry; L.v = L.snow3; L.w = L.snow2;
  L.g2 = mix(L.sky[4], L.b, 0.4); L.whale = mix(L.back, L.d, 0.35); L.sea2 = mix(L.far, L.back, 0.45); L.hedge = mix(L.back, L.far, 0.45);
  L.sea = L.town = mix(L.back, L.far, 0.4); L.bits = [mix(L.shine, L.back, 0.3), L.water2, 0xffffff, 0xb4576f];      // dust, drops, sparks, and those for the best
  // a window: lit when the lamps are needed, each at its own time
  const dim = L.back3, lamp = L.lamp, warm = L.warm;
  L.on = (n, off = dim) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return warm > 0.12 + (s - floor(s)) * 0.95 ? lamp : off; };
  // what stands in the way keeps its colours, a little quieter by night
  L.ink = {}; for (const n in INK) L.ink[n] = mix(INK[n], L.mid, 0.2 * L.dark);
  L.ink.k = INK.k;
  kept.set(k, L);
  return L;
}
