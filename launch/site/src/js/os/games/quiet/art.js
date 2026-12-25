// The drawings of "Quiet", set by hand. Three families, so that one sees at once what is what, by day and by night:
// the face is ink and red; whatever wants something is paper with a line of berry, its number red; what is quiet has the light of honey.
import { RED } from '../../game/smiley.js';
import { INKS } from '../../game/things.js';

// letters -> places in a list of colours; '.' stays clear
const KEY = 'wbrgkfcdpl';
export const inks = () => [0, INKS.W, INKS.b, RED, INKS.g, INKS.k, INKS.f, INKS.c, INKS.d, 0xb4576f, INKS.l];
export const PLAIN = inks();
const cut = (rows) => { const w = rows[0].length, h = rows.length, px = new Uint8Array(w * h); rows.forEach((r, j) => { for (let i = 0; i < w; i++) px[j * w + i] = KEY.indexOf(r[i]) + 1; }); return { w, h, px }; };
// leaning to one side: the columns (or the rows) move by whole pixels. k: how many over the whole length
const lean = (s, k, up = false) => {
  const n = Math.abs(k), w = s.w + (up ? n : 0), h = s.h + (up ? 0 : n), px = new Uint8Array(w * h);
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const m = up ? s.h - 1 - j : i, l = up ? s.h : s.w, d = Math.floor(m * (n + 1) / l), q = k > 0 ? d : n - d; px[(up ? j : j + q) * w + (up ? i + q : i)] = s.px[j * s.w + i]; }
  return { w, h, px };
};
const back = (r) => [...r].reverse().join('');
// what is the same on both sides is written down to its middle column
export const whole = (rows) => rows.map((r) => r + back(r).slice(1));
const both = (s, k, up) => [lean(s, -k, up), s, lean(s, k, up)];

const letter = cut([
  '.bbbbbbbbbbb.',
  'bbwwwwwwwwwbb',
  'bwbbwwwwwbbwb',
  'bwwwbbwbbwwwb',
  'bwwwwwbwwwwwb',
  'bwwwwwwwwwwwb',
  'blllllllllllb',
  '.bbbbbbbbbbb.']);
const LETTER = [
  '.........bbb.',
  '....bbbbbwwbb',
  '.bbbwwwwwwbwb',
  'bbwwwwwwwbwwb',
  'bwbbwwwwbwwwb',
  'bwwwbbwbwwwwb',
  'bwwwwwbwwlllb',
  'bwwwlllllbbb.',
  'blllbbbbb....',
  '.bbb.........'];
const bell = cut([
  '....bbb....',
  '...bwwwb...',
  '..bwwwwwb..',
  '.bwwwwwwlb.',
  '.bwwwwwwlb.',
  '.bwwwwwwlb.',
  '.bwwwwwwlb.',
  'bwwwwwwwwlb',
  'bbbbbbbbbbb',
  '...bwwwb...',
  '....bbb....']);
const day = cut([
  '.bbbbbbbbb.',
  'bbwbbbbbwbb',
  'bbbbbbbbbbb',
  'bwwwwwwwwwb',
  'bwwwwwwwwwb',
  'bwwwwwwwwwb',
  'bwwwwwwwwwb',
  'bwwwwwwwwwb',
  'bwwwwwwwwwb',
  'blllllllllb',
  '.bbbbbbbbb.']);
