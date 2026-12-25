// The seven rooms in full light: 160 x 86 pixels. The wall behind (32 rows) with what one can keep in mind as a landmark, four rows of floor,
// the front edge as in a doll's house. Each room lives in few tones of one mood, like the places of "Small things".
import { Pen, mix } from '../../game/pen.js';
import { smiley } from '../../game/smiley.js';
import { random } from '../../game/day.js';
import { INK, ART, boxes, colour } from './art.js';
import { floor, round, sin } from './rooms.js';

export const X0 = 8, Y0 = 32, TW = 18, TH = 12;
// the corner of a tile
export const px = (i) => X0 + (i & 7) * TW, py = (i) => Y0 + (i >> 3) * TH;
// the tones of a room: W V wall, T its edge, D E the lower part, K the darkest, A B floor, L its lines, N night, M what colours the half light
export const TONE = 'ukoshnRDzidjfbhb8cUQNNHGIBB445mcf jfenihMExmhfhdda89RKCOGyGyr444meb RPQMKLyvBxuzspviglWUTSQQLIK445igl filjnpEIGmpnilj9bcNNJJKFBDy345chi mlnjilIHHhhjfehaacJHGGDDxvw445ggk mihqmkGxqifegdc978ICxFzuwrn433me8 87daagywEdbja9g65aUSV335ByI335dbn'.split(' ').map((s) => { const o = Object.create(INK); s.match(/.../g).forEach((c, i) => { o['WVTDEKABLNM'[i]] = colour(c); }); return o; });
const white = (c, k) => mix(c, 0xffffff, k), dark = (c, k) => mix(c, 0, k);

export function paint(p, q) {
  const C = TONE[q.type], r = random(q.n * 977 + q.type * 131 + 5), T = q.type;
  p.rect(0, 0, 160, 86, C.W);
  WALL[T](p, C, r, q, (x, y, w, h, c) => p.rect(x, y, w, h, C[c]));
  if (T === 6) sky(p, C, q); else for (let i = 0; i < 32; i++) ground(p, C, T, q, i, px(i), py(i), r);
  // what stands in the way: as wide as its tile, and higher
  for (let i = 0; i < 32; i++) if (q.map[i] === '#') { const x = px(i), y = py(i); if (T === 1) shelf(p, C, x, y - 9, r); else if (T === 2) boxes(p, 'L2gg6 d1d29fd29 c05i9 O05i1 d0ei2 d2871ba71 i5276c321d412c621 w5271 g5672', C, x, y - 5 - 5); else barrel(p, C, x, y - 8); }
  // the walls at the sides, seen from above, with their doorways, and the front edge
  for (const x of [0, 152]) { p.rect(x, 0, 8, 86, C.K); p.rect(x ? 152 : 7, 0, 1, 80, C.E); const y = py(!x === !q.side ? q.s : q.e); p.rect(x, y - 13, 8, 25, C.X); p.rect(x, y - 15, 8, 2, C.T); p.rect(x, y + 11, 8, 1, C.L); }
  p.rect(0, 80, 160, 1, C.T); p.rect(0, 81, 160, 5, dark(C.K, 0.2)); for (let x = 5; x < 160; x += 23) p.rect(x, 82, 1, 4, dark(C.K, 0.4));
}
// lines at every so many pixels
const rows = (p, y, h, d, c) => { for (; y < h; y += d) p.rect(0, y, 160, 1, c); }, posts = (p, x, d, y, w, h, c) => { for (; x < 160; x += d) p.rect(x, y, w, h, c); };

