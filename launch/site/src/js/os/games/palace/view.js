// The picture of the memory palace: 160 x 86 pixels, shown twice as large. Every room is painted once in full light (walls.js) and kept in five
// tones, from night to bright; for each picture a map says how much light falls on every pixel, and the picture is put together from
// the tones. Between two tones lies a chequer of single pixels, as in the sky of "Small things". What nobody has seen yet stays dark, also
// where the glow of the smiley falls on it: a lit tile is a remembered tile, and only that one can be trusted.
import { mix } from '../../game/pen.js';
import { smiley } from '../../game/smiley.js';
import { number } from '../../game/things.js';
import { random } from '../../game/day.js';
import { BEAT, HALL, KITCHEN, GREENHOUSE, ATTIC, CELLAR, OBSERVATORY, cloud, shut, swing, flash, flicker, floor, round, abs, min, max, sin, cos, PI, clamp, ease } from './rooms.js';
import { paint, TONE, X0, Y0, TW, TH, px, py } from './walls.js';
import { HOP, SCROLL, STILL } from './visit.js';
import { Hand, INK, ART, boxes, thing, thought } from './art.js';
import { palace, far } from './plan.js';

export const VW = 160, VH = 86;
const N = VW * VH, LAMP = INK.l, FLAME = 0xffefcf, MOON = 0x59658c, WHITE = INK.w;
const swap = (c) => ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255), abgr = (c) => (0xff000000 | swap(c)) >>> 0;
// light: 0 night, 2 moon, 4 half, 6 full, 8 bright; odd: the chequer between its neighbours. SEEN: it shows what is there, known or not
const PAIR = [0, 0, 1, 0, 2, 2, 3, 3, 4, 0, 1, 1, 2, 2, 3, 3, 4, 4], SEEN = 16, SOFT = [0.4, 6, 0.6, 5, 0.8, 4, 1, 3], FACE = [0.18, 5, 0.5, 4, 1, 3];
// a colour in one of the five tones of a room
const tone = (c, k, C) => (k === 3 || c === C.N ? c : k > 3 ? mix(c, 0xffeccb, 0.35) : k > 1 ? mix(mix(c, C.M, 0.3), C.N, 0.4) : k ? mix(mix(c, MOON, 0.4), C.N, 0.65) : mix(c, C.N, 0.85));
// where the feet stand on a tile
const tx = (i) => px(i) + 9, ty = (i) => py(i) + 10;
const between = (a, b, f) => [round(tx(a) + (tx(b) - tx(a)) * f), round(ty(a) + (ty(b) - ty(a)) * f)];
const TILE = new Uint8Array(N).fill(255);
for (let i = 0; i < 32; i++) for (let y = 0; y < TH; y++) { const k = (py(i) + y) * VW + px(i); TILE.fill(i, k, k + TW); }
const stage = () => ({ pen: new Hand(VW, VH), tones: [0, 1, 2, 3, 4].map(() => new Uint32Array(N)), lv: new Uint8Array(N) });

