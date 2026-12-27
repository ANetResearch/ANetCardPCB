// Demo of Tidings Sans: the word is drawn from its centre lines on every change; nothing here is a font file, except the Chinese companion.
import { glyphs, title, params, MASTERS, X, C, D } from './type.js'
const $ = (i) => document.getElementById(i), zh = /^zh/.test(document.documentElement.lang), root = document.documentElement
const L = zh
  ? { mode: ['字母', '配套中文'], text: '输入字母、数字，或“海上来信”', w: '粗细', r: '拐角半径', phrase: '词', zw: '字重', sx: '横向加宽', back: '返回全词', hint: '拖动竖线：左边是画法，右边是成字。点一个字母，看它由哪几笔拼成。', hint1: '每一行是程序里的一笔。指到哪行，哪笔亮起。', hintB: '一套窄的中文字，横向加宽。笔画粗细可与西文对照。', no: '演示里没有这些字：', shipped: '定稿', v: '竖', h: '横', lat: '西文', cn: '中文', names: { bar: '直条', run: '折线', ring: '方圈', slant: '斜笔', shape: '多边形', cut: '挖去内部', pts: '点' }, alt: '由中心线画出的字' }
  : { mode: ['Letters', 'Chinese companion'], text: 'Type letters or figures', w: 'Weight', r: 'Corner radius', phrase: 'Word', zw: 'Weight', sx: 'Widened by', back: 'All letters', hint: 'Drag the line: construction on the left, finished letters on the right. Select a letter to see its pieces.', hint1: 'Each row is one call in the program. Point at a row to light up its piece.', hintB: 'A narrow Chinese face is stretched sideways. Compare its strokes with the Latin beside it.', no: 'Not in this demo: ', shipped: 'as shipped', v: 'upright', h: 'level', lat: 'Latin', cn: 'Chinese', names: null, alt: 'Word drawn from centre lines' }