// ---- the floor -----------------------------------------------------------------------------------------------------------------------
// for each kind of room the pattern of a tile, twice where two of them take turns; and where one falls
const SLAB = ['L2a11', 'L03i107i10bi151119511d911', 'L00i1001c D0032g0220b31gb21', 'L0bi1h01c', 'L05i10bi1001c1211g2111811g811', 'L0bi1h01c'], PARQUET = 'L501cb01ch01c24118711ea110bi1';
const HOLE = 'L00ic X11ga W11g3 K14g2 D5113a113f113 f0bi1', PAN = 'D3ad1 ed352 d22c8 F3aa1 h31a121126 k32a3 c25c1 h4712';
function ground(p, C, T, q, i, x, y, r) {
  const c = i & 7, w = i >> 3, odd = (c + w) & 1, a = odd ? C.A : C.B, s = q.map[i], b = (u, v, k, h, z) => p.rect(x + u, y + v, k, h, z), hole = s === 'o', put = (s) => boxes(p, s, C, x, y);
  if (hole && T === 3) { pond(p, q, i, x, y, b); return; }
  b(0, 0, TW, TH, a);
  if (T === 4) for (const k of [0, 6]) { b(0, k, TW, 5, mix(a, C.L, ((c * 3 + w * 5 + k) % 4) * 0.12)); if ((c + k + w) % 3 === 0) b(5, k + 3, 6, 1, C.L); }
  if (T % 5 === 0 || T === 3) b(0, 0, TW, 1, white(a, 0.35));
  put(T === 1 && !odd ? PARQUET : SLAB[T]);
  if (s === 'c' || (!T && !q.n && i === q.t)) carpet(b, q, i, c);
  if (T === 3 || T === 5) { if (r() < 0.6) b(3 + r() * 9, 3 + r() * 5, 3, 1, C.L); if (T === 3 && r() < 0.45) put('m09323a11'); }
  if (!hole) return;
  if (T !== 4) { put(T === 2 ? PAN : HOLE); return; }
  b(0, 0, TW, TH, C.X); for (const k of [0, 6]) { const l = 2 + (i * 7 + k) % 4, m = 1 + (i * 5 + k) % 4; b(0, k, l, 5, C.B); b(TW - m, k, m, 5, C.A); b(l, k + 2, 1, 1, C.B); b(TW - m - 1, k + 3, 1, 1, C.A); } put('K6062 T0bi1');
}
// water between the slabs, with leaves on it
function pond(p, q, i, x, y, b) {
  const up = i > 7 && q.map[i - 8] === 'o', W = 0x3d5866, S = 0x2a3f49;
  b(0, 0, TW, TH, W); if (!up) { b(0, 0, TW, 3, 0x7f8a7c); b(0, 3, TW, 1, S); } if (!(i & 7) || q.map[i - 1] !== 'o') b(0, up ? 0 : 3, 1, TH, S);
  for (let k = 0; k < 3; k++) b(2 + ((i * 5 + k * 7) % 11), 5 + k * 2, 4, 1, k === 1 ? INK.g : S);
  if ((i * 7) % 3 === 0) { boxes(p, 'm56736551 n9831', INK, x, y); b(8, 7, 1, 1, W); if (i % 2) b(7, 4, 2, 2, INK.q); }
}
function carpet(b, q, i, c) {
  const on = (k) => q.map[k] === 'c' || (k === q.t && !q.n), l = c > 0 && on(i - 1) ? 0 : 1, r = c < 7 && on(i + 1) ? 0 : 1, u = on(i - 8) ? 0 : 1, d = on(i + 8) ? 0 : 1, B = INK.b, h = INK.h;
  b(l, u, TW - l - r, TH - u - d, INK.a);
  if (u) b(l * 2, 2, TW - 2 * l - 2 * r, 1, B); if (d) b(l * 2, 9, TW - 2 * l - 2 * r, 1, B); if (l) b(2, u * 2, 1, TH - 2 * u - 2 * d, B); if (r) b(15, u * 2, 1, TH - 2 * u - 2 * d, B);
  for (let k = 1; k < TH; k += 2) { if (l) b(0, k, 1, 1, h); if (r) b(17, k, 1, 1, h); }
  b(7, 5, 4, 2, h); b(8, 4, 2, 4, h); b(8, 5, 2, 2, INK.a);
}
// the observatory has no floor at all, only stars; between those of the way run lines, as between the stars on the smiley's forehead
function sky(p, C, q) {
  p.rect(X0, Y0, 144, 48, C.N);
  const X = (i) => px(i) + 9, Y = (i) => py(i) + 6, w = q.path;
  for (let k = 1; k < w.length; k++) p.line(X(w[k - 1]), Y(w[k - 1]), X(w[k]), Y(w[k]), C.Z);
  for (let i = 0; i < 32; i++) if (q.map[i] !== 'o') { if (w.includes(i)) p.art(ART.sky, X(i) - 5, Y(i) - 4, { l: C.I, w: C.w }); else boxes(p, 'I02512015 w2211', C, X(i) - 2, Y(i) - 2); }
}

