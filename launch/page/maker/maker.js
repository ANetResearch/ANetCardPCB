// ANet Card · 人生卡片 / Life cards.
// The drawing of a card on a true pixel grid (also used by the posters of the campaign) and the <life-card-maker> element.
// Self-contained: maker.js, maker.css, scenes/*.png, fonts/ (Fusion Pixel 12 px, SIL OFL 1.1), wordmark.svg.
// Everything happens in the browser: nothing is uploaded, nothing is stored, no cookies.
import COVER from './fonts/coverage.js';

const HERE = new URL('./', import.meta.url);

/* ------------------------------------------------------------------ data */

export const SCENES = [
  ['bike', '学骑车', 'Learning to ride'], ['braise', '灶台', 'At the stove'], ['backseat', '自行车后座', 'Back of the bike'],
  ['tooth', '扔牙', 'Tooth on the roof'], ['summer-night', '夏夜', 'Summer night'], ['moving', '搬家', 'Moving day'],
  ['noodles', '一碗面', 'A bowl of noodles'], ['cardigan', '第一份工资', 'First wages'], ['letter', '邮递员', 'The postman'],
  ['addressbook', '地址本', 'Address book'], ['train', '站台', 'The platform'], ['dishes', '洗碗', 'Washing up'],
  ['dog', '车上的狗', 'Dog in the car'], ['tape', '夜里开车', 'Night drive'], ['handwriting', '生日卡', 'Birthday card'],
  ['candles', '烛光', 'Candlelight'], ['paypacket', '买花', 'Flowers'], ['tuesday', '早饭', 'Breakfast'],
  ['race', '运动会', 'Sports day'], ['snow', '下雪天', 'Snow day'], ['allotment', '菜园', 'The allotment'],
  ['seawall', '海边', 'The seaside'], ['computer', '第一台电脑', 'First computer'], ['leaving', '离家', 'Leaving home'],
].map(([id, zh, en]) => ({ id, zh, en }));

// band: colour of the top band; on: letters on it; acc: the date on cream; dark: the date on the night face
export const COLORS = {
  ink: { zh: '墨', en: 'Ink', band: '#1C1B1F', on: '#F6F0E4', acc: '#8E2643', dark: '#D9B878' },
  wine: { zh: '酒红', en: 'Wine', band: '#8E2643', on: '#F6F0E4', acc: '#8E2643', dark: '#E8A3B5' },
  night: { zh: '夜蓝', en: 'Night', band: '#2F3A55', on: '#F6F0E4', acc: '#2F3A55', dark: '#AEBBDB' },
  moss: { zh: '苔绿', en: 'Moss', band: '#4B5B3C', on: '#F6F0E4', acc: '#4B5B3C', dark: '#B9C89F' },
  shell: { zh: '壳灰', en: 'Shell', band: '#CFC7B8', on: '#1C1B1F', acc: '#6B6357', dark: '#CFC7B8' },
  gold: { zh: '旧金', en: 'Gold', band: '#C8A15A', on: '#1C1B1F', acc: '#7D5E25', dark: '#D9B878' },
};
export const STYLES = { cart: { zh: '卡带', en: 'Cartridge' }, night: { zh: '夜', en: 'Night' }, print: { zh: '双色', en: 'Two-tone' } };

// The card in its own pixels. Scene window 204 x 128 (nearly the proportions of ANet Card), text column 204 wide.
export const CARD = { W: 228, H: 272, CUT: 18, BAND: 16, SX: 12, SY: 22, SW: 204, SH: 128, TX: 12, TW: 204, TY: 158, END: 262 };
const FACE = '#F5EFE3', INK = '#1C1B1F', WINE = '#8E2643', NIGHT = '#1E1D22', NIGHT_INK = '#F1EADB', PAPER = '#E9E2D3';
const SERIES = { zh: '人生卡片', en: 'LIFE CARD' };
export const LINE = { zh: '人生没有读档，但可以存档。', en: 'You can’t reload a life. You can save it.' };
const AI = { zh: 'AI 生成', en: 'AI-generated' };

/* ------------------------------------------------------------------ font */

