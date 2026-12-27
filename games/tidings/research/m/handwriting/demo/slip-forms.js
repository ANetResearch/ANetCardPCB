// 五种凭据里有纸的四种：印好的表格、手写的字、章。单位毫米；每一种返回 { w, h, base(g), lines, after(g,t), … }。
import { write, sketch, ink, rng } from './slip-pen.js'
import { stock, wear, outline, press, thumb, smudge } from './slip-paper.js'
import { jin, pound, capital, comma, kilo } from './slip-units.js'
export const BLUE = '#1d3f9e', VIOLET = '#5a2f9c', RED = '#c23a2c', BLACK = '#25272a', SEAL = '#cf2f22'
export const FONTS = { song: 'SlipSong, "Noto Serif CJK SC", serif', hei: 'SlipHei, Tidings, "Noto Sans CJK SC", sans-serif', maru: 'SlipMaru, "Noto Sans CJK JP", sans-serif', goth: 'SlipGoth, "Noto Sans CJK JP", sans-serif', seal: 'SlipSeal, serif', sans: 'SlipSans, Arial, sans-serif', slab: 'SlipSlab, serif', frank: 'SlipFrank, Arial, sans-serif', wide: 'SlipWide, SlipSans, sans-serif', bevan: 'SlipBevan, serif', num: 'SlipSans, Arial, sans-serif' }
const type = (g, s, x, y, z, font = 'sans', { w = 400, a = 'left', sp = 0, max = 0, sx = 1 } = {}) => { g.save(); g.translate(x, y); g.font = `${w} 40px ${FONTS[font]}`; g.letterSpacing = (sp / z) * 40 + 'px'; g.textAlign = a; g.textRendering = 'geometricPrecision'; let k = z / 40, m = g.measureText(s).width * k; const q = max && m > max ? max / m : 1; g.scale(k * q * sx, k); g.fillText(s, a === 'center' ? ((sp / z) * 40) / 2 : 0, 0); g.restore(); return m * q }
const T = type, L = (g, x, y, X, Y, w = 0.2, dash) => { g.lineWidth = w; dash && g.setLineDash(dash); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); g.setLineDash([]) }
const R = (g, x, y, w, h, l = 0.3, r = 0) => { g.lineWidth = l; g.beginPath(); r ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.stroke() }
const print = (g, seed, f, color = BLACK) => { const r = rng(seed + 3); g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.93; g.fillStyle = g.strokeStyle = color; g.textBaseline = 'alphabetic'; g.translate(r.n() * 0.25, r.n() * 0.25); g.rotate(r.n() * 0.002); f(g); g.restore() }
const number = (g, n, x, y, z, seed, { len = 7, sp = 0.62, w = 600 } = {}) => { const r = rng(seed); g.save(); g.fillStyle = RED; for (const c of String(n).padStart(len, '0')) { T(g, c, x, y + r.n() * z * 0.03, z, 'num', { w }); x += z * sp } g.restore() }
const MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
export const date = (day) => { let d = (day - 1) % 365, m = 0; while (d >= MONTH[m]) d -= MONTH[m++]; return [m + 1, d + 1] } // 第一天是元旦
const money = (v) => (v >= 100 || Number.isInteger(v) ? String(Math.round(v)) : v.toFixed(1)), cash = (v) => v.toFixed(2)
const clock = (h) => [Math.floor(h), String(Math.floor((h % 1) * 60 + 0.001)).padStart(2, '0')]