function books(p, x, y, end, h, r, f) { while (x < end) { const w = 2 + (r() < 0.38 ? 1 : 0), k = h - floor(r() * 2.6); if (x + w > end) break; if (r() > 0.06) f(x, y - k, w, k, INK['abgcysxz'[floor(r() * 8)]]); x += w; } }
function shelf(p, C, x, y, r) {
  p.rect(x + 1, y + 20, TW, 2, dark(C.L, 0.35)); boxes(p, 'e00ik u00i4 y00i1', C, x, y);
  for (const k of [12, 19]) { books(p, x + 1, y + k, x + 17, 6, r, (a, b, w, h, c) => { p.rect(a, b, w, h, c); p.dot(a, b + 1, white(c, 0.35)); }); p.rect(x, y + k, TW, 1, C.u); }
  p.rect(x, y, 1, 20, C.u);
}
function barrel(p, C, x, y) {
  p.rect(x + 3, y + 18, 15, 2, dark(C.L, 0.35));
  for (let k = 0; k < 19; k++) { const o = k < 2 || k > 16 ? 3 : k < 5 || k > 13 ? 2 : 1; p.rect(x + o, y + k, TW - 2 * o, 1, C.u); p.rect(x + 14 - o, y + k, 4, 1, C.e); }
  boxes(p, 'c30c1 v21e2 e33c1 t713115g11eg1 e561896187618 v3617', C, x, y);
}