export const S = {
  letter: [cut(LETTER), letter, cut(LETTER.map(back))], bell: both(bell, 2, true), day: both(day, 2),
  talk: cut([
    '..bbbbbbbbbbb..',
    '.bwwwwwwwwwwwb.',
    'bwwwwwwwwwwwwwb',
    'bwwwwwwwwwwwwwb',
    'bwwwwwwwwwwwwwb',
    'bwwwwwwwwwwwwwb',
    'bwwwwwwwwwwwwwb',
    '.blwwwwwwwwwlb.',
    '..bbbwwbbbbbb..',
    '....bwb........',
    '....bb.........']),
  word: cut(['.bbbbbbb.', 'bwwwwwwwb', 'bwggggwwb', 'bwwwwwwwb', '.bbbbbbb.']),
  hand: cut(whole([
    '...bbbbbbb',
    '..bwwwwwww',
    '.bwwwwwwww',
    '.bwwwbbbbb',
    '.bwwb.....',
    '..bb......'])),
  phone: cut(whole([
    '.....bbb..',
    '....bwwbbb',
    '...bwwwwww',
    '...bwwwbbb',
    '..bwwwbwwb',
    '..bwwwbwbr',
    '.bwwwwbwwb',
    '.bwwwwwbbb',
    '.bllllllll',
    '.bbbbbbbbb'])),
  box: cut(whole([
    '..........b',
    '........bbw',
    '......bbwww',
    '....bbwwwww',
    '..bbwwwwwww',
    '.bbllllllll',
    'bwbblllllll',
    'bwwwbblllll',
    'bwwwwwbblll',
    'bwwwwwwwbbl',
    'bwwwwwwbbwb',
    'bwwwwbbwwww',
    'bwwbbwwwwww',
    'bbbwwwwwwww',
    '.bbbbbbbbbb'])),
  clock: cut([
    '..bbb.....bbb..',
    '.bwwwb.b.bwwwb.',
    'bwwwbbbbbbbwwwb',
    'bwwbwwwwwwwbwwb',
    '.bbwwwwbwwwwbb.',
    '..bwwwwbwwwwb..',
    '.bwwwwwbwwwwwb.',
    '.bwwwwwrbbbwwb.',
    '.bwwwwwwwwwwwb.',
    '.bwwwwwwwwwwwb.',
    '..bwwwwwwwwwb..',
    '..bblwwwwwlbb..',
    '..bbbbbbbbbbb..',
    '..bb.......bb..']),
  mouse: cut(['..kkkkk..', '.krrkwwk.', 'krrrkwwwk', 'krrrkwwwk', 'kkkkkkkkk', 'kwwwwwwwk', 'kwwwwwwwk', 'kwwwwwwwk', '.kwwwwwk.', '..kkkkk..']),
  // the cat: hangs on its umbrella, walks (two steps), lies on a head
  sit: cut([
    '.....w.w..',
    '....wkwkw.',
    '....wkkkw.',
    '...wkkfkfw',
    '...wkkkkkw',
    '..wkkkkkw.',
    '..wkkkkkw.',
    '.wkkkkkkw.',
    '.wkkkkkkw.',
    '.wkkkkkkkw',
    '..wwwwwww.']),
  walk: [cut([
    'k.........k.k.',
    'k.........kkk.',
    'k........kkfkf',
    'kk.kkkkkkkkkkk',
    '.kkkkkkkkkkkk.',
    '..kkkkkkkkkk..',
    '..kk.k..k.kk..',
    '..k..k..k..k..']), cut([
    '..........k.k.',
    'k.........kkk.',
    'k........kkfkf',
    'kk.kkkkkkkkkkk',
    '.kkkkkkkkkkkk.',
    '..kkkkkkkkkk..',
    '...kkk...kkk..',
    '...k.k...k.k..'])],
  loaf: cut([
    '......k.k.',
    '......kkk.',
    '.kkkkkkfkf',
    'kkkkkkkkkk',
    'kkkkkkkkk.',
    'kkkkkkkk..']),
};

// figures: three wide, five high; the large ones five by seven
const F3 = ['####.##.##.####', '.#.##..#..#.###', '###..#####..###', '###..#.##..####', '#.##.####..#..#', '####..###..####', '####..####.####', '###..#..#..#..#', '####.#####.####', '####.####..####'];
const BIG = { 9: '.###.#...##...#.####....#...#..##..', 3: '####.....#....#.###.....#....#####.' };
export function dots(p, s, w, x, y, c) { for (let j = 0; j < s.length; j++) if (s[j] === '#') p.dot(x + j % w, y + (j / w | 0), c); }
export function figures(p, n, x, y, c) { if (n > 9) { dots(p, F3[n / 10 | 0], 3, x - 3, y, c); dots(p, F3[n % 10], 3, x + 1, y, c); } else dots(p, F3[n], 3, x - 1, y, c); }
export const large = (p, n, x, y, c) => dots(p, BIG[n], 5, x, y, c);