export function view(v) {
  const p = new Hand(VW, VH), r = random(v.seed ^ 0x51ed270b), me = v.me, bits = Array.from({ length: 48 }, () => ({}));
  let A = stage(), B = stage(), S, q, C, lv, now, wide;                            // the room one is in, the one that goes; the one that is drawn, its light;
                                                                                   // what happens in it ('' in the one that goes); is its door open
  let t = 0, blink = 80, hx, hy, hz, size = 1, shake = 0, bit = 0;

  // one step: dust, sparks and drops
  const spray = (n, c, f) => { for (let i = 0; i < n; i++) { const [x, y, u, w, g, life, floor = 99] = f(i * PI * 2 / n, r() - 0.5, r()); bits[bit = (bit + 1) % 48] = { x, y, u, w, g, life, floor, c }; } };
  function update(events) {
    t++; if (shake) shake--;
    for (const b of bits) if (b.life > 0) { b.x += b.u; b.y += b.w; b.w += b.g; if (b.y > b.floor) b.life = 0; b.life--; }
    if (--blink < -8) blink = 90 + r() * 190;
    const x = tx(me.i), y = ty(me.i), st = v.state;
    if ((st === 'dark' || st === 'found') && me.land === 1 && !me.bump) for (const d of [-1, 1]) spray(1, INK.F, () => [x + d * 5, y - 1, d * 0.3, -0.1, 0.01, 11]);
    for (const { type, name, n } of events) if (type === 'sound') {
      if (name === 'take' && st === 'found') spray(14, 0, (a, i, j) => [x + cos(a) * 7, y - 16 + sin(a) * 6, cos(a) * (0.7 + i / 2), sin(a) * (0.7 + i / 2), 0, 22 + j * 14]);
      if (name === 'splash') spray(14, INK.x, (a, i, j) => [x + i * 8, y - 3, sin(a) * 0.8, -0.8 - j, 0.06, 60, y - 1]);
      if (name === 'clang') { shake = 10; spray(8, WHITE, (a) => [x + cos(a) * 7, y - 16 + sin(a) * 6, cos(a) * 0.7, sin(a) * 0.7, 0, 14]); }
      if (name === 'dip') spray(7, INK.F, (a, i, j) => [x + i * 12, y - 2, i * 0.6, -0.3 - j * 0.3, 0.01, 26]);
      if (name === 'puff') { if (v.how === 'fall') shake = 6; spray(5, INK.C, (a, i, j) => [73 + v.lights * 8, 5 - a, i * 0.2, -0.2 - j * 0.1, 0, 34 + a * 4]); }
      if (name === 'thunder' && n) shake = 5;
    }
  }

  // ---- the picture ---------------------------------------------------------------------------------------------------------------------------
  function draw() {
    const st = v.state, s = v.s, enter = st === 'enter';
    p.x = p.y = 0;
    // outside, before the palace
    if (st === 'gate' || st === 'told' || (st === 'ask' && s > 11) || (st === 'ended' && s > 13) || (enter && s < 10 && !v.old)) {
      (st === 'ended' ? far : palace)(p, v, t, blink < 0);
      dissolve(enter ? s / 9 : st === 'ask' ? 2 - s / 12 : st === 'ended' ? 2 - s / 15 : 0);
      return;
    }
    if (enter) {
      const k = v.old ? 1 - ease(s / SCROLL) : 0, h = v.move === 'h' ? (v.room.side ? -VW : VW) : 0, d = v.move === 'u' ? -VH : v.move === 'd' ? VH : 0, x = round(h * k), y = round(d * k);
      if (v.old) { if (B.room !== v.old) [A, B] = [B, A]; p.x = x - h; p.y = y - d; room(B, v.old); }
      // in at one side: at once where the rooms lie side by side, else when the picture has nearly come to rest
      const f = h ? clamp((s - 4) / (SCROLL - 6)) : clamp((s - SCROLL / 2) / (SCROLL / 2 - 2)), i = v.room.s, z = sin(PI * ((f * 2) % 1)) * 5;
      p.x = x; p.y = y; hx = round(tx(i) + (v.room.side ? 34 : -34) * (1 - f)); hy = ty(i);
      room(A, v.room);
      if (h || f) smiley(p, hx, hy - z, { face: me.face, pose: z > 3 ? 'jump' : 'fall' });
      if (!v.old) dissolve(1 - (s - 10) / 14);
      return;
    }
    const f = me.hop / HOP; [hx, hy] = between(me.from, me.i, me.hop ? f : 1); hz = me.hop > 1 ? 28 * f * (1 - f) : 0;
    room(A, v.room); figures();
    for (const { x, y, c, life } of bits) if (life > 0) p.rect(round(x), round(y), c || life < 14 ? 1 : 2, 1, c || (life & 4 ? WHITE : LAMP));
    if (st === 'look') wish();
    // how many small things have been found, at the upper right as in "Small things"
    if (st === 'found' && s > 8) number(p, v.score, VW - 11 - String(v.score).length * 5, s < 16 ? 6 : 7, INK.k, INK.f);
    dissolve(st === 'ask' ? s / 11 : st === 'ended' ? s / 13 : 0);
  }
  function room(stage, to) {
    S = stage; q = to; C = TONE[q.type]; lv = S.lv; now = S === A ? v.state : ''; wide = !now || now === 'ask' || (now === 'found' && v.s > 18);
    if (S.room !== q) {
      // a new one: it is painted, and its five tones are made
      S.room = q; paint(S.pen, q); const d = S.pen.data, made = new Map();
      for (let i = 0; i < N; i++) { let m = made.get(d[i]); if (!m) made.set(d[i], m = S.tones.map((_, k) => abgr(tone(swap(d[i]), k, C)))); for (let k = 0; k < 5; k++) S.tones[k][i] = m[k]; }
      S.haze = [C.N, mix(C.N, MOON, 0.2), mix(C.N, C.M, 0.3), mix(C.N, C.M, 0.6), mix(C.N, C.M, 0.85)].map(abgr);
    }
    light(); put(); dots(); ALIVE[q.type](v.since, now === 'look'); doors(); chain();
  }

  // ---- how much light falls where ----------------------------------------------------------------------------------------------------------------
  // rings: share of the radius, light, from the middle outwards
  function glow(cx, cy, rx, ry, rings, flag = 0) {
    for (let y = max(0, floor(cy - ry)); y <= min(VH - 1, cy + ry); y++) for (let x = max(0, floor(cx - rx)); x <= min(VW - 1, cx + rx); x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2, i = y * VW + x; let k = 0; while (d > rings[k]) k += 2;
      const c = rings[k + 1]; if (c) lv[i] = max(lv[i] & 15, c) | (lv[i] & 16) | flag;
    }
  }
  function lit(i, l, soft = 1, flag = 0) {
    const x0 = px(i), y0 = py(i);
    for (let y = y0 - soft; y < y0 + TH + soft; y++) for (let x = x0 - soft; x < x0 + TW + soft; x++) { const j = y * VW + x, k = TILE[j]; if (k < 32) lv[j] = max(lv[j] & 15, k === i ? l : 3) | (lv[j] & 16) | (k === i ? flag : 0); }
  }
  const all = (l) => lv.fill(l | SEEN), storm = (s) => { const f = flash(s); if (f) all(f * 2 + 2); };
  // a straight edge of light, slanting: full on the right side of it, or on the left
  const edge = (at, right, l) => { for (let i = 0; i < N; i++) { const x = i % VW, d = (right ? x : VW - 1 - x) - at - (floor(i / VW) - 32) * 0.55; if (d > -4) lv[i] = max(lv[i], (d > 6 ? l : d > 3 ? l - 1 : d > 0 ? l - 2 : 3) | SEEN); } };
  // the reading lamp goes along the way, tile by tile; the lamp in the cellar swings
  const spot = () => { const w = q.path, k = clamp(v.since / q.pace - 0.35, 0, w.length - 1), i = floor(k), f = clamp((k - i) * 2.2 - 0.6); return between(w[i], w[i + 1] ?? w[i], f * f * (3 - 2 * f)); };
  const hang = () => (now === 'look' ? swing(q, v.s) : 80 + sin(t / BEAT * PI / 2) * 16);
  // the room shows itself, each kind in its own way: s steps, and what is left
  const SHOW = [
    (s, left) => all(s < 4 || (left < BEAT && left % 16 > 12) ? 4 : 6),
    () => { const [x, y] = spot(); glow(x, y - 5, 30, 20, SOFT, SEEN); },
    (s) => s > 4 && edge(shut(q, s), !q.side, s < 8 ? 4 : 6),
    (s) => s > 8 && edge(cloud(q, s), true, s < 12 ? 4 : 6),
    storm,
    (s, left) => { const w = s < 8 || left < 6 ? 0.6 : 1; if (s > 4) glow(swing(q, s), 50, 50 * w, 60 * w, SOFT, SEEN); },
    (s, left) => q.path.forEach((z, i) => i <= s / q.pace && lit(z, left < 10 ? 4 : 6, 0, SEEN)),
  ];
  function light() {
    const s = v.s, T = q.type, dark = now === 'dark', found = now === 'found', w = (s - 3) * 7;
    lv.fill(0);
    if (wide && (!found || w > 175)) all(6); else {
      // what is never quite dark: glass, the open sky, a round window, the fire in the stove, the lamp in the cellar, the three candles
      if (T === GREENHOUSE) lv.fill(2, 0, 26 * VW); if (T === OBSERVATORY) lv.fill(4, 0, 31 * VW);
      if (T === ATTIC) glow(56, 13, 12, 12, [0.6, 2, 1, 1]);
      if (T === KITCHEN) glow(q.side ? 50 : 109, 26, 17, 11, [0.5, 4, 1, 3]);
      if (T === CELLAR && now !== 'look') glow(hang(), 50, 20, 26, [0.5, 4, 1, 3], SEEN);
      if (v.lights && now !== 'enter') glow(80, 8, 14 + v.lights * 5, 12, FACE);
      if (now === 'look') { if (!q.echo) SHOW[T](s, q.light - s); else if (flicker(s)) all(6); if (s > q.light - 3) return; }
      if (dark && T === ATTIC) storm(v.since);
      // the tiles one has remembered, the newest the warmest
      if (dark || found || now === 'oops') for (let i = 0; i < 32; i++) { if (v.known[i]) lit(i, v.stamp[i] > v.t - 26 ? 5 : 4); if (v.bloom[i]) glow(tx(i), ty(i) - 5, 34, 23, SOFT); }
      if (dark && s < 18 && v.cut) { const w = 170 * (1 - ease(s / 18)); glow(hx, hy - 6, w, w * 0.8, SOFT, SEEN); }
      if (now === 'oops') {
        if (v.how === 'fall' && s < 60) lit(s < 50 ? me.i : me.from, 6, 2);
        if (v.lights && s > 36 && s >> 1 !== 21) all(s < 40 ? 5 : s > 87 ? 4 : 6);
        if (s < 34) return;
      }
      if (found) { const z = max(9, w), k = (d) => max(0, 1 - d / z); glow(tx(me.i), ty(me.i) - 6, z, z * 0.9, [k(26), 6, k(14), 7, 0.9, 8, 1, 7], SEEN); } else {
        if (dark || now === 'look') lit(me.hop && me.hop <= HOP / 2 ? me.from : me.i, 6, 2);
        // the glow round the face: smaller as the candle burns down, larger for one who stands still and looks
        size += ((dark ? (me.still > STILL ? 1.5 : 0.6 + 0.4 * min(1, 1.6 * v.wax / v.full)) : 1) - size) * 0.15;
        const k = size * (dark && v.wax < 3 * BEAT && (t >> 2) % 3 === 0 ? 0.9 : 1); glow(hx, hy - 10, 27 * k, 24 * k, FACE);
      }
    }
    // through the open door light falls on the floor
    if (wide) glow(q.side ? 6 : 153, py(q.e) + 5, 28, 15, [0.35, 8, 1, 7], SEEN);
  }
  // the light at a place, as a tone; a colour in the light of that place
  const at = (x, y) => { const l = lv[clamp(round(y), 0, VH - 1) * VW + clamp(round(x), 0, VW - 1)] & 15; return PAIR[l & 1 ? l + 9 : l]; }, ink = (c, x, y) => tone(c, at(x, y), C);
  // the picture out of the five tones, or a part of it once more
  function put(x0 = 0, y0 = 0, x1 = VW, y1 = VH) {
    const o = p.data, T = S.tones, haze = S.haze, sky = q.type === OBSERVATORY ? haze[0] : 1, move = p.y * VW + p.x;
    x0 = max(x0, -p.x); x1 = min(x1, VW - p.x); y1 = min(y1, VH - p.y);
    for (let y = max(y0, -p.y); y < y1; y++) for (let x = x0, i = y * VW + x; x < x1; x++, i++) {
      const l = lv[i], k = PAIR[(l & 15) + ((x + y) & 1) * 9], t = TILE[i], c = T[k][i];
      o[i + move] = t < 32 && ((l < 16 && !v.known[t]) || (k < 3 && c === sky)) ? haze[k] : c;
    }
  }
  // faint marks where the tiles meet, so that one can count; in the observatory the small stars go on for ever
  function dots() {
    if (!now || now === 'found') return;
    for (let i = 0; i < 45; i++) { const x = min(X0 + (i % 9) * TW, 151), y = min(Y0 + floor(i / 9) * TH, 79); if (!(lv[y * VW + x] & 15)) p.dot(x, y, mix(C.N, C.M, 0.55)); }
    if (q.type === OBSERVATORY) for (let i = 0; i < 128; i++) { const a = (i * 73) % 211, z = i & 31, x = px(z) + a % 18, y = py(z) + (a * 7) % 12; if (!v.known[z] && lv[y * VW + x] < 16) p.dot(x, y, i & 96 ? INK.j : (t + i * 9) % 190 < 14 ? WHITE : INK.Z); }
  }

  // ---- what moves in a room by itself: s the steps since its light went on, look: it shows itself now -----------------------------------------------------------
  const ALIVE = [
    // the clock; and the eyes of the portrait follow one through the dark
    () => {
      if (now === 'dark' && t % 170 > 7) for (const x of [51, 58]) p.rect(x + (hx > 74 ? 2 : hx < 38 ? -2 : 0), hy > 60 ? 11 : 10, 2, 3, INK.x);
      const k = round(sin(t / BEAT * PI) * 3), c = ink(LAMP, 35, 20); p.line(35, 17, 35 + k, 23, c); p.rect(34 + k, 23, 3, 2, c);
    },
    (s, look) => {
      const [x, y] = look ? spot() : [q.side ? 20 : 140, 0];
      for (let k = 9; k < y - 14; k++) for (let u = floor(-k / 3); u <= k / 3; u++) if ((x + u + k) & 1 && x + u > 8 && x + u < 152 && lv[k * VW + x + u] < 16) p.dot(x + u, k, INK.e);
      p.rect(x - 1, 3, 2, 3, ink(INK.c, x, 4)); p.rect(x - 4, 6, 9, 2, look ? INK.m : ink(INK.m, x, 6)); p.rect(x - 5, 8, 11, 1, look ? FLAME : mix(LAMP, C.N, 0.45));
    },
    (s, look) => {
      // the fire, where nothing stands before it; the light of the refrigerator
      for (let i = 25 * VW + 40; i < 28 * VW; i++) { const c = swap(S.pen.data[i + (i < 26 * VW && t % 37 < 19)]); if (c === INK.o || c === INK.p) p.dot(i % VW, floor(i / VW), c); }
      if (look && s > 4 && s < q.light - 2) boxes(p, 'w4dfh x4lf16o460c3k a6g35 cbi53 mcq64', INK, 131, 0, q.side && VW);
    },
    () => {},
    (s) => {
      const f = (now === 'dark' || now === 'look') && flash(s) > 1;
      for (let i = 0; i < 9; i++) { const y = (t * 2 + i * 29) % 26, x = 51 + (i * 7) % 15 - (y >> 2); if ((x - 58) ** 2 + (y - 7) ** 2 < 44) p.rect(x, y + 6, 1, 2, f ? INK.G : INK.C); }
      if (f) for (const [x, y, u, w] of [[60, 6, 57, 11], [57, 11, 60, 13], [60, 13, 57, 19]]) p.line(x, y, u, w, WHITE);
    },
    (s, look) => {
      const x = round(hang()), y = 14 - round(((x - 80) / 62) ** 2 * 3), on = look && s > 4;
      p.line(80 + (x - 80) * 0.2, 0, x, y - 4, INK.k); p.rect(x - 3, y - 4, 7, 2, INK.t); p.disc(x, y, 2.4, on ? WHITE : mix(INK.o, C.N, 0.45)); if (on) p.ring(x, y, 3.4, LAMP);
    },
    // as above, so below: the stars over the wall show the way
    () => {
      const w = q.path, X = (i) => 16 + (i & 7) * 6, Y = (i) => 7 + (i >> 3) * 4, on = floor(t / 14) % (w.length + 9);
      w.forEach((z, i) => i && p.line(X(w[i - 1]), Y(w[i - 1]), X(z), Y(z), INK.Z)); w.forEach((z, i) => p.rect(X(z) - 1, Y(z) - 1, 2, 2, i === on ? WHITE : i === w.length - 1 ? LAMP : INK.r));
    },
  ];
  // the doors: closed until the thing is found; then light comes in from the next room
  function doors() {
    const leaf = (right, i, on) => {
      const x = right ? 152 : 0, y = py(i) - 13, u = right ? 150 : 9, c = (z) => ink(z, u, y + 13);
      if (on) { p.rect(x, y, 8, 24, LAMP); p.rect(right ? x : 7, y, 1, 24, WHITE); } else { p.rect(x + 2, y, 4, 24, c(INK.a)); p.rect(right ? 154 : 5, y, 1, 24, c(INK.b)); p.rect(right ? 155 : 4, y + 12, 1, 2, c(LAMP)); }
    };
    if (now !== 'enter' || v.s > SCROLL - 7) leaf(q.side, q.s);
    leaf(!q.side, q.e, wide);
  }
  // the ring with the three candles: how many tries are left, and how far the present one has burnt down
  function chain() {
    const n = v.lights, c = n ? INK.u : INK.k, g = n ? INK.c : INK.t, dark = now === 'dark';
    p.rect(79, 0, 2, 4, c); p.line(79, 4, 71, 11, c); p.line(80, 4, 88, 11, c); boxes(p, 'g01m1001111l011', { g }, 69, 11);
    for (let i = 0; i < 3; i++) {
      const x = 72 + i * 8, last = i === n - 1, h = i >= n ? 1 : last && (dark || now === 'oops') ? 1 + Math.ceil(4 * clamp(v.wax / v.full)) : 5, y = 12 - h, f = floor((t + i * 11) / 6) % 4;
      p.rect(x, y, 2, h, i < n ? INK.f : mix(INK.f, C.N, 0.7));
      if (i < n && !(last && dark && v.wax < 3 * BEAT && (t >> 2) % 3 === 0)) { p.dot(x + (f & 1), y - 1, INK.o); p.rect(x, y - 3, 2, 2, LAMP); p.dot(x + (f > 1), y - 4, FLAME); if (!now || now === 'look' || now === 'found') { p.dot(x + (f < 2), y - 5, LAMP); p.rect(x, y - 4, 2, 1, FLAME); } }
    }
  }

  // ---- the smiley, the thing, the cat --------------------------------------------------------------------------------------------------------------------------------
  function figures() {
    const st = v.state, s = v.s, T = q.type, c = v.cat, i = v.thing, found = st === 'found' || st === 'ask';
    // where the cat is: she carries the thing
    const [cx, cy] = c ? between(c.from, c.i, c.hop ? c.hop / 14 : 1) : [], up = c ? round(sin(PI * c.hop / 14) * 3) : 0;
    const x = c && c.has ? cx : tx(i), y = c && c.has ? cy : ty(i), seen = at(tx(i), ty(i) - 4) > 1 && (v.known[i] || lv[(ty(i) - 4) * VW + tx(i)] > 15);
    const item = () => {
      if (found) { if (s < 40 && st !== 'ask') thing(p, q.kind, hx, hy - 31 - round(hz + 4 * ease(s / 9)) + max(0, s - 32) * 2); return; }
      if (seen) { p.rect(x - 4, y - 1, 9, 1, mix(C.L, 0, 0.35)); thing(p, q.kind, x, y - 7 - up - round(sin(t / BEAT * PI) * 0.8) - (i === me.i - 8 || (c && c.at < 0 && c.i === i) ? 6 : 0)); return; }      // just behind the head it looks out over it; or it lies on the cat
      // a glint now and then where it is dark
      const g = (t + 11) % (q.n < 7 ? 96 : 192), a = x - 2, k = INK.x; if (g > 11 || st !== 'dark') return;
      if (g > 2 && g < 10) boxes(p, 'k13131331', { k }, a - 2, y - 8); p.dot(a, y - 6, g < 3 || g > 9 ? k : WHITE);
    };
    // what stands in the row before them covers their feet
    const behind = (i) => { for (const z of [i + 7, i + 8, i + 9]) if (q.map[z] === '#' && abs((z & 7) - (i & 7)) < 2) put(px(z), py(z) - 9, px(z) + TW, py(z)); };
    const beast = () => { if (c && st !== 'ask') { cat(c, cx, cy - up); behind(c.i); } }, self = () => { if (st === 'oops') falls(); else walks(); if (!me.hop) behind(me.i); };
    // flowers: those in front of it stand before it, all others behind
    const row = (me.i | 7) + 1, flora = (i, to) => { for (; i < to; i++) { const on = v.bloom[i]; if (i !== me.i && (on || (q.flowers.includes(i) && lv[(ty(i) - 4) * VW + tx(i)] > 15))) p.art(ART.flower, tx(i) - 3, ty(i) - 9, { w: on ? INK.f : INK.q, l: on ? FLAME : INK.O, y: on ? WHITE : INK.o, g: INK.m }); } };
    flora(0, row);
    // what lies further back is painted first
    const both = () => { if (c && c.i < i - 3) { beast(); item(); } else { item(); beast(); } };
    if (!found && i >> 3 > me.i >> 3) { self(); both(); } else if (found) { beast(); self(); item(); } else { both(); self(); }
    if (st === 'oops' && T === KITCHEN && v.how === 'fall' && s > 5 && s < 50) boxes(p, 'd10hc h10h111194315 c0bj2 ei772', INK, hx - 9 + (s < 26 ? round(sin(s * 1.5) * 1.4) : 0), hy - 26);      // a pot on the head
    flora(row, 32);
    // where a press would lead
    if ((st === 'dark' || (st === 'look' && s > 26)) && v.point && v.hover !== me.i) {
      const to = v.goal < 0 ? v.hover : v.goal; if (!me.hop) for (const z of (v.trace ??= v.route(to, true) ?? []).slice(1, -1)) p.rect(tx(z) - 1, ty(z) - 5, 2, 1, INK.C);
      boxes(p, 'l11311113e131g1131a311813ea31g813', INK, px(to), py(to));
    }
  }
  function cat(c, x, y) {
    const l = at(x, y - 3), left = c.hop ? c.from % 8 > c.i % 8 : tx(c.i) > hx, sleeps = !c.eyes && c.at < 0, a = ART[sleeps ? 'sleep' : c.hop ? 'walk' : 'sit'], k = tone(0x1c1b1f, l, C), m = tone(INK.H, l, C);
    if (l || !sleeps) p.art(a, x - (a[0].length >> 1) + (a === ART.sit && c.at >= 0 ? (left ? -6 : 6) : 0), y - a.length + 1, { k, m, y: sleeps || t % 97 < 6 ? k : LAMP }, !left);
    if (sleeps && l > 2 && t % 64 < 40) { const u = floor((t % 64) / 14); boxes(p, 'm00211111' + '0221', { m }, x + 3 + u * 2, y - 10 - u * 3); }
  }
  function walks() {
    const st = v.state, s = v.s, h = me.hop, up = me.dir === -8, down = me.dir === 8, o = { face: me.face, front: (up || down) && st !== 'look', eyes: blink < 0 ? 'shut' : 'open', look: [0, up ? -1 : down ? 1 : 0], tail: h ? -me.face : 0 };
    let x = hx;
    if (h) { o.pose = h < 2 ? 'stand' : h < HOP * 0.55 ? 'jump' : 'fall'; o.squash = h < 2 ? 2 : h < 4 ? -1 : 0; }
    else if (me.bump) { if (me.dir * me.dir < 2) x += round(me.dir * 2 * sin(me.bump / 8 * PI)); o.eyes = 'tight'; o.mouth = 'flat'; }
    else if (me.land < 5) o.squash = me.land < 3 ? 2 : 1;
    if (st === 'found') { o.mouth = 'open'; if (s < 30 && !h) { o.front = true; o.look = [0, -1]; } }
    else if (st === 'look') o.look = [1, s % 80 < 40 ? 0 : -1];
    else if (!h && me.still > 30) { o.mouth = 'flat'; o.front = true; o.look = [me.still % 90 < 45 ? 1 : -1, 0]; }
    if (at(x, hy + 1) > 1) p.rect(x - 6, hy - 1, 13, 1, mix(C.L, 0, 0.45));
    smiley(p, x, hy - round(hz), o);
  }
  // a moment in the air, as in a cartoon; then down, behind the edge; and out again
  function falls() {
    const s = v.s, o = { face: me.face, front: true, eyes: blink < 0 ? 'shut' : 'open' }, sky = q.type === OBSERVATORY, hurt = { ...o, eyes: 'tight', mouth: 'flat' };
    if (v.how === 'wax') { smiley(p, hx, hy, { ...o, mouth: s < 40 ? 'o' : 'smile' }); return; }
    if (s < 50) {
      if (q.type === KITCHEN) { smiley(p, hx, hy - (s < 4 ? 2 : 0), { ...hurt, mouth: 'o', squash: s < 4 ? 2 : 0 }); return; }
      const deep = s < 9 ? 0 : round((s - 9) ** 2 * 0.16);
      // only what is above the edge of the hole is seen
      if (deep < 29) { smiley(p, hx, hy - 1 + deep, { ...o, front: s < 9, pose: 'fall', mouth: 'o', eyes: s < 9 ? 'open' : 'tight', look: [0, s < 5 ? 0 : 1] }); put(0, py(me.i) + TH - 1); dots(); }
      // from the sky one comes down again where one stood
      else if (sky) smiley(p, tx(me.from), ty(me.from) - round((1 - clamp((s - 30) / 18)) ** 2 * 60), { ...hurt, mouth: 'o' });
      return;
    }
    const f = sky ? 1 : clamp((s - 50) / 12); [hx, hy] = between(me.from, me.i, f);
    smiley(p, hx + (f < 1 || s < 66 || s > 77 ? 0 : round(sin(s * 1.1))), hy - round(sin(PI * f) * 14), { ...hurt, pose: f < 1 ? 'jump' : 'stand', squash: f < 1 || s > 65 ? 0 : 2, eyes: s < 78 ? 'tight' : 'open', mouth: s < 78 ? 'flat' : 'smile' });
  }
  // what is looked for in this room
  function wish() {
    const s = v.s, end = q.echo ? 60 : q.n ? 52 : 90, x = clamp(hx + (q.side ? -34 : 10), 10, 126);
    if (s > 5 && thought(p, x, 9, 24, 17, hx + (q.side ? -8 : 8), max(30, hy - 24), min((s - 6) / 8, (end - s) / 5))) thing(p, q.kind, x + 12, 17);
  }
  // to the dark and out of it: 0 the picture, 1 night; pixels go in the order of a small table
  function dissolve(k) { if (k > 0) for (let i = 0; i < N; i++) if (BAYER[(floor(i / VW) & 3) * 4 + (i & 3)] < min(1, k) * 16) p.data[i] = 0xff130d0f; }

  return { pen: p, update, draw,
    // a small knock: one pixel to the side or down
    get shakeX() { return shake > 5 ? (shake & 2) - 1 : 0; }, get shakeY() { return shake < 6 && shake & 2 ? 1 : 0; } };
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
