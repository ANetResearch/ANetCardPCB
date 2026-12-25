// The palace from outside, cut open like a doll's house: every room that has been found again is a lit window, with something of its inside.
// It stands on its hill in the light of the hour: the first room is found at sunset, the seventh by night, the twenty-first at first light.
// In front the smiley, with what is on its mind. Drawn before the first room, for "where was the key?", and on the label; at the end one
// sees it from the other side of the lake.
import { mix } from '../../game/pen.js';
import { light } from '../../game/light.js';
import { smiley } from '../../game/smiley.js';
import { WIDE, HALL, LIBRARY, KITCHEN, GREENHOUSE, ATTIC, OBSERVATORY, floor, round, abs, min, max, sin, cos, PI, clamp, ease } from './rooms.js';
import { TONE } from './walls.js';
import { PLAN } from './visit.js';
import { INK, ART, boxes, thing, thought } from './art.js';

const LAMP = INK.l, FLAME = 0xffefcf, NIGHT = 0x17141c, { w: CW, h: CH } = PLAN;
const X = (c) => PLAN.x + c * CW, Y = (f) => PLAN.y - (f + 1) * CH;

// sky, stars, moon, hills, and the ground from the row G on; n rooms make the hour. The colours of that hour
function land(p, n, t, G, mx = 15, my = 26 - 13 * clamp(n / 6)) {
  const h = n < 14 ? 0.85 + 0.15 * n / 14 : n < 21 ? 1 : min(0.12, 0.012 * (n - 21)), L = light(h), dark = h > 0.8 ? clamp((h - 0.86) / 0.08) : clamp(0.5 - h * 5);
  for (let i = 0; i < 10; i++) { const k = i / 8, c = k < 0.55 ? mix(L.top, L.mid, k / 0.55) : mix(L.mid, L.low, min(1, (k - 0.55) / 0.45)); p.rect(0, i * 8, 160, 8, c); if (i) p.veil(0, i * 8 - 1, 160, 1, c); }
  for (let i = 0; i < 26; i++) { const k = dark * 1.5 - (i % 9) / 14 - ((t + i * 53) % 260 < 24 ? 0.5 : 0); if (k > 0) p.dot((i * 61 + 23) % 159, (i * 17 + 5) % 47, mix(L.top, INK.w, min(0.85, k))); }
  my = round(my); p.disc(mx, my, 6, mix(L.mid, INK.f, 0.4 + 0.6 * dark)); p.disc(mx - 3, my - 1, 5, mix(L.top, L.mid, clamp(my / 40)));
  for (let x = 0; x < 160; x++) { p.rect(x, G - 9 - round(5 * sin(x * 0.035 + 0.6) + 2 * sin(x * 0.09)), 1, 30, mix(L.far, L.low, 0.3)); p.rect(x, G - 3 - round(3 * sin(x * 0.05 + 2) + 2 * sin(x * 0.12)), 1, 24, L.far); }
  p.rect(0, G, 160, 40, L.ground); p.rect(0, G, 160, 1, mix(L.edge, L.ground, 0.35)); for (let i = 0; i < 40; i++) { const x = (i * 43) % 160; p.dot(x, G - 1, L.ground); p.dot(x + 1, G + 3 + (i * 7) % 13, L.ground3); }
  return L;
}

