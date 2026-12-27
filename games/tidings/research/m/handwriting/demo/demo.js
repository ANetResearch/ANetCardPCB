// The two pens of Tidings on one page. slip-*.js are files of the game; hand.js is the pen for letters, not in the game yet. This file only gives them a sheet, a clock and controls.
import * as Hand from './hand.js'
import { ink as inkLine, learn } from './slip-pen.js'
import { china, carbon, america, japan, pad, PLY } from './slip-forms.js'
import { wear, stock } from './slip-paper.js'
import { jin, pound, kilo } from './slip-units.js'
const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), zh = document.documentElement.lang.startsWith('zh'), still = matchMedia('(prefers-reduced-motion:reduce)').matches
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k, t = (en, cn) => (zh ? cn : en)
const SAMPLE = { la: 'Wind from the east, water clear.', han: '东风，水很清。退潮以前回来。' }
const HAND = { letter: ['Letter', '信'], diary: ['Diary', '日记'], book: ['Account book', '账本'], map: ['Map', '地图'], note: ['Hurried note', '便条'], child: ['Child', '孩子'], sign: ['Shop sign', '招牌'] }
const EN = { letter: 'letter', diary: 'diary', book: 'book', map: 'map', note: 'book', child: 'diary', sign: 'sign' }
for (const h in HAND) { Hand.HANDS[h].zh = 'zh-' + h; Hand.HANDS[h].en = 'en-' + EN[h] } // the data files are named after their use
const SHEET = { letter: ['#f4efe3'], diary: ['#f5f1e6', 'rgba(90,120,150,.28)'], book: ['#f6f4ea', 'rgba(150,60,60,.26)'], map: ['#efe6d0'], note: ['#f3efdd'], child: ['#f8f6ee', 'rgba(70,140,170,.3)'], sign: ['#e9e4d6'] }

// The slips: sample catch and sample prices.
const LAND = {
  cn: { n: ['China', '中国'], form: china, copies: PLY.cn, over: 50, note: ['Hanging dial scale. Three copies: white, pink, yellow. Weight in jin of 500 g. The amount is written first in capital numerals, then as a figure.', '挂着的盘秤。白、粉、黄三联。重量按市斤。金额先写大写，再写数字。'], d: { no: 27, day: 3, hour: 6.2, boat: '桨板', shop: '渔排鱼行', weigher: '小红', note: '新鲜' }, fish: ['斜带石斑鱼', 3, 200], round: true },
  us: { n: ['United States', '美国'], form: america, copies: PLY.us, over: 27.2, note: ['Hook scale, pounds and ounces. Two copies. Past the end of the scale: a heavier hook, and a witness signs.', '手提秤，磅与盎司。两份。超过量程换大钩再称，另由见证人签字。'], d: { no: 418, day: 52, hour: 19.75, angler: 'Cole Song', boat: 'Paddleboard', place: 'Town landing', method: 'Casting', shop: 'TOWN LANDING · FISH DOCK', weigher: 'Hale', witness: 'Reed', note: 'One lively, two on ice' }, fish: ['Cobia', 3, 13.23] },
  jp: { n: ['Japan', '日本'], form: japan, copies: PLY.jp, over: 50, note: ['Platform scale. Eleven rows; the amount stands one digit to a box. A name seal closes the slip.', '台秤。十一行，金额一位一格。最后盖签名章。'], d: { no: 186, day: 75, hour: 5.6, angler: 'コール・ソング', boat: '板舟', place: '灯台沖', method: '一本釣', line: '8 号', shop: '浜の鮮魚店', weigher: '潮田', note: '初' }, fish: ['ヒラマサ', 2, 2500], round: true },
  pt: { n: ['Azores', '亚速尔'], form: (d, o) => pad(d, { ...o, lang: 'pt' }), copies: PLY.eu, over: 25, note: ['Spring scale and receipt book. Three copies. Decimal comma, a 1 with an upstroke, a crossed 7.', '弹簧秤，收据本。三联。小数点写成逗号，1 带起笔，7 带一横。'], d: { no: 264, day: 33, hour: 7, angler: 'Cole Song', boat: 'Prancha', place: 'Baía', method: 'Linha de mão', shop: ['PEIXARIA', 'DO CAIS', 'peixe fresco · gelo · isco'], weigher: 'Zé', note: 'bem fresco' }, fish: ['Írio', 2, 9.5] },
  uk: { n: ['Britain', '英国'], form: (d, o) => pad(d, { ...o, lang: 'en' }), copies: PLY.eu, over: 25, note: ['The same receipt book from the same table of words. Decimal point, plain 1 and 7.', '同一种收据本，文字出自同一张表。小数点，1 与 7 不加笔画。'], d: { no: 73, day: 140, hour: 7, angler: 'Cole Song', boat: 'Wayfarer', place: 'Bar buoy', method: 'Rod & line', shop: ['FISH MERCHANT', 'THE STAGE', 'wet fish · ice · bait'], weigher: 'H.', note: '' }, fish: ['Bass', 2, 16] },
  gr: { n: ['Greece', '希腊'], form: (d, o) => pad(d, { ...o, lang: 'el' }), copies: PLY.eu, over: 25, note: ['The same receipt book in Greek: the letters are our own strokes, like the Latin ones.', '同一种收据本，希腊文。希腊字母与拉丁字母一样，笔画是自己画的。'], d: { no: 512, day: 46, hour: 7, angler: 'Κόουλ Σονγκ', boat: 'Σανίδα', place: 'Κόλπος', method: 'Πετονιά', shop: ['ΙΧΘΥΟΠΩΛΕΙΟ', 'ΤΟ ΛΙΜΑΝΙ', 'φρέσκα ψάρια · πάγος · δολώματα'], weigher: 'Νίκος', note: '' }, fish: ['Μαγιάτικο', 1, 12] },
}
const st = { mode: Q.get('mode') === 'slip' ? 'slip' : 'letter', hand: HAND[Q.get('hand')] ? Q.get('hand') : 'letter', text: Q.get('text') ?? (zh ? SAMPLE.han : SAMPLE.la), seed: +(Q.get('seed') ?? 7), more: {}, land: LAND[Q.get('land')] ? Q.get('land') : 'cn', kg: +(Q.get('kg') ?? 12.4), violet: Q.has('carbon'), slow: +(Q.get('slow') ?? 6), L: new Set((Q.get('layers') ?? 'ink').split(',')) }
let peek = null, cur = null, before = null, at = 0, run = true, box = [0, 0], dpr = 1, dirty = true, hover = -1, view = null, job = 0
const C = () => { const v = getComputedStyle(document.documentElement), g = (n) => v.getPropertyValue(n).trim(); return { ink: g('--ink'), soft: g('--ink-2'), rule: g('--rule-strong'), mark: g('--mark'), markInk: g('--mark-ink'), paper: g('--paper') } }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c }