const FAM = 'LifeCardPixel', FAMX = 'LifeCardPixelExt', FONT = `12px "${FAM}", "${FAMX}"`;
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const CORE = b64(COVER.core), EXT = b64(COVER.ext), OTHER = COVER.other.split(',').map(r => r.split('-').map(h => parseInt(h, 16)));
const bit = (m, c) => c >= 0x4E00 && c <= 0x9FFF && (m[(c - 0x4E00) >> 3] >> ((c - 0x4E00) & 7) & 1) === 1;
const inCore = c => bit(CORE, c) || OTHER.some(([a, b]) => c >= a && c <= b);
const inExt = c => bit(EXT, c);
const faces = {};
function face(fam, file) {
  if (!faces[fam]) { const f = new FontFace(fam, `url(${new URL('fonts/' + file, HERE).href})`); document.fonts.add(f); faces[fam] = f.load().then(r => { widths.clear(); return r; }); }
  return faces[fam];
}
/** Loads the pixel font, and its second file only if one of the texts needs it. */
export function fonts(...texts) {
  const need = [face(FAM, 'card-pixel-core.woff2')];
  if (texts.join('').split('').some(ch => inExt(ch.codePointAt(0)))) need.push(face(FAMX, 'card-pixel-ext.woff2'));
  return Promise.all(need);
}
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null;
/** Characters the pixel font cannot draw become □ (one per visible character, emoji included); line breaks become spaces. */
export function clean(s) {
  let bad = 0;
  const parts = seg ? [...seg.segment(String(s || '').replace(/[\r\n\t]+/g, ' '))].map(x => x.segment) : [...String(s || '').replace(/[\r\n\t]+/g, ' ')];
  const text = parts.map(g => [...g].every(ch => { const c = ch.codePointAt(0); return inCore(c) || inExt(c); }) ? g : (bad++, '□')).join('');
  return { text, bad };
}

/* ------------------------------------------------------------------ pixel text */

let gx;
function g() {
  if (!gx) gx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  gx.font = FONT; gx.fontKerning = 'none'; gx.textBaseline = 'alphabetic';
  return gx;
}
/** Width in font pixels (the font has whole-pixel advances). */
const widths = new Map();
export const width = s => {
  let w = widths.get(s);
  if (w === undefined) { if (widths.size > 4000) widths.clear(); w = Math.round(g().measureText(s).width); widths.set(s, w); }
  return w;
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** The text as a bitmap, one font pixel per canvas pixel, in one colour without any soft edge. Rows 0-10 ink, 11-12 descenders. */
function run(s, color) {
  const w = Math.max(1, width(s)), c = document.createElement('canvas');
  c.width = w; c.height = 13;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.font = FONT; x.fontKerning = 'none'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(s, 0, 10);
  const d = x.getImageData(0, 0, w, 13), [r, gg, b] = rgb(color);
  for (let i = 0; i < d.data.length; i += 4) { const on = d.data[i + 3] >= 128; d.data[i] = r; d.data[i + 1] = gg; d.data[i + 2] = b; d.data[i + 3] = on ? 255 : 0; }
  x.putImageData(d, 0, 0);
  return c;
}
/** Draws text at a whole multiple k of the font's pixels; top = first row of ink. */
export function text(ctx, s, x, top, k, color) {
  if (!s) return 0;
  const c = run(s, color);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, x, top, c.width * k, c.height * k);
  return c.width * k;
}

/* ------------------------------------------------------------------ line breaking */