// the rooms; lit(q, i): 0 dark, 1 there is light, 2 the one that is meant
function build(p, rooms, lit, t, L) {
  const stone = mix(L.back, INK.H, 0.35), hi = mix(stone, L.low, 0.3), lo = mix(stone, 0, 0.3), roof = mix(stone, NIGHT, 0.5), edge = mix(L.low, roof, 0.45), pane = mix(lo, 0, 0.3);
  const top = Array(WIDE).fill(-1), cap = [], R = (x, y, w, h, c) => p.rect(x, y, w, h, c);
  for (const { cell: [c, f], type } of rooms) if (f > top[c]) { top[c] = f; cap[c] = type; }
  top.forEach((f, c) => {
    const x = X(c), y = Y(f), T = cap[c]; if (f < 0) return;
    // roofs: a gable, a dome, a house of glass, else a tower with its flag, or battlements; the kitchen has a chimney
    if (T === ATTIC) for (let k = 0; k < 11; k++) { R(x - 1 + k, y + 11 - k, 20 - 2 * k, 1, roof); p.dot(x - 1 + k, y + 11 - k, edge); p.dot(x + 18 - k, y + 11 - k, lo); }
    else if (T === OBSERVATORY) { for (let k = 0; k < 9; k++) { const w = round(Math.sqrt(1 - ((k + 0.5) / 9) ** 2) * 9); R(x + 9 - w, y - k, 2 * w, 1, roof); p.dot(x + 9 - w, y - k, edge); } R(x + 10, y - 8, 4, 8, NIGHT); p.line(x + 8, y - 1, x + 16, y - 10, INK.c, 2); R(x, y, 18, 1, edge); }
    else if (T !== GREENHOUSE) {
      if ((c + rooms[0].cell[0]) % 3 === 0) { for (let k = 0; k < 9; k++) { R(x + k, y - 1 - k, 18 - 2 * k, 1, roof); p.dot(x + k, y - 1 - k, edge); } R(x + 8, y - 15, 1, 6, roof); R(x + 9, y - 15, 4, 3, INK.a); R(x + 13, y - (sin(t * 0.09 + c) > 0 ? 14 : 15), 3, 2, INK.a); }
      else for (let k = -1; k < 19; k += 5) { R(x + k, y - 5, 3, 3, roof); R(x + k, y - 5, 3, 1, edge); R(x + k, y - 2, 5, 2, roof); R(x + k, y - 2, 5, 1, edge); }
      if (T === KITCHEN) { R(x + 12, y - 11, 4, 10, roof); R(x + 11, y - 12, 6, 1, edge); for (let k = 0; k < 6; k++) { const a = (t * 0.007 + k / 6) % 1, w = a > 0.4 ? 2 : 1; R(x + 13 + round(sin(t * 0.03 + k) * 2 * a + a * 6), y - 14 - round(a * 14), w, w, mix(mix(L.near, L.low, 0.35), L.mid, a)); } }
    }
    for (let z = 0; z <= f; z++) if (z < f || (T !== ATTIC && T !== GREENHOUSE)) {
      const y = Y(z); R(x, y, CW, CH, stone); R(x, y, CW, 1, hi); if (!(top[c - 1] >= z)) R(x, y, 1, CH, hi); if (!(top[c + 1] >= z)) R(x + CW - 1, y, 1, CH, lo);
      if (!rooms.some((q) => q.cell[0] === c && q.cell[1] === z)) for (const k of [3, 11]) { R(x + k, y + 4, 4, 6, pane); R(x + k + 1, y + 3, 2, 1, pane); }
    }
  });
  rooms.forEach((q, i) => {
    if (q.twice) return;
    const on = lit(q, i), T = q.type, x = X(q.cell[0]), y = Y(q.cell[1]), C = Object.create(TONE[T]), warm = (c) => mix(c, LAMP, on > 1 ? 0.35 : 0.16);
    if (T === GREENHOUSE) {
      const g = on ? warm(INK.m) : mix(L.far, stone, 0.5), r = on ? INK.i : mix(L.low, stone, 0.55);
      for (let k = 0; k < 13; k++) { const w = k ? min(8, 6 + (k >> 1)) : 4; R(x + 9 - w, y + k, 2 * w + 1, 1, r); if (k) R(x + 10 - w, y + k, 2 * w - 1, 1, g); }
      R(x + 9, y, 1, 13, r); R(x + 1, y + 5, 17, 1, r); if (on) boxes(p, 'e4814d814 n365' + '32751c633b751' + '7a12 q6921ba11', INK, x, y); R(x, y + 12, 18, 1, stone);
    } else if (T === ATTIC) {
      R(x, y + 11, 18, 2, stone); if (on) boxes(p, 'O5a91 ub832', INK, x, y);
      p.disc(x + 8, y + 7, 3, lo); p.disc(x + 8, y + 7, 2, on ? warm(LAMP) : pane); R(x + 8, y + 5, 1, 5, lo); R(x + 6, y + 7, 5, 1, lo);
    } else if (!on) { R(x + 1, y + 1, 16, 11, lo); R(x + 2, y + 2, 14, 9, pane); } else {
      for (const k in C) C[k] = warm(C[k]);
      if (q.cell[1] < 0) R(x, y, CW, CH, lo); boxes(p, MINI[T], C, x + 1, y + 1);
      if (T === LIBRARY) for (let k = 0; k < 48; k++) { const u = k % 16, j = floor(k / 16), h = (k * 5) % 3 ? 2 : 1; if ((u * 7 + j * 3) % 11 && !(j === 1 && u > 5 && u < 11)) R(x + 1 + u, y + 3 - h + j * 3, 1, h, C['acgib'[(u * 3 + j * 2) % 5]]); }
      for (const u of [0, 17]) p.veil(x + u, y + 1, 1, 11, mix(stone, LAMP, 0.4)); p.veil(x + 1, y, 16, 1, mix(stone, LAMP, 0.3));
    }
  });
}
// a room of 16 x 11 pixels: its wall, its floor and what one knows it by
const MINI = [
  'W00g9 A09g2 a39a1 T05g1 D06g3 K1138 i2211 l251261118111a111 jb143 hc221 c62518011', 'K00g9 A09g2 V02g105g108g1 m7331 l6451 i6951', 'W00g9 B09g2 E05a4 i04a1 K2455 o3632 a3232 ib148 xb441 d8112 g0122', '', '',
  'W00g9 K116891682041a041 A09g2 ua544 ta641 b23114711 m43112511 c45112711 l7222', 'V00g9 A09g2 w12114411611136' + '11d611 J9722 c86219521a421b321c221'];

