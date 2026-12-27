// Light and frame time: three things to touch. 01 real pictures of the game with each effect off and on; 02 the rules of the game's size chooser (pace.js) fed with a timer that reads too high; 03 measured frames with the sky filtered in one frame or over six.
import { run } from './pace.js'
const $ = (s) => document.getElementById(s), zh = document.documentElement.lang.startsWith('zh'), still = matchMedia('(prefers-reduced-motion:reduce)').matches
const T = zh ? {
  tabs: ['画面', '时钟', '天光'], views: { wide: '渔排', deck: '桨板' }, fx: ['环境遮蔽', '高光抗闪', '时间抗锯齿'], off: '全关', all: '全开', none: '；60 米以外不计算', show: '右边看什么', near: '放大看', far: '看全图', maps: ['画面', '遮蔽', '权重'], ml: ['', '遮蔽系数，越白越敞开', '新帧的权重，越亮越高'], flick: '闪烁', bad: '此浏览器无法显示 AVIF 图片',
  wall: '实际帧长', reads: '计时器读数为实际的', ms: ' 毫秒', x: ' 倍', rain: '雨天', rafts: '渔排', by: '只凭计时器', byw: '按实际时间校准', s: ' 秒', said: '读数', really: '右图：实际', meas: '实测', ask: '放大后读数预计低于 12 毫秒就直接放大；否则只要当前读数低于 14 毫秒，每 4 秒放大一档',
  one: '集中在一帧', six: '每帧一级', lv: '粗糙度', frame: '第 ', frame2: ' 帧', copy: '复制天空', swap: '启用新贴图', filt: '滤波第 ', filt2: ' 级', p99: '滤波帧最长', mid: '其他帧', w: { rain: '雨天', wide: '渔排' }, title: '光与帧时间',
} : {
  tabs: ['Picture', 'Clock', 'Sky light'], views: { wide: 'Rafts', deck: 'Board' }, fx: ['Occlusion', 'Glints', 'Temporal'], off: 'all off', all: 'all on', none: '; nothing beyond 60 m', show: 'shown on the right', near: 'Closer', far: 'Whole picture', maps: ['Picture', 'Occlusion', 'Weight'], ml: ['', 'occlusion, white is open', 'share of the new frame, lighter is more'], flick: 'flicker', bad: 'This browser cannot show AVIF pictures',
  wall: 'true frame', reads: 'timer reads', ms: ' ms', x: ' ×', rain: 'Rain', rafts: 'Rafts', by: 'by the timer', byw: 'timer set by the wall clock', s: ' s', said: 'timer says', really: 'right: true', meas: 'measured', ask: 'grows at once if the larger size should read under 12 ms, otherwise one step every 4 s while it reads under 14 ms',
  one: 'In one frame', six: 'One level a frame', lv: 'roughness', frame: 'frame ', frame2: '', copy: 'sky copied', swap: 'new map in use', filt: 'level ', filt2: ' filtered', p99: 'longest with filter', mid: 'other frames', w: { rain: 'Rain', wide: 'Rafts' }, title: 'Light and frame time',
}
document.title = T.title
const c = $('c'), g = c.getContext('2d'), st = c.parentElement; let W = 1, H = 1, D = 1, css = {}
const theme = () => { const s = getComputedStyle(document.documentElement); for (const k of ['paper', 'paper-2', 'ink', 'ink-2', 'mark', 'mark-ink', 'rule', 'rule-strong']) css[k] = s.getPropertyValue('--' + k).trim() }
theme(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { theme(); dirty = 1 })
let dirty = 1; new ResizeObserver(() => { D = Math.min(2, devicePixelRatio || 1); W = st.clientWidth; H = st.clientHeight; c.width = Math.round(W * D); c.height = Math.round(H * D); g.setTransform(D, 0, 0, D, 0, 0); dirty = 1 }).observe(st)
const el = (tag, o = {}, ...k) => { const e = Object.assign(document.createElement(tag), o); for (const [a, v] of Object.entries(o.at ?? {})) e.setAttribute(a, v); e.append(...k); return e }
const got = new Map(), pic = (u) => { let o = got.get(u); if (!o) { o = { im: new Image(), ok: false }; got.set(u, o); o.im.onload = () => { o.ok = true; dirty = 1 }; o.im.onerror = () => { o.bad = true; dirty = 1 }; o.im.src = 'pic/' + u } return o }
const mono = (n) => `400 ${n}px "Geist Mono","PingFang SC","Noto Sans SC",monospace`, ease = (x) => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k
const txt = (s, x, y, col = 'ink-2', al = 'left', n = 11) => { g.fillStyle = css[col]; g.font = mono(n); g.textAlign = al; g.fillText(s, x, y) }
const line = (x0, y0, x1, y1, col, w = 1, dash = []) => { g.strokeStyle = css[col]; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]) }
/** draws the part r = [x, y, w, h] of a picture over the box; smooth or as squares */
const fill = (im, r, box, smooth = true) => { g.imageSmoothingEnabled = smooth; g.imageSmoothingQuality = 'high'; g.drawImage(im, ...r, ...box) }
/** the largest part of a w x h picture with the shape of the box, about the point (fx, fy) */
const cover = (w, h, bw, bh, fx = .5, fy = .5) => { const k = Math.max(bw / w, bh / h), a = bw / k, b = bh / k; return [Math.min(w - a, Math.max(0, fx * w - a / 2)), Math.min(h - b, Math.max(0, fy * h - b / 2)), a, b] }