// ── a line of text by the letter engine ──
async function letter() {
  const h = Hand.HANDS[st.hand], need = []; if (/[\u2e80-\uffef]/.test(st.text)) need.push(h.zh); need.push(h.en); await Hand.open(...need)
  const [W, H] = box, small = W < 620, mx = small ? 14 : 30, my = small ? 12 : 16, w0 = Math.min(W - 2 * mx, 980), h0 = H - 2 * my - 14, pad = Math.max(16, w0 * 0.05), line = st.hand === 'letter' ? 1.7 : 1.5; let size = small ? 96 : 150, w
  do { size *= 0.95; w = Hand.write(st.text || ' ', { hand: st.hand, size, width: w0 - 2 * pad, line, seed: st.seed, more: st.more }) } while (size > 12 && (w.h > h0 - pad * 1.1 || w.s.some((k) => k.p.some((o) => o[0] > w0 - 1.6 * pad))))
  const y0 = Math.max(pad * 0.4, (h0 - w.h) / 2), miss = [...new Set(st.text)].filter((c) => c.trim() && !Hand.has(st.hand, c)), [tone, rule] = SHEET[st.hand], back = canvas(w0 * dpr, h0 * dpr), b = back.getContext('2d')
  b.scale(dpr * 3, dpr * 3); stock(b, w0 / 3, h0 / 3, { tone, seed: 5 }); b.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (rule) { b.strokeStyle = rule; b.lineWidth = 1; const lead = w.size * line; for (let y = y0 + lead * 0.5 + w.size * 0.47; y < h0; y += lead) { b.beginPath(); b.moveTo(0, y); b.lineTo(w0, y); b.stroke() } for (let y = y0 + lead * 0.5 + w.size * 0.47 - lead; y > 4; y -= lead) { b.beginPath(); b.moveTo(0, y); b.lineTo(w0, y); b.stroke() } }
  let l = null, seen = -1
  return { kind: 'letter', D: Math.max(0.2, w.T), rate: 1, w: w0, h: h0, miss, unit: size, R: Math.max(...w.s.flatMap((k) => k.p.map((o) => o[2])), 0.01), s: w.s.map((k) => ({ t0: k.t0, t1: k.t1, p: k.p.map((o) => [o[0] + pad, o[1] + y0, o[2]]) })), fit: () => ({ s: 1, x: (W - w0) / 2, y: my }), sheet: (g) => { g.shadowColor = 'rgba(0,20,30,.28)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.fillStyle = tone; g.fillRect(0, 0, w0, h0); g.shadowColor = 'transparent'; g.drawImage(back, 0, 0, w0, h0) }, ink(g, x) { if (!l || x < seen) l = Hand.live(w, { scale: dpr }); seen = x; g.save(); g.translate(pad, y0); l.draw(g, x >= this.D ? Infinity : x); g.restore() } }
}

// ── a slip by the slip pen ──
let glyphs = null
async function slip() {
  const L = LAND[st.land], get = async (f) => (await (await fetch('pen/' + f)).json()).glyphs; glyphs ??= (async () => [await get('han.json'), await get('kana.json')])(); const [han, kana] = await glyphs; learn(han); if (st.land === 'jp') learn(kana)
  await Promise.all(['400 40px SlipSong', '700 40px SlipSong', '700 40px SlipMaru', '400 40px SlipGoth', '40px SlipSeal', '400 40px SlipSans', '600 40px SlipFrank', '40px SlipSlab', '40px SlipBevan', '700 40px SlipWide'].map((f) => document.fonts.load(f, 'A0Δ过鮮潮').catch(() => {})))
  const [name, n, price] = L.fish, kg = st.kg, big = kg >= L.over, count = big ? 1 : n, v = kg * price, sum = L.round ? Math.round(v) : Math.round(v * 100) / 100, d = { ...L.d, rows: [{ name, n: count, kg, price, sum }], total: sum, big }
  if (big) d.note = { cn: '特大', us: 'Over scale - heavy hook' }[st.land] ?? d.note
  const purple = big && st.land === 'cn' && st.violet, f = purple ? carbon(d) : L.form(d), T0 = big && st.land === 'cn' ? 1.9 : 1, all = f.lines.reduce((a, l) => a + l.len, 0), last = (all - f.lines.at(-1).len) / all, clock = (q) => T0 * (q <= last ? (0.7 * q) / last : 0.78 + (0.22 * (q - last)) / (1 - last)), back = (x) => { const u = x / T0; return u < 0.7 ? (u / 0.7) * last : u < 0.78 ? last : Math.min(1, last + ((u - 0.78) / 0.22) * (1 - last)) }
  const s = []; let gone = 0, field = 0; for (const l of f.lines) { const k = Math.max(0.12, l.pen * 0.5); let g0 = gone; for (const q of l.s) { g0 += q.air; const a = clock(g0 / all); g0 += q.len; s.push({ t0: a, t1: Math.max(a + 1e-4, clock(g0 / all)), field, p: q.p.map((o) => [o[0], o[1], k * (0.5 + 0.62 * o[2])]) }) } gone += l.len; field++ }
  const seal = f.stamp ? 0.18 : 0, D = T0 + seal, [W, H] = box, top = W < 620 ? 10 : 14, wide = W > 760 && !Q.has('bare'), room = wide ? W * 0.64 : W, fit = Math.min((room - 24) / f.w, (H - 2 * top - 22) / f.h), near = Math.max(fit, Math.min((room - 20) / f.w > 3.4 ? 4.3 : 3.5, 4.3)), K = Math.min(14, near * dpr), base = canvas(f.w * K, f.h * K), b = base.getContext('2d'), done = canvas(base.width, base.height), q = done.getContext('2d'), now = canvas(base.width, base.height), v2 = now.getContext('2d') // the field under the pen has its own sheet: strokes that cross do not turn black
  b.scale(K, K); q.scale(K, K); v2.scale(K, K); b.save(); b.clip(f.shape); f.base(b); wear(b, f.w, f.h, { seed: f.seed, ...f.wear }); b.restore(); let i = 0, seen = -1
  const starts = []; f.lines.reduce((a, l) => (starts.push(a), a + l.len), 0); const pen = (g, l, x) => inkLine(g, l, x, f.color, f.ink ?? 'ball', f.seed)
  return { kind: 'slip', D, rate: 1 / st.slow, w: f.w, h: f.h, big, purple, s, fields: f.lines.length, unit: 5, R: Math.max(...s.flatMap((k) => k.p.map((o) => o[2]))), real: T0, miss: [], fit: () => ({ s: fit, x: (room - f.w * fit) / 2, y: (H - 18 - f.h * fit) / 2 }),
    close: fit < 2.6 && !Q.has('whole') ? (o) => { const x = room / 2 - o[0] * near, y = H / 2 - o[1] * near, w = f.w * near, h = f.h * near; return { s: near, x: w < room ? (room - w) / 2 : clamp(x, room - w - 10, 10), y: h < H ? (H - h) / 2 : clamp(y, H - h - 10, 10) } } : null,
    sheet(g) { g.save(); g.shadowColor = 'rgba(0,20,30,.34)'; g.shadowBlur = 12; g.shadowOffsetY = 4; const c = L.copies; for (let k = c.length - 1; k > 0; k--) { g.save(); g.translate(f.w / 2, f.h / 2); g.rotate(0.008 * k * (k % 2 ? 1 : 1.6)); g.translate(-f.w / 2 + k * 0.9, -f.h / 2 + k * 1.1); g.fillStyle = purple && k === 1 ? '#4a2a86' : c[k]; g.fill(f.shape); g.restore() } g.fillStyle = c[0]; g.fill(f.shape); g.restore(); g.drawImage(base, 0, 0, f.w, f.h) },
    ink(g, x) { const X = back(x) * all; if (X < seen) { q.clearRect(0, 0, f.w, f.h); i = 0 } seen = X; while (i < f.lines.length && X >= starts[i] + f.lines[i].len - 1e-6) pen(q, f.lines[i++], 1); g.save(); g.clip(f.shape); g.globalCompositeOperation = 'multiply'; g.drawImage(done, 0, 0, f.w, f.h); if (i < f.lines.length && X > starts[i]) { v2.clearRect(0, 0, f.w, f.h); pen(v2, f.lines[i], (X - starts[i]) / f.lines[i].len); g.drawImage(now, 0, 0, f.w, f.h) } g.globalCompositeOperation = 'source-over'; if (seal && x > T0) f.stamp(g, clamp((x - T0) / seal)); g.restore() } }
}

// ── clock, sheet, overlays ──
/** A finished tall slip is small on a wide page: the pointer brings the part under it closer. */
const peekAt = () => { const f = cur.fit(); return [clamp((peek[0] - f.x) / f.s, 0, cur.w), clamp((peek[1] - f.y) / f.s, 0, cur.h)] }
let owed = false // a build that is overtaken (the page changed its size meanwhile) leaves its replay to the next one
async function build(replay = true) {
  owed ||= replay; const id = ++job, k = await (st.mode === 'letter' ? letter() : slip()); if (id !== job) return
  replay = owed; owed = false
  if (replay && cur?.kind === k.kind && cur.w === k.w && k.kind === 'letter') before = cur.s; else if (k.kind !== cur?.kind || cur?.w !== k.w) before = null
  cur = k; hover = -1; if (Q.has('t')) { at = k.D * +Q.get('t'); run = false } else if (replay) { at = still ? k.D : 0; run = !still } else at = Math.min(at, k.D); view = null; dirty = true; say()
}
const tipAt = (x) => { const s = cur.s, i = s.findIndex((k) => k.t1 > x); if (i < 0) return s.length ? [...s.at(-1).p.at(-1), 1, s.length - 1] : [0, 0, 0, 1, 0]; const k = s[i]; if (k.t0 <= x) { const f = (x - k.t0) / (k.t1 - k.t0), e = cur.kind === 'letter' ? f * f * (3 - 2 * f) * 0.4 + f * 0.6 : f; return [...k.p[Math.min(k.p.length - 1, Math.round(e * (k.p.length - 1)))], 1, i] } const a = s[i - 1]?.p.at(-1) ?? k.p[0], b = k.p[0], u = i ? clamp((x - s[i - 1].t1) / (k.t0 - s[i - 1].t1 || 1)) : 1; return [mix(a[0], b[0], u), mix(a[1], b[1], u), b[2], 0, i] }
function draw(dt) {
  const [W, H] = box, g = $('paper').getContext('2d'), o = $('over').getContext('2d'), c = C(), tip = tipAt(at), end = at >= cur.D - 1e-6, goal = cur.close && (!end || peek) ? cur.close(end ? peekAt() : tip) : cur.fit()
  if (!view || Q.has('t')) view = { ...goal }; else { const k = 1 - Math.exp(-(end ? 3.4 : 5) * dt); for (const n of ['s', 'x', 'y']) view[n] += (goal[n] - view[n]) * k; if (Math.abs(goal.s - view.s) + Math.abs(goal.x - view.x) + Math.abs(goal.y - view.y) > 0.3) dirty = true; else view = { ...goal } }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.translate(view.x, view.y); g.scale(view.s, view.s); cur.sheet(g); if (st.L.has('ink')) cur.ink(g, at)
  o.setTransform(dpr, 0, 0, dpr, 0, 0); o.clearRect(0, 0, W, H); o.lineJoin = o.lineCap = 'round'; const X = (p) => [p[0] * view.s + view.x, p[1] * view.s + view.y], path = (p, n = p.length) => { o.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = X(p[i]); i ? o.lineTo(x, y) : o.moveTo(x, y) } o.stroke() }, bare = !st.L.has('ink')
  if (st.L.has('last') && before) { o.strokeStyle = '#0a7f9c'; o.globalAlpha = 0.6; o.lineWidth = 1; for (const k of before) path(k.p); o.globalAlpha = 1 }
  cur.s.forEach((k, i) => {
    if (k.t0 > at) return; const n = k.t1 <= at ? k.p.length : Math.max(1, Math.round(((at - k.t0) / (k.t1 - k.t0)) * k.p.length))
    if (st.L.has('wide')) { o.strokeStyle = bare ? '#062c40' : '#ff6b12'; o.globalAlpha = 0.75; o.lineWidth = 0.7; const step = Math.max(1, Math.round((cur.kind === 'letter' ? 3 : 2) * (k.p.length > 20 ? 1.5 : 1))); for (let j = 0; j < n; j += step) { const [x, y] = X(k.p[j]); o.beginPath(); o.arc(x, y, Math.max(0.6, k.p[j][2] * view.s), 0, 7); o.stroke() } o.globalAlpha = 1 }
    if (st.L.has('line')) { o.strokeStyle = bare ? '#062c40' : '#ff6b12'; o.lineWidth = 1.1; path(k.p, n) }
  })
  if (st.L.has('order')) { o.font = '500 10px "Geist Mono",monospace'; o.textAlign = 'center'; o.textBaseline = 'middle'; let f = -1; cur.s.forEach((k, i) => { if (k.t0 > at || (k.field !== undefined && k.field === f)) return; f = k.field; const last = k.field === cur.fields - 1, [x, y] = X(k.p[0]), s = String((k.field ?? i) + 1), w = s.length * 6 + 5, dx = k.field === undefined ? -5 : -9, dy = k.field === undefined ? -6 : -10; o.fillStyle = k.field === undefined ? 'rgba(248,244,234,.82)' : last ? '#ff6b12' : '#062c40'; o.fillRect(x + dx - w / 2, y + dy - 6, w, 12); o.fillStyle = k.field === undefined ? '#b04300' : '#fff'; o.fillText(s, x + dx, y + dy + 0.5) }) }
  if (hover >= 0 && cur.s[hover]) { o.strokeStyle = '#ff6b12'; o.lineWidth = 2; path(cur.s[hover].p) }
  if (!end) { const [x, y] = X(tip); o.lineWidth = 1.5; o.strokeStyle = o.fillStyle = '#ff6b12'; o.beginPath(); o.arc(x, y, tip[3] ? 3.4 : 5, 0, 7); tip[3] ? o.fill() : o.stroke() }
  if (cur.kind === 'slip' && W > 760 && !Q.has('bare')) facts(o, c)
  strip(c, tip)
}
function facts(o, c) {
  const L = LAND[st.land], [W, H] = box, x = W * 0.68, w = W - x - 18, kg = st.kg, lb = pound(kg), rows = [[kilo(kg) + ' kg', '']], units = { cn: [jin(kg).text, t('jin', '市斤')], us: [`${lb.lb}-${lb.oz}`, 'lb-oz'] }[st.land] ?? [kilo(kg).replace('.', st.land === 'pt' || st.land === 'gr' ? ',' : '.'), 'kg']
  o.textAlign = 'left'; o.textBaseline = 'alphabetic'; let y = Math.max(34, H * 0.2); o.fillStyle = c.soft; o.font = '11px "Geist Mono",monospace'; o.fillText(t('On the paper', '写在纸上'), x, y); o.fillStyle = c.ink; o.font = '400 34px Geist,sans-serif'; o.fillText(units[0], x, (y += 36)); const k = o.measureText(units[0]).width; o.fillStyle = c.soft; o.font = '12px "Geist Mono",monospace'; o.fillText(units[1], x + k + 7, y); y += 24
  o.strokeStyle = c.rule; o.lineWidth = 1; o.beginPath(); o.moveTo(x, y - 8); o.lineTo(x + w, y - 8); o.stroke(); o.font = `13px Geist,"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif`; o.fillStyle = c.ink; let row = ''; y += 12
  const all = L.note[zh ? 1 : 0] + (cur.big ? { cn: t(' Above 50 kg the slip is written twice, the second time through violet carbon paper.', '五十公斤以上再复写一张，用紫色复写纸。'), jp: t(' For a very large fish the seal is set twice.', '特别大的鱼盖两枚章。') }[st.land] ?? '' : ''); for (const p of zh ? [...all] : all.split(/(?<= )/)) { if (o.measureText(row + p).width > w && !/[，。、；]/.test(p)) { o.fillText(row, x, y); y += 20; row = '' } row += p } o.fillText(row, x, y)
}
function strip(c, tip) {
  const e = $('strip'), w = e.clientWidth, h = e.clientHeight, g = e.getContext('2d'); if (e.width !== Math.round(w * dpr) || e.height !== Math.round(h * dpr)) { e.width = Math.round(w * dpr); e.height = Math.round(h * dpr) } g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); const b = h - 7, top = 5, X = (x) => 1 + (x / cur.D) * (w - 2)
  g.strokeStyle = c.rule; g.lineWidth = 1; g.beginPath(); g.moveTo(0, b + 0.5); g.lineTo(w, b + 0.5); g.stroke()
  cur.s.forEach((k, i) => { const a = X(k.t0), z = Math.max(a + 0.8, X(k.t1)), last = k.field !== undefined && k.field === cur.fields - 1, n = k.p.length; g.beginPath(); g.moveTo(a, b); for (let j = 0; j < n; j++) g.lineTo(mix(a, z, n > 1 ? j / (n - 1) : 1), b - (k.p[j][2] / cur.R) * (b - top)); g.lineTo(z, b); g.closePath(); g.fillStyle = i === hover || last ? c.mark : k.t0 <= at ? c.ink : c.rule; g.globalAlpha = last && k.t0 > at ? 0.45 : 1; g.fill() }); g.globalAlpha = 1
  const x = X(at); g.strokeStyle = c.mark; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke()
  const T = cur.kind === 'letter' ? cur.D : cur.D; $('time').textContent = cur.kind === 'letter' ? `${at.toFixed(1)} / ${T.toFixed(1)} s\n` : `${at.toFixed(2)} / ${T.toFixed(2)} s`; $('strip').setAttribute('aria-valuenow', Math.round((at / cur.D) * 100)); $('play').textContent = run && at < cur.D ? '❚❚' : at >= cur.D ? '↻' : '▶'
}
function say() {
  const n = cur.s.length; let s = ''
  if (hover >= 0) { const k = cur.s[hover]; s = cur.kind === 'letter' ? t(`Stroke ${hover + 1} of ${n}, ${(k.t1 - k.t0).toFixed(2)} s. Click: write on from here.`, `第 ${hover + 1} 笔，共 ${n} 笔，用时 ${(k.t1 - k.t0).toFixed(2)} 秒。点一下从这里往下写。`) : t(`Field ${k.field + 1} of ${cur.fields}. Click: write on from here.`, `第 ${k.field + 1} 项，共 ${cur.fields} 项。点一下从这里往下写。`) }
  else if (cur.kind === 'letter') s = t(`${n} strokes, ${cur.D.toFixed(1)} s`, `${n} 笔，${cur.D.toFixed(1)} 秒`) + (cur.miss.length ? t(`. Not in this set: ${cur.miss.join(' ')}`, `。这一套里没有：${cur.miss.join('')}`) : '')
  else s = box[0] > 760 ? t(`${cur.fields} fields, ${n} strokes. ${st.land === 'cn' ? 'In the game' : 'Not in the game yet; planned'} ${cur.real.toFixed(1)} s, ${st.slow > 1 ? `here ${st.slow} times slower` : 'here the same'}.`, `${cur.fields} 项，${n} 笔。${st.land === 'cn' ? '游戏里写' : '还没进游戏，预定写'} ${cur.real.toFixed(1)} 秒，${st.slow > 1 ? `这里放慢 ${st.slow} 倍` : '这里一样快'}。`) : t(`${cur.fields} fields, ${n} strokes, ${st.slow}× slower`, `${cur.fields} 项，${n} 笔，放慢 ${st.slow} 倍`)
  $('hint').textContent = s
}