export function palace(p, v, t, blink) {
  const { rooms, state: st, s } = v, n = rooms.length, gate = st === 'gate', right = st === 'told' && v.right, L = land(p, n, t, PLAN.y), Q = n > 1 ? 24 : 46, F = 83;                       // at first the sign of the shelf stands in the corner
  build(p, n ? rooms : [v.next], (q, i) => (gate ? 0 : st === 'ask' ? (n - i < 5 && s < 39 - (n - i) * 6 ? 0 : i === v.at ? 2 : 1) : st === 'told' && q.kind === v.asked ? 2 : 1), t, L);
  if (gate) {                                                                       // its door
    const x = X(v.next.cell[0]) + 6, y = PLAN.y - 9, open = s > 32; p.rect(x - 1, y - 1, 8, 10, NIGHT); p.rect(x, y, 6, 9, open ? LAMP : INK.a); if (!open) boxes(p, 'k2019 l4512', INK, x, y);
    if (s > 7) { p.rect(x + 2, y - 4, 2, 2, LAMP); p.dot(x + 2 + (t >> 3 & 1), y - 5, FLAME); }
  }
  if (st === 'ask' && s > 40 && v.at >= 0) {                                        // the one that is chosen
    const [c, f] = rooms[v.at].cell, o = t % 32 < 16 ? 1 : 2, x = X(c) - o, y = Y(f) - o, w = CW + 2 * o, h = CH + 2 * o;
    for (const a of [0, 1]) for (const b of [0, 1]) { p.rect(x + a * (w - 5), y + b * (h - 1), 5, 1, FLAME); p.rect(x + a * (w - 1), y + b * (h - 4), 1, 4, FLAME); }
  }
  // three candles in the grass: the tries that are left
  const lit = [0, 1, 2].map((i) => (gate ? s > 7 + i * 6 : i < v.lights && !(v.won && right && i === v.lights - 1 && s < 34))), m = lit.filter(Boolean).length;
  if (m) for (const k of [4, 2]) p.disc(Q + 14 + m * 3, 80, k + m * 2, mix(L.ground, LAMP, k > 2 ? 0.08 : 0.16));
  lit.forEach((on, i) => { const x = Q + 14 + i * 5; p.rect(x, 79, 2, 4, on ? INK.f : mix(L.ground, INK.f, 0.35)); if (on) { p.rect(x, 76, 2, 2, LAMP); p.dot(x + ((t + i * 9) >> 3 & 1), 75, FLAME); p.dot(x, 78, INK.o); } });
  p.rect(Q - 6, F, 13, 1, mix(L.ground, 0, 0.4));
  smiley(p, Q, F - (right && s < 70 ? round(abs(sin(s / 11)) * 5) : 0), { eyes: blink ? 'shut' : 'open', look: [st === 'ask' && s % 128 > 63 ? 0 : 1, st === 'told' ? 0 : -1], mouth: right ? 'open' : st === 'told' && s < 40 ? 'o' : gate ? 'smile' : 'flat' });
  // what it thinks of: the thing one is asked for; it flies to its room, or lies there
  if (thought(p, 10, 32, 28, 19, 28, 55, st === 'ask' ? (s - 24) / 9 : st === 'told' && s < 8 ? 1 : 0)) thing(p, v.asked, 24, t % 64 < 32 ? 41 : 40);
  if (st === 'told' && (right || s > 22)) {
    const [c, f] = (right ? rooms[v.at] : rooms.find((q) => q.kind === v.asked)).cell, a = right ? ease((s - 2) / 24) : 1, x = X(c) + 9, y = Y(f) + 6;
    thing(p, v.asked, round(24 + (x - 24) * a), round(41 + (y - 41) * a - (right ? sin(PI * a) * 16 : s < 28 ? 2 : 0)));
    if (right && s > 24 && s < 46) for (let i = s & 1; i < 8; i += 2) { const g = i * PI / 4, r = 11 + (s - 24) * 0.6; p.dot(round(x + cos(g) * r), round(y + sin(g) * r * 0.8), INK.w); }
  }
}