// a disc with a white edge and a number: what every telephone shows
export function badge(p, n, x, y, r, I) {
  p.disc(x, y, r + 1, I[1]); p.disc(x, y, r, I[3]);
  if (r > 6) large(p, n, x - 2, y - 3, I[1]); else figures(p, n, x, y - 2, I[1]);
}

// how much of a drawing stands, by a pattern of sixteen: for things that come and go without half tones
const GRAIN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// x, y: the upper left corner; I: colours; flip: looks to the other side; a: 0..1 how much of it stands
export function stamp(p, s, x, y, I, flip = false, a = 1) {
  x = Math.round(x); y = Math.round(y);
  const { w, h, px } = s;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const c = px[flip ? j * w + w - 1 - i : k]; if (c && (a >= 1 || GRAIN[((y + j) & 3) * 4 + ((x + i) & 3)] < a * 16)) p.dot(x + i, y + j, I[c]); }
}
// the same, x and y: its middle
export const put = (p, s, x, y, I, flip, a) => stamp(p, s, x - (s.w >> 1), y - (s.h >> 1), I, flip, a);

// ---- the little face: the smiley of the logo, 13 x 11 ---------------------------------------------------------------------------------
// w, h: its shape now (13 x 11 at rest); look: where it looks; tail -2..2: where the point of the bubble swings; eyes: open | shut | tight | wide | half;
// mouth: smile | open | flat | o | wave; line: colour of its edge
const INK = 0x100f12, WHITE = 0xffffff;
export function little(p, x, y, w, h, lx, ly, eyes, mouth, tail, line = RED) {
  x = Math.round(x); y = Math.round(y);
  const x0 = x - (w >> 1), y0 = y - (h >> 1), b = y0 + h - 1;
  for (let j = 0; j < h; j++) {
    const k = Math.min(j, h - 1 - j), n = k === 0 ? 2 : k === 1 ? 1 : 0;
    if (k === 0) { p.rect(x0 + n, y0 + j, w - 2 * n, 1, line); continue; }
    p.rect(x0 + n, y0 + j, w - 2 * n, 1, INK); p.dot(x0 + n, y0 + j, line); p.dot(x0 + w - 1 - n, y0 + j, line);
  }
  // the point hangs from an open place in the lower edge
  p.rect(x - 1, b, 3, 1, INK); p.dot(x - 2, b, line); p.dot(x + 2, b, line);
  const t = Math.round(tail);
  p.rect(x - 1, b + 1, 3, 1, line); p.dot(x, b + 1, INK);
  if (t === 2 || t === -2) { p.dot(x + t / 2, b + 1, INK); p.dot(x + t, b + 1, line); }
  p.dot(x + t, b + 2, line);
  const fx = x + lx, fy = y0 + Math.max(2, Math.round((h - 5) / 2)) + ly;
  for (const s of [-1, 1]) {
    const ex = s < 0 ? fx - 3 : fx + 2;
    if (eyes === 'shut') p.rect(ex, fy + 2, 2, 1, WHITE);
    else if (eyes === 'half') p.rect(ex, fy + 1, 2, 2, WHITE);
    else if (eyes === 'tight') { const o = s < 0 ? ex : ex + 1, i = s < 0 ? ex + 1 : ex; p.dot(o, fy, WHITE); p.dot(i, fy + 1, WHITE); p.dot(o, fy + 2, WHITE); } else if (eyes === 'wide') p.rect(ex, fy - 1, 2, 4, WHITE);
    else p.rect(ex, fy, 2, 3, WHITE);
  }
  const m = fy + 4;
  if (mouth === 'open') { p.rect(fx - 3, m, 7, 1, WHITE); p.rect(fx - 2, m + 1, 5, 1, WHITE); } else if (mouth === 'flat') p.rect(fx - 2, m + 1, 5, 1, WHITE);
  else if (mouth === 'o') p.rect(fx - 1, m, 3, 2, WHITE);
  else if (mouth === 'wave') { p.dot(fx - 2, m + 1, WHITE); p.rect(fx - 1, m, 1, 1, WHITE); p.dot(fx, m + 1, WHITE); p.dot(fx + 1, m, WHITE); p.dot(fx + 2, m + 1, WHITE); } else { p.dot(fx - 3, m, WHITE); p.dot(fx + 3, m, WHITE); p.rect(fx - 2, m + 1, 5, 1, WHITE); }
}