// 一笔买卖：{ no, day, hour, shop, weigher, boat, place, angler, method, note, big, rows: [{ name, n, kg, price（每公斤）, sum }], total }
// 重量写得大，钱是最后一笔，写得最大。一种鱼一张；行数写不下的，另起一张。
const weight = (d) => d.rows.reduce((a, r) => a + r.kg, 0)
// ── 中国：过磅单，175×95，左边撕口，白粉黄三联 ──
export const PLY = { cn: ['#faf9f4', '#f3bfcb', '#f5e08c'], eu: ['#fbfbf7', '#f4ee9e', '#a9dcb4'], us: ['#fbfbf7', '#f3eaa6'], jp: ['#fbfaf6', '#f4f3ee'] }
export function china(d, { ply = 0, seed = d.no, extra } = {}) {
  const w = 175, h = 95, X = 11, W = 154, X1 = X + W, col = [X, 43, 55, 71, 85, 113, 128, 149, X1], y0 = 29, y1 = 34.5, y2 = 40, y3 = 52, y4 = 64, y5 = 79, N = Math.min(4, d.rows.length) > 2 ? 4 : 2, rh = 24 / N, z = N > 2 ? 0.86 : 1
  const [m, dd] = date(d.day), O = (s, x, y, size, k = {}) => write(s, { x, y, size, hand: 'hawker', seed: seed * 17 + Math.round(x * 3 + y), ...k }), mid = (i, s, y, size, k) => O(s, (col[i] + col[i + 1]) / 2, y, size, { align: 'center', width: col[i + 1] - col[i] - 1.4, ...k })
  const lines = [O(String(m), 89, 26, 4.6), O(String(dd), 105, 26, 4.6), O(d.boat, 30, 26, 4.4, { width: 40 })], one = d.rows.length < 2
  d.rows.slice(0, 4).forEach((r, i) => {
    const y = y2 + rh * (i + 1) - (N > 2 ? 1.5 : 3.8), j = jin(r.kg), tare = i || r.kg < 0.6 ? 0 : 1.2 // 毛重里带着那只塑料筐，二斤四两
    lines.push(mid(0, r.name, y - 0.2, 5.3 * z), mid(1, String(r.n), y, 4.7 * z), mid(2, (j.jin + j.liang / 10 + tare * 2).toFixed(1), y, 4.5 * z), mid(3, tare ? (tare * 2).toFixed(1) : '/', y, 4.5 * z), mid(5, money(r.price / 2), y, 4.5 * z), mid(6, money(r.sum), y, 4.7 * z)); if (i === 0 && d.note) lines.push(mid(7, d.note, y - 0.2, 4.2))
    lines.push(mid(4, j.text, one ? y4 - 7.6 : y + 0.9, one ? 11.4 : N > 2 ? 5.6 : 7.4, { big: one ? 1.6 : 1.25 }))
  })
  const cx = [49, 62, 75, 88, 101], cap = capital(d.total), first = cap.findIndex((c) => c && c !== '零'); cap.forEach((c, i) => { if (i >= first) lines.push(O(c, cx[i] - 6.2, y5 - 5.2, 5)) })
  lines.push(O(d.weigher, 41, 88.6, 5.4, { turn: -0.05 }), O(money(d.total), 121.6, y5 - 2.6, 10.6, { width: 41, big: 1.8 }))
  const base = (g) => {
    stock(g, w, h, { tone: PLY.cn[ply], seed })
    print(g, seed, () => {
      T(g, '过磅单', w / 2, 15.6, 9.4, 'song', { w: 700, a: 'center', sp: 7 }); T(g, d.shop, X, 14.4, 3.7, 'song', { w: 700, sp: 0.5 }); number(g, d.no, 131.4, 15, 6.6, seed)
      T(g, '船名：', X, 26, 3.6, 'song'); L(g, 22, 26.9, 74, 26.9); T(g, '年', 82, 26, 3.6, 'song'); T(g, '月', 97, 26, 3.6, 'song'); T(g, '日', 113.5, 26, 3.6, 'song'); T(g, '单位：市斤', X1, 26, 3.3, 'song', { a: 'right' })
      R(g, X, y0, W, y5 - y0, 0.5); L(g, X, y2, X1, y2, 0.22); L(g, X, y4, X1, y4, 0.22); if (N > 2) for (let i = 1; i < 4; i++) L(g, X, y2 + rh * i, X1, y2 + rh * i, 0.22); else { L(g, X, y3, one ? col[4] : col[5], y3, 0.22); L(g, col[5], y3, X1, y3, 0.22) } L(g, col[2], y1, col[5], y1, 0.22)
      col.slice(1, -1).forEach((x, i) => L(g, x, i === 2 || i === 3 ? y1 : y0, x, y4, 0.22))
      const c = (s, a, b, y, z = 3.5, sp = 0) => T(g, s, (a + b) / 2, y, z, 'song', { a: 'center', sp, w: 600 })
      c('货物名称', col[0], col[1], 35.9); c('条 数', col[1], col[2], 35.9, 3.3); c('重　量', col[2], col[5], 33.1, 3.6, 2); c('毛重', col[2], col[3], 38.5); c('皮重', col[3], col[4], 38.5); c('净　重', col[4], col[5], 38.5, 3.7); c('单 价', col[5], col[6], 35.9); c('金 额', col[6], col[7], 35.9); c('备 注', col[7], col[8], 35.9)
      T(g, '合计（大写）', X + 2, y5 - 5.6, 3.5, 'song', { w: 600 }); ['万', '仟', '佰', '拾', '元整'].forEach((s, i) => T(g, s, cx[i] + 0.2, y5 - 5.6, 3.5, 'song', { w: 600 })); T(g, '￥', 114.6, y5 - 5, 5, 'song', { w: 700 }); L(g, 113, y4, 113, y5, 0.22)
      T(g, '过磅人（签章）：', X, 88.4, 3.5, 'song'); L(g, 38.5, 89.4, 78, 89.4); T(g, '鱼货离秤，数目当面点清。', X1, 88.4, 3.2, 'song', { a: 'right' })
      g.save(); g.translate(168.6, 26); g.rotate(Math.PI / 2); ['第一联　客户（白）', '第二联　存根（粉）', '第三联　结算（黄）'].forEach((s, i) => T(g, s, i * 19.2, 0, 1.95, 'song', { w: i === ply && !extra ? 700 : 400 })); g.restore()
      g.save(); g.globalAlpha = 0.35; for (const y of [8, 87]) { g.beginPath(); g.arc(3.4, y, 0.6, 0, 7); g.stroke() } g.restore()
    })
  }
  return { kind: 'cn', w, h, seed, base, lines, shape: outline(w, h, { edge: 'left', seed }), color: BLUE, wear: { water: 1, scale: 1, at: [160, 86] } }
}
/** 复写的那一张：紫色的字，粉蹭得到处都是，边上一个拇指印 */
export function carbon(d, o = {}) {
  const f = china(d, { ...o, ply: 0, extra: true }), base = f.base; return { ...f, kind: 'cn-carbon', color: VIOLET, ink: 'carbon', base: (g) => { base(g); smudge(g, f.w, f.h, f.seed) }, lines: f.lines.map((l) => ({ ...l, pen: l.pen * 0.84 })), stamp: (g) => thumb(g, 157, 60, 0.35, [84, 42, 150], f.seed), wear: { water: 0, fold: 1 } }
}