// The end: from the other side of the lake, the windows lit one after the other within a second, and all of it once more in the water. The
// shelf writes over it: the score into the sky, two words along the lower edge (from y 73 on), so the feet stay above them
export function far(p, v, t, blink) {
  const G = 78, n = v.rooms.length, L = land(p, n, t, G, 132, 30), K = mix(L.back, NIGHT, 0.55), o = p.data;
  const at = (f) => v.rooms.forEach((q, i) => q.twice || f(q, 57 + q.cell[0] * 8, G - 5 - q.cell[1] * 5, i));
  at((q, x, y) => { p.rect(x, y, 8, q.cell[1] < 0 ? 1 : G - y, K); for (let k = 0; k < 4; k++) p.rect(x + k, y - 1 - k, 8 - 2 * k, 1, K); });
  at((q, x, y, i) => { if (q.known && v.s > 26 + i * 44 / n) for (const k of q.type === GREENHOUSE ? [1, 3, 5] : [1, 5]) p.rect(x + k, y + 1, 2, 3, [LAMP, INK.h, INK.f, INK.i, LAMP, INK.o, INK.J][q.type]); });
  // the lake: what is above it, pressed flat and a little moved
  const W = 0xff000000 | mix(L.mid, NIGHT, 0.5);
  for (let y = 0; y < 86 - G; y++) for (let x = 0; x < 160; x++) { const a = o[(G - 1 - y * 2) * 160 + clamp(x + round(sin(y * 1.9 + t * 0.04) * y * 0.16), 0, 159)]; o[(G + y) * 160 + x] = (((a ^ W) & 0xfefefe) >>> 1) + (a & W) | 0xff000000; }
  // the shore, and who sits there
  p.disc(16, 99, 34, L.ground);
  smiley(p, 13, 69, { pose: 'sit', leg: round(sin(t * 0.06)), eyes: blink ? 'shut' : 'open', look: [1, -1] });
  if (n > 2) p.art(ART.sit, 26, 56, { k: NIGHT, m: INK.j, y: NIGHT }, true);
}

// the label of the cartridge, 72 x 48 pixels, six seconds that go round: the smiley before the palace at nightfall; the windows go on one after the
// other, some time to look, then all is dark at once and it thinks; the next time they come in another order
const LABEL = [[0, 0, HALL], [1, 0, KITCHEN], [2, 0, LIBRARY], [1, 1, OBSERVATORY], [0, 1, ATTIC]].map(([c, f, type]) => ({ cell: [c, f], type }));
export function label(p, t) {
  const s = floor(t * 60), k = s % 360, n = floor(s / 360), on = k < 230, glad = on && k > 58; p.x = -31; p.y = -25;
  build(p, LABEL, (q, i) => on && k > 12 + (i * (1 + n % 4) + n) % 5 * 9, s, land(p, 9, s, PLAN.y, 95, 35));
  smiley(p, 41, 71 - (glad && k > 62 && k < 82 ? round(sin((k - 62) / 20 * PI) * 4) : 0), { mouth: glad ? 'open' : on ? 'smile' : 'flat', eyes: s % 210 > 202 ? 'shut' : 'open', look: glad ? [0, 0] : [1, -1] });
}
