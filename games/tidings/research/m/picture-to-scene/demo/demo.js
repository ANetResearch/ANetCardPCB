import { W, H, POINTS, SEA, solve, wobble, misses, camera, project, horizon } from './solve.js'
const lang = new URLSearchParams(location.search).get('lang') ?? (document.referrer ? (/\/zh\//.test(document.referrer) ? 'zh' : 'en') : navigator.language), zh = lang.startsWith('zh')
document.documentElement.lang = zh ? 'zh-CN' : 'en'
const T = zh ? { title: '由图反求相机', med: '中位误差', max: '最大', eye: '眼睛离纸', up: '眼睛离桌', lens: '镜头', gap: '海平线差', edge: '纸的右边差', wob: '去掉一点，眼睛移动', sea: '加入海平线', room: '方块', reset: '复原', wipe: '光线追踪的方块', drag: '拖动圆圈', turn: '拖动旋转', unused: '没有用来求解的边', drawn: '画里的海平线', solved: '算出的海平线', above: '算出的海平线在画面上方', px: '像素', cm: '厘米', mm: '毫米', view: '房间与算出的相机，可旋转', n: { 'sheet-tl': '信纸左上角', 'sheet-tr': '信纸右上角', 'sheet-l': '信纸左边', 'env-r': '信封右角', 'env-t': '信封上角', 'env-l': '信封左角', 'env-b': '信封下角', 'sea-l': '海平线左端', 'sea-r': '海平线右端' } }
  : { title: 'Camera from a picture', med: 'median error', max: 'largest', eye: 'eye to sheet', up: 'eye over table', lens: 'lens', gap: 'horizon off by', edge: 'right edge off by', wob: 'leaving one out', sea: 'Add the sea horizon', room: 'Blocks', reset: 'Reset', wipe: 'Path traced blocks', drag: 'drag a ring', turn: 'drag to turn', unused: 'edge not used to solve', drawn: 'horizon as drawn', solved: 'horizon as solved', above: 'solved horizon above the picture', px: 'px', cm: 'cm', mm: 'mm', view: 'The room and the solved camera, can be turned', n: { 'sheet-tl': 'sheet, top left', 'sheet-tr': 'sheet, top right', 'sheet-l': 'sheet, left edge', 'env-r': 'envelope, right', 'env-t': 'envelope, top', 'env-l': 'envelope, left', 'env-b': 'envelope, bottom', 'sea-l': 'horizon, left', 'sea-r': 'horizon, right' } }
document.title = T.title
const $ = (s) => document.querySelector(s), pic = $('.pic'), over = $('#over'), view = $('#view'), css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), copy = () => [...POINTS, ...SEA].map((p) => ({ ...p, px: [...p.px] }))
let P = copy(), sea = false, room = true, q, wob = { eyes: [], far: 0 }, drag = null, moved = false, yaw = -.62, tilt = .42, timer = 0, dirty = true, prev = null, mix = 1, zoom = null, size = 0
const R = await (await fetch('room.json')).json(), used = () => P.filter((p) => sea || p.on !== 'sea'), SHOW = { 'sea-l': 1200, 'sea-r': 1800 }
const spot = (p) => [p.px[0] ?? SHOW[p.id], p.px[1] ?? p.show]
// ---------- controls
const bar = $('.bar'), press = (t, get, set) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 't', textContent: t }); b.setAttribute('aria-pressed', get()); b.onclick = () => { set(!get()); b.setAttribute('aria-pressed', get()); run() }; bar.append(b); return b }
const bs = press(T.sea, () => sea, (v) => { sea = v; prev = q; mix = 0 }), br = press(T.room, () => room, (v) => (room = v)), rs = Object.assign(document.createElement('button'), { type: 'button', className: 't p', textContent: T.reset }); bar.append(rs)
const lab = document.createElement('label'), wipe = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: 0 }); lab.append(T.wipe, wipe); bar.append(lab); wipe.oninput = () => { $('#render').style.clipPath = `inset(0 0 0 ${100 - wipe.value}%)`; dirty = true }
rs.onclick = () => { P = copy(); sea = false; moved = false; bs.setAttribute('aria-pressed', false); prev = q; mix = 0; wipe.value = 0; wipe.oninput(); run(); seat() }
const dl = $('dl'), rows = Object.fromEntries(['med', 'max', 'lens', 'eye', 'gap', 'edge', 'wob'].map((k) => { const d = document.createElement('div'); if (k === 'max' ) d.className = 'o'; d.innerHTML = `<dt>${T[k]}</dt><dd></dd>`; dl.append(d); return [k, d.lastChild] }))
// ---------- the rings that stand on the picture
const rings = P.map((p, i) => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'h' }); b.setAttribute('aria-label', T.n[p.id]); pic.append(b)
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); drag = i; e.preventDefault(); b.focus({ preventScroll: true }) }
  b.onpointermove = (e) => { if (drag !== i) return; const r = pic.getBoundingClientRect(); put(i, (e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H) }
  b.onpointerup = b.onpointercancel = () => { drag = null; dirty = true }
  b.onkeydown = (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const s = e.shiftKey ? 20 : 4, a = spot(P[i]); put(i, a[0] + d[0] * s, a[1] + d[1] * s) }
  return b })