/* 01 */
const SPOT = { deck: [420 / 1600, 30 / 900, .2, .2], wide: [880 / 1600, 330 / 900, .2, .2] }, N = 12, COLS = 6, PW = 1600, PH = PW * 9 / 16 // spots in shares of the picture
const P = { v: 'wide', bits: [1, 1, 1], div: .5, near: false, map: 0, k: 0, f: 0 }
const key = (b) => P.v + '-' + b.join(''), seqOf = (b) => pic(key(b) + '-s.avif')
// How far a pixel jumps away from the mean of the frame before and the frame after, in 1/10000 of full brightness. Taken from the frames before they were packed for this page (packing adds noise of its own).
const FLICK = { wide: [217.8, 222.8, 223.1, 224.5, 93.4, 93.2, 93.8, 94.7], deck: [184.5, 183.2, 180.6, 183.5, 86.5, 87, 86.9, 86.8] }
const flick = (b) => Math.round(FLICK[P.v][b[0] + 2 * b[1] + 4 * b[2]])
const picture = {
  build() {
    $('set').replaceChildren(...Object.keys(T.views).map((v) => el('button', { type: 'button', textContent: T.views[v], at: { 'aria-pressed': P.v === v }, onclick: () => { P.v = v; build() } })))
    $('ctl').replaceChildren(...T.fx.map((n, i) => el('button', { type: 'button', className: P.map ? 'sw low' : 'sw', textContent: n, at: { role: 'switch', 'aria-checked': !!P.bits[i] }, onclick: () => { P.bits[i] ^= 1; P.map = 0; build() } })), el('div', { className: 'set gap', at: { role: 'group', 'aria-label': T.show } }, ...T.maps.map((n, i) => el('button', { type: 'button', textContent: n, at: { 'aria-pressed': P.map === i }, onclick: () => { P.map = i; if (i) P.near = false; build() } }))), el('button', { type: 'button', className: 'box', textContent: P.near ? T.far : T.near, onclick: () => { P.near = !P.near; if (P.near) P.map = 0; build() } }))
  },
  move(x, y, e) { const r = this.spot; if (e === 'tap' && !P.near && r && x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3] && Math.abs(x - P.div * W) > 30) { P.near = true; P.map = 0; build(); return } P.div = Math.min(1, Math.max(0, x / W)); dirty = 1 },
  key(k) { P.div = Math.min(1, Math.max(0, P.div + k * .02)); dirty = 1 },
  draw(t, dt) {
    const want = +P.near; if (P.k !== want) { P.k = still ? want : want > P.k ? Math.min(1, P.k + dt / 600) : Math.max(0, P.k - dt / 600); dirty = 1 } if (P.near && P.k === 1) dirty = 1
    if (!dirty) return
    const A = pic(key([0, 0, 0]) + '.avif'), B = pic(P.map ? P.v + ['', '-ao', '-w'][P.map] + '.webp' : key(P.bits) + '.avif'), s = SPOT[P.v], k = ease(P.k), full = cover(PW, PH, W, H, s[0] + s[2] / 2, .5), a = [s[0] * PW, s[1] * PH, s[2] * PW, s[3] * PH], n = cover(a[2], a[3], W, H), near = [a[0] + n[0], a[1] + n[1], n[2], n[3]], r = full.map((v, i) => lerp(v, near[i], k)), X = P.div * W
    let SA, SB; if (P.near) { SA = seqOf([0, 0, 0]); SB = seqOf(P.bits) } const play = P.k === 1 && SA.ok && SB.ok; if (play && !still) P.f = (t / 90) % (2 * N - 2); const f = P.f | 0, i = f < N ? f : 2 * N - 2 - f
    const side = (o, S, x0, x1) => { if (x1 <= x0) return; g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, H); g.clip(); if (play) { const w = S.im.width / COLS, h = S.im.height / (N / COLS); fill(S.im, [(i % COLS) * w + n[0] / a[2] * w, ((i / COLS) | 0) * h + n[1] / a[3] * h, n[2] / a[2] * w, n[3] / a[3] * h], [0, 0, W, H], false) } else if (o.ok) { const q = o.im.width / PW; fill(o.im, r.map((v) => v * q), [0, 0, W, H]) } g.restore() }
    g.fillStyle = css['paper-2']; g.fillRect(0, 0, W, H); side(A, SA, 0, X); side(B, SB, X, W); if (A.bad) txt(T.bad, W / 2, H / 3, 'ink', 'center')
    this.spot = null; if (k < .5) { const z = W / r[2], q = [(a[0] - r[0]) * z, (a[1] - r[1]) * z, a[2] * z, a[3] * z]; this.spot = q; g.globalAlpha = 1 - 2 * k; g.strokeStyle = css.mark; g.lineWidth = 1.5; const m = 12; g.beginPath(); for (const [x, y, dx, dy] of [[q[0], q[1], 1, 1], [q[0] + q[2], q[1], -1, 1], [q[0], q[1] + q[3], 1, -1], [q[0] + q[2], q[1] + q[3], -1, -1]]) { g.moveTo(x + dx * m, y); g.lineTo(x, y); g.lineTo(x, y + dy * m) } g.stroke(); g.globalAlpha = 1 }
    line(X, 0, X, H, 'paper', 3); line(X, 0, X, H, 'mark', 1); g.fillStyle = css.paper; g.fillRect(X - 13, H / 2 - 9, 26, 18); g.strokeStyle = css.mark; g.lineWidth = 1; g.strokeRect(X - 12.5, H / 2 - 8.5, 25, 17); g.beginPath(); for (const d of [-1, 1]) { g.moveTo(X + d * 4, H / 2 - 3.5); g.lineTo(X + d * 8, H / 2); g.lineTo(X + d * 4, H / 2 + 3.5) } g.stroke()
    const on = T.fx.filter((_, j) => P.bits[j]), nm = on.length === 3 ? T.all : on.length ? on.join(' + ').toLowerCase() : T.off, fa = play && flick([0, 0, 0]), fb = play && flick(P.bits); $('a').innerHTML = T.off + (play ? `<br>${T.flick} <b>${fa}</b>` : ''); $('b').innerHTML = (P.map ? T.ml[P.map] + (P.map === 1 && P.v === 'wide' ? T.none : '') : nm) + (play ? `<br>${T.flick} <b>${fb}</b>` : ''); $('a').hidden = P.div < .06; $('b').hidden = P.div > .94
    dirty = 0
  },
}