// ── 美国：Fish Landing Receipt，92×190，两份 ──
export function america(d, { ply = 0, seed = d.no } = {}) {
  const w = 92, h = 190, X = 6, X1 = 86, [m, dd] = date(d.day), [hh, mm] = clock(d.hour), p = pound(weight(d)), O = (s, x, y, size, k = {}) => write(s, { x, y, size, hand: 'dock', seed: seed * 13 + Math.round(x * 3 + y), ...k }), row = 7.1, t0 = 82, big = d.big, c = [X, 42, 56, 68.5, X1]
  const lines = [O(`${m}-${dd}`, 17, 34, 4.4), O(`${hh}:${mm}`, 57, 34, 4.4), O(d.angler, 20, 41.4, 4.5, { width: 62 }), O(d.boat, 20, 49.8, 4.3, { width: 62 }), O(d.place, 30, 58.2, 4.3, { width: 54 }), O(d.method, 17, 66.6, 4.1, { width: 28 }), O(String(d.rows.reduce((a, r) => a + r.n, 0)), 66, 66.6, 4.1)]
  d.rows.slice(0, 4).forEach((r, i) => { const y = t0 + row * (i + 1) - 1.9, q = pound(r.kg), mid = (k, s, z = 4) => O(s, (c[k] + c[k + 1]) / 2, y, z, { align: 'center', width: c[k + 1] - c[k] - 1.2 }); lines.push(O(r.name + (r.n > 1 ? ` ×${r.n}` : ''), 11, y, 4.2, { width: 30 }), mid(1, `${q.lb}-${q.oz}`), mid(2, cash(r.price / 2.20462), 3.7), mid(3, cash(r.sum), 3.8)) })
  if (d.note) lines.push(O(d.note, 11, t0 + row * (Math.min(4, d.rows.length) + 1) - 1.9, 3.6, { width: 72 }))
  lines.push(O(String(p.lb), 25, 127.4, 7, { align: 'right', big: 1.25 }), O(String(p.oz), 41, 127.4, 7, { align: 'right', big: 1.25 }), sketch([[[0, 0.5], [0.35, 0.95], [1.1, -0.35]]], { x: big ? 38.2 : 17.7, y: 149, size: 3.6, seed }), write(d.weigher, { x: 24, y: 166.4, size: 5.2, hand: { slant: 0.34, join: 0.8, round: 0.8, wob: 0.03, w: 0.42, press: 0.8, wide: 1, gap: -0.05, rise: 0.05 }, seed, width: 60 }))
  if (big) lines.push(write(d.witness, { x: 24, y: 174.6, size: 4.8, hand: { slant: 0.05, join: 0.3, round: 0.5, wob: 0.03, w: 0.42, press: 0.8, wide: 1.05, gap: 0, rise: -0.01 }, seed: seed + 4, width: 60 }))
  lines.push(O(cash(d.total), 52, 143.4, 11.2, { big: 1.8, width: 32 }))
  const base = (g) => {
    stock(g, w, h, { tone: PLY.us[ply], seed })
    print(g, seed, () => {
      const T = (g, s, x, y, z, f, k) => type(g, s, x, y, z, 'frank', k)
      R(g, 2.6, 5, w - 5.2, h - 8, 0.4); g.save(); g.translate(11.5, 14.6); fishMark(g, 5.2); g.restore()
      T(g, d.shop, 52, 11.6, 2.75, 'sans', { a: 'center', max: 64, w: 500 }); T(g, 'FISH LANDING RECEIPT', 52, 17, 4.35, 'sans', { w: 800, a: 'center' }); T(g, 'One receipt per landing. Weigh before cleaning.', 52, 20.8, 2.05, 'sans', { a: 'center' }); L(g, 2.6, 23.6, w - 2.6, 23.6, 0.3); number(g, d.no, 72, 27.8, 3.6, seed, { len: 6, sp: 0.6, w: 700 })
      const f = (s, x, y, a, b) => { T(g, s, x, y, 2.5, 'sans', { w: 500 }); L(g, a, y + 0.9, b, y + 0.9, 0.18) }
      f('DATE', X, 34, 15, 42); f('TIME', 46, 34, 55, X1); f('Angler', X, 41.4, 18, X1); f('Vessel', X, 49.8, 18, X1); f('Place of Landing', X, 58.2, 28.5, X1); f('Gear', X, 66.6, 15, 45); f('No. of fish', 48, 66.6, 62.5, X1)
      const Y = 72.4, hd = (s, k, y = 6, z = 2.35) => T(g, s, (c[k] + c[k + 1]) / 2, Y + y, z, 'sans', { a: 'center', w: 600 }); R(g, X, Y, 80, t0 - Y + row * 5, 0.5); L(g, X, t0, X1, t0, 0.35); hd('SPECIES', 0, 6, 2.6); hd('WEIGHT', 1, 4.4); hd('lb – oz', 1, 7.9, 2.1); hd('PRICE', 2, 4.4); hd('per lb', 2, 7.9, 2.1); hd('AMOUNT', 3, 4.4); hd('$', 3, 8, 2.5)
      c.slice(1, 4).forEach((x) => L(g, x, Y, x, t0 + row * 5, 0.3)); for (let i = 0; i < 5; i++) { i && L(g, X, t0 + row * i, X1, t0 + row * i, 0.16); T(g, i + 1 + '.', X + 0.9, t0 + row * (i + 1) - 1.7, 2.1, 'sans') }
      R(g, X, 119.2, 80, 10.4, 0.5); T(g, 'WEIGHT', 71.5, 123.6, 2.4, 'sans', { a: 'center', w: 700 }); T(g, 'accurate, scale at rest', 71.5, 127, 1.9, 'sans', { a: 'center' }); T(g, 'lb', 26, 127.4, 3, 'sans', { w: 600 }); T(g, 'oz', 42, 127.4, 3, 'sans', { w: 600 }); L(g, 57, 119.2, 57, 129.6, 0.25)
      R(g, X, 131, 80, 14.6, 0.85); T(g, 'TOTAL PAID', X + 2, 137, 3.4, 'sans', { w: 800 }); T(g, 'cash on the dock', X + 2, 141, 2.1, 'sans'); T(g, '$', 45.4, 142.8, 6, 'sans', { w: 700 })
      const box = (x, s) => { R(g, x, 149.4, 3, 3, 0.25); T(g, s, x + 4, 151.9, 2.3) }; T(g, 'SCALE', X, 151.9, 2.3, 'sans', { w: 600 }); box(17.6, 'Hand scale'); box(38.2, 'Heavy hook'); box(60, 'Dock scale')
      T(g, 'I weighed this fish and saw the scale come to rest.', X, 158, 2.25); f('Weighed by', X, 166.4, 22, X1); f('Witness', X, 174.6, 22, X1); T(g, '(fish over scale capacity)', X1, 178, 1.9, 'sans', { a: 'right' })
      R(g, X, 180.4, 80, 4.4, 0.25); T(g, '**WHITE COPY = ANGLER     YELLOW COPY = DOCK**', 46, 183.5, 2.05, 'sans', { a: 'center', w: 700 })
    }, '#2b2d30')
  }
  return { kind: 'us', w, h, seed, base, lines, shape: outline(w, h, { edge: 'top', seed }), color: BLUE, wear: { water: 1, fold: 0, scale: 1, at: [79, 108] } }
}
function fishMark(g, s) { g.save(); g.lineWidth = 0.3; g.beginPath(); g.arc(0, 0, s, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, s * 0.86, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-s * 0.68, 0.1); g.quadraticCurveTo(-s * 0.1, -s * 0.5, s * 0.38, 0); g.lineTo(s * 0.68, -s * 0.28); g.lineTo(s * 0.58, 0.05); g.lineTo(s * 0.68, s * 0.32); g.lineTo(s * 0.38, 0.1); g.quadraticCurveTo(-s * 0.1, s * 0.46, -s * 0.68, 0.1); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-s * 0.4, -s * 0.05, s * 0.06, 0, 7); g.fill(); g.restore() }