const OPEN = '（《「『“‘([{', CLOSE = '，。、！？；：）》」』”’…—·,.!?;:)]}%';
const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F\u25A1]/u;
function units(s) {
  const out = [];
  for (const m of s.matchAll(/\s+|[^\s\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F\u25A1]+|[\s\S]/gu)) {
    const t = m[0], prev = out[out.length - 1];
    if (prev && !/^\s/.test(prev) && ([...t].every(ch => CLOSE.includes(ch)) || OPEN.includes([...prev].pop()))) out[out.length - 1] += t;
    else out.push(t);
  }
  return out;
}
const PUNCT = /[，。、！？；：,.;:!?）》」』”’"')]$/u, STOP = /[。！？.!?][”’"')）]?$/u;
const ell = s => (CJK.test(s) ? '…' : '...');
/** Typewriter quotes in Latin text: the pixel font draws ’ and “ ” at full width, as in Chinese. */
export function norm(s, lang) {
  s = String(s || '').replace(/([A-Za-z0-9])[’‘](?=[A-Za-z])/g, "$1'");
  return lang === 'en' ? s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...') : s;
}
/** Greedy filling, for text that has to be cut anyway. */
function fill(s, max) {
  const lines = [];
  let cur = '';
  for (const t of units(s)) {
    if (/^\s+$/.test(t)) { if (cur) cur += ' '; continue; }
    if (width((cur + t).trimEnd()) <= max) { cur += t; continue; }
    if (cur.trim()) lines.push(cur.trimEnd());
    cur = '';
    if (width(t) <= max) { cur = t; continue; }
    for (const ch of t) { if (cur && width(cur + ch) > max) { lines.push(cur); cur = ''; } cur += ch; }
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  return lines;
}
/** Places between two Chinese words (dictionary segmentation of the browser), as offsets into s; null without Intl.Segmenter. */
const words = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
function joints(s) {
  if (!words) return null;
  const at = new Set();
  for (const w of words.segment(s)) at.add(w.index);
  return at;
}
const HAN = /[\u3400-\u9FFF\uF900-\uFAFF]/u;
/**
 * Lines within max font pixels: as few lines as possible, then as even as possible, and after punctuation where that is
 * possible, so that a line never ends with a single orphaned character. Chinese breaks between characters (never before a
 * closing mark, and between words where the browser can tell them apart), Latin between words.
 */
export function wrap(s, max) {
  s = String(s).trim();
  const u = units(s).flatMap(t => (/^\s+$/.test(t) || width(t) <= max ? [t] : [...t]));
  const n = u.length, best = [{ lines: 0, cost: 0, prev: -1 }], at = joints(s), off = [0];
  for (const t of u) off.push(off[off.length - 1] + t.length);
  // breaking inside a Chinese word (蒲|扇) costs a little, so that an equally even break between words wins
  const inWord = j => at && j < n && !at.has(off[j]) && HAN.test(s[off[j] - 1] || '') && HAN.test(s[off[j]] || '');
  for (let j = 1; j <= n; j++) {
    let b = null;
    for (let i = j - 1; i >= 0; i--) {
      if (!best[i]) continue;
      const line = u.slice(i, j).join('').trim(), w = width(line);
      if (w > max) break;
      if (!line) continue;
      const cost = j === n ? (best[i].lines && w < max * .3 ? 1.5 : 0)
        : ((max - w) / max) ** 2 - (STOP.test(line) ? .6 : PUNCT.test(line) ? .5 : 0) + (inWord(j) ? .3 : 0);
      const c = { lines: best[i].lines + 1, cost: best[i].cost + cost, prev: i };
      if (!b || c.lines < b.lines || (c.lines === b.lines && c.cost < b.cost)) b = c;
    }
    best[j] = b;
  }
  if (!best[n]) return fill(s, max);
  const out = [];
  for (let j = n; j > 0; j = best[j].prev) out.unshift(u.slice(best[j].prev, j).join('').trim());
  return out.filter(Boolean);
}
/** One line within max, ended by an ellipsis if it had to be cut. */
export function fit(s, max) {
  if (width(s) <= max) return s;
  const e = ell(s);
  let a = [...s];
  while (a.length && width(a.join('').trimEnd() + e) > max) a.pop();
  const cut = a.join(''), sp = cut.lastIndexOf(' ');
  if (!CJK.test(s) && s[cut.length] !== ' ' && sp > cut.length / 2) return cut.slice(0, sp).replace(/[,;:]$/, '') + e;
  return cut.trimEnd() + e;
}
/** At most n lines. A longer text is cut where it stops fitting (Latin at a word), ended by an ellipsis, and the part
 *  that stays is broken again as evenly as a text that fits. */
function clip(s, n, max) {
  const lines = wrap(s, max);
  if (lines.length <= n) return lines;
  const cj = CJK.test(s), e = ell(s), keep = fill(s, max).slice(0, n).join(cj ? '' : ' ');
  const tidy = t => t.trimEnd().replace(/[,;:，、；：\s]+$/u, '') + e;
  if (cj) {
    const a = [...keep];
    while (a.length) { const w = wrap(tidy(a.join('')), max); if (w.length <= n) return w; a.pop(); }
  } else {
    const w0 = keep.split(' ');
    for (let m = w0.length; m > 0; m--) { const w = wrap(tidy(w0.slice(0, m).join(' ')), max); if (w.length <= n) return w; }
  }
  const g = fill(s, max).slice(0, n);
  g[n - 1] = fit(g[n - 1] + e + e, max);
  return g;
}

/* ------------------------------------------------------------------ layout and drawing */

/** The texts of a card with the title at twice the size (big) or at the small size. */
function place(title, date, line, big) {
  const { TX, TW, TY, END } = CARD;
  let t = title ? wrap(title, TW / 2) : [], k = 2;
  if (!big || t.length > 2) { k = 1; t = title ? clip(title, 2, TW) : []; }
  const pitch = k === 2 ? 26 : 15, ink = k === 2 ? 22 : 11, runs = [], rules = [];
  t.forEach((s, i) => runs.push({ s, x: TX, y: TY + i * pitch, k, role: 'title' }));
  let y = t.length ? TY + (t.length - 1) * pitch + ink + 7 : TY;
  if (date) { runs.push({ s: fit(date, TW), x: TX, y, k: 1, role: 'date' }); y += 18; }
  const n = Math.min(3, Math.max(1, Math.floor((END - 12 - y) / 16) + 1)), all = line ? wrap(line, TW) : [];
  clip(line, n, TW).forEach((s, i) => runs.push({ s, x: TX, y: y + i * 16, k: 1, role: 'line' }));
  for (let i = 0; i < n; i++) rules.push(y + i * 16 + 14);
  return { runs, rules, n, small: k === 1 && !!title, lineCut: all.length > n, titleCut: k === 1 && !!title && wrap(title, TW).length > 2, dateCut: width(date) > TW };
}
/** Where every text of a card goes. The title is set twice as large while it fits on two lines and leaves room for the
 *  line; otherwise it is set small, before any word of the line is cut. The line stands on ruled lines, as on a record
 *  card; the empty rules stay. small: 'title' (the title is too long) or 'line' (the line needed the room). */
export function layout(spec) {
  const lang = spec.lang === 'en' ? 'en' : 'zh';
  const title = norm(spec.title, lang).trim(), date = norm(spec.date, lang).trim(), line = norm(spec.line, lang).trim();
  let L = place(title, date, line, true), why = L.small ? 'title' : '';
  if (L.lineCut && !L.small && title) { const S = place(title, date, line, false); if (S.n > L.n) { L = S; why = 'line'; } }
  return { runs: L.runs, rules: L.rules, small: why, lineCut: L.lineCut, titleCut: L.titleCut, dateCut: L.dateCut, cut: L.lineCut || L.titleCut || L.dateCut };
}

const cache = new Map();
/** The scene printed in two colours, ink and wine, as in a manual: five tones by lightness (quantiles of the scene), pixel
 *  for pixel. Ink only for the darkest twelfth (outlines, hair, eyes), then full wine and two wine screens, and a quarter
 *  of the picture left as paper. */
export const PRINT = { breaks: [.08, .28, .52, .74], tones: () => [INK, WINE, mix(WINE, FACE, .45), mix(WINE, FACE, .75), FACE] };
function twotone(img) {
  const key = img.src || img;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), L = new Float32Array(d.data.length / 4);
  for (let i = 0; i < L.length; i++) L[i] = .2126 * lin(d.data[4 * i]) + .7152 * lin(d.data[4 * i + 1]) + .0722 * lin(d.data[4 * i + 2]);
  const s = Float32Array.from(L).sort(), q = PRINT.breaks.map(p => s[Math.floor(p * (s.length - 1))]);
  const tones = PRINT.tones().map(rgb);
  for (let i = 0; i < L.length; i++) { const t = tones[q.filter(v => L[i] > v).length]; d.data.set(t, 4 * i); d.data[4 * i + 3] = 255; }
  x.putImageData(d, 0, 0); cache.set(key, c);
  return c;
}
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v * (1 - t) + rgb(b)[i] * t).toString(16).padStart(2, '0')).join('');