/* 02 */
const RUNS = { rain: { wall: 8.2, reads: 2.27, after: [[0, 1352], [2, 1884], [6, 2048], [20, 2048]], before: [[0, 1352], [5, 1352], [10, 1352], [15, 1352]] }, rafts: { wall: 9.3, reads: 2.04, after: [[0, 1352], [2, 1597], [6, 1741], [9, 2048], [20, 2048]], before: [[0, 1352], [9, 1475], [13, 1597]] } }
const K = { set: 'rain', wall: 8.2, reads: 2.27, t: 0, hold: 0, L: null }, SECS = 20, CUT = [.215, .05, .3, .3]
const at = (L, t) => { let r = L[0]; for (const p of L) if (p[0] <= t) r = p; return r }
const size = (w) => `${Math.round(w)} × ${Math.round(w * 9 / 16)}`, small = document.createElement('canvas'), sg = small.getContext('2d')
const clock = {
  build() {
    const pick = (n) => { K.set = n; if (RUNS[n]) (K.wall = RUNS[n].wall, K.reads = RUNS[n].reads); K.L = null; build() }
    $('set').replaceChildren(...['rain', 'rafts'].map((n) => el('button', { type: 'button', textContent: T[n], at: { 'aria-pressed': K.set === n }, onclick: () => pick(n) })))
    const sl = (n, k, min, max, step, f) => { const o = el('output', { textContent: f(K[k]) }), i = el('input', { type: 'range', min, max, step, value: K[k], at: { 'aria-label': n } }); i.oninput = () => { K[k] = +i.value; o.textContent = f(K[k]); K.set = ''; K.L = null; for (const b of $('set').children) b.setAttribute('aria-pressed', false); note(); dirty = 1 }; return el('label', { className: 'sl' }, n, o, i) }
    const nt = el('p', { className: 'note wide' }); nt.style.margin = 0; const note = () => (nt.innerHTML = `${T.said} <b>${(K.wall * K.reads).toFixed(1)}${T.ms}</b>${zh ? '；' : '; '}${T.ask}`); note()
    $('ctl').replaceChildren(sl(T.wall, 'wall', 6, 15, .1, (v) => v.toFixed(1) + T.ms), sl(T.reads, 'reads', 1, 2.8, .01, (v) => v.toFixed(2) + T.x), nt)
  },
  box() { const y = Math.round(H * (W < 560 ? .5 : .56)); return { y, l: W < 560 ? 38 : 58, r: W - (W < 560 ? 12 : 24), t: y + 30, b: H - 26 } },
  move(x, y) { const b = this.box(); K.t = Math.min(SECS, Math.max(0, (x - b.l) / (b.r - b.l) * SECS)); K.hold = performance.now() + 4000; dirty = 1 },
  key(k) { K.t = Math.min(SECS, Math.max(0, K.t + k * .25)); K.hold = performance.now() + 6000; dirty = 1 },
  draw(t, dt) {
    if (still && !K.hold) (K.t = 12, K.hold = 1); if (!still && t > K.hold) { K.t = (K.t + dt / 1000 * 2) % (SECS + 2); dirty = 1 } if (!dirty) return
    K.L ??= [run({ wall: K.wall, reads: K.reads, known: false }), run({ wall: K.wall, reads: K.reads, known: true })]
    const now = Math.min(K.t, SECS), [a, b] = K.L.map((l) => at(l, now)), B = this.box(), im = pic('deck-111.avif'); g.fillStyle = css.paper; g.fillRect(0, 0, W, H)
    const half = Math.round(W / 2), h = B.y; if (im.ok) [a, b].forEach((p, i) => { const q = im.im.width / 2048, k = Math.min(1, p[1] / 2048), r = cover(CUT[2] * 2048, CUT[3] * 1152, W / 2, h), sw = Math.max(1, Math.round(r[2] * k)), sh = Math.max(1, Math.round(r[3] * k)); small.width = sw; small.height = sh; sg.imageSmoothingQuality = 'high'; sg.drawImage(im.im, (CUT[0] * 2048 + r[0]) * q, (CUT[1] * 1152 + r[1]) * q, r[2] * q, r[3] * q, 0, 0, sw, sh); fill(small, [0, 0, sw, sh], [i ? half : 0, 0, i ? W - half : half, h], false) })
    line(half, 0, half, h, 'paper', 3); line(0, h + .5, W, h + .5, 'rule-strong')
    $('a').innerHTML = `${T.by}<br><b>${size(a[1])}</b>`; $('b').innerHTML = `${T.byw}<br><b>${size(b[1])}</b>`; $('a').hidden = $('b').hidden = false
    const X = (s) => B.l + (B.r - B.l) * s / SECS, lo = 1200, hi = 2120, Y = (w) => B.b - (B.b - B.t) * (w - lo) / (hi - lo)
    for (const w of [1352, 1597, 1884, 2048]) { line(B.l, Math.round(Y(w)) + .5, B.r, Math.round(Y(w)) + .5, 'rule'); txt(w, B.l - 8, Y(w) + 4, 'ink-2', 'right', W < 560 ? 9.5 : 11) }
    for (let s = 0; s <= SECS; s += 5) { line(X(s), B.b, X(s), B.b + 5, 'rule-strong'); txt(s + (s === SECS ? T.s : ''), X(s), B.b + 18, 'ink-2', s === SECS ? 'right' : 'center', W < 560 ? 9.5 : 11) } line(B.l, B.b + .5, B.r, B.b + .5, 'rule-strong')
    const step = (L, col, w, off) => { g.strokeStyle = css[col]; g.lineWidth = w; g.beginPath(); L.forEach(([s, v], i) => { i ? (g.lineTo(X(s), Y(L[i - 1][1]) + off), g.lineTo(X(s), Y(v) + off)) : g.moveTo(X(s), Y(v) + off) }); g.lineTo(X(SECS), Y(L.at(-1)[1]) + off); g.stroke() }
    const R = RUNS[K.set]; step(K.L[0], 'ink', 1.5, 1); step(K.L[1], 'mark', 2, -1)
    if (R) { const o = (s, v, col) => { g.fillStyle = css.paper; g.strokeStyle = css[col]; g.lineWidth = 1.5; g.beginPath(); g.arc(X(s), Y(v), 3.6, 0, 7); g.fill(); g.stroke() }; R.after.forEach(([s, v]) => s < SECS && o(s, v, 'mark')); R.before.forEach(([s, v]) => s && o(s, v, 'ink')); g.beginPath(); const lx = B.r - (zh ? 52 : 68), ly = B.t - 14; g.fillStyle = css.paper; g.strokeStyle = css['ink-2']; g.arc(lx, ly - 4, 3.6, 0, 7); g.stroke(); txt(T.meas, B.r, ly, 'ink-2', 'right') }
    const x = X(now); line(x, B.t - 8, x, B.b, 'ink-2', 1, [2, 3]); g.fillStyle = css.ink; g.beginPath(); g.arc(x, Y(a[1]) + 1, 3.4, 0, 7); g.fill(); g.fillStyle = css.mark; g.beginPath(); g.arc(x, Y(b[1]) - 1, 3.4, 0, 7); g.fill()
    const s = `${W < 560 ? T.really.replace(/^.*[:：] ?/, '') : T.really} ${b[2].toFixed(1)}${T.ms}   ${T.said} ${b[3].toFixed(1)}${T.ms}`; txt(s, B.l, B.t - 14, 'ink', 'left', W < 400 ? 9.5 : 11); dirty = 0
  },
}

