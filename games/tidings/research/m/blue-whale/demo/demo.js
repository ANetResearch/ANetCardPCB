// The width of the blue whale along its body, from the tables the game builds it from.
// New model: WIDTH in tools/life/bluewhale.py (fed / pregnant upper bound).
// Old model: WIDTH of the first build (28 Dec 2026, before the rebuild).
// Published mean: Bierlich et al. 2021, 26 whales of 21 m and more, at every tenth of the length.
// Design picture: measured on the oblique aerial design picture 12.186, as a check of the upper bound only.
const L = 24, PROT = 0.0135
const NEW = { '-.0135': 0, '-.008': 2.5, 0: 4.2, .02: 6.4, .05: 8.6, .10: 11.0, .15: 12.6, .20: 13.7, .25: 14.4, .30: 14.9, .35: 15.2, .40: 15.3, .45: 15.2, .50: 14.9, .55: 14.4, .60: 13.5, .65: 12.2, .70: 10.4, .75: 8.4, .80: 6.6, .85: 5.0, .90: 3.6, .95: 2.4, .985: 1.45 }
const OLD = { '-.0135': 0, '-.008': 2.3, 0: 3.75, .02: 5.75, .05: 7.8, .10: 10.3, .15: 11.7, .20: 12.55, .25: 12.95, .30: 13.1, .35: 12.6, .40: 12.0, .45: 11.5, .50: 10.8, .55: 10.0, .60: 9.05, .65: 8.0, .70: 6.8, .75: 5.5, .80: 4.45, .85: 3.45, .90: 2.5, .95: 1.75, .985: 1.1 }
const PUB = [[.10, 10.4], [.20, 12.7], [.30, 13.1], [.40, 12.0], [.50, 10.8], [.55, 10.0], [.60, 9.1], [.65, 8.0], [.70, 6.8], [.75, 5.4], [.80, 4.5], [.85, 3.5], [.90, 2.5]]
const DES = [[.10, 7.2, 7.2], [.20, 8.3, 8.3], [.30, 9.2, 9.2], [.40, 11.7, 11.7], [.50, 15.2, 15.2], [.55, 15.9, 15.9], [.60, 13.4, 13.4], [.65, 10.3, 10.3], [.70, 7.9, 7.9], [.75, 7.1, 7.1], [.80, 4.2, 7.0], [.85, 2.4, 2.4], [.90, 2.4, 2.4]]

// scipy.interpolate.PchipInterpolator: monotone cubic Hermite, as the game's tab() uses it
function pchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n)
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i] }
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] > 0) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]) } else m[i] = 0
  }
  const end = (h0, h1, d0, d1) => { let s = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1); if (Math.sign(s) !== Math.sign(d0)) s = 0; else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(s) > 3 * Math.abs(d0)) s = 3 * d0; return s }
  m[0] = end(h[0], h[1], d[0], d[1]); m[n - 1] = end(h[n - 2], h[n - 3], d[n - 2], d[n - 3])
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]
  }
}
function table(T) {
  const k = Object.keys(T).map(Number).sort((a, b) => a - b), f = (s) => Math.sqrt(Math.max(s + PROT, 0)), g = pchip(k.map(f), k.map((a) => T[a])), lo = f(k[0]), hi = f(k[k.length - 1])
  return (s) => g(Math.min(Math.max(f(s), lo), hi))
}
const widthNew = table(NEW), widthOld = table(OLD)
const pubAt = (s) => { if (s < .10 || s > .90) return null; for (let i = 0; i < PUB.length - 1; i++) if (s <= PUB[i + 1][0]) { const [a, va] = PUB[i], [b, vb] = PUB[i + 1]; return va + (vb - va) * (s - a) / (b - a) } return null }

const Q = new URLSearchParams(location.search), ZH = document.documentElement.lang.startsWith('zh')
const T = ZH ? {
  station: '站位', new: '新模型', old: '旧模型', pub: '发表的均值', des: '设计图，量得', max: '最宽 15.3 %，在 40 % 处',
  say: '拖动尺子或横向滑动，看新模型与旧模型在每一处的宽度差。旧模型照发表的均值造，是瘦的那一版；新模型取饱食或怀孕雌鲸的上限。',
  read: ['站位', '新模型', '旧模型', '宽了多少'], show: '显示',
} : {
  station: 'Station', new: 'New model', old: 'Old model', pub: 'Published mean', des: 'Design picture, measured', max: 'Widest 15.3 %, at 40 %',
  say: 'Drag the ruler, or slide across the whale, to see how much wider the new model is at every station. The old model followed the published mean and was the thin one; the new one takes the upper bound of fed or pregnant females.',
  read: ['Station', 'New model', 'Old model', 'Wider by'], show: 'Show',
}