/**
 * One card at its own size (228 x 272), corner cut, transparent outside.
 * spec: { lang, scene, title, date, line, no, color, style }; img: the scene (204 x 128) or null.
 */
export function draw(spec, img) {
  const { W, H, CUT, BAND, SX, SY, SW, SH } = CARD, col = COLORS[spec.color] || COLORS.ink, st = STYLES[spec.style] ? spec.style : 'cart';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  const night = st === 'night', ink = night ? NIGHT_INK : INK, acc = night ? col.dark : col.acc;
  x.fillStyle = night ? NIGHT : FACE; x.fillRect(0, 0, W, H);
  const band = night && spec.color === 'ink' ? '#3A3840' : col.band;
  x.fillStyle = band; x.fillRect(0, 0, W, BAND);
  x.fillStyle = night ? '#2C2A31' : mix(FACE, INK, .12); x.fillRect(SX - 1, SY - 1, SW + 2, SH + 2);
  if (img) x.drawImage(st === 'print' ? twotone(img) : img, SX, SY, SW, SH);
  const on = night && spec.color === 'ink' ? NIGHT_INK : col.on, lang = spec.lang === 'en' ? 'en' : 'zh';
  text(x, SERIES[lang], CUT + 4, 3, 1, on);
  const no = (spec.no || '').trim();
  if (no) { const s = fit('No.' + no, 60); text(x, s, W - 12 - width(s), 3, 1, on); }
  const L = layout(spec);
  x.fillStyle = night ? '#35333B' : mix(FACE, INK, .13);
  for (const y of L.rules) for (let i = CARD.TX; i < CARD.TX + CARD.TW; i += 2) x.fillRect(i, y, 1, 1);
  for (const r of L.runs) text(x, r.s, r.x, r.y, r.k, r.role === 'date' ? acc : ink);
  for (let i = 0; i < CUT; i++) x.clearRect(0, i, CUT - i, 1);
  return cv;
}

/** Whole-number enlargement without smoothing. */
export function enlarge(cv, k) {
  const o = document.createElement('canvas'); o.width = cv.width * k; o.height = cv.height * k;
  const x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(cv, 0, 0, o.width, o.height);
  return o;
}
/** Paper: a faint, fixed grain on every visible pixel (a few levels up or down), fine and coarse, constant over blocks of
 *  `block` pixels (one card pixel in the exported pictures, which keeps the files small). Pixel edges stay where they are. */