/* 03 */
const F = {"rain":{"one":{"l":[[7.9,""],[7.9,""],[8.2,""],[8.2,""],[7.9,""],[8.1,""],[8,""],[8.2,""],[8.3,""],[8.6,""],[9.8,"all"],[8.1,""],[7.9,""],[7.9,""],[8.1,""],[8.2,""],[8,""],[8.2,""],[8,""],[7.8,""],[8.2,""],[8.3,""],[8,""],[8.3,""],[7.9,""],[7.9,""],[8.3,""],[8.1,""],[7.8,""],[8.1,""],[7.9,""],[7.8,""],[8.2,""],[8.1,""],[7.9,""],[8.2,""],[7.9,""],[7.8,""],[8.3,""],[8.1,""],[8,""],[8.1,""]],"mid":8.1,"p99":9.8,"n":28},"six":{"l":[[8,""],[8,""],[8.2,""],[8.1,""],[7.9,""],[8.4,""],[7.8,""],[8.1,""],[8.4,""],[8.2,""],[8,-1],[8.3,0],[8.3,1],[8.3,2],[8.7,3],[8.6,4],[8.6,5],[8.2,""],[7.9,""],[7.9,""],[8.4,""],[8.1,""],[7.9,""],[8.2,""],[7.9,""],[8.1,""],[8.3,""],[8.1,""],[7.9,""],[8.1,""],[7.9,""],[7.8,""],[8.1,""],[8.1,""],[7.9,""],[8.1,""],[7.9,""],[7.9,""],[8.3,""],[8.3,""],[8,""],[8.3,""]],"mid":8.1,"p99":8.7,"n":29}},"wide":{"one":{"l":[[9.6,""],[9.6,""],[9.7,""],[9.5,""],[9.8,""],[10,""],[9.6,""],[9.7,""],[9.8,""],[9.5,""],[11.9,"all"],[9.8,""],[9.7,""],[9.8,""],[9.9,""],[9.7,""],[9.8,""],[9.8,""],[9.7,""],[9.8,""],[9.9,""],[9.5,""],[9.9,""],[9.7,""],[9.7,""],[9.7,""],[9.7,""],[9.6,""],[9.7,""],[9.6,""],[9.7,""],[9.7,""],[9.8,""],[9.6,""],[9.8,""],[9.7,""],[9.6,""],[9.7,""],[9.7,""],[9.6,""],[9.8,""],[9.7,""]],"mid":9.7,"p99":11.9,"n":28},"six":{"l":[[10.1,""],[10,""],[10,""],[9.9,""],[10.4,""],[10.1,""],[9.9,""],[10.1,""],[10,""],[9.9,""],[10.4,-1],[10.1,0],[10.4,1],[10.7,2],[10.5,3],[10.5,4],[11,5],[10.1,""],[10,""],[10.1,""],[10.2,""],[9.8,""],[10,""],[10.2,""],[10.1,""],[10.2,""],[10,""],[9.8,""],[10,""],[9.9,""],[10,""],[10.1,""],[9.9,""],[10,""],[10.2,""],[10.1,""],[10,""],[10.3,""],[10.1,""],[9.8,""],[10.2,""],[10.1,""]],"mid":10.1,"p99":11,"n":29}}}, E = { set: 'wide', six: false, f: 0, hold: 0 }
const sky = {
  build() {
    $('set').replaceChildren(...['wide', 'rain'].map((n) => el('button', { type: 'button', textContent: T.w[n], at: { 'aria-pressed': E.set === n }, onclick: () => { E.set = n; build() } })))
    $('ctl').replaceChildren(el('div', { className: 'set' }, ...[false, true].map((v) => el('button', { type: 'button', textContent: v ? T.six : T.one, at: { 'aria-pressed': E.six === v }, onclick: () => { E.six = v; build() } }))), el('p', { className: 'note', innerHTML: (() => { const q = F[E.set][E.six ? 'six' : 'one']; return `${T.mid} <b>${q.mid.toFixed(1)}${T.ms}</b>${zh ? '，' : ', '}${T.p99} <b>${q.p99.toFixed(1)}${T.ms}</b>` })() }))
  },
  lay() { const s = W < 560, cols = s ? 3 : 6, rows = 6 / cols, top = s ? 10 : 26, d = Math.min((W - (s ? 24 : 48)) / cols - (s ? 26 : 22), (H * (s ? .46 : .5) - top) / rows - 24); return { cols, top, d, gx: (W - cols * d) / (cols + 1), end: top + rows * (d + 24) } },
  box() { return { l: W < 560 ? 34 : 52, r: W - (W < 560 ? 12 : 24), t: Math.round(this.lay().end + 26), b: H - 28 } },
  move(x) { const b = this.box(), n = F[E.set].one.l.length; E.f = Math.min(n - 1, Math.max(0, Math.floor((x - b.l) / (b.r - b.l) * n))); E.hold = performance.now() + 4000; dirty = 1 },
  key(k) { const n = F[E.set].one.l.length; E.f = (Math.floor(E.f) + k + n) % n; E.hold = performance.now() + 6000; dirty = 1 },
  draw(t, dt) {
    const q = F[E.set][E.six ? 'six' : 'one'], n = q.l.length; if (still && !E.hold) (E.f = q.l.findIndex((x) => x[1] !== '' && x[1] !== -1) + 2, E.hold = 1); if (!still && t > E.hold) { const slow = q.l[E.f | 0][1] !== ''; E.f = (E.f + dt / (slow ? 420 : 60)) % n; dirty = 1 } if (!dirty) return
    const f = E.f | 0, im = pic('env-' + E.set + '.webp'), B = this.box(), top = Math.max(...F[E.set].one.l.map((x) => x[0]), ...F[E.set].six.l.map((x) => x[0])) * 1.1; g.fillStyle = css.paper; g.fillRect(0, 0, W, H); $('a').hidden = $('b').hidden = true
    // which levels hold the new sky at this frame: 0 old, 1 being filtered, 2 filtered and waiting, 3 in use
    let job = -1; for (let i = f; i >= 0; i--) if (q.l[i][1] === -1 || q.l[i][1] === 'all') { job = i; break } const lev = q.l[f][1]
    const { cols, top: top0, d, gx } = this.lay()
    for (let i = 0; i < 6; i++) { const x = gx + (i % cols) * (d + gx), y = top0 + ((i / cols) | 0) * (d + 24), busy = lev === 'all' || lev === i; if (im.ok) { const s = im.im.height; g.globalAlpha = busy || lev === '' || lev === -1 || (typeof lev === 'number' && i < lev) ? 1 : .38; fill(im.im, [i * s, 0, s, s], [x, y, d, d]); g.globalAlpha = 1 } if (busy) { g.strokeStyle = css.mark; g.lineWidth = 2; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2 + 4, 0, 7); g.stroke() } txt(`${i ? '' : T.lv + ' '}${(1 - Math.sqrt(1 - i / 5)).toFixed(2)}`, x + d / 2, y + d + 16, busy ? 'mark-ink' : 'ink-2', 'center', W < 560 ? 10 : 11) }
    const bw = (B.r - B.l) / n, Y = (v) => B.b - (B.b - B.t) * v / top; for (const v of [0, 5, 10, 15, 20, 25, 30, 40]) if (v < top) { line(B.l, Math.round(Y(v)) + .5, B.r, Math.round(Y(v)) + .5, v ? 'rule' : 'rule-strong'); (W > 560 || v % 10 === 0) && txt(v + (v === 10 && W > 560 ? T.ms : ''), B.l - 6, Y(v) + 4, 'ink-2', 'right', W < 560 ? 9 : 10) }
    q.l.forEach(([v, k], i) => { g.fillStyle = css[k === '' ? (i === f ? 'ink' : 'rule-strong') : 'mark']; g.globalAlpha = k !== '' && i !== f ? .72 : 1; g.fillRect(B.l + i * bw + .5, Y(v), Math.max(1, bw - 1.5), B.b - Y(v)) }); g.globalAlpha = 1; line(B.l, Y(q.mid), B.r, Y(q.mid), 'ink-2', 1, [2, 4]); const more = q.l[f][0] - q.mid, x = B.l + (f + .5) * bw; line(x, B.b + 2, x, B.b + 8, 'ink', 1.5)
    const what = lev === 'all' ? (zh ? '六级同时滤波' : 'six levels filtered') : lev === -1 ? T.copy : lev === '' ? '' : T.filt + (lev + 1) + T.filt2 + (lev === 5 ? (zh ? '，' : ', ') + T.swap : ''), s = `${T.frame}${f + 1}${T.frame2}  ${q.l[f][0].toFixed(1)}${T.ms}${lev === '' ? '' : ` (${more < 0 ? '−' : '+'}${Math.abs(more).toFixed(1)})`}${what ? '  ' + what : ''}`; g.font = mono(11); const w = g.measureText(s).width; txt(s, Math.min(W - 12 - w, Math.max(B.l, x - w / 2)), B.b + 20, lev === '' ? 'ink-2' : 'mark-ink'); dirty = 0
  },
}