// ── 日本：鮮魚買取明細書，A5 竖，圆角粗框，十一行 ──
export function japan(d, { ply = 0, seed = d.no } = {}) {
  const w = 148, h = 210, X = 11, W = 126, X1 = X + W, [m, dd] = date(d.day), [hh, mm] = clock(d.hour), O = (s, x, y, size, k = {}) => write(s, { x, y, size, hand: 'clerk', seed: seed * 19 + Math.round(x * 3 + y), ...k }), t0 = 86, row = 5.9, tY = t0 + row * 11, c = [X, 18, 48, 58, 74, 88, 124, X1], digit = 4.5
  const put = (v, y, z = 3.4, k = {}) => [...String(Math.round(v))].reverse().map((s, i) => O(s, c[6] - digit * (i + 0.5), y, z, { align: 'center', ...k })).reverse()
  const lines = [O(String(m), 45, 44.6, 3.6, { align: 'right' }), O(String(dd), 55, 44.6, 3.6, { align: 'right' }), O(`${hh}:${mm}`, 64, 44.6, 3.6), O(d.angler, 40, 54.2, 4.6, { width: 40 }), O(d.boat, 103, 44.6, 4, { width: 32 }), O(d.place, 103, 54.2, 4, { width: 32 }), O(d.method, 31, 64.2, 4), O(d.line, 103, 64.2, 3.8, { width: 32 })]
  d.rows.slice(0, 11).forEach((r, i) => { const y = t0 + row * (i + 1) - 1.5; lines.push(O(r.name, 19.6, y, 3.8, { width: 27 }), O(String(r.n), 53.6, y, 3.6, { align: 'right' }), O(kilo(r.kg), 66, y, 3.6, { align: 'center' }), O(String(Math.round(r.price)), 81, y, 3.5, { align: 'center', width: 13 }), ...put(r.sum, y)); if (!i && d.note) lines.push(O(d.note, 126, y, 3.2, { width: 10 })) })
  if (d.rows.length < 9) lines.push(sketch([[[0, 0], [0.5, 0.5], [1, 1]]], { x: 24, y: t0 + row * (d.rows.length + 0.6), size: Math.min(46, row * (10 - d.rows.length)), pen: 0.3, press: 0.6, seed })) // 以下余白，斜着一道
  ;(d.checks ?? [0, 3]).forEach((i) => lines.push(sketch([[[0, 0.5], [0.32, 0.95], [1.1, -0.25]]], { x: [17, 38.4, 59.8, 17, 38.4, 59.8][i] + 0.2, y: (i < 3 ? 189.4 : 194.8) - 0.6, size: 2.9, seed: seed + i })))
  lines.push(O(d.weigher, 100, 190, 5, { width: 20 }), O(kilo(weight(d)), 106, tY + 10, 8.4, { align: 'center', width: 32, big: 1.3 }), ...put(d.total, tY + 23.6, 8.2, { big: 1.35, width: 4.1 }))
  const base = (g) => {
    stock(g, w, h, { tone: PLY.jp[ply], seed })
    print(g, seed, () => {
      const t = (s, x, y, z, k) => T(g, s, x, y, z, 'goth', k), b = (s, x, y, z, k) => T(g, s, x, y, z, 'maru', { w: 700, ...k })
      R(g, X, 14.4, 21, 6.4, 0.3); t(ply ? '店控' : 'お客様控', X + 10.5, 18.9, 3.1, { a: 'center', sp: ply ? 1.6 : 0.4 }); b('鮮魚買取明細書', w / 2 - 1, 21, 8.2, { a: 'center', sp: 1.5 }); t('明細No.', 113, 15.4, 2.6); number(g, d.no, 123.4, 15.6, 3.9, seed, { len: 5, sp: 0.6, w: 700 }); L(g, 112.6, 17, X1, 17, 0.2)
      t(d.shop, X1, 25.6, 2.8, { a: 'right' }); b('水揚記入欄', X, 33, 3.4, { sp: 0.3 }); t('※目方は水切り後、台秤で量ります。', X + 24, 33, 2.05)
      R(g, X, 36.4, W, 32.4, 0.95, 3.4); L(g, X, 48, X1, 48, 0.25); L(g, X, 58, X1, 58, 0.25); L(g, 84.5, 36.4, 84.5, 68.8, 0.25)
      t('買取日', X + 3, 44.4, 3, { w: 500 }); t('月', 46.2, 44.4, 2.6); t('日', 56.2, 44.4, 2.6); t('釣り人　ご署名', X + 3, 54, 2.9, { w: 500 }); t('様', 79.4, 54.2, 3.4, { w: 500 }); t('漁　法', X + 3, 64, 3, { w: 500 }); t('船　名', 87.4, 44.4, 3, { w: 500 }); t('漁　場', 87.4, 54, 3, { w: 500 }); t('仕掛・糸', 87.4, 64, 2.8, { w: 500 })
      R(g, X, 75.4, W, tY + 27 - 75.4, 0.95, 3.4); L(g, X, t0, X1, t0, 0.3); c.slice(1, 6).forEach((x) => L(g, x, 75.4, x, tY, 0.25)); L(g, c[6], 75.4, c[6], tY + 27, 0.25)
      const m2 = (s, a, e, z = 2.8, y = 82) => t(s, (a + e) / 2, y, z, { a: 'center', w: 500 }); m2('No', c[0], c[1], 2.6); m2('魚　種', c[1], c[2]); m2('尾数', c[2], c[3], 2.6); m2('重量', c[3], c[4], 2.8, 80.4); m2('kg', c[3], c[4], 2.3, 84); m2('単価', c[4], c[5], 2.8, 80.4); m2('円／kg', c[4], c[5], 2.2, 84); m2('買取金額', c[5], c[6]); m2('備考', c[6], c[7])
      for (let i = 0; i < 11; i++) { const y = t0 + row * (i + 1); L(g, X, y, X1, y, i === 10 ? 0.3 : 0.14); t(String(i + 1), (c[0] + c[1]) / 2, y - 1.8, 2.8, { a: 'center' }); t('尾', c[3] - 0.7, y - 1.7, 2.1, { a: 'right' }) }
      for (let i = 1; i < 8; i++) for (const [a, e] of [[t0, tY], [tY + 12.4, tY + 27]]) L(g, c[6] - digit * i, a, c[6] - digit * i, e, i % 3 ? 0.13 : 0.25, i % 3 ? [0.9, 0.7] : null)
      L(g, c[5], tY, c[5], tY + 27, 0.25); L(g, X, tY + 12.4, X1, tY + 12.4, 0.3); b('重量　合計', c[5] - 4, tY + 6.6, 3.9, { a: 'right', sp: 0.5 }); t('（目方・水切り後）', c[5] - 4, tY + 10.2, 2.1, { a: 'right' }); b('kg', 126.4, tY + 9.6, 4); b('買取金額　合計', c[5] - 4, tY + 19.8, 4.6, { a: 'right', sp: 0.5 }); t('（消費税込み）', c[5] - 4, tY + 24, 2.2, { a: 'right' }); b('円', 126.6, tY + 23, 4.2)
      R(g, X, 181.6, 75, 18, 0.8, 3); t('◉鮮度確認', X + 3, 186.4, 2.7, { w: 700 }); [['活〆', 17, 189.4], ['血抜き', 38.4, 189.4], ['神経抜き', 59.8, 189.4], ['氷蔵', 17, 194.8], ['水氷', 38.4, 194.8], ['その他', 59.8, 194.8]].forEach(([s, x, y]) => { R(g, x, y, 2.4, 2.4, 0.22); t(s, x + 3.4, y + 2.2, 2.6) })
      t('担当者', 88.6, 189.6, 2.9, { w: 500 }); L(g, 88.6, 192, 124, 192, 0.2); g.save(); g.globalAlpha *= 0.5; g.lineWidth = 0.2; g.beginPath(); g.arc(129.6, 189.4, 4.6, 0, 7); g.stroke(); T(g, '印', 129.6, 190.6, 3, 'goth', { a: 'center' }); g.restore()
    }, '#1f2022')
  }
  const r = rng(seed + 8), seals = [[128.2 + r.n(), 188.4 + r.n(), r.r(-0.2, 0.16)]]; if (d.big) seals.push([w - 0.3, 116 + r.n(), r.r(-0.12, 0.2)]) // 大鱼再盖一枚，骑在两张纸的边上
  return { kind: 'jp', w, h, seed, base, lines, seals, shape: outline(w, h, { edge: 'top', torn: false, seed }), color: '#20262e', stamp: (g, t = 1, n = seals.length) => seals.slice(0, n).forEach(([x, y, a], i) => press(g, w, h, 12, (q) => { q.translate(x, y); q.rotate(a); const k = 1 + (1 - t) * 0.08; q.scale(k, k); seal(q, d.weigher) }, { alpha: 0.92 * Math.min(1, t * 1.4), lack: 0.42, seed: seed + i * 5 })), wear: { water: 1 } }
}
/** 署名章：朱红圆章，竖排两个字 */
export function seal(q, name, s = 7.4) {
  q.fillStyle = q.strokeStyle = SEAL; q.lineWidth = 0.72; q.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, l = s * (1 + 0.012 * Math.sin(a * 3 + 1) + 0.008 * Math.sin(a * 7)); q[i ? 'lineTo' : 'moveTo'](Math.cos(a) * l * 0.97, Math.sin(a) * l) } q.closePath(); q.stroke()
  const c = [...name]; c.forEach((ch, i) => { q.save(); q.translate(0, (i - (c.length - 1) / 2) * s * 0.9); q.scale(1.06, 0.94); q.font = `400 40px ${FONTS.seal}`; q.textAlign = 'center'; q.textBaseline = 'middle'; const k = (s * 0.98) / 40; q.scale(k, k); q.fillText(ch, 0, 1); q.lineWidth = 1.5; q.strokeText(ch, 0, 1); q.restore() })
}