export function grain(cv, amount = 3, seed = 7, block = 1) {
  const x = cv.getContext('2d', { willReadFrequently: true }), w = cv.width, h = cv.height, d = x.getImageData(0, 0, w, h), D = d.data;
  let s = seed >>> 0;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 - .5;
  const bw = Math.ceil(w / block), bh = Math.ceil(h / block), fine = new Float32Array(bw * bh).map(r);
  const cw = Math.ceil(bw / 3) + 1, coarse = new Float32Array(cw * (Math.ceil(bh / 3) + 1)).map(r);
  for (let y = 0; y < h; y++) {
    const by = (y / block) | 0;
    for (let xx = 0, i = 4 * y * w; xx < w; xx++, i += 4) {
      if (!D[i + 3]) continue;
      const bx = (xx / block) | 0, n = (fine[by * bw + bx] * 1.2 + coarse[((by / 3) | 0) * cw + ((bx / 3) | 0)]) * amount;
      D[i] += n; D[i + 1] += n; D[i + 2] += n * .9;
    }
  }
  x.putImageData(d, 0, 0);
  return cv;
}

const imgs = new Map();
/** Loads an image of this folder (scenes, wordmark) once. */
export function image(path) {
  if (!imgs.has(path)) imgs.set(path, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(path)); i.src = new URL(path, HERE).href; }));
  return imgs.get(path);
}
export const sceneImage = id => image(`scenes/${SCENES.some(s => s.id === id) ? id : SCENES[0].id}.png`);