const TAB = [picture, clock, sky]; let tab = Math.max(0, Math.min(2, (+location.hash.slice(1) || 1) - 1))
function build() { document.body.className = 't' + (tab + 1); $('a').textContent = $('b').textContent = ''; [...$('tabs').children].forEach((b, i) => { b.setAttribute('aria-selected', i === tab); b.tabIndex = i === tab ? 0 : -1 }); TAB[tab].build(); c.setAttribute('aria-label', T.tabs[tab]); dirty = 1 }
$('tabs').append(...T.tabs.map((n, i) => el('button', { type: 'button', innerHTML: `<i>0${i + 1}</i>${n}`, at: { role: 'tab' }, onclick: () => { tab = i; build() }, onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: 2 }[e.key]; if (d) (tab = (tab + d) % 3, build(), $('tabs').children[tab].focus()) } })))
const pt = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }; let down = 0, from = 0
c.addEventListener('pointerdown', (e) => { down = 1; c.setPointerCapture(e.pointerId); from = pt(e); TAB[tab].move(...pt(e), 'tap') }); c.addEventListener('pointermove', (e) => { if (down || (tab && e.pointerType === 'mouse')) TAB[tab].move(...pt(e)) }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => (down = 0))
c.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) (TAB[tab].key(d), e.preventDefault()) })
let last = performance.now(); const loop = (t) => { const dt = Math.min(100, t - last); last = t; if (!document.hidden) TAB[tab].draw(t, dt); requestAnimationFrame(loop) }
Object.assign(globalThis, { __D__: { P, K, E, go: (i) => { tab = i; build() }, build } }); build(); document.fonts?.ready.then(() => (dirty = 1)); requestAnimationFrame(loop)