const cv = document.getElementById('c'), st = document.getElementById('st'), read = document.getElementById('read'), say = document.getElementById('say')
document.getElementById('say').textContent = T.say
document.querySelector('[data-t=station]').textContent = T.station
const show = { old: true, pub: true, des: true }
const showBox = document.getElementById('show')
showBox.innerHTML = `<span>${T.show}</span>` + [['old', T.old], ['pub', T.pub], ['des', T.des]].map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="true">${n}</button>`).join('')
showBox.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; show[k] = !show[k]; b.setAttribute('aria-pressed', show[k]); draw() })

const C = {}
function colours() {
  const s = getComputedStyle(document.documentElement)
  for (const k of ['paper', 'paper-2', 'ink', 'ink-2', 'mark', 'mark-ink', 'rule', 'rule-strong']) C[k] = s.getPropertyValue('--' + k).trim()
}
const S0 = -0.0135, S1 = 1.03
let W = 0, H = 0, dpr = 1
function size() { const r = cv.parentElement.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); draw() }
function geom() { const m = Math.max(14, W * 0.055), x0 = m, x1 = W - m, sc = (x1 - x0) / ((S1 - S0) * L), mid = H * 0.52; return { x0, x1, sc, mid, x: (s) => x0 + (s - S0) * L * sc, y: (v) => mid - v * sc } }
function outline(wfn, from, to, n = 160) { const pts = []; for (let i = 0; i <= n; i++) { const s = from + (to - from) * i / n; pts.push([s, wfn(s) / 200 * L / 2]) } return pts }
function trace(g, pts, side, ctx, close) { pts.forEach(([s, v], i) => { const X = g.x(s), Y = g.y(v * side); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y) }); if (close) { const [s0] = pts[0]; ctx.lineTo(g.x(s0), g.y(0)) } }

let sel = 55
function draw() {
  if (!W) return
  colours()
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = C['paper-2']; ctx.fillRect(0, 0, W, H)
  const g = geom(), small = W < 560, fs = small ? 10 : 12, fm = small ? 9.5 : 11
  const mono = `"Geist Mono", ui-monospace, Menlo, monospace`, sans = 'Geist, "Helvetica Neue", Arial, "PingFang SC", "Noto Sans SC", sans-serif'
  const sSel = sel / 100

  // station axis and ticks
  ctx.strokeStyle = C.rule; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.x(0), g.y(0)); ctx.lineTo(g.x(1), g.y(0)); ctx.stroke()
  ctx.fillStyle = C['ink-2']; ctx.font = `${fm}px ${mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
  for (let p = 0; p <= 100; p += 10) { const X = g.x(p / 100); ctx.beginPath(); ctx.moveTo(X, g.y(0)); ctx.lineTo(X, g.y(0) + (p % 20 ? 4 : 7)); ctx.stroke(); if (p % 20 === 0 && p < 100 && (!small || p === 0 || p % 40 === 0)) { ctx.textAlign = p === 0 ? 'left' : 'center'; ctx.fillText(p + ' %', X, g.y(0) + 9) } } ctx.textAlign = 'center'

  // design picture dots (measured on an oblique picture; only a check)
  if (show.des) for (const [s, a, b] of DES) { const X = g.x(s); ctx.strokeStyle = C['ink-2']; ctx.globalAlpha = .75; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X, g.y(a / 200 * L)); ctx.lineTo(X, g.y(b / 200 * L)); ctx.stroke(); ctx.globalAlpha = 1 }
  // published mean: circles at every tenth
  if (show.pub) for (const [s, v] of PUB) { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(g.x(s), g.y(v / 200 * L), small ? 2.6 : 3.2, 0, 7); ctx.stroke() }

  const drawSide = (wfn, sA, sB, fill, stroke, dash, lw) => {
    const pts = outline(wfn, sA, sB)
    ctx.save(); ctx.beginPath()
    pts.forEach(([s, v], i) => { const X = g.x(s), Y = g.y(v); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y) })
    for (let i = pts.length - 1; i >= 0; i--) { const [s, v] = pts[i]; ctx.lineTo(g.x(s), g.y(-v)) }
    ctx.closePath()
    if (fill) { ctx.fillStyle = fill; ctx.fill() }
    if (dash) ctx.setLineDash(dash)
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore()
  }
  if (show.old) drawSide(widthOld, 0, .985, null, C['ink-2'], [small ? 4 : 6, small ? 4 : 5], 1.4)

  // new model: accent outline
  drawSide(widthNew, 0, .985, 'rgba(255,107,18,0.10)', C.mark, null, small ? 1.8 : 2.2)

  // flukes and flippers of the new model
  ctx.fillStyle = C.mark; ctx.globalAlpha = .22; ctx.strokeStyle = C.mark; ctx.lineWidth = 1.5
  for (const side of [-1, 1]) {
    // flukes: from the stalk at 0.95 to the tip at 1.01, notched at 0.985
    const sR = .95, sT = 1.01, sN = .985, wR = widthNew(sR) / 200 * L / 2, wT = 2.85
    ctx.beginPath(); ctx.moveTo(g.x(sR), g.y(wR * side)); ctx.quadraticCurveTo(g.x(.985), g.y((wR + wT) * .55 * side), g.x(sT), g.y(wT * side)); ctx.lineTo(g.x(sN), g.y(0)); ctx.lineTo(g.x(sR), g.y(wR * side)); ctx.closePath(); ctx.fill(); ctx.stroke()
    // flipper: root leading edge at 29.6 %, length 3.45 m, 0.60 along and 0.78 across
    const s0 = .296, w0 = widthNew(s0) / 200 * L / 2, s1 = s0 + 0.60 * 3.45 / L, w1 = w0 + 0.78 * 3.45, s2 = s0 + 0.052, w2 = widthNew(s2) / 200 * L / 2
    ctx.beginPath(); ctx.moveTo(g.x(s0), g.y(w0 * side)); ctx.quadraticCurveTo(g.x((s0 + s1) / 2 + .006), g.y((w0 + w1) / 2 * side), g.x(s1), g.y(w1 * side)); ctx.quadraticCurveTo(g.x((s2 + s1) / 2 - .004), g.y((w2 + w1) / 2 * side), g.x(s2), g.y(w2 * side)); ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  ctx.globalAlpha = 1

  // selected station
  const X = g.x(sSel), vN = widthNew(sSel) / 200 * L, vO = widthOld(sSel) / 200 * L, yN = g.y(vN / 2), yO = g.y(vO / 2)
  ctx.strokeStyle = C.mark; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X, g.y(0) - Math.max(vN, vO) * g.sc * .5 - 22); ctx.lineTo(X, g.y(0) + Math.max(vN, vO) * g.sc * .5 + 16); ctx.stroke()
  ctx.fillStyle = C.mark; ctx.beginPath(); ctx.arc(X, yN, 3, 0, 7); ctx.fill()
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(X, yO, 2.6, 0, 7); ctx.stroke()
  if (vN - vO > 0.05) { // the gap across one side, from old edge to new edge
    const bx = X + 9; ctx.strokeStyle = C['mark-ink']; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx, yN); ctx.lineTo(bx, yO); ctx.moveTo(bx - 3, yN); ctx.lineTo(bx + 3, yN); ctx.moveTo(bx - 3, yO); ctx.lineTo(bx + 3, yO); ctx.stroke()
  }
  ctx.fillStyle = C['mark-ink']; ctx.font = `500 ${fs}px ${mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
  ctx.fillText(`${sel % 1 ? sel.toFixed(1) : sel} %`, X, g.y(0) - Math.max(vN, vO) * g.sc * .5 - 24)

  // widest point note
  const sMax = .40, wMax = widthNew(sMax) / 200 * L / 2
  ctx.strokeStyle = C['ink-2']; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.x(sMax), g.y(wMax)); ctx.lineTo(g.x(sMax) - 10, g.y(wMax) - 14); ctx.stroke()
  ctx.fillStyle = C['ink-2']; ctx.font = `${fm}px ${mono}`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(T.max, g.x(sMax) - 8, g.y(wMax) - 12)

  // legend
  ctx.font = `${fm}px ${sans}`; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; let lx = Math.max(12, W * 0.055), ly = 10
  const leg = (draw, label) => { draw(lx, ly + 6); ctx.fillStyle = C['ink-2']; ctx.fillText(label, lx + 22, ly); lx += 30 + ctx.measureText(label).width }
  if (W > 640) {
    leg((x, y) => { ctx.strokeStyle = C.mark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 16, y); ctx.stroke() }, T.new)
    if (show.old) leg((x, y) => { ctx.strokeStyle = C['ink-2']; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 16, y); ctx.stroke(); ctx.setLineDash([]) }, T.old)
    if (show.pub) leg((x, y) => { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x + 8, y, 3.2, 0, 7); ctx.stroke() }, T.pub)
    if (show.des) leg((x, y) => { ctx.strokeStyle = C['ink-2']; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 8, y - 5); ctx.lineTo(x + 8, y + 5); ctx.stroke() }, T.des)
  }

  // readout
  const vO2 = widthOld(sSel), vN2 = widthNew(sSel)
  const diff = (vN2 - vO2) / 100 * L
  read.innerHTML = `<span>${T.read[0]} <b>${sel % 1 ? sel.toFixed(1) : sel} %</b></span><span>${T.read[1]} <b>${vN2.toFixed(1)} %</b></span><span>${T.read[2]} <b>${vO2.toFixed(1)} %</b></span><span>${T.read[3]} <i>${diff >= 0 ? '+' : '−'}${Math.abs(diff).toFixed(2)} m</i></span>`
}

st.addEventListener('input', () => { sel = +st.value; draw() })
function fromPointer(e) { const r = cv.getBoundingClientRect(), g = geom(), s = (e.clientX - r.left - g.x0) / ((g.x1 - g.x0) / (S1 - S0)) + S0; sel = Math.round(Math.min(.95, Math.max(.05, s)) * 200) / 2; st.value = sel; draw() }
let drag = false
cv.addEventListener('pointerdown', (e) => { drag = true; cv.setPointerCapture(e.pointerId); fromPointer(e) })
cv.addEventListener('pointermove', (e) => { if (drag) fromPointer(e) })
cv.addEventListener('pointerup', () => { drag = false })
addEventListener('resize', size)
window.recolour = () => { colours(); draw() }
new MutationObserver(() => { colours(); draw() }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
size()