function put(i, u, v) { const p = P[i]; u = Math.min(W - 6, Math.max(6, u)); v = Math.min(H - 6, Math.max(6, v)); if (p.px[0] != null) p.px[0] = u; if (p.px[1] != null) p.px[1] = v; moved = true; seat(); run() }
function seat() { P.forEach((p, i) => { const [u, v] = spot(p); rings[i].style.left = u / W * 100 + '%'; rings[i].style.top = v / H * 100 + '%'; rings[i].style.display = p.on === 'sea' && !sea ? 'none' : '' }) }
// ---------- a check that the solver never sees: the visible lower part of the sheet's right edge in the picture
const EDGE = [[1523, 710], [1802, 1152]], unused = (q) => { const c = camera(q), [a, b] = EDGE, n = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.max(...[[.105, .05, 0], [.105, -.1, 0]].map((v) => { const p = project(c, v); return Math.abs((p[1] - a[1]) * (b[0] - a[0]) - (p[0] - a[0]) * (b[1] - a[1])) / n })) }
// ---------- solve
function run() { seat(); q = solve(used()); clearTimeout(timer); timer = setTimeout(() => { wob = wobble(used(), q); say(); dirty = true }, drag == null ? 0 : 60); say(); dirty = true }
function say() {
  const e = misses(q, used()).map((m) => Math.hypot(m[0], m[1]) / W * 100), s = [...e].sort((a, b) => a - b), g = Math.abs(horizon(q) - P[7].px[1])
  rows.med.textContent = s[s.length >> 1].toFixed(2) + ' %'; rows.max.textContent = s.at(-1).toFixed(2) + ' %'; rows.lens.textContent = (18 / Math.tan(q[6] / 2)).toFixed(0) + ' ' + T.mm; rows.eye.textContent = Math.hypot(q[0], q[1], q[2]).toFixed(2).replace(/^(\d)\.(\d\d)$/, (_, a, b) => +(a + b)) + ' ' + T.cm;
  const x = unused(q); rows.edge.textContent = x.toFixed(0) + ' ' + T.px; rows.edge.className = x > 40 ? 'bad' : ''
  rows.gap.textContent = g.toFixed(0) + ' ' + T.px; rows.gap.className = g > 40 ? 'bad' : ''; rows.wob.textContent = (wob.far * 100).toFixed(0) + ' ' + T.cm; rows.wob.className = wob.far > .2 ? 'bad' : ''
}
// ---------- drawing
function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height); return [g, r.width, r.height] }
const line = (g, L) => { g.beginPath(); for (const [a, b] of L) { g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]) } g.stroke() }
function edges(o, c, s) { const v = o.v.map((x) => project(c, x, 1e-4)), L = []; for (const [a, b] of o.e) if (v[a][2] > .03 && v[b][2] > .03) L.push([[v[a][0] * s, v[a][1] * s], [v[b][0] * s, v[b][1] * s]]); return L }
const mark = css('--mark')
function picture(cq) {
  const [g, w, h] = fit(over), s = w / W, c = camera(cq), foam = '#eaf4f6', m = '#ff7a2a'; g.lineJoin = 'round'; g.font = `${w < 500 ? 10 : 12}px "Geist Mono","PingFang SC","Noto Sans SC",monospace`; g.shadowColor = '#02131dcc'; g.shadowBlur = 3
  if (room) { g.strokeStyle = m; for (const o of R.objs) { g.lineWidth = /sheet|envelope/.test(o.n) ? 1.8 : 1; g.globalAlpha = /sheet|envelope/.test(o.n) ? 1 : .72; line(g, edges(o, c, s)) } g.globalAlpha = 1 }
  // the drawn and the solved horizon
  const y = P[7].px[1] * s, y2 = P[8].px[1] * s, x0 = 1025 * s, x1 = 1945 * s; g.lineWidth = 1.5; g.strokeStyle = foam; g.setLineDash([6, 5]); line(g, [[[x0, y - (y2 - y) * .29], [x1, y2 + (y2 - y) * .24]], EDGE.map((e) => e.map((k) => k * s))]); g.setLineDash([]); g.fillStyle = foam; g.textAlign = 'right'; g.fillText(T.drawn, x1 - 6, Math.max(y, y2) + (w < 500 ? 12 : 17)); w > 620 && g.fillText(T.unused, 1755 * s, 1118 * s)
  const far = (a) => { const d = 1e5, f = [Math.sin(cq[3] + a) * d + cq[0], Math.cos(cq[3] + a) * d + cq[1], cq[2]]; return project(c, f).map((x) => x * s) }, a = far(-.8), b = far(.8), hy = horizon(cq) * s; g.strokeStyle = m; g.fillStyle = m; g.textAlign = 'left'
  if (hy > 0) { line(g, [[a, b]]); g.fillText(T.solved, 10, a[1] + (b[1] - a[1]) * (10 - a[0]) / (b[0] - a[0]) - 7) } else { const x = (w < 500 ? 1090 : 1240) * s; line(g, [[[x, 26], [x, 7]], [[x - 4, 12], [x, 7]], [[x + 4, 12], [x, 7]]]); const far = `${(-horizon(cq)).toFixed(0)} ${T.px}`, long = `${T.above} · ${far}`; g.fillText(x + 16 + g.measureText(long).width > w ? `${T.solved} +${far}` : long, x + (w < 500 ? 8 : 10), 17) }
  const U = used(), M = misses(cq, U); g.shadowBlur = 2
  U.forEach((p, i) => { const [u, v] = spot(p).map((x) => x * s), k = M[i][2], X = (p.px[0] == null ? spot(p)[0] : k[0]) * s, Y = (p.px[1] == null ? spot(p)[1] : k[1]) * s; g.strokeStyle = foam; g.lineWidth = 1.6; g.beginPath(); g.arc(u, v, 7, 0, 7); g.stroke(); g.lineWidth = 1; line(g, [[[u, v], [X, Y]]]); g.strokeStyle = m; g.lineWidth = 2.2; line(g, [[[X - 4, Y - 4], [X + 4, Y + 4]], [[X + 4, Y - 4], [X - 4, Y + 4]]]) })
  if (!moved && drag == null) { g.shadowBlur = 0; g.fillStyle = '#062c40'; g.textAlign = 'right'; g.fillText(T.drag, 1230 * s, 510 * s + (w < 500 ? 22 : 27)) }
  if (drag != null) { const [u, v] = spot(P[drag]), r = Math.min(62, w * .13), left = u > W / 2, cx = left ? r + 10 : w - r - 10, cy = r + 10, z = 3; g.shadowBlur = 0; g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); const im = $('#photo'), f = im.naturalWidth / W, n = r / s / z; g.fillStyle = '#02131d'; g.fillRect(cx - r, cy - r, 2 * r, 2 * r); g.drawImage(im, (u - n) * f, (v - n) * f, 2 * n * f, 2 * n * f, cx - r, cy - r, 2 * r, 2 * r); g.restore(); g.strokeStyle = foam; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); line(g, [[[cx - 9, cy], [cx + 9, cy]], [[cx, cy - 9], [cx, cy + 9]]]) }
}
function space(cq) {
  const [g, w, h] = fit(view); if (h < 40) return; const at = [.0, -.13, .1], dist = 2.6, d = [Math.sin(yaw) * Math.cos(tilt), Math.cos(yaw) * Math.cos(tilt), -Math.sin(tilt)], eye = at.map((x, i) => x - d[i] * dist), f = Math.min(w / .98, h / .74) * dist * .92, r = [Math.cos(yaw), -Math.sin(yaw), 0], u = [r[1] * d[2], -r[0] * d[2], r[0] * d[1] - r[1] * d[0]]
  const flat = (v) => { const e = v.map((x, i) => x - eye[i]), t = (a) => e[0] * a[0] + e[1] * a[1] + e[2] * a[2], z = Math.max(.6, t(d)); return [w / 2 + f * t(r) / z, h / 2 - f * t(u) / z] }
  // the view draws back and shifts as far as needed to keep the desk, the camera and the crosses inside
  const all = [[-.32, .2, .3], [.45, .1, 0], [.3, -.3, 0], cq.slice(0, 3), [cq[0], cq[1], 0], ...wob.eyes].map(flat), lo = (k) => Math.min(...all.map((p) => p[k])), hi = (k) => Math.max(...all.map((p) => p[k])), pad = 16, top = 26, z = Math.min(1, (w - 2 * pad) / (hi(0) - lo(0)), (h - top - pad) / (hi(1) - lo(1))), off = (k, a, b, m) => Math.min(b - hi(k) * z, Math.max(a - lo(k) * z, m * (1 - z))), goal = [z, off(0, pad, w - pad, w / 2), off(1, top, h - pad, h / 2)]
  if (!zoom || calm || size !== w * h) zoom = goal; else zoom = zoom.map((x, i) => x + (goal[i] - x) * .16); size = w * h; if (zoom.some((x, i) => Math.abs(x - goal[i]) > (i ? .3 : .002))) dirty = true
  const pr = (v) => { const p = flat(v); return [p[0] * zoom[0] + zoom[1], p[1] * zoom[0] + zoom[2]] }, ink = css('--ink'), ink2 = css('--ink-2'), rule = css('--rule-strong'), mk = css('--mark')
  g.lineJoin = 'round'; g.lineWidth = 1; g.strokeStyle = css('--rule'); const G = []; for (let k = -5; k <= 5; k++) G.push([pr([k / 10, -.8, 0]), pr([k / 10, .4, 0])]); for (let k = -8; k <= 4; k++) G.push([pr([-.5, k / 10, 0]), pr([.5, k / 10, 0])]); line(g, G)
  for (const o of R.objs) { if (o.n === 'table') continue; const hot = /sheet|envelope/.test(o.n); g.strokeStyle = hot ? ink : /wall|post|sill/.test(o.n) ? rule : ink2; g.lineWidth = hot ? 1.5 : .8; const v = o.v.map((p) => (/wall|post/.test(o.n) ? pr([p[0], p[1], Math.min(p[2], .34)]) : pr(p))); line(g, o.e.map(([a, b]) => [v[a], v[b]])) }
  const c = camera(cq), n = .16, hw = W / 2 / c.k * n, hh = H / 2 / c.k * n, C = [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]].map(([a, b]) => pr(c.p.map((x, i) => x + c.f[i] * n + c.r[i] * a + c.u[i] * b))), E = pr(c.p), F = pr([c.p[0], c.p[1], 0])
  g.strokeStyle = mk; g.lineWidth = 1.5; line(g, C.flatMap((x, i) => [[E, x], [x, C[(i + 1) % 4]]])); g.lineWidth = 1; g.setLineDash([3, 4]); const t = -c.p[2] / c.f[2]; line(g, [[E, F], ...(t > 0 && t < 4 ? [[E, pr(c.p.map((x, i) => x + c.f[i] * t))]] : [])]); g.setLineDash([]); g.beginPath(); g.arc(F[0], F[1], 2, 0, 7); g.stroke()
  g.strokeStyle = ink; g.lineWidth = 1.2; for (const e of wob.eyes) { const p = pr(e); line(g, [[[p[0] - 4, p[1]], [p[0] + 4, p[1]]], [[p[0], p[1] - 4], [p[0], p[1] + 4]]]) } g.fillStyle = mk; g.beginPath(); g.arc(E[0], E[1], 3, 0, 7); g.fill()
  g.fillStyle = ink2; g.font = `${w < 300 ? 10 : 11}px "Geist Mono","PingFang SC","Noto Sans SC",monospace`; g.fillText(T.turn, 12, 18)
}
view.setAttribute('role', 'img'); view.setAttribute('aria-label', T.view); let hold = null
view.onpointerdown = (e) => { view.setPointerCapture(e.pointerId); hold = [e.clientX, e.clientY] }; view.onpointermove = (e) => { if (!hold) return; yaw -= (e.clientX - hold[0]) * .008; tilt = Math.min(1.5, Math.max(-.05, tilt + (e.clientY - hold[1]) * .008)); hold = [e.clientX, e.clientY]; dirty = true }; view.onpointerup = view.onpointercancel = () => (hold = null)
view.onkeydown = (e) => { const d = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (d) { e.preventDefault(); yaw += d[0]; tilt = Math.min(1.5, Math.max(-.05, tilt + d[1])); dirty = true } }
new ResizeObserver(() => (dirty = true)).observe(document.body); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => (dirty = true)); $('#photo').onload = () => (dirty = true); document.fonts?.ready.then(() => (dirty = true))
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let last = 0
function frame(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; if (mix < 1) { mix = calm ? 1 : Math.min(1, mix + dt / .8); dirty = true } if (dirty) { dirty = mix < 1; const e = mix * mix * (3 - 2 * mix), c = prev && mix < 1 ? q.map((x, i) => prev[i] + (x - prev[i]) * e) : q; picture(c); space(c) } requestAnimationFrame(frame) }
if (new URLSearchParams(location.search).has('sea')) { sea = true; bs.setAttribute('aria-pressed', true) }
run(); requestAnimationFrame(frame)
globalThis.demo = { put, wipe: (v) => { wipe.value = v; wipe.oninput() }, get q() { return q } }