// ── controls ──
const btn = (el, label, on, act, role) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (role) { b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', on) } else b.setAttribute('aria-pressed', on); b.onclick = act; el.append(b); return b }
const slide = (label, lo, hi, v, fmt, set, big) => { const l = document.createElement('label'), a = document.createElement('span'), b = document.createElement('b'), i = document.createElement('input'); if (big) l.className = 'big'; a.textContent = label; i.type = 'range'; i.min = 0; i.max = 1000; i.value = ((v - lo) / (hi - lo)) * 1000; b.textContent = fmt(v); i.oninput = () => { const x = lo + (hi - lo) * (i.value / 1000); b.textContent = fmt(x); set(x) }; l.append(a, b, i); $('sliders').append(l) }
let wait = 0; const soon = (replay) => { clearTimeout(wait); wait = setTimeout(() => build(replay), 40) }
function controls() {
  for (const id of ['tabs', 'layers', 'hands', 'samples', 'sliders']) $(id).replaceChildren(); const L = st.mode === 'letter', h = Hand.HANDS[st.hand], small = innerWidth < 620
  btn($('tabs'), t(small ? 'Text' : 'A line of text', small ? '一行字' : '写一行字'), L, () => { st.mode = 'letter'; controls(); build() }, 1); btn($('tabs'), t(small ? 'Slip' : 'A weigh slip', small ? '一张单子' : '写一张单子'), !L, () => { st.mode = 'slip'; controls(); build() }, 1)
  const lay = [['ink', t('ink', '墨')], ['line', t(small ? 'path' : 'centre line', '中线')], ['wide', t(small ? 'width' : 'pen width', '粗细')], ['order', t('order', '次序')], ...(L ? [['last', t(small ? 'last' : 'last time', small ? '上遍' : '上一遍')]] : [])]
  for (const [k, n] of lay) btn($('layers'), n, st.L.has(k), (e) => { st.L.has(k) ? st.L.delete(k) : st.L.add(k); e.target.setAttribute('aria-pressed', st.L.has(k)); dirty = true })
  if (L) for (const k in HAND) btn($('hands'), HAND[k][zh ? 1 : 0], k === st.hand, () => { st.hand = k; st.more = {}; controls(); build() }); else { for (const k in LAND) btn($('hands'), LAND[k].n[zh ? 1 : 0], k === st.land, () => { st.land = k; controls(); build() }); }
  $('textrow').hidden = !L; $('textrow').style.display = L ? '' : 'none'
  if (L) {
    $('again').textContent = small ? t('Again', '再写') : t('Write again', '再写一遍'); btn($('samples'), t('Latin', '西文'), false, () => { st.text = $('text').value = SAMPLE.la; build() }); btn($('samples'), t('Chinese', '中文'), false, () => { st.text = $('text').value = SAMPLE.han; build() })
    const m = (k) => st.more[k] ?? h[k], p = (x) => x.toFixed(2)
    slide(t('speed', '快慢'), 3, 30, m('v'), (x) => x.toFixed(0) + (small ? '' : t(' heights/s', ' 字高/秒')), (x) => { st.more.v = x; soon(false) }); small || slide(t('slant', '斜度'), -0.25, 0.45, m('slant'), p, (x) => { st.more.slant = x; soon(false) }); slide(t('shake', '手抖'), 0, 0.03, m('shake'), (x) => x.toFixed(3), (x) => { st.more.shake = x; soon(false) }); slide(t('joining', '连笔'), 0, 0.9, m('join'), p, (x) => { st.more.join = x; soon(false) }); small || slide(t('dry pen', '笔干'), 0, 1, m('dry'), p, (x) => { st.more.dry = x; soon(false) })
  } else {
    const g = (v) => 0.4 * 225 ** v, inv = Math.log(st.kg / 0.4) / Math.log(225); slide(t('weight', '重量'), 0, 1, inv, (v) => kilo(g(v)) + ' kg' + (g(v) >= LAND[st.land].over ? t(', over scale', '，超过量程') : ''), (v) => { const k = g(v); st.kg = k < 10 ? Math.round(k * 20) / 20 : Math.round(k * 10) / 10; soon(false); if (at < cur.D) at = cur.D; edge() }, true)
    slide(t('slower', '放慢'), 1, 12, st.slow, (x) => Math.round(x) + t('×', ' 倍'), (x) => { st.slow = Math.round(x); if (cur) cur.rate = 1 / st.slow; say(); dirty = true }); edge()
  }
}
let extra = null; const edge = () => { extra?.remove(); extra = null; if (st.mode === 'slip' && st.land === 'cn' && st.kg >= 50) extra = btn($('hands'), t('+ carbon copy', '＋复写件'), st.violet, () => { st.violet = !st.violet; controls(); build() }) }
$('text').value = st.text; $('text').setAttribute('aria-label', t('Text to write', '要写的字')); $('strip').setAttribute('aria-label', t('Time', '时间')); $('play').setAttribute('aria-label', t('Play or pause', '播放或暂停'))
let typed = 0; $('text').oninput = () => { st.text = $('text').value; clearTimeout(typed); typed = setTimeout(() => build(), 420) }; $('text').onkeydown = (e) => { if (e.key === 'Enter') { clearTimeout(typed); st.text = $('text').value; build() } }
$('again').onclick = () => { st.seed = (st.seed * 7 + 13) % 9973; build() }
$('play').onclick = () => { if (at >= cur.D) { at = 0; run = true } else run = !run; view && (dirty = true) }
const seek = (e) => { const r = $('strip').getBoundingClientRect(); at = clamp((e.clientX - r.left) / r.width) * cur.D; run = false; dirty = true }
$('strip').onpointerdown = (e) => { $('strip').setPointerCapture(e.pointerId); seek(e) }; $('strip').onpointermove = (e) => e.buttons && seek(e)
$('strip').onkeydown = (e) => { const k = { ArrowLeft: -0.02, ArrowRight: 0.02, Home: -1, End: 1 }[e.key]; if (k) { at = clamp(at + k * cur.D, 0, cur.D); run = false; dirty = true; e.preventDefault() } else if (e.key === ' ') $('play').click() }
const find = (e) => { if (!cur || !view) return -1; const r = $('stage').getBoundingClientRect(), x = (e.clientX - r.left - view.x) / view.s, y = (e.clientY - r.top - view.y) / view.s; let b = -1, m = (e.pointerType === 'touch' ? 18 : 9) / view.s; cur.s.forEach((k, i) => { if (k.t0 > at) return; for (const p of k.p) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < m) (m = d), (b = i) } }); return b }
$('stage').onpointermove = (e) => { const r = $('stage').getBoundingClientRect(); if (cur?.close && at >= cur.D && e.pointerType !== 'touch') { const f = cur.fit(), x = e.clientX - r.left, y = e.clientY - r.top, inside = x > (peek ? 0 : f.x) && x < (peek ? cur.w * 4.3 + 80 : f.x + cur.w * f.s); peek = inside ? [x, y] : null; dirty = true } ; const i = find(e); if (i !== hover) { hover = i; dirty = true; say() } }; $('stage').onpointerleave = () => { if (peek) { peek = null; dirty = true } if (hover >= 0) { hover = -1; dirty = true; say() } }
$('stage').onclick = (e) => { if (cur?.close && at >= cur.D && e.pointerType === 'touch') { const r = $('stage').getBoundingClientRect(); peek = peek ? null : [e.clientX - r.left, e.clientY - r.top]; dirty = true; return } const i = find(e); if (i >= 0) { const k = cur.s[i]; at = k.field === undefined ? k.t0 : cur.s.find((q) => q.field === k.field).t0; run = true; hover = -1; dirty = true; say() } }
const size = () => { const r = $('stage').getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); box = [Math.round(r.width), Math.round(r.height)]; for (const n of ['paper', 'over']) { $(n).width = box[0] * dpr; $(n).height = box[1] * dpr } }
if (Q.has('bare')) document.body.classList.add('bare'); controls(); size(); await build(); document.fonts.ready.then(() => (dirty = true)); new ResizeObserver(() => { const [a, b] = box; size(); if (a !== box[0] || b !== box[1]) { before = null; build(false) } dirty = true }).observe($('stage'))
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => (dirty = true)); addEventListener('storage', () => { const v = localStorage['tidings-theme']; if (v) document.documentElement.dataset.theme = v; dirty = true })
let was = performance.now(); const tick = (n) => { const dt = clamp((n - was) / 1000, 0, 0.05); was = n; if (cur) { if (run && at < cur.D) { at = Math.min(cur.D, at + dt * cur.rate); dirty = true } if (dirty) { dirty = false; draw(dt) } } requestAnimationFrame(tick) }; requestAnimationFrame(tick)
globalThis.demo = { st, get cur() { return cur }, seek: (f) => { at = cur.D * f; run = false; dirty = true } }