// ── 其他地方：收据本，105×148，白黄绿三联；一张表管所有文字 ──
export const LANG = {
  pt: { title: 'TALÃO DE PESAGEM', no: 'N.º', date: 'Data', name: 'Pescador', boat: 'Barco', gear: 'Arte', place: 'Local', qty: 'QUANT.', what: 'ESPÉCIE', kg: 'PESO (kg)', price: '€ / kg', sum: 'VALOR', weight: 'PESO', total: 'TOTAL', cur: '€', by: 'Pesado por', ply: ['1.ª via – Cliente', '2.ª via – Livro', '3.ª via – Lota'], head: 'slab', comma: true, eu: true },
  en: { title: 'WEIGH NOTE', no: 'No.', date: 'Date', name: 'Name', boat: 'Boat', gear: 'Gear', place: 'Ground', qty: 'QTY', what: 'DESCRIPTION', kg: 'WT (kg)', price: '£ / kg', sum: 'AMOUNT', weight: 'WEIGHT', total: 'TOTAL', cur: '£', by: 'Weighed by', ply: ['Top copy – Customer', '2nd copy – Book', '3rd copy – Office'], head: 'bevan' },
  el: { title: 'ΔΕΛΤΙΟ ΖΥΓΙΣΗΣ', no: 'Αρ.', date: 'Ημερομηνία', name: 'Όνομα', boat: 'Σκάφος', gear: 'Εργαλείο', place: 'Τόπος', qty: 'ΤΕΜ.', what: 'ΕΙΔΟΣ', kg: 'ΒΑΡΟΣ (kg)', price: '€ / kg', sum: 'ΑΞΙΑ', weight: 'ΒΑΡΟΣ', total: 'ΣΥΝΟΛΟ', cur: '€', by: 'Ο ζυγιστής', ply: ['Πρωτότυπο – Πελάτης', 'Αντίγραφο – Στέλεχος', 'Αντίγραφο – Λογιστήριο'], head: 'wide', comma: true, eu: true },
  it: { title: 'BOLLETTA DI PESATURA', no: 'N.', date: 'Data', name: 'Pescatore', boat: 'Barca', gear: 'Attrezzo', place: 'Zona', qty: 'Q.TÀ', what: 'SPECIE', kg: 'PESO (kg)', price: '€ / kg', sum: 'IMPORTO', weight: 'PESO', total: 'TOTALE', cur: '€', by: 'Il pesatore', ply: ['Originale – Cliente', 'Copia – Blocchetto', 'Copia – Ufficio'], head: 'slab', comma: true, eu: true },
}
export function pad(d, { ply = 0, seed = d.no, lang = 'pt' } = {}) {
  const l = LANG[lang], w = 105, h = 148, X = 7, X1 = 98, W = 91, [m, dd] = date(d.day), hand = { slant: 0.24, rise: 0.02, wob: 0.022, join: 0.3, round: 0.45, w: 0.42, press: 0.85, wide: 0.95, gap: 0, eu: !!l.eu, ...d.hand }, O = (s, x, y, size, k = {}) => write(s, { x, y, size, hand, seed: seed * 23 + Math.round(x * 3 + y), ...k }), n = (s) => comma(s, l.comma), t0 = 73, row = 5.85, N = 7, tY = t0 + row * N, c = [X, 16, 49, 63, 77, X1]
  const lines = [O(String(dd), 30, 43, 4.4, { align: 'center' }), O(String(m), 42, 43, 4.4, { align: 'center' }), O(d.angler, 24, 49.8, 4.6, { width: 72 }), O(d.boat, 22, 56.4, 4.3, { width: 36 }), O(d.place, 71, 56.4, 4.2, { width: 26 }), O(d.method, 24, 63, 4.2, { width: 72 })]
  d.rows.slice(0, 5).forEach((r, i) => { const y = t0 + row * (i + 1) - 1.6, mid = (k, s, z = 4.1) => O(s, (c[k] + c[k + 1]) / 2, y, z, { align: 'center', width: c[k + 1] - c[k] - 1.2 }); lines.push(mid(0, String(r.n)), O(r.name, 17.6, y, 4.4, { width: 30 }), mid(2, n(kilo(r.kg))), mid(3, n(cash(r.price)), 3.8), mid(4, n(cash(r.sum)))) })
  const k = Math.min(5, d.rows.length); if (d.note) lines.push(O(d.note, 17.6, t0 + row * (k + 1) - 1.6, 3.9, { width: 78 })); if (k < 5) lines.push(sketch([[[0, 0], [0.5, 0.52], [1, 1]]], { x: 21, y: t0 + row * (k + (d.note ? 1.5 : 0.6)), size: row * (N - k - (d.note ? 2 : 1)), pen: 0.36, press: 0.6, seed }))
  lines.push(O(n(kilo(weight(d))), 27, tY + 15.6, 7.6, { align: 'center', width: 20, big: 1.3 }), O(d.weigher, 33, 141, 5, { width: 50, turn: -0.03 }), O(n(cash(d.total)), 69, tY + 17, 10.4, { align: 'center', width: 39, big: 1.75 }))
  const base = (g) => {
    stock(g, w, h, { tone: PLY.eu[ply], seed })
    print(g, seed, () => {
      R(g, X, 7, W, 24, 0.7, 1.4); R(g, X + 0.9, 7.9, W - 1.8, 22.2, 0.2, 1); T(g, d.shop[0], w / 2, 13, 3.1, 'sans', { a: 'center', sp: 1.1, w: 700 }); T(g, d.shop[1], w / 2, 23.4, 10, l.head, { a: 'center', w: 900, max: 82 }); T(g, d.shop[2], w / 2, 28, 2.4, 'sans', { a: 'center', w: 500, max: 82 })
      T(g, l.title, X, 37.6, 3.9, 'sans', { w: 800, max: 58 }); R(g, 72, 33, 26, 8.6, 0.35, 1.2); T(g, l.no, 74, 38.6, 3, 'sans', { w: 600 })
      const f = (s, x, y, b, a) => { const k = T(g, s + ':', x, y, 2.7, 'sans', { w: 500, max: 16 }); L(g, a ?? x + k + 1, y + 0.9, b, y + 0.9, 0.18, [0.35, 0.45]) }; f(l.date, X, 43, 56, 23); T(g, '/', 36, 43, 4); T(g, '/', 48, 43, 4); f(l.name, X, 49.8, X1); f(l.boat, X, 56.4, 58); f(l.place, 60, 56.4, X1); f(l.gear, X, 63, X1)
      const Y = 66.4; g.save(); g.globalAlpha = 0.16; g.fillRect(X, Y, W, t0 - Y); g.fillRect(X, tY, W, 5); g.restore(); R(g, X, Y, W, tY - Y + 20, 0.5); L(g, X, t0, X1, t0, 0.35); L(g, X, tY, X1, tY, 0.5); c.slice(1, 5).forEach((x) => L(g, x, Y, x, tY, 0.25)); L(g, c[2], tY, c[2], tY + 20, 0.5); L(g, X, tY + 5, X1, tY + 5, 0.2); for (let i = 1; i < N; i++) L(g, X, t0 + row * i, X1, t0 + row * i, 0.14)
      const q = (s, i, z = 2.3) => T(g, s, (c[i] + c[i + 1]) / 2, t0 - 2.2, z, 'sans', { a: 'center', w: 700, max: c[i + 1] - c[i] - 1.2 }); q(l.qty, 0, 2.1); q(l.what, 1, 2.6); q(l.kg, 2); q(l.price, 3); q(l.sum, 4, 2.5); T(g, l.weight, (X + c[2]) / 2, tY + 3.7, 2.8, 'sans', { w: 800, a: 'center' }); T(g, l.total, (c[2] + X1) / 2, tY + 3.7, 2.8, 'sans', { w: 800, a: 'center' }); T(g, 'kg', 41, tY + 15.6, 3.6, 'sans', { w: 700 }); T(g, l.cur, 90.8, tY + 16.4, 5.4, 'sans', { w: 700 })
      f(l.by, X, 141, 82, 31); T(g, l.ply[ply], X1, 145.4, 2, 'sans', { a: 'right' }); for (const x of [30, 75]) { g.fillStyle = '#777a7c'; g.fillRect(x, 2.6, 9, 0.35) }
    }, '#2c3035'); number(g, d.no % 1000, 84, 39.2, 5, seed, { len: 3, sp: 0.62, w: 600 })
  }
  return { kind: 'pad', w, h, seed, base, lines, shape: outline(w, h, { edge: 'top', seed }), color: ply ? '#3a4a8e' : BLUE, ink: ply ? 'carbon' : 'ball', wear: { water: ply ? 0 : 1, scale: ply ? 0 : 1, at: [90, 116] } }
}
/** 整张画完（t：写到哪里，0…1；合计的钱是最后一笔） */
export function paint(g, f, { t = 1, stamp = 1, worn = true, clip = true } = {}) {
  g.save(); if (clip) g.clip(f.shape); f.base(g); const all = f.lines.reduce((a, l) => a + l.len, 0); let at = all * t, tip = null
  const m = g.getTransform(), k = Math.min(24, Math.hypot(m.a, m.b)), c = document.createElement('canvas'), q = c.getContext('2d'); c.width = Math.ceil(f.w * k); c.height = Math.ceil(f.h * k); q.scale(k, k) // 字先写在透明纸上，再叠上去：笔画相交不会发黑
  for (const l of f.lines) { if (at <= 0) break; tip = ink(q, l, Math.min(1, at / l.len), f.color, f.ink ?? 'ball', f.seed) ?? tip; at -= l.len }
  g.globalCompositeOperation = 'multiply'; g.drawImage(c, 0, 0, f.w, f.h); g.globalCompositeOperation = 'source-over'; if (stamp > 0) f.stamp?.(g, stamp); if (worn) wear(g, f.w, f.h, { seed: f.seed, ...f.wear }); g.restore(); return tip
}