/** An address for the exported picture: without scheme and closing slash, only characters the pixel font draws. */
export const address = u => String(u || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').replace(/[^\x21-\x7E]/g, '').slice(0, 60);

/**
 * The picture to keep: 1080 x 1440 (3:4) or 1080 x 1920 (9:16). The card at four times its size, the campaign line, the
 * wordmark, the address of the maker if one is given, and the label of generated content in pixel letters at 7 times
 * (capitals 63 px high, 5.8 % of the short side; 生成 77 px). 3:4: the label stands at the lower right, beside the
 * wordmark. 9:16: everything that matters lies between 263 and 1500 px from the top, below and above the parts that the
 * apps cover; the label at the upper right, the card under it.
 */
export async function poster(spec, ratio = '3x4', url = '') {
  const lang = spec.lang === 'en' ? 'en' : 'zh', tall = ratio === '9x16', W = 1080, H = tall ? 1920 : 1440, at = address(url);
  await fonts(spec.title, spec.date, spec.line, spec.no, LINE[lang], at);
  const [img, mark] = await Promise.all([sceneImage(spec.scene), image('wordmark.svg')]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  const k = 4, A = 7, L = 84, card = enlarge(draw(spec, img), k), ai = AI[lang], aw = width(ai) * A, top = tall ? 400 : L;
  x.drawImage(card, L, top);
  const ly = top + card.height + 36;                                  // the campaign line (ink rows 0-10 at 3 times)
  text(x, norm(LINE[lang], lang), L, ly, 3, INK);
  if (at) text(x, at, L, ly + 33 + 14, 2, '#5E5850');                // the address of the maker, under the line
  // the foot: the wordmark at the left; in 3:4 the label at the right, its capitals (rows 1-9 of the pixel run) ending on
  // the same line as the wordmark
  const mh = 36, mw = Math.round(mh * mark.width / mark.height), foot = tall ? ly + 33 + (at ? 36 : 0) + 64 + mh : H - 78;
  x.imageSmoothingEnabled = true; x.drawImage(mark, L, foot - mh, mw, mh); x.imageSmoothingEnabled = false;
  if (tall) text(x, ai, W - L - aw, 270 - A, A, INK);
  else text(x, ai, W - L - aw, foot - 10 * A, A, INK);
  grain(cv, 2.5, 7, k);
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
  return label(blob);
}

/* PNG text chunks: the origin of the picture, as GB 45438-2025 asks for generated content (key "AIGC"). */
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function chunk(key, value) {
  const data = new TextEncoder().encode(key + '\0' + value), type = new TextEncoder().encode('tEXt'), out = new Uint8Array(12 + data.length), v = new DataView(out.buffer);
  v.setUint32(0, data.length); out.set(type, 4); out.set(data, 8); v.setUint32(8 + data.length, crc(new Uint8Array([...type, ...data])));
  return out;
}
/** A random identifier for one exported picture, made in the browser (nothing is sent anywhere). */
function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
  const h = [...b].map(v => v.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const PRODUCER = 'ANetResearch life card maker';
async function label(blob) {
  const b = new Uint8Array(await blob.arrayBuffer());
  const aigc = JSON.stringify({ AIGC: { Label: '1', ContentProducer: PRODUCER, ProduceID: uuid(), ReservedCode1: '', ContentPropagator: '', PropagateID: '', ReservedCode2: '' } });
  const extra = [chunk('AIGC', aigc), chunk('Software', 'ANet Card life card maker')];
  const at = 33;                                                    // after the IHDR chunk
  return new Blob([b.slice(0, at), ...extra, b.slice(at)], { type: 'image/png' });
}

/* ------------------------------------------------------------------ the element */

const UI = {
  zh: {
    title: '做一张人生卡片', intro: '给生活里的一件事做一张卡：写下标题、日期和一句话，再选一个场景。',
    scene: '场景', name: '标题', date: '日期', line: '一句话', no: '编号', color: '颜色', style: '样式',
    save: '保存图片', s34: '保存 3:4 竖图', s916: '保存 9:16 全屏图',
    privacy: '卡片只在这个浏览器里生成。不上传，不留存，不使用 Cookie。', child: '卡片要给别人看时，请不要写孩子的全名、学校和住址。',
    ai: '像素场景由图像模型生成，再由程序缩成像素网格、统一配色。保存的图片上带有“AI 生成”标注，文件里也写有生成内容标识。',
    small: { title: '标题较长，已改用小字。', line: '为了放下这句话，标题改用了小字。' },
    cut: { title: '标题放不下，以省略号结束。', date: '日期放不下，以省略号结束。', line: '这句话放不下，超出的部分以省略号结束。' },
    bad: n => `有 ${n} 个字符无法以像素字显示，已换成 □。`,
    left: n => `还能写 ${n} 个字`,
    preview: (s, t) => `卡片预览：${t.title || '无标题'}，${t.date || ''}。${t.line || ''}场景：${s}。`,
    made: f => `已生成 ${f}，图片在下方。`,
    hold: { app: '长按图片，保存到相册。', web: '如果没有自动下载，长按图片（手机）或右键点击图片（电脑）即可保存。' },
    alt: t => `人生卡片：${t || '无标题'}`,
    def: () => ({ title: '今天，没什么特别的', line: '吃完饭，和妈妈一起洗了碗。窗外下着小雨。', scene: 'dishes' }),
    fmt: d => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} 星期${'日一二三四五六'[d.getDay()]}`,
    hint: { date: '可以写日期，也可以写“小学三年级的夏天”' },
  },
  en: {
    title: 'Make a life card', intro: 'One thing from a life, one card: write a title, a date and one line, then choose a scene.',
    scene: 'Scene', name: 'Title', date: 'Date', line: 'One line', no: 'Number', color: 'Colour', style: 'Style',
    save: 'Save picture', s34: 'Save 3:4 picture', s916: 'Save 9:16 picture',
    privacy: 'The card is made in this browser only. Nothing is uploaded or stored, and no cookies are used.', child: 'If other people will see the card, please leave out a child’s full name, school and address.',
    ai: 'The pixel scenes were generated with an image model, then reduced to a fixed pixel grid and palette. The saved picture carries an “AI-generated” label, and its file records that it contains generated content.',
    small: { title: 'The title is long, so it is set in the small size.', line: 'The title is set small to make room for the line.' },
    cut: { title: 'The title does not fit and ends with an ellipsis.', date: 'The date does not fit and ends with an ellipsis.', line: 'The line does not fit; the rest ends with an ellipsis.' },
    bad: n => `${n} character${n > 1 ? 's' : ''} cannot be drawn in the pixel font and became □.`,
    left: n => `${n} character${n === 1 ? '' : 's'} left`,
    preview: (s, t) => `Card preview: ${t.title || 'untitled'}, ${t.date || ''}. ${t.line || ''} Scene: ${s}.`,
    made: f => `${f} is ready; the picture is below.`,
    hold: { app: 'Press and hold the picture to save it.', web: 'If the file did not download, press and hold the picture (phone) or right-click it (computer) to save it.' },
    alt: t => `Life card: ${t || 'untitled'}`,
    def: () => ({ title: 'A Tuesday, nothing special', line: 'Toast, rain, the radio on.', scene: 'tuesday' }),
    fmt: d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replace(/,/g, ''),
    hint: { date: 'A date, or words such as “the summer I was nine”' },
  },
};
// The longest texts the fields take: what fits on the card at the small title size (a Chinese line holds 17 characters;
// three lines). Wider letters can still run out of room; then the maker says so beside the field.
export const MAX = { zh: { title: 24, date: 17, line: 48 }, en: { title: 40, date: 32, line: 96 } };
// In-app browsers of WeChat, Weibo, Xiaohongshu, Douyin and QQ mostly ignore downloads: there the picture is only shown.
const INAPP = /MicroMessenger|Weibo|xhsdiscover|XiaoHongShu|aweme|BytedanceWebview|\bQQ\//i;
const PHONE = '(max-width: 899px)';

class LifeCardMaker extends HTMLElement {
  static observedAttributes = ['lang', 'url'];
  #root; #state; #ro; #touched = new Set(); #frame = 0; #mq; #vv; #shown;

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: 'open' });
  }
  get lang() { return this.getAttribute('lang') === 'en' ? 'en' : 'zh'; }
  connectedCallback() {
    if (!this.#state) this.#reset();
    this.#build();
    this.#mq = matchMedia(PHONE); this.#vv = () => this.#paint();
    this.#mq.addEventListener('change', this.#vv);
    window.visualViewport?.addEventListener('resize', this.#vv);
  }
  disconnectedCallback() {
    this.#ro?.disconnect();
    this.#mq?.removeEventListener('change', this.#vv);
    window.visualViewport?.removeEventListener('resize', this.#vv);
  }
  attributeChangedCallback(name) {
    if (!this.isConnected || !this.#state || name !== 'lang') return;
    const d = UI[this.lang].def();
    for (const k of ['title', 'line', 'scene']) if (!this.#touched.has(k)) this.#state[k] = d[k];
    if (!this.#touched.has('date')) this.#state.date = UI[this.lang].fmt(new Date());
    this.#state.lang = this.lang;
    this.#build();
  }
  #reset() {
    const t = UI[this.lang];
    this.#state = { lang: this.lang, ...t.def(), date: t.fmt(new Date()), no: '01', color: 'ink', style: 'cart' };
  }
  #build() {
    const t = UI[this.lang], s = this.#state, m = MAX[this.lang], id = n => `lcm-${n}`;
    for (const k of ['title', 'date', 'line']) s[k] = [...String(s[k] || '')].slice(0, m[k]).join('');
    const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const radio = (name, value, label, inner, checked) => `<label class="opt ${name}"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}>${inner}<span class="txt">${esc(label)}</span></label>`;
    this.#shown = null;
    this.#root.innerHTML = `<link rel="stylesheet" href="${new URL('maker.css', HERE).href}">
<div class="maker" lang="${this.lang === 'en' ? 'en' : 'zh-CN'}">
  <header class="head"><h2>${esc(t.title)}</h2><p class="intro">${esc(t.intro)}</p></header>
  <div class="stage">
    <figure class="preview"><canvas role="img"></canvas></figure>
    <p class="hint" aria-live="polite"></p>
  </div>
  <form class="fields" autocomplete="off">
    <div class="row">
      <div class="field wide"><label class="lab" for="${id('title')}">${esc(t.name)}</label><input id="${id('title')}" name="title" maxlength="${m.title}" value="${esc(s.title)}" aria-describedby="${id('c1')} ${id('w1')}"><small id="${id('c1')}" class="count" data-for="title"></small><small id="${id('w1')}" class="warn" data-warn="title"></small></div>
      <div class="field"><label class="lab" for="${id('date')}">${esc(t.date)}</label><input id="${id('date')}" name="date" maxlength="${m.date}" value="${esc(s.date)}" aria-describedby="${id('h2')} ${id('w2')}"><small id="${id('h2')}">${esc(t.hint.date)}</small><small id="${id('w2')}" class="warn" data-warn="date"></small></div>
      <div class="field num"><label class="lab" for="${id('no')}">${esc(t.no)}</label><input id="${id('no')}" name="no" maxlength="4" inputmode="numeric" value="${esc(s.no)}"></div>
    </div>
    <div class="field wide"><label class="lab" for="${id('line')}">${esc(t.line)}</label><textarea id="${id('line')}" name="line" rows="3" maxlength="${m.line}" aria-describedby="${id('c3')} ${id('w3')}">${esc(s.line)}</textarea><small id="${id('c3')}" class="count" data-for="line"></small><small id="${id('w3')}" class="warn" data-warn="line"></small></div>
    <fieldset class="scenes"><legend>${esc(t.scene)}</legend><div class="grid">
      ${SCENES.map(sc => radio('scene', sc.id, sc[this.lang], `<img src="${new URL(`scenes/${sc.id}.png`, HERE).href}" alt="" width="204" height="128">`, sc.id === s.scene)).join('')}
    </div></fieldset>
    <fieldset class="colors"><legend>${esc(t.color)}</legend><div class="opts">
      ${Object.entries(COLORS).map(([k, c]) => radio('color', k, c[this.lang], `<i class="sw" data-c="${c.band}"></i>`, k === s.color)).join('')}
    </div></fieldset>
    <fieldset class="styles"><legend>${esc(t.style)}</legend><div class="opts">
      ${Object.entries(STYLES).map(([k, c]) => radio('style', k, c[this.lang], `<i class="st st-${k}"></i>`, k === s.style)).join('')}
    </div></fieldset>
  </form>
  <section class="out" aria-label="${esc(t.save)}">
    <div class="actions">
      <button type="button" data-ratio="3x4">${esc(t.s34)}</button>
      <button type="button" data-ratio="9x16">${esc(t.s916)}</button>
    </div>
    <p class="done" aria-live="polite"></p>
    <figure class="result" hidden><figcaption></figcaption><img alt=""></figure>
    <p class="privacy">${esc(t.privacy)} ${esc(t.child)}</p>
    <p class="privacy">${esc(t.ai)}</p>
  </section>
</div>`;
    const f = this.#root.querySelector('form');
    f.addEventListener('submit', e => e.preventDefault());
    this.#root.querySelectorAll('.sw').forEach(i => i.style.setProperty('--c', i.dataset.c));
    this.#ro?.disconnect();
    this.#ro = new ResizeObserver(() => this.#paint());
    this.#ro.observe(this.#root.querySelector('.preview'));
    const take = e => { const n = e.target.name; if (!n) return; this.#touched.add(n); this.#state[n] = e.target.value; this.#paint(); };
    f.addEventListener('input', take);
    f.addEventListener('change', take);
    this.#root.querySelectorAll('.actions button').forEach(b => b.addEventListener('click', () => this.#save(b.dataset.ratio, b)));
    this.#paint();
  }
  /** Spec with the characters the font cannot draw replaced. */
  #spec() {
    const s = this.#state, out = { ...s, lang: this.lang };
    let bad = 0;
    for (const k of ['title', 'date', 'line', 'no']) { const c = clean(s[k]); out[k] = c.text; bad += c.bad; }
    return { spec: out, bad };
  }
  #paint() {
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(async () => {
      const { spec, bad } = this.#spec(), t = UI[this.lang], cv = this.#root.querySelector('canvas'), fig = this.#root.querySelector('.preview');
      if (!cv) return;
      await fonts(spec.title, spec.date, spec.line, spec.no);
      const img = await sceneImage(spec.scene).catch(() => null);
      const card = draw(spec, img), dpr = window.devicePixelRatio || 1;
      // the largest whole enlargement in device pixels that fits the content box of the preview; on phones the preview
      // stays on screen while the fields scroll under it, so it takes at most two fifths of the visible height
      const cs = getComputedStyle(fig), box = Math.max(120, fig.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
      const vh = window.visualViewport?.height || window.innerHeight || 800, phone = matchMedia(PHONE).matches;
      const maxH = phone ? Math.max(120, vh * .4) : Math.max(240, vh * .7);
      const k = Math.max(1, Math.floor(Math.min(box * dpr / card.width, maxH * dpr / card.height)));
      cv.width = card.width * k; cv.height = card.height * k;
      cv.style.width = `${cv.width / dpr}px`; cv.style.height = `${cv.height / dpr}px`;
      const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height); x.drawImage(card, 0, 0, cv.width, cv.height);
      this.style.setProperty('--lcm-stage', `${Math.ceil(this.#root.querySelector('.stage').getBoundingClientRect().height)}px`);
      const sc = SCENES.find(v => v.id === spec.scene) || SCENES[0];
      cv.setAttribute('aria-label', t.preview(sc[this.lang], spec));
      const L = layout(spec), notes = [], warn = { title: [], date: [], line: [] };
      if (L.small) (L.small === 'line' ? warn.line : warn.title).push(t.small[L.small]);
      for (const k of ['title', 'date', 'line']) if (L[k + 'Cut']) warn[k].push(t.cut[k]);
      for (const k of ['title', 'date', 'line']) notes.push(...warn[k]);
      if (bad) notes.push(t.bad(bad));
      this.#root.querySelector('.hint').textContent = notes.join(' ');
      this.#root.querySelectorAll('[data-warn]').forEach(el => { el.textContent = warn[el.dataset.warn].join(' '); });
      const m = MAX[this.lang];
      this.#root.querySelectorAll('[data-for]').forEach(el => { const k = el.dataset.for; el.textContent = t.left(Math.max(0, m[k] - String(this.#state[k] || '').length)); });   // UTF-16 units, as maxlength counts
    });
  }
  async #save(ratio, button) {
    button.disabled = true;
    try {
      const t = UI[this.lang], { spec } = this.#spec(), blob = await poster(spec, ratio, this.getAttribute('url') || ''), name = `life-card-${ratio}.png`;
      const app = INAPP.test(navigator.userAgent || '');
      if (!app) {
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = name; a.rel = 'noopener';
        this.#root.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      // the picture itself, as a data URL: in-app browsers offer "save" on a long press only for such an image
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      const fig = this.#root.querySelector('.result'), im = fig.querySelector('img');
      im.src = data; im.alt = t.alt(spec.title); im.dataset.ratio = ratio;
      fig.querySelector('figcaption').textContent = app ? t.hold.app : t.hold.web;
      fig.hidden = false;
      this.#root.querySelector('.done').textContent = t.made(name);
      if (this.#shown !== ratio) fig.scrollIntoView?.({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      this.#shown = ratio;
      this.dispatchEvent(new CustomEvent('card-saved', { detail: { ratio, size: blob.size } }));
    } finally { button.disabled = false; }
  }
}
if (!customElements.get('life-card-maker')) customElements.define('life-card-maker', LifeCardMaker);