// ---- the walls ----------------------------------------------------------------------------------------------------------------------------
const WALL = [
  // hall: striped paper, a clock taller than anybody, pictures of friends, a stand with an umbrella
  (p, C, r, q, b) => {
    posts(p, 0, 6, 0, 3, 22, C.V); b(0, 0, 160, 2, 'K'); b(0, 2, 160, 1, 'E'); b(0, 21, 160, 1, 'T'); b(0, 22, 160, 10, 'D'); b(0, 31, 160, 1, 'E');
    for (let x = X0; x < 150; x += TW) { p.box(x + 2, 24, 14, 6, C.E); p.rect(x + 3, 29, 12, 1, mix(C.D, C.T, 0.25)); }
    boxes(p, 'K12dt H02f20sf4241n k4h7a', C, 28); p.disc(35, 10, 4.4, C.f); boxes(p, 'K77148a119b11', C, 28);
    boxes(p, 'd03lg c03l113 1g j14je', INK, 45); boxes(p, 'd05je c05j1 j16hc h17f6 g1df4 fb825 ab921 K4c516913 f7a21', C, 100);
    { const u = new Pen(21, 24); smiley(u, 10, 24, { front: true, line: C.x }); for (let i = 0; i < 266; i++) { const v = u.data[((i / 19 | 0) + 3) * 21 + i % 19 + 1]; if (v) p.data[(4 + (i / 19 | 0)) * 160 + 46 + i % 19] = v; } }
    boxes(p, 'K872p38c13712e7125u82 ac933bc5b bcc1b Kdn14 g19530c71', C, 123);
  },
  // library: books up to the ceiling, their uprights stand where the tiles meet; a ladder, a globe
  (p, C, r, q, b) => {
    b(0, 0, 160, 32, 'K'); b(0, 0, 160, 3, 'D'); b(0, 3, 160, 1, 'T'); b(0, 31, 160, 1, 'E');
    for (let u = X0; u < 152; u += TW) for (const y of [12, 21, 30]) { books(p, u + 1, y, u + 17, 7, r, (x, v, w, h, c) => { c = mix(c, C.W, 0.22); p.rect(x, v, w, h, c); p.rect(x, v, 1, h, white(c, 0.12)); if (h > 6) p.dot(x + 1, v + 2, C.l); }); p.rect(u, y, TW, 1, C.V); }
    posts(p, 7, TW, 4, 2, 27, C.V);
    for (const x of [118, 125]) p.line(x + 3, 3, x, 31, C.v); for (let k = 0; k < 6; k++) p.rect(119 + (k < 3 ? 1 : 0), 6 + k * 5, 7, 1, C.v);
    p.rect(27, 13, 16, 17, C.K); p.disc(35, 19, 5, C.g); boxes(p, 'O5g438k33 c7q33 d4t92', C, 27); p.ring(35, 19, 6, C.c, -1.2, 1.9);
  },
  // kitchen: tiles, a window, pans on their rail, the stove; the refrigerator stands at the far side
  (p, C, r, q) => {
    rows(p, 0, 21, 5, C.V); for (let y = 0; y < 20; y += 5) posts(p, y % 2 * 5, 10, y, 1, 5, C.V);
    const f = q.side && 160, B = (x, s) => boxes(p, s, C, x, 0, f);
    B(0, 'i0kY2Ykc2 D0mYaYmca'); B(61, 'i0kY2 D0mYa'); for (let x = 10; x < 130; x += 18) B(x, 'E0nf8 T6o41 F1ud1');
    B(10, 'D23mf j34kd C3ck5 Dc42d fh633 i0iq1 b3449j445 a342dl42d'); B(40, 'T06r13712 d1965 h1961 Tb714 c9b55aa37 Tk713 Fha84 Vha81');
    B(97, 'E09pc K0cp12jlc F1jn2 k4nh6 o6qd2 p7p31dp41 T4k218k21hk21 a6c97 b7b71 K9932 afd22hc12 q7d14'); B(134, 'i02hu w02h1 V0ch1 D0uh225152f18 O7f56 D8h318j21 r9e11 gd622');
  },
  // greenhouse: iron and glass before the night, palms, a watering can
  (p, C, r, q, b) => {
    const N = 0x2f3a46, S = C.V; p.rect(0, 0, 160, 9, N); p.veil(0, 9, 160, 1, N); p.rect(0, 20, 160, 6, S); p.veil(0, 19, 160, 1, S);
    for (let i = 0; i < 16; i++) p.dot(6 + (i * 47) % 150, 2 + (i * 13) % 14, i % 3 ? C.J : C.f);
    p.disc(121, 9, 5.4, C.f); for (let x = 0; x < 160; x++) p.rect(x, 24 - round(3 * sin(x * 0.09) + 2 * sin(x * 0.21 + 1)), 1, 8, 0x34454b);
    posts(p, 7, TW, 0, 2, 27, C.T); b(0, 12, 160, 1, 'T'); b(0, 0, 160, 2, 'D'); b(0, 26, 160, 6, 'D'); b(0, 26, 160, 1, 'T'); posts(p, 3, 12, 29, 9, 1, C.E);
    for (const [x, y] of [[22, 12], [141, 14]]) { p.rect(x - 1, y, 2, 14, C.e); for (const [i, j] of [[-10, 2], [-8, -4], [0, -6], [8, -4], [10, 2]]) { p.line(x, y, x + i, y + j, C.m); p.line(x, y + 1, x + i, y + j + 2, C.n); } boxes(p, 'd1na8 v0mc2 u8o37', C, x - 6); }
    for (const x of [43, 50, 57, 98, 105]) boxes(p, `m2l151n113o11 ${x % 2 ? 'q' : 'O'}1j33 a2k11 d0q54 v0q51`, C, x);
    boxes(p, 'g0n88 x0n81 gcl31', C, 114); p.line(122, 28, 127, 22, C.g); p.ring(118, 22, 3, C.z, 3, 6);
  },
  // attic: beams under the roof, a round window with the storm in it, a trunk, a gramophone, a dress on its stand
  (p, C, r, q, b) => {
    rows(p, 3, 32, 5, C.V); for (let i = 0; i < 26; i++) p.rect((i * 37) % 160, 3 + i % 6 * 5, 1, 5, C.V);
    for (const [x, u] of [[8, 46], [152, 114]]) { p.line(x, 31, u, -1, C.K, 4); p.line(x, 30, u, -2, C.D); }
    b(0, 0, 160, 2, 'K'); p.disc(56, 13, 9.4, C.K); p.disc(56, 13, 7.6, C.G); b(55, 5, 2, 17, 'K'); b(48, 12, 17, 2, 'K');
    boxes(p, 'e0kob u0ho4 v1gm1 t0lo1 y3g2fjg2f cak44 tbm21', C, 99); boxes(p, 'e1nd8 d0mf1 K6k33 c7f16ac23bb25ca27d929e82b hf72b', C, 19); boxes(p, 'K3c1j0u71 s0e791c52 b2e19', C, 127);
    p.line(26, 15, 30, 13, C.c);
  },
  // cellar: vaults, bottles, barrels on their side, jam
  (p, C, r, q, b) => {
    rows(p, 3, 32, 4, C.D); for (let y = 0; y < 32; y += 4) { posts(p, y % 8 * 1.5, 12, y, 1, 4, C.D); if (y % 8) p.rect((y * 31) % 150, y, 8, 3, C.V); }
    for (const x of [10, 46, 82, 118]) boxes(p, 'E19un36q374i2 V0c331833453383d236333n53r833uc33', C, x);
    b(13, 13, 26, 18, 'e'); for (let i = 0; i < 12; i++) { const x = 15 + i % 4 * 6, y = 14 + (i >> 2) * 6; b(x, y, 5, 5, 'K'); if (i % 7) { b(x + 1, y + 1, 3, 3, i % 3 ? 'n' : 'a'); b(x + 2, y + 2, 1, 1, 'c'); } }
    for (const x of [92, 104]) { p.disc(x, 24, 5.4, C.u); p.ring(x, 24, 5.4, C.t); b(x, 19, 1, 11, 'e'); b(x, 26, 2, 2, 'c'); } b(86, 30, 24, 2, 'e');
    b(122, 15, 24, 1, 'd'); b(122, 24, 24, 1, 'd'); for (let i = 0; i < 8; i++) { const x = 123 + i % 4 * 6, y = i > 3 ? 19 : 10; b(x, y, 4, 5, 'acso'[(i + (i >> 2)) & 3]); b(x, y, 4, 1, 'f'); b(x, y + 2, 1, 1, 'w'); }
    b(50, 11, 24, 21, 'K'); b(52, 14, 20, 18, 'k'); for (const x of [56, 61, 66]) b(x, 12, 1, 20, 'V');
  },
  // observatory: the dome stands open to the sky; the telescope
  (p, C, r, q, b) => {
    b(0, 22, 160, 10, 'V'); p.veil(0, 21, 160, 1, C.V);
    for (let i = 0; i < 58; i++) p.dot((i * 59) % 160, (i * 23) % 30, i % 7 ? i % 3 ? C.Z : C.I : C.w);
    for (let i = 0; i < 68; i++) p.dot(96 + (i >> 1), 4 + ((i * 7) % 9) + (i >> 3), i % 2 ? C.Y : C.Z);
    for (const [x, u] of [[0, 15], [8, 26], [160, 145], [152, 134]]) p.line(x, 32, u, 0, C.D, 2);
    b(0, 30, 160, 2, 'D'); b(0, 30, 160, 1, 'T');
    for (const [x, y, u, v, c, w] of [[108, 22, 126, 8, C.E, 6], [108, 21, 126, 7, C.J, 2], [124, 6, 129, 12, C.c, 2], [106, 21, 110, 26, C.c, 2], [116, 20, 109, 30, C.Y, 2], [116, 20, 116, 29, C.Y, 2], [116, 20, 123, 30, C.Y, 2]]) p.line(x, y, u, v, c, w);
  },
];