const st = { mode: 0, word: 'Tidings', w: 900, r: 1, x: null, one: -1, hot: -1, t0: 0, zh: 0, zw: 600, sx: 1.42 }
const WORDS = [['继续', 'Continue'], ['新游戏', 'New game'], ['设置', 'Settings'], ['出海', 'Set out'], ['海上来信', 'Tidings']], ZW = { 600: [1.42, 0.93], 400: [1.3, 0.95] }, STEM = 92
const cv = $('c'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches; let W = 0, H = 0, k = 1, col = {}, A = {}, Z = {}, run = [], fit = 1, ox = 0, oy = 0, raf = 0, dips = []
const css = () => { const v = getComputedStyle(root); for (const n of ['ink', 'ink-2', 'mark', 'mark-ink', 'rule-strong', 'paper', 'paper-2']) col[n] = v.getPropertyValue('--' + n).trim() }
const mono = (s, x, y, c = col['ink-2'], al = 'left', px = 11) => { g.font = `${px}px "Geist Mono",monospace`; g.fillStyle = c; g.textAlign = al; g.fillText(s, x, y) }
const line = (a, b, c, d, s, w = 1, dash = []) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.strokeStyle = s; g.lineWidth = w; g.setLineDash(dash); g.stroke(); g.setLineDash([]) }
function build() {
  const p = params(st.w); A = glyphs({ ...p, radius: st.r }); Z = title({ V: 114, H: 94, radius: st.r }); run = []; let x = 0; const miss = []
  for (const ch of st.word) { if (/\s/.test(ch)) { x += 270; continue } const a = A[ch] ?? Z[ch]; if (!a) { miss.push(ch); continue } run.push({ ch, a, x }); x += a.adv }
  run.W = x; run.miss = miss; run.p = p
  if (st.one >= run.length) st.one = -1
  $('ow').textContent = Math.round(st.w); $('or').textContent = Math.round(A.o.q.R) + (st.r === 1 && W > 620 ? ' · ' + L.shipped : ''); cache = new Map()
}
let cache = new Map()
/** One glyph on a canvas of its own (cuts must not reach its neighbours). */
function solid(ch, a, s, ink, upto = 99, dot = true, plain = false) {
  const key = ch + s.toFixed(4) + ink + upto + dot + plain; if (cache.has(key)) return cache.get(key)
  const m = 120, c = document.createElement('canvas'); c.width = Math.ceil((a.w + 2 * m) * s * k); c.height = Math.ceil((C - D + 340) * s * k); const q = c.getContext('2d'); q.scale(s * k, -s * k); q.translate(m, -(C + 170))
  a.q.ops.forEach((o, i) => { if (i >= upto || (o.dot && !dot)) return; q.globalCompositeOperation = o.kind === 'cut' ? 'destination-out' : 'source-over'; q.fillStyle = o.dot && !plain ? col.mark : ink; q.fill(new Path2D(o.d)) })
  const r = { c, m, w: c.width / k, h: c.height / k }; if (cache.size > 90) cache.clear(); cache.set(key, r); return r
}
const stamp = (r, x, y, s) => g.drawImage(r.c, x - r.m * s, y - (C + 170) * s, r.w, r.h)
/** Pieces and centre lines of one glyph, x0 y0 = its origin on the screen */
function bones(a, x0, y0, s, o = {}) {
  a.q.ops.forEach((op, i) => {
    if (i >= (o.upto ?? 99)) return; const hot = o.hot === i, p = new Path2D(), m = new DOMMatrix([s, 0, 0, -s, x0, y0]); p.addPath(new Path2D(op.d), m)
    if (op.kind === 'add') { g.globalAlpha = hot ? 0.3 : 0.1; g.fillStyle = hot ? col.mark : col.ink; g.fill(p) } g.globalAlpha = 1
    g.strokeStyle = hot ? col.mark : op.dot ? col.mark : col.ink; g.lineWidth = hot ? 2 : 1; g.setLineDash(op.kind === 'cut' ? [4, 4] : []); g.stroke(p); g.setLineDash([])
  })
  a.q.ops.forEach((op, i) => {
    if (!op.line || i >= (o.upto ?? 99)) return; g.strokeStyle = col.mark; g.lineWidth = o.big ? 2.2 : s < 0.12 ? 1.2 : 1.6; g.beginPath(); op.line.forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](x0 + x * s, y0 - y * s)); g.stroke()
    const z = o.big ? 3.5 : s < 0.12 ? 1.4 : 2.5; for (const [x, y] of op.line) { g.fillStyle = col['paper-2']; g.fillRect(x0 + x * s - z, y0 - y * s - z, 2 * z, 2 * z); g.lineWidth = s < 0.12 ? 1 : 1.2; g.strokeRect(x0 + x * s - z, y0 - y * s - z, 2 * z, 2 * z) }
  })
}
const LV = [['745', C], ['530', X], ['0', 0], ['-172', D]]
function levels(x0, x1, y0, s, lx) { for (const [n, y] of LV) { line(x0, y0 - y * s, x1, y0 - y * s, col['rule-strong'], 1, n === '0' ? [] : [4, 5]); mono(n.replace('-', '−'), lx, y0 - y * s + (y < 0 && s < 0.12 ? 12 : -4)) } }
/** The bob of a float: the key frames of the title in the game, in letter units */
const NIB = { 1: [[0, 18, -5, 7, 0], 1500], 2: [[0, 16, -4, 9, 0, 120, 118, -26, 8, 0], 2600] }
const bob = (d, now) => { const [K, T] = NIB[d.k], t = (now - d.t) / T; if (t >= 1) return null; const u = t * (K.length - 1), i = Math.floor(u), f = u - i, e = f * f * (3 - 2 * f); return K[i] + (K[i + 1] - K[i]) * e }
function letters(now) {
  const pad = Math.max(16, Math.min(W * 0.05, 48)), lab = 34; fit = Math.min((W - 2 * pad - lab) / Math.max(run.W, 700), (H - 74) / (C - D + 60)); ox = pad + lab + (W - 2 * pad - lab - run.W * fit) / 2; oy = (H - 30) / 2 + ((C + D) / 2) * fit + 6
  st.x ??= (ox + ((run[4] ?? { x: run.W / 2 }).x + 8) * fit) / W // at first between the second i and the n
  const cut = st.x * W; levels(0, W, oy, fit, 8)
  g.save(); g.beginPath(); g.rect(0, 0, cut, H); g.clip(); for (const r of run) bones(r.a, ox + (r.x + r.a.x) * fit, oy, fit); g.restore()
  g.save(); g.beginPath(); g.rect(cut, 0, W - cut, H); g.clip(); g.fillStyle = col['paper-2']
  let alive = false
  run.forEach((r, i) => {
    const x = ox + (r.x + r.a.x) * fit, dot = r.a.q.ops.find((o) => o.dot); stamp(solid(r.ch, r.a, fit, col.ink, 99, false), x, oy, fit); if (!dot) return
    let y = 0; const d = dips.find((d) => d.i === i); if (d) { const b = bob(d, now); if (b === null) dips.splice(dips.indexOf(d), 1); else { y = b; alive = true } }
    const p = new Path2D(); p.addPath(new Path2D(dot.d), new DOMMatrix([fit, 0, 0, -fit, x, oy + y * fit])); g.fillStyle = col.mark; g.fill(p)
  })
  g.restore(); const foot = H - (W < 620 ? 54 : 36); line(cut, 0, cut, foot, col.mark, 1.5); g.fillStyle = col.mark; g.beginPath(); g.roundRect(cut - 6.5, foot - 13, 13, 13, 3); g.fill()
  return alive
}
function single(now) {
  const { ch, a } = run[st.one], n = a.q.ops.length, lw = Math.min(W * 0.46, 250) + 24, w = W - lw, up = still ? n : Math.min(n, 1 + Math.floor((now - st.t0) / 420)), s = Math.min((w - 90) / Math.max(a.w, 420), (H - (W < 620 ? 60 : 78)) / (C - D)), x = 44 + (w - 44 - a.w * s) / 2, y = (H - (W < 620 ? 0 : 22)) / 2 + ((C + D) / 2) * s + 2
  levels(0, w, y, s, 8); g.globalAlpha = 0.14; stamp(solid(ch, a, s, col.ink, up), x, y, s); g.globalAlpha = 1; bones(a, x, y, s, { big: true, upto: up, hot: st.hot })
  // the circle in the first round corner, and the two stroke widths
  if (up === n) {
    const o = a.q.ops.find((o) => o.kind === 'add' && o.P.some((p) => p[2] > 40)), i = o ? o.P.findIndex((p) => p[2] === Math.max(...o.P.map((q) => q[2]))) : -1
    if (o && w > 260) { const P = o.P, p = P[i], q = P[(i + P.length - 1) % P.length], e = P[(i + 1) % P.length], u = (t) => { const d = Math.hypot(t[0] - p[0], t[1] - p[1]); return [(t[0] - p[0]) / d, (t[1] - p[1]) / d] }, a1 = u(q), a2 = u(e), R = p[2], cx = x + (p[0] + (a1[0] + a2[0]) * R) * s, cy = y - (p[1] + (a1[1] + a2[1]) * R) * s; g.strokeStyle = col['ink-2']; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.arc(cx, cy, R * s, 0, 7); g.stroke(); g.setLineDash([]); mono('R ' + Math.round(R), cx, cy + 4, col.ink, 'center') }
  }
  document.querySelectorAll('#list li').forEach((e, i) => { e.className = (i === st.hot ? 'on ' : '') + (i >= up ? 'wait' : '') }); return up < n
}
function chinese() {
  const [cn, la] = WORDS[st.zh], [sx, sy] = ZW[st.zw], p = params(st.zw === 600 ? 600 : 400), B = glyphs(p); let lw = 0; for (const c of la) lw += c === ' ' ? 270 : B[c].adv
  const f = `100px "Z${st.zw}"`; g.font = f; const cw = (g.measureText(cn).width * 10 * st.sx) / sx, small = W < 620, gap = 260, tot = small ? Math.max(cw, lw) : cw + gap + lw, s = Math.min((W - 60) / tot, (H - 110) / (small ? 2500 : 1300), 0.24), y = small ? H / 2 - 130 * s + 10 : H / 2 + 300 * s, x = (W - tot * s) / 2, y2 = small ? y + 1180 * s : y, x2 = small ? x : x + (cw + gap) * s
  for (const v of small ? [y, y2] : [y]) line(0, v, W, v, col['rule-strong'])
  g.save(); g.translate(x, y); g.scale((s * 10 * st.sx) / sx, s * 10); g.font = f; g.textAlign = 'left'; g.fillStyle = col.ink; g.fillText(cn, 0, 0); g.restore()
  let cx = x2; for (const c of la) { if (c === ' ') { cx += 270 * s; continue } stamp(solid(c + st.zw, B[c], s, col.ink, 99, true, true), cx + B[c].x * s, y2, s); cx += B[c].adv * s }
  // stroke gauge: real widths, in letter units, drawn to one scale
  const zv = STEM * st.sx, zh_ = STEM * sy, bw = small ? W - 28 - 62 - 120 : 190, q = bw / 190, gx = small ? 14 : (W - bw - 190) / 2, c1 = gx + 62 + bw + (small ? 50 : 70), c2 = c1 + (small ? 64 : 80); let yy = small ? 22 : H * 0.11
  mono(L.cn, c1, yy, col['mark-ink'], 'right'); mono(L.lat, c2, yy, col.ink, 'right')
  for (const [n, a, b] of [[L.v, zv, p.V], [L.h, zh_, p.H]]) { yy += small ? 22 : 26; mono(n, gx, yy + 4); g.fillStyle = col.mark; g.fillRect(gx + 62, yy - 6, a * q, 5); g.fillStyle = col.ink; g.fillRect(gx + 62, yy + 1, b * q, 5); mono(Math.round(a), c1, yy + 4, col['mark-ink'], 'right'); mono(Math.round(b), c2, yy + 4, col.ink, 'right') }
}
function frame(now = performance.now()) {
  raf = 0; if (!W || !H || !run.p) return // a font can arrive before the first measure of the stage
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); let more = false
  if (st.mode) chinese(); else if (st.one >= 0) more = single(now); else more = letters(now)
  if (more) draw()
}
const draw = () => (raf ||= requestAnimationFrame(frame)); globalThis.redraw = () => { css(); cache.clear(); draw() }
function ui() {
  const one = st.mode === 0 && st.one >= 0, p = run.p; $('stage').classList.toggle('one', one); $('ctlA').hidden = !!st.mode; $('ctlB').hidden = !st.mode
  document.querySelectorAll('#mode button').forEach((b, i) => b.setAttribute('aria-pressed', i === st.mode)); document.querySelectorAll('#words button').forEach((b, i) => b.setAttribute('aria-pressed', i === st.zh)); document.querySelectorAll('#zw button').forEach((b) => b.setAttribute('aria-pressed', +b.textContent === st.zw))
  $('num').innerHTML = st.mode ? '' : [['V', p.V], ['H', p.H], ['S', p.S], ['R', A.o.q.R], ['c', A.o.q.c]].map(([n, v]) => `${n} <b>${Math.round(v)}</b>`).join('&ensp;'); $('os').textContent = '× ' + st.sx.toFixed(2) + (Math.abs(st.sx - ZW[st.zw][0]) < 0.005 && W > 620 ? ' · ' + L.shipped : '')
  $('hint').textContent = st.mode ? L.hintB : run.miss.length ? L.no + run.miss.join(' ') : one ? (W < 620 ? '' : L.hint1) : L.hint
  $('sxt').style.left = tick(ZW[st.zw][0] * 100, 100, 160)
  if (one) { const nm = (s) => (L.names ? s.replace(/^(bar|run|ring|slant|shape|cut inside)/, (m) => L.names[m.split(' ')[0]]).replace('pts', L.names.pts) : s), o = run[st.one].a.q.ops; $('list').innerHTML = o.map((p, i) => `<li tabindex="0"><i>${String(i + 1).padStart(2, '0')}</i>${nm(p.name)}</li>`).join(''); [...$('list').children].forEach((e, i) => { const on = () => { st.hot = i; draw() }, off = () => { st.hot = -1; draw() }; e.onpointerenter = e.onfocus = on; e.onpointerleave = e.onblur = off }) }
}
const tick = (v, a, b) => `calc(${(v - a) / (b - a)} * (100% - 13px) + 6px)`
const marks = (id, L, a, b) => L.map((v, i) => { const u = document.createElement('u'); u.style.left = tick(v, a, b); if (id === 'sx') u.id = 'sxt'; $(id).before(u); return u })
marks('w', [400, 600, 900], 300, 960); marks('r', [100], 0, 160); marks('sx', [142], 100, 160)
const all = () => { css(); build(); ui(); draw() }
L.mode.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { st.mode = i; st.one = -1; all() }; $('mode').append(b) })
WORDS.forEach(([n], i) => { const b = document.createElement('button'); b.type = 'button'; b.lang = 'zh'; b.textContent = n; b.onclick = () => { st.zh = i; all() }; $('words').append(b) })
for (const n of [400, 600]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { st.zw = n; st.sx = ZW[n][0]; $('sx').value = st.sx * 100; all() }; $('zw').append(b) }
for (const [i, t] of [['lt', L.text], ['lw', L.w], ['lr', L.r], ['lp', L.phrase], ['lz', L.zw], ['ls', L.sx], ['back', L.back]]) $(i).textContent = t; cv.setAttribute('aria-label', L.alt)
const snap = (v, S, d) => S.find((s) => Math.abs(s - v) <= d) ?? v
$('text').oninput = (e) => { st.word = e.target.value; st.one = -1; dips = []; all() }
$('w').oninput = (e) => { st.w = snap(+e.target.value, [400, 600, 900], 8); all() }; $('r').oninput = (e) => { st.r = snap(+e.target.value, [100], 3) / 100; all() }; $('sx').oninput = (e) => { st.sx = snap(+e.target.value, [ZW[st.zw][0] * 100], 1) / 100; all() }
$('back').onclick = () => { st.one = -1; all() }; addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.one >= 0) $('back').click() })
let drag = null
cv.onpointerdown = (e) => { if (st.mode || st.one >= 0) return; drag = { x: e.offsetX, moved: false, near: Math.abs(e.offsetX - st.x * W) < 24 }; cv.setPointerCapture(e.pointerId) }
cv.onpointermove = (e) => { cv.style.cursor = st.mode || st.one >= 0 ? 'default' : Math.abs(e.offsetX - st.x * W) < 14 ? 'ew-resize' : 'pointer'; if (!drag) return; if (Math.abs(e.offsetX - drag.x) > 4) drag.moved = true; if (drag.moved) { st.x = Math.max(0, Math.min(1, e.offsetX / W)); draw() } }
cv.onpointerup = (e) => { if (!drag) return; const d = drag; drag = null; if (d.moved || d.near) return; const i = run.findIndex((r) => e.offsetX >= ox + r.x * fit && e.offsetX <= ox + (r.x + r.a.adv) * fit); if (i >= 0) { st.one = i; st.hot = -1; st.t0 = performance.now(); all() } }
cv.onpointercancel = () => (drag = null)
let nth = 0; const dip = () => { const D = run.map((r, i) => (r.a.q.ops.some((o) => o.dot) ? i : -1)).filter((i) => i >= 0); if (!document.hidden && !st.mode && st.one < 0 && D.length) { const i = D[nth % D.length]; dips.some((d) => d.i === i) || dips.push({ i, t: performance.now(), k: nth++ % 3 === 2 ? 2 : 1 }); draw() } setTimeout(dip, 3800 + 2600 * ((nth * 0.618) % 1)) }
new ResizeObserver(() => { W = $('stage').clientWidth; H = $('stage').clientHeight; k = Math.min(devicePixelRatio || 1, 2); cv.width = W * k; cv.height = H * k; css(); all() }).observe($('stage'))
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', redraw); still || setTimeout(dip, 2400)
for (const w of [400, 600]) new FontFace('Z' + w, `url(zh-${w}.woff2)`).load().then((f) => { document.fonts.add(f); draw() }); document.fonts.load('11px "Geist Mono"').then(draw)
globalThis.demo = { st, all, draw }
