// The picture of the shelf, in the pixels of the games: 160 x 86, each two by two of the display. Cartridges stand in a board, up to four of
// them and always in the middle (inset: how far the group has moved in because there are fewer), in the light of one day: morning for the first, night for the last. The chosen one has come up a little out of its slot and shows its label, a
// small picture that moves; the others show their backs with a sign. The smiley stands beside them and waits which one it is going to be.
import { Pen, mix } from '../game/pen.js';
import { light } from '../game/light.js';
import { smiley } from '../game/smiley.js';
import { letters } from './cards.js';

export const VW = 160, VH = 86, GY = 70, LW = 72, LH = 48;
const WIDE = 80, SLIM = 12, GAP = 3, X0 = 8;
const INK = 0x1c1b1f, WHITE = 0xfbf9f6, GOLD = 0xd0a468;
// the colours of the card: face, light edge, shade; the second one has a grey foot
const SHELL = { small: [0xe6ddcc, 0xf9f4ea, 0xbbae9c], run: [0xe0d7c8, 0xf4eee2, 0x6c6b72], quiet: [0xb7b0b5, 0xd9d3d7, 0x8b8389], palace: [0x807c7b, 0xa7a3a1, 0x545150] };
// the signs on the backs, six pixels wide: a cup, a shoe, the moon, a candle
const SIGN = {
  small: [['..s...', '.s..s.', '..s..s', '.s..s.', '......', 'wwwww.', 'bbbbbw', 'bwbb.w', 'bwbbbw', 'bbbbb.', '.bbb..'], { w: WHITE, b: 0xa34963, s: 0x8b8885 }],
  run: [['rrr...', 'rrr...', 'rrw...', 'rrrw..', 'rrrrr.', 'rrrrrr', 'wwwwww'], { r: 0xe93024, w: WHITE }],
  quiet: [['..yyy.', '.yyy..', 'yyy...', 'yyy...', 'yyyy.y', '.yyyy.', '..yy..'], { y: 0xf6dfa8 }],
  palace: [['..f...', '..ff..', '.ffrf.', '.frrf.', '..rr..', '......', '.wwwg.', '.wwwg.', '.wwwg.', '.wwwg.', 'gwwwgg'], { f: 0xf6c98a, r: 0xe93024, w: WHITE, g: 0xc9c3c7 }],
};

export class ShelfPicture {
  constructor(ids) { this.ids = ids; this.pen = new Pen(VW, VH); this.places = ids.map(() => ({ x: 0, w: 0 })); this.boxes = ids.map(() => ({ x: 0, y: 0, w: 0, h: 0, wide: false })); this.at = 0; this.inset = 5 * (4 - ids.length); }
  // the window of the chosen one, where its label stands; boxes: those of all
  get box() { return this.boxes[this.at]; }

  // o: { at, open: [0..1 for each], day: the hour of the light 0..1, lift: how far the chosen one stands out of its slot, fall: [how far each is still above it], hop, blink, tap }
  draw(o) {
    const p = this.pen, L = light(o.day);
    this.at = o.at;
    this.wall(p, L, o);
    let x = X0 + this.inset;
    this.ids.forEach((id, i) => { const w = SLIM + (WIDE - SLIM) * o.open[i], a = Math.round(x), b = Math.round(x + w); this.places[i].x = a; this.places[i].w = b - a; x += w + GAP; });
    this.ids.forEach((id, i) => { if (i !== o.at) this.cartridge(p, L, id, i, o); });
    this.cartridge(p, L, this.ids[o.at], o.at, o);
    smiley(p, 146 - 1.6 * this.inset, GY - Math.round(o.hop ?? 0), { face: -1, eyes: o.blink ? 'shut' : 'open', mouth: o.hop ? 'open' : 'smile', pose: o.hop > 1 ? 'jump' : 'stand', leg: o.tap ? 1 : 0 });
    p.rect(0, GY, VW, VH - GY, L.ground); p.rect(0, GY, VW, 1, L.edge); p.rect(0, GY + 1, VW, 1, mix(L.edge, L.ground, 0.55));
    return p;
  }

  wall(p, L, o) {
    const c = L.back, d = mix(c, L.low, 0.13), night = Math.max(0, (o.day - 0.86) / 0.14);
    p.rect(0, 0, VW, GY, c);
    // the light comes in at a slant through a window that one does not see: from the left in the morning, from the right at dusk
    const s = Math.max(-1, Math.min(1, (o.day - 0.5) / 0.38)), slope = -s * 1.15, lit = mix(c, L.low, 0.3 * (1 - night)), bar = mix(c, L.low, 0.1 * (1 - night)), x0 = 40 - slope * 34 - s * 6;
    if (night < 1) for (let y = 0; y < GY; y++) { const a = Math.round(x0 + slope * y); if (y === 30 || y === 31) { p.rect(a, y, 80, 1, bar); continue; } p.rect(a, y, 80, 1, lit); p.rect(a + 38, y, 3, 1, bar); }
    // the paper of the wall
    for (let j = 0; j < 7; j++) for (let x = 4 + (j % 2) * 6; x < VW; x += 12) p.dot(x, 5 + j * 9, d);
  }

