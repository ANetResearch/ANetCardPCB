import { Rig, readHand } from './rig.js'
import { Hand, Fish, Slab, TRY, LETTER, OPEN, paperGap } from './hold.js'
import { MCP, PIP, DIP, TH0, TH2, PACE } from './touch.js'
import { renderer } from './gl.js'
import { T } from './v3.js'
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const zh = (Q.get('lang') ?? (/\/zh\//.test(document.referrer) ? 'zh' : document.referrer.includes('/projects/') ? 'en' : navigator.language)).startsWith('zh'), t = (a, b) => (zh ? b : a)
document.documentElement.lang = zh ? 'zh-CN' : 'en'; document.title = t('The hands', '手')
const theme = Q.get('theme') ?? (() => { try { return localStorage['tidings-theme'] } catch { return null } })(); if (theme) document.documentElement.dataset.theme = theme
const el = (n, p = {}, ...c) => { const x = Object.assign(document.createElement(n), p); x.append(...c); return x }
const st = { obj: Q.get('obj') ?? 'letter', n: +(Q.get('n') ?? 4) - 1, way: Q.get('way') ?? 'show', depth: 0, L: 0.32, slide: 0, force: 0.6, soft: true, wet: true, dots: Q.get('dots') !== '0', ghost: false, hide: false }
const cam = { yaw: +(Q.get('yaw') ?? -16), tilt: +(Q.get('tilt') ?? 16), far: 1 }
const F = ['index', 'middle', 'ring', 'little', 'thumb'], NAME = [t('Index', '食指'), t('Middle', '中指'), t('Ring', '无名指'), t('Little', '小指'), t('Thumb', '拇指')]
const SAY = [
  [t('1. The letter as a thin body', '1. 把信当成一件薄的物体'), t('Every finger looks for the nearest skin. At the edge the nearest point jumps to the other side, and the fingers wrap around it.', '每根手指都去找最近的面。到了边缘，最近的点忽前忽后，手指就缠到边上去了。')],
  [t('2. One side for each finger', '2. 每根手指只认一面'), t('Four fingers know only the back, the thumb only the front. The palm is still placed by guess, and the fingers come out through the paper.', '四指只认背面，拇指只认正面。手掌的位置还是估的，手指从纸里穿了出来。')],
  [t('3. Palm placed by a solver', '3. 手掌的位置由程序解出'), t('The place is right. But the middle joints stand at their stop, the solver still counts on them, and the tips stay in the paper.', '位置对了。但中间的关节已经伸到头，算的时候还指望着它，指尖就留在纸里。')],
  [t('4. Joints at their stop are left out', '4. 到头的关节不再参与'), t('What cannot move is fixed, the rest is solved again. Only the tips pull, and the solved pose is held firmly.', '动不了的关节先固定，其余的重新解一遍。只让指尖用力，解好的手势守得更牢。')],
]
const FSAY = { show: [t('Held up in both hands', '两手捧到眼前'), t('Palm first, then each finger until it meets the skin. Move the fish: everything follows.', '先贴掌心，再让每根手指弯到碰着皮为止。移动鱼，手会跟着变。')], stem: [t('By the tail stem', '握住尾柄'), t('The thinnest part. A fingertip that meets its own palm stops there.', '身子最细的一处。指尖碰到自己的掌心就停住。')] }
let H, R, hands = [], body, root = { matrixWorld: new T.Matrix4() }, clock = 0, busy = 0, close = null, dirty = true
const eye = new T.Vector3(0, 0.1, 0.38), e = { eye: new T.Vector3(), dt: 1 / 60 }

function world() {
  const m = root.matrixWorld.elements; m.fill(0); m[15] = 1
  if (st.obj === 'letter') { m[0] = m[5] = m[10] = 1; m[14] = st.depth / 1e3; return }
  // head to the left (-z of the fish points to -x), a little nose up
  const a = st.way === 'stem' ? 0.06 : 0.1, c = Math.cos(a), s = Math.sin(a), x = st.slide / 1e3 + (st.way === 'stem' ? -0.1 : 0) ; m[2] = -1; m[4] = s; m[5] = c; m[8] = c; m[9] = -s; m[12] = x * c; m[13] = -x * s + (st.way === 'stem' ? 0 : 0.015)
}
/** place the hands for the object at home, then bring the object where the sliders say */
function setup() {
  const d = st.depth, s = st.slide; st.depth = 0; st.slide = 0; world(); close = null
  if (st.obj === 'letter') {
    body = new Slab(root, LETTER.wide, LETTER.high, LETTER.thick); body.at = () => 0.5; body.bow = (x) => -0.004 * ((x * x * 4) / LETTER.wide ** 2 - 0.33)
    for (const h of hands) (h.letter(body, st.n), h.step(e))
  } else {
    body = new Fish(root, st.L); R?.makeFish(body); hands[0].on = hands[1].on = false
    if (st.way === 'stem') hands[0].fish(body, 'stem', 0.88, eye); else { hands[1].fish(body, 'show', 0.3, eye); hands[0].fish(body, 'show', 0.63, eye) }
    for (const h of hands) h.on && h.step(e)
  }
  for (let k = 0; k < 40; k++) for (const h of hands) h.on && h.step(e)
  st.depth = d; st.slide = s; world(); wake()
}
const wake = () => { busy = 1.4; dirty = true }

/** the five fingers against the object */
function measure() {
  let bad = 0, deep = 0, near = 0, all = 0; const dots = []
  for (const h of hands) if (h.on) F.forEach((f, i) => H.meta.pad[f].forEach(([j, y, l], k) => {
    const p = h.at(f + (j + (i < 4 ? 1 : 0)), y, l), w = h.touch.spot[(i * 3 + j) * 4 + 3]; all++
    if (st.obj === 'letter') { const g0 = paperGap(p, i === 4, st.depth / 1e3), g = g0 === null ? null : g0 - (i === 4 ? 1 : -1) * body.bow(p[0]); const b = g !== null && g < -0.0026, n = g !== null && Math.abs(g) <= 0.0026; bad += b; near += n; if (b) deep = Math.min(deep, g); dots.push([p, b ? 2 : n ? 1 : 0]) }
    else { const g = gap(h, i, k), n = g < 0.0026; near += n; dots.push([p, n ? 1 : 0]) }
  }))
  return { bad, deep, near, all, dots }
}
const ct = new T.Vector3(), nn = new T.Vector3()
/** distance of pad k of finger i from the skin of the fish, with the solver's own search */
function gap(h, i, k) { const [j, y, l] = H.meta.pad[F[i]][k], p = h.at(F[i] + (j + (i < 4 ? 1 : 0)), y, l), s = h.touch.uv[i * 5 + k]; body.skin(s[0], s[1], ct, nn); const d = p.map((v, k) => v - [ct.x, ct.y, ct.z][k]); return Math.hypot(...d) > 0.009 ? 1 : d[0] * nn.x + d[1] * nn.y + d[2] * nn.z }

// —— controls
const seg = (label, all, get, set) => el('div', { className: 'r' }, label ? el('p', { textContent: label }) : '', el('div', { className: 'seg', role: 'group', ariaLabel: label }, ...all.map(([k, w]) => el('button', { type: 'button', textContent: w, ariaPressed: String(get() === k), onclick: () => { set(k); panel() } }))))
const slide = (label, key, lo, hi, show, then) => { const o = el('output', { textContent: show(st[key]) }), r = el('input', { type: 'range', min: lo, max: hi, step: (hi - lo) / 200, value: st[key], ariaLabel: label, oninput: () => { st[key] = +r.value; o.textContent = show(st[key]); then() } }); return el('div', { className: 'r' }, el('label', {}, label, o), r) }
const tog = (label, key) => el('button', { type: 'button', textContent: label, ariaPressed: String(!!st[key]), onclick: (x) => { st[key] = !st[key]; x.currentTarget.ariaPressed = String(!!st[key]); dirty = true } })
const mm = (v) => (v > 0.05 ? '+' : v < -0.05 ? '−' : '') + Math.abs(v).toFixed(1) + ' mm'
function panel() {
  const L = st.obj === 'letter', [head, text] = L ? SAY[st.n] : FSAY[st.way], say = el('p', { id: 'say' }, el('b', { textContent: head }), text)
  $('#panel').replaceChildren(
    seg('', [['letter', t('Letter', '信')], ['fish', t('Fish', '鱼')]], () => st.obj, (k) => { st.obj = k; setup() }),
    ...(L ? [seg(t('Attempt', '第几次尝试'), [0, 1, 2, 3].map((k) => [k, String(k + 1)]), () => st.n, (k) => { st.n = k; setup() }), say, slide(t('Move the paper', '前后移动信纸'), 'depth', -14, 14, mm, () => { world(); wake() })]
      : [seg(t('Hold', '握法'), [['show', t('Both hands', '双手')], ['stem', t('Tail stem', '尾柄')]], () => st.way, (k) => { st.way = k; st.slide = 0; setup() }), say, slide(t('Slide the fish', '沿身子移动鱼'), 'slide', -45, 45, mm, () => { world(); wake() }), slide(t('Length of the fish', '鱼长'), 'L', 0.2, 0.44, (v) => Math.round(v * 100) + ' cm', setup)]),
    el('button', { id: 'go', type: 'button', textContent: t('Close the hand, 10× slower', '合手，放慢十倍'), onclick: start }),
    el('table', {}, el('thead', {}, el('tr', {}, ...['', t('knuckle', '掌指'), t('middle', '中节'), t('end', '末节'), t('arrives', '到位')].map((w) => el('th', { textContent: w, scope: 'col' })))), el('tbody', { id: 'rows' }, ...F.map((_, i) => el('tr', {}, el('th', { scope: 'row', textContent: NAME[i] }), ...[0, 1, 2].map(() => el('td', {}, el('i'))), el('td', { textContent: Math.round((Math.log(20) * 1000) / PACE[i]) + ' ms' }))))),
    el('div', { className: 'tog' }, tog(t('Pads', '触点'), 'dots'), tog(t('Soft skin', '皮肉让位'), 'soft'), tog(t('Wet', '湿'), 'wet'), tog(t('See through', '透视'), 'ghost'), tog(t('Contact print', '接触印'), 'hide')))
  dirty = true
}
function start() { const h = hands[0].on ? hands[0] : hands[1]; close = { t: 0, to: h.touch.q.slice(), at: [0, 0, 0, 0, 0] }; for (const h of hands) h.on && h.open(); busy = 9 }
const LIM = [[MCP, PIP, DIP], [TH0, TH2, [-12, 66]]]
let rows
function table() {
  rows = $('#rows'); const h = hands[0].on ? hands[0] : hands[1], q = h.grip.q
  for (let i = 0; i < 5; i++) {
    const r = rows.children[i], v = i < 4 ? [q[i * 4], q[i * 4 + 1], q[i * 4 + 2]] : [q[16], q[19], q[20]], lim = LIM[+(i === 4)]
    v.forEach((x, k) => { const m = r.children[k + 1].firstChild, [a, b] = lim[k]; m.style.setProperty('--v', clamp((x - a) / (b - a), 0, 1).toFixed(3)); m.className = x < a + 0.6 || x > b - 0.6 ? 'stop' : ''; m.title = Math.round(x) + '°' })
    if (close) { const k = close.at[i]; r.children[4].textContent = k ? Math.round(k) + ' ms' : Math.round(close.t) + ' …' }
  }
}
function numbers(m) {
  const L = st.obj === 'letter', o = (b, s, bad) => el('span', { className: bad ? 'bad' : '' }, el('b', { textContent: b }), ' ' + s)
  $('#num').replaceChildren(...(L ? [o(`${m.bad} / ${m.all}`, t('pads on the wrong side', '触点在纸的错误一面'), m.bad), o(m.bad ? (-m.deep * 1e3).toFixed(1) + ' mm' : '–', t('deepest', '最深'), m.bad)] : []), o(`${m.near} / ${m.all}`, t('pads touching', '触点贴住')))
}
// —— frame
const view = $('#view'), c = $('#c'), ov = $('#ov'), g = ov.getContext('2d'); let W = 0, Hh = 0, dpr = 1
new ResizeObserver(() => { dpr = Math.min(2, devicePixelRatio || 1); W = view.clientWidth; Hh = view.clientHeight; for (const k of [c, ov]) (k.width = Math.max(1, W * dpr), k.height = Math.max(1, Hh * dpr)); dirty = true }).observe(view)
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
const camera = () => { const y = (cam.yaw * Math.PI) / 180, p = (cam.tilt * Math.PI) / 180, fov = 0.5, at = cam.to ? cam.to : st.obj === 'letter' ? [0, -0.022, 0] : st.way === 'stem' ? [-0.075, -0.015, 0.0] : [0.018, -0.02, 0], need = st.obj === 'letter' ? 0.3 : Math.max(0.3, st.L * 1.24), a = W / Math.max(1, Hh), d = (cam.far * (W < 480 ? 1.12 : 1) * Math.max(need / a, st.obj === 'letter' ? 0.215 : 0.2)) / (2 * Math.tan(fov / 2)) + 0.05; return { fov, at, cam: [at[0] + d * Math.sin(y) * Math.cos(p), at[1] + d * Math.sin(p), at[2] + d * Math.cos(y) * Math.cos(p)] } }
let last = 0, aim = null
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1e3); last = now; tick(dt) }
function tick(dt) {
  if (!R || !W) return
  if (aim) { const k = 1 - Math.exp(-7 * dt), a = aim[0] - cam.yaw, b = aim[1] - cam.tilt; cam.yaw += a * k; cam.tilt += b * k; cam.far += (1 - cam.far) * k; if (Math.abs(a) + Math.abs(b) < 0.1) aim = null; dirty = true }
  if (busy > 0) {
    busy -= dt; dirty = true; e.dt = close ? dt / 10 : dt; for (const h of hands) if (h.on) (h.touch.force = st.force, h.step(e))
    if (close) {
      close.t += dt * 100; const h = hands[0].on ? hands[0] : hands[1]
      for (let i = 0; i < 5; i++) if (!close.at[i]) { const ix = i < 4 ? [i * 4, i * 4 + 1] : [16, 17, 19]; let a = 0, b = 0; for (const k of ix) (a += Math.abs(close.to[k] - h.touch.now[k]), b += Math.abs(close.to[k] - OPEN[k])); if (a < b * 0.05) close.at[i] = close.t }
      if (close.at.every(Boolean)) { table(); close = null; busy = 1 }
    }
  }
  if (!dirty) return; dirty = false
  const k = camera(), s = { ...k, bg: rgb(css('--paper')), mark: rgb(css('--mark')), letter: st.obj === 'letter', world: new Float32Array(root.matrixWorld.elements), hands: hands.filter((h) => h.on), soft: +st.soft, wet: st.wet ? 0.7 : 0, ghost: st.ghost ? 0.5 : 0, hide: st.hide }
  R.draw(s); const m = measure(); table(); numbers(m); overlay(m)
}
function overlay(m) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh); if (!st.dots || st.hide) return; const z = clamp(W / 640, 0.55, 1)
  const ink = css('--ink'), paper = css('--paper'), mark = css('--mark'), P = (p) => { const [x, y] = R.project(p); return [x * W, y * Hh] }
  for (const h of hands) if (h.on) for (let i = 0; i < 5; i++) {
    const b = i < 4 ? 1 : 0, tip = H.meta.L[F[i]][2] / 1e3, pts = [0, 1, 2].map((j) => P(h.at(F[i] + (j + b)))).concat([P(h.at(F[i] + (2 + b), 0, tip))])
    for (const [w, col] of [[3, paper], [1, ink]]) { g.lineWidth = w; g.strokeStyle = col; g.globalAlpha = w > 1 ? 0.5 : 0.9; g.beginPath(); pts.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](...p)); g.stroke() } g.globalAlpha = 1
    for (const p of pts.slice(0, 3)) { g.beginPath(); g.arc(...p, 2.6 * z, 0, 7); g.fillStyle = paper; g.fill(); g.lineWidth = 1; g.strokeStyle = ink; g.stroke() }
  }
  for (const [p, k] of m.dots) { const [x, y] = P(p); g.beginPath(); g.arc(x, y, (k === 2 ? 4.6 : k ? 3.4 : 2.4) * z, 0, 7); g.fillStyle = k === 2 ? mark : k ? ink : paper; g.fill(); g.lineWidth = 1; g.strokeStyle = k ? paper : ink; g.stroke() }
}
// —— pointer: drag turns, wheel or two fingers bring nearer
const on = new Map(); let gapp = 0
view.onpointerdown = (x) => { aim = null; if (x.pointerType !== 'touch') view.setPointerCapture(x.pointerId); on.set(x.pointerId, [x.clientX, x.clientY]) }
view.onpointermove = (x) => { const p = on.get(x.pointerId); if (!p) return; const dx = x.clientX - p[0], dy = x.clientY - p[1]; p[0] = x.clientX; p[1] = x.clientY; if (on.size > 1) { const [a, b] = [...on.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gapp) cam.far = clamp((cam.far * gapp) / d, 0.4, 1.8); gapp = d } else { cam.yaw -= dx * 0.4; if (x.pointerType !== 'touch') cam.tilt = clamp(cam.tilt + dy * 0.3, -60, 80) } dirty = true }
view.onpointerup = view.onpointercancel = view.onpointerleave = (x) => { on.delete(x.pointerId); gapp = 0 }
view.addEventListener('wheel', (x) => { if (!x.ctrlKey && self !== top) return; x.preventDefault(); cam.far = clamp(cam.far * Math.exp(x.deltaY * 0.0012), 0.4, 1.8); dirty = true }, { passive: false })
view.tabIndex = 0; view.ariaLabel = t('Three-dimensional view. Arrow keys turn it.', '三维视图，方向键转动'); view.onkeydown = (x) => { const k = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[x.key]; if (k) (x.preventDefault(), (cam.yaw += k[0]), (cam.tilt = clamp(cam.tilt + k[1], -60, 80)), (dirty = true)) }
const VIEW = [[t('Front', '正面'), -16, 16], [t('Back', '背面'), 162, 6], [t('Side', '侧面'), 84, 8]]
$('#cams').append(...VIEW.map(([w, a, b]) => el('button', { type: 'button', textContent: w, onpointerdown: (x) => x.stopPropagation(), onclick: () => { cam.yaw = ((((cam.yaw - a + 180) % 360) + 360) % 360) + a - 180; aim = [a, b]; dirty = true } })))
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => (dirty = true))

$('#err').textContent = t('Loading', '正在载入')
try {
  const img = async (n) => createImageBitmap(await (await fetch(n + '.webp')).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: n.startsWith('hand') ? 'flipY' : 'from-image' }), N = ['hand_c', 'hand_h', 'hand_m', 'letter_c', 'letter_h', 'fish']
  const [buf, ...im] = await Promise.all([fetch('hand.bin').then((r) => r.arrayBuffer()), ...N.map(img)]); H = readHand(buf); hands = [new Hand(new Rig(H.meta), 'R'), new Hand(new Rig(H.meta), 'L')]
  R = await renderer(c, H, Object.fromEntries(N.map((n, i) => [n, im[i]]))); if (!R) throw Error('WebGL2')
  $('#err').remove(); setup(); panel(); globalThis.demo = { st, cam, setup, panel, start, world, wake, tick, measure, hands }
  if (Q.has('still')) { busy = 0; dirty = true; setInterval(() => W && dirty && tick(0), 100) } else requestAnimationFrame(frame)
} catch (x) { console.error(x); $('#err').textContent = t('This page needs WebGL2.', '本页需要 WebGL2。') }