  // one cartridge: a small relative of the card, with the cut corner and a dark window
  cartridge(p, L, id, i, o) {
    const { x, w } = this.places[i], k = o.open[i], chosen = i === o.at, wide = w > 26, lift = chosen ? Math.round(o.lift) : 0, up = o.fall[i];
    if (up > 66) return;
    const h = Math.round(53 + 5 * k), y = GY - h - lift - up, far = 0.16 + 0.26 * L.warm;
    const tone = (c) => (chosen ? mix(c, L.low, 0.06 + 0.1 * L.warm) : mix(mix(c, L.low, 0.1), L.back, far));
    const [face, edge, shade] = SHELL[id].map(tone), line = mix(INK, L.back3, 0.25), cut = Math.round(2 + 5 * k), dark = mix(L.back, 0, 0.24);
    // its shadow on the wall, and the contacts that go into the board
    p.rect(x + w, y + 3, 2, h - 3 + lift, dark);
    const out = up > 3 ? 4 : lift;                                   // so much of them is to be seen
    if (out > 0) { const m = wide ? 8 : 2, a = x + m, b = w - 2 * m; if (lift) p.rect(x + 2, y + h, w - 2, lift, dark); if (b > 0) { p.rect(a, y + h, b, out, line); for (let u = wide ? 2 : 1; u < b - 1; u += wide ? 4 : 3) p.rect(a + u, y + h, 2, out - 1, tone(GOLD)); } }
    // the body, row by row
    for (let j = 0; j < h; j++) {
      const l = j < cut ? cut - j : 0, r = j === 0 ? 2 : j === 1 ? 1 : 0;
      p.rect(x + l, y + j, w - l - r, 1, j ? face : line); p.dot(x + l, y + j, line); p.dot(x + w - 1 - r, y + j, line);
      if (j) { p.dot(x + l + 1, y + j, edge); p.dot(x + w - 2 - r, y + j, shade); }
    }
    p.rect(x + cut + 1, y + 1, w - cut - 4, 1, edge); p.rect(x, y + h - 1, w, 1, line);
    if (id === 'run') p.rect(x + 1, y + h - (wide ? 3 : 7), w - 2, wide ? 2 : 6, shade);
    // the grip
    for (const j of [3, 5]) p.rect(x + (wide ? 14 : 3), y + j, w - (wide ? 28 : 6), 1, shade);
    // the window: the label, or the sign on the back
    const m = wide ? 4 : 2, wx = x + m, wy = y + (wide ? 7 : 9), ww = w - 2 * m, wh = wide ? LH : 25;
    p.rect(wx - 1, wy - 1, ww + 2, wh + 2, tone(0x857c80)); p.rect(wx, wy, ww, wh, 0x0c0b0e);
    if (!wide) { const [rows, inks] = SIGN[id] ?? SIGN.small, t = {}; for (const n in inks) t[n] = tone(inks[n]); p.art(rows, x + ((w - rows[0].length) >> 1), wy + ((wh - rows.length) >> 1), t); p.rect(x + 3, y + h - 12, w - 6, 1, shade); p.rect(x + 3, y + h - 10, w - 6, 1, shade); }
    const b = this.boxes[i]; b.x = wx; b.y = wy; b.w = ww; b.h = Math.min(wh, GY - wy); b.wide = wide;
  }

  // the names on the front of the board: the game, and the best of this visit
  write(g, name, best, dy) { letters(g, name, 18 + 2 * this.inset, 166 + dy, 2, { align: 'left', e: 0 }); if (best) letters(g, best, 276, 166 + dy, 2, { align: 'right', e: 0, ink: '#a79ea4' }); }
  // the label of a game that is still on its way: its sign, and three dots
  waiting(p, id, t) {
    const b = this.box, [rows, inks] = SIGN[id] ?? SIGN.small, x = b.x + ((b.w - rows[0].length) >> 1), y = b.y + ((b.h - rows.length) >> 1) - 3;
    p.art(rows, x, y, inks); for (let i = 0; i < 3; i++) p.rect(b.x + (b.w >> 1) - 6 + i * 5, y + 14, 2, 2, Math.floor(t / 220) % 3 === i ? WHITE : 0x4a464b);
  }
}
