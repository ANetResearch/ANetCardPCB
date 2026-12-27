// Light a fish at sea. Every layer is a path traced picture of the same still life under one light alone; this page adds them with weights.
// linear = sun * S + sky lobes * weights * (fill on solid things) + card * what falls on the card + light of the water; then haze, exposure, film curve or false colours.
import { make } from './gl.js'
const Q = new URLSearchParams(location.search), ref = document.referrer, own = ref && new URL(ref).origin === location.origin
const zh = Q.has('lang') ? Q.get('lang') === 'zh' : own ? /\/zh\//.test(ref) : /^zh/.test(navigator.language); document.documentElement.lang = zh ? 'zh-CN' : 'en'; const t = (a, b) => (zh ? b : a), $ = (s) => document.querySelector(s)
const mq = matchMedia('(prefers-color-scheme:dark)'); let host = null; try { host = parent !== window ? parent.document.documentElement : null } catch {}
let C = {}; const css = getComputedStyle(document.documentElement), theme = () => { document.documentElement.classList.toggle('dark', Q.has('theme') ? Q.get('theme') === 'dark' : host?.dataset.theme ? host.dataset.theme === 'dark' : mq.matches); C = Object.fromEntries(['paper', 'paper-2', 'ink', 'ink-2', 'mark', 'mark-ink', 'rule'].map((k) => [k, css.getPropertyValue('--' + k).trim()])) }
document.documentElement.classList.toggle('bare', Q.has('bare')); theme(); const retheme = () => { theme(); draw() }; mq.addEventListener('change', retheme); try { host && new MutationObserver(retheme).observe(host, { attributes: true, attributeFilter: ['data-theme'] }) } catch {}
document.title = t('Light a fish at sea', '在海上给一条鱼打光')
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sum = (a) => a.reduce((x, y) => x + y, 0), LW = [.2126, .7152, .0722], lum = (c) => c[0] * LW[0] + c[1] * LW[1] + c[2] * LW[2], sgn = (v, d = 1) => (v < -.04 ? '−' : v > .04 ? '+' : '') + Math.abs(v).toFixed(d)

// ---------- numbers
const B = await (await fetch('l/basis.json')).json(), [LO, HI] = B.log2, NA = B.azimuths, H = B.heights
// sun and sky by height, clear sky of the game (linear RGB; sky: mean radiance, doubled; third: strength of the glow round the sun, by eye)
const SKY = { 4: [[1.66, .86, .19], [.054, .066, .088], 2.2], 14: [[3.05, 2.35, 1.33], [.076, .114, .192], 1], 35: [[3.88, 3.45, 2.72], [.092, .148, .28], .7] }
const FILL = [1.1, 1, .88] // tint of the added sky light in the game
// design pictures, quartiles in stops from middle grey: against the sun (skin: 12 pictures; sea and sky also a thirteenth without hands), with the sun (7)
const GOAL = { a: { shade: [-1.28, -1.1, -.65], mid: [-.73, -.52, .08], lit: [.82, .9, 1.21], sea: [-2.19, -1.67, -1.23], sky: [1.49, 1.92, 2.29], ratio: 2.0 }, w: { shade: [-.91, -.59, -.53], mid: [-.18, .16, .39], lit: [1.32, 1.48, 1.61], sea: [-1.58, -1.4, -1.06], sky: [.36, .5, .76], ratio: 2.0 } }
const CARD = { b: [180, 25], l: [-120, 25], r: [120, 25] } // where the sheet stands, seen from the fish: degrees from the view, height
const S = { az: +(Q.get('az') ?? -15), h: +(Q.get('h') ?? 14), fill: +(Q.get('fill') ?? 1), up: +(Q.get('up') ?? 0), sight: +(Q.get('sight') ?? 40), ev: +(Q.get('ev') ?? 1.5), card: Q.get('card') ?? '', stops: Q.get('stops') === '1' }
const PRE = B.presets, NAME = { nature: t('Nature', '不加光'), card: t('White sheet', '一块白布'), game: t('Fill of the game', '游戏的补光'), side: t('Sun from the side', '太阳在侧面'), near: t('Closest to the design', '最接近设计图') }
const idx = (az) => ((Math.round((az + 180) / (360 / NA)) % NA) + NA) % NA, deg = (i) => ((i * 360) / NA - 180 + 540) % 360 - 180, sunName = () => `s_${idx(S.az)}_${S.h}`

// ---------- sky of the page: gradient, brighter towards the horizon and round the sun
const dir = (az, el) => [Math.sin(az * RAD) * Math.cos(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const shape = (z) => .62 + 1.5 * Math.exp(-Math.max(z, 0) / .2), NORM = (() => { let a = 0, b = 0; for (let i = 0; i < 200; i++) { const z = (i + .5) / 200; a += shape(z) * z; b += z } return a / b })()
const sky = (d, s, [sun, amb, gk]) => { const g = Math.acos(clamp(dot(d, s), -1, 1)), k = shape(d[2]) / NORM, m = gk * (.030 * Math.exp(-g / .5) + .075 * Math.exp(-g / .13)); return amb.map((x, i) => x * k + sun[i] * m) }
const LOBES = ['l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'h0', 'h1'], lobeW = (() => { // mean of the sky over each lobe
  const P = []; for (let i = 0; i < 14; i++) { const z = ((i + .5) / 14) ** 1.6, dz = ((i + 1) / 14) ** 1.6 - (i / 14) ** 1.6; for (let j = 0; j < 48; j++) { const az = j * 7.5 - 180, c = Math.sqrt(1 - z * z), low = (1 - z) ** 3, w = LOBES.map((n) => { const k = +n[1]; if (n[0] === 'h') return (1 - low) * (.5 + .5 * Math.cos((az - 180 * k) * RAD)); let q = Math.abs(((az - 60 * k + 540) % 360) - 180); return q < 60 ? low * Math.cos(q * 1.5 * RAD) ** 2 : 0 }); P.push({ d: [Math.sin(az * RAD) * c, Math.cos(az * RAD) * c, z], w: w.map((x) => x * dz) }) } }
  const T = LOBES.map((_, k) => sum(P.map((p) => p.w[k]))); return (s, q) => { const o = LOBES.map(() => [0, 0, 0]); for (const p of P) { const L = sky(p.d, s, q); p.w.forEach((w, k) => { if (w) for (let i = 0; i < 3; i++) o[k][i] += (w * L[i]) / T[k] }) } return o }
})()
/** Light the white sheet sends back: what falls on it, times 0.9, over pi. The sheet looks at the fish. */
const sheet = (k, s, q) => { const n = dir(...CARD[k]).map((x) => -x), c = Math.max(0, dot(n, s)); return q[0].map((x, i) => (.9 / Math.PI) * (x * c + q[1][i] * Math.PI * .5)) }
/** All layers with their weights. group 1 is sky light, which the fill multiplies on solid things. */
function weights() {
  const q = SKY[S.h], s = dir(deg(idx(S.az)), S.h), W = lobeW(s, q), L = [[sunName(), q[0], 0], ...LOBES.map((n, i) => ['k_' + n, W[i], 1])]; if (S.card) L.push(['c_' + S.card, sheet(S.card, s, q), 0]); if (S.up > 0) L.push(['u', q[0].map((x) => (x * S.up) / 100 / Math.PI), 0]); return L
}

// ---------- film curve of the game and its inverse on grey
const K1 = .052, CON = 1.06, SAT = 1.04, FN = 1.364 * CON, FS = .471 * .18 ** (FN - 1.364)
const film = (v) => { const m = v[0] + v[1] + v[2]; v = v.map((x) => x * (1 - 3 * K1) + m * K1).map((x) => { const p = Math.max(x, 0) ** FN; return p / (p + FS) }); const J = K1 * .9, n = v[0] + v[1] + v[2]; v = v.map((x) => Math.max((x - n * J) / (1 - 3 * J), 0)); const l = lum(v); return v.map((x) => Math.max(l + (x - l) * SAT, 0)) }
const stops = (v) => { const y = clamp(lum(film(v)), 1e-7, .99995); return Math.log2(((y * FS) / (1 - y)) ** (1 / FN) / .18) }

// ---------- layers
const cv = $('#c'), W0 = B.size[0], H0 = B.size[1], G = make(cv, { W: W0, H: H0, LO, HI, NORM, cam: B.cam }); if (!G) { $('main').innerHTML = `<p class="no">${t('This page needs WebGL2 with float targets.', '这一页需要带浮点画布的 WebGL2。')}</p>`; throw Error('no WebGL2') }
const sw = 320, sh = 180, box = document.createElement('canvas'); box.width = sw; box.height = sh; const bx = box.getContext('2d', { willReadFrequently: true }), img = async (n) => createImageBitmap(await (await fetch(`l/${n}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
const small = (b) => { bx.imageSmoothingQuality = 'high'; bx.drawImage(b, 0, 0, sw, sh); return bx.getImageData(0, 0, sw, sh).data }
const Z = await Promise.all([img('mask'), img('depth'), img('ids')]); G.fixed(Z[0], Z[1]); const idp = small(Z[2]), near = [], hand = [], fish = []
for (let i = 0; i < sw * sh; i++) { const [r, g, b] = [idp[i * 4], idp[i * 4 + 1], idp[i * 4 + 2]], x = (i % sw) / sw, y = Math.floor(i / sw) / sh; if (r > 250 && g < 5) hand.push(i); else if (g > 250 && r < 5 && b < 5) fish.push(i); else if (r > 250 && g > 250 && x > .62 && x < .97 && y > .62 && y < .82) near.push(i) }
const PIX = [...hand, ...fish, ...near], NH = hand.length, NF = fish.length, L = new Map(), LUT = Float32Array.from({ length: 256 }, (_, i) => 2 ** ((i / 255) * (HI - LO) + LO) - 2 ** LO)
const load = (n) => { let e = L.get(n); if (!e) { e = { n, p: img(n).then((b) => { const d = small(b), f = new Float32Array(PIX.length * 3); PIX.forEach((p, i) => { for (let c = 0; c < 3; c++) f[i * 3 + c] = LUT[d[p * 4 + c]] }); e.f = f; e.b = b; return e }) }; L.set(n, e) } return e.p }
const TEX = [], tex = (e) => { if (!e.t) { e.t = G.upload(e.b); if (/^s_/.test(e.n)) { TEX.push(e); if (TEX.length > 6) { const o = TEX.shift(); G.free(o.t); o.t = null } } } return e.t }

// ---------- reading: the hand, the near sea, the sky beside the sun
const pct = (a, x) => { const i = (x / 100) * (a.length - 1), k = Math.floor(i); return a[k] + (a[Math.min(k + 1, a.length - 1)] - a[k]) * (i - k) }, band = (a, x, y) => { const p = pct(a, x), q = pct(a, y); let s = 0, n = 0; for (const v of a) if (v >= p && v <= q) { s += 2 ** v; n++ } return Math.log2(s / n) }
let R = null
function read(Ws) {
  const n = PIX.length, v = new Float64Array(n * 3), e2 = 2 ** S.ev, F = FILL.map((x) => (S.fill > 1 ? 1 + (S.fill * x - 1) * Math.min(S.fill - 1, 1) : S.fill))
  for (const [name, w, g] of Ws) { const f = L.get(name).f; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) v[i * 3 + c] += f[i * 3 + c] * w[c] * (g && i < NH + NF ? F[c] : 1) }
  const st = (a, b) => { const o = new Float64Array(b - a); for (let i = a; i < b; i++) o[i - a] = stops([v[i * 3] * e2, v[i * 3 + 1] * e2, v[i * 3 + 2] * e2]); return o.sort() }, h = st(0, NH), f = st(NH, NH + NF), s = st(NH + NF, n), q = SKY[S.h], az = deg(idx(S.az)), sd = dir(az, S.h), near = Math.abs(az) < 90
  const T = Math.exp(-3.912 * 5 / (S.sight * 1000)); R = { shade: band(h, 10, 40), mid: pct(h, 50), lit: band(h, 90, 98), fish: pct(f, 50), sea: pct(s, 50), sky: stops(sky(dir(near ? az + 12 : 0, near ? S.h + 2 : 14), sd, q).map((x) => x * e2)), goal: near || Math.abs(az) === 90 ? 'a' : 'w', T }; R.ratio = R.lit - R.shade
}

// ---------- picture
let busy = 0, last = null
async function draw() {
  const me = ++busy, Ws = weights(); $('#view').classList.toggle('wait', !last && !Ws.every(([n]) => L.get(n)?.b)); await Promise.all(Ws.map(([n]) => load(n))); if (me !== busy) return
  read(Ws); const q = SKY[S.h], s = dir(deg(idx(S.az)), S.h); G.add(Ws.map(([n, w, g]) => [tex(L.get(n)), w, g])); G.show({ s, sun: q[0], amb: q[1], gk: q[2], fill: FILL.map((x) => (S.fill > 1 ? 1 + (S.fill * x - 1) * Math.min(S.fill - 1, 1) : S.fill)), ev: S.ev, sight: S.sight * 1000, stops: S.stops }); last = Ws; $('#view').classList.remove('wait'); words(); ladder(); plan(); ui(); window.R = R; window.ready = true
}
let raf = 0; const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw() }) }

// ---------- ladder of stops
const PAL = [[24, 16, 48], [40, 44, 110], [34, 92, 150], [44, 140, 140], [90, 160, 90], [150, 150, 150], [214, 190, 90], [232, 140, 50], [222, 80, 40], [250, 245, 235]], CUT = [-4, -3, -2, -1, -.3, .3, 1, 2, 3], rgb = (c) => `rgb(${c})`
const fit = (c) => { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width), h = Math.round(r.height); if (c.width !== w * d || c.height !== h * d) { c.width = w * d; c.height = h * d } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h] }, F = (px, w = 400) => `${w} ${px}px "Geist Mono","PingFang SC","Noto Sans SC","Microsoft YaHei",monospace`
function ladder() {
  const [x, w, h] = fit($('#l')); if (!w) return; const tiny = w < 240, fs = tiny ? 9 : 11, top = tiny ? 20 : 30, bot = h - (tiny ? 27 : 34), hi = 4, lo = -5, Y = (v) => top + ((hi - clamp(v, lo, hi)) / (hi - lo)) * (bot - top), x0 = tiny ? 34 : 50; x.font = F(fs); x.textBaseline = 'middle'
  x.fillStyle = C['ink-2']; x.textAlign = 'left'; x.fillText(t('stops from middle grey', '离中灰几档'), tiny ? 8 : 12, tiny ? 9 : 14)
  const E = [lo, ...CUT, hi]; for (let i = 0; i < PAL.length; i++) { x.fillStyle = rgb(PAL[i]); x.fillRect(x0 - 12, Y(E[i + 1]), 8, Y(E[i]) - Y(E[i + 1])) } x.strokeStyle = C.rule; x.lineWidth = 1; x.strokeRect(x0 - 12.5, top - .5, 9, bot - top + 1)
  x.textAlign = 'right'; for (let v = lo + 1; v < hi; v++) { x.fillStyle = C['ink-2']; x.fillText(v ? (v > 0 ? '+' : '−') + Math.abs(v) : '0', x0 - 17, Y(v)); x.strokeStyle = C.rule; x.globalAlpha = v ? .45 : 1; x.beginPath(); x.moveTo(x0, Math.round(Y(v)) + .5); x.lineTo(w - 8, Math.round(Y(v)) + .5); x.stroke(); x.globalAlpha = 1 }
  const G_ = GOAL[R.goal], K = [['shade', t('shade', '暗面')], ['mid', t('middle', '中间')], ['lit', t('light', '亮面')], ['sea', t('sea', '近海')], ['sky', t('sky', '天')]], cw = (w - x0 - 10) / K.length
  K.forEach(([k, n], i) => { const cx = x0 + 2 + cw * (i + .5), [a, m, b] = G_[k], v = R[k], bw = Math.min(cw * .62, 40); x.fillStyle = C.ink; x.globalAlpha = .13; x.fillRect(cx - bw / 2, Y(b), bw, Math.max(Y(a) - Y(b), 2)); x.globalAlpha = 1; x.strokeStyle = C.ink; x.beginPath(); x.moveTo(cx - bw / 2, Y(m)); x.lineTo(cx + bw / 2, Y(m)); x.stroke()
    x.fillStyle = C.mark; x.beginPath(); x.moveTo(cx - bw / 2 - 1, Y(v) - 5); x.lineTo(cx - bw / 2 + 8, Y(v)); x.lineTo(cx - bw / 2 - 1, Y(v) + 5); x.fill(); x.fillRect(cx - bw / 2, Y(v) - .75, bw, 1.5); x.textAlign = 'center'; x.fillStyle = C['mark-ink']; x.strokeStyle = C.paper; x.lineWidth = 3; x.lineJoin = 'round'; x.strokeText(sgn(v), cx + (tiny ? 0 : 3), Y(v) + (Y(v) < top + 14 ? 11 : -9)); x.lineWidth = 1; x.fillText(sgn(v), cx + (tiny ? 0 : 3), Y(v) + (Y(v) < top + 14 ? 11 : -9)); x.fillStyle = C.ink; x.fillText(n, cx, bot + (tiny ? 9 : 11)) })
  const a = x0 + 6, b = x0 + 2 + cw * 3 - 4; x.fillStyle = C['ink-2']; x.fillText(t('hand', '手'), (a + b) / 2, bot + (tiny ? 20 : 25)); const tw = x.measureText(t('hand', '手')).width / 2 + 5; x.strokeStyle = C['ink-2']; x.beginPath(); for (const [p, q] of [[a, (a + b) / 2 - tw], [(a + b) / 2 + tw, b]]) { x.moveTo(p, bot + (tiny ? 20 : 25)); x.lineTo(q, bot + (tiny ? 20 : 25)) } x.stroke()
  if (!tiny) { x.textAlign = 'right'; x.fillStyle = C['ink-2']; x.fillText(R.goal === 'a' ? t('grey: design, against the sun', '灰：设计图，逆光') : t('grey: design, with the sun', '灰：设计图，顺光'), w - 10, 14) }
}

// ---------- plan of the sky, seen from above the fish
const rad = { 4: .97, 14: .76, 35: .5 }; let PG = null
function plan() {
  const [x, w, h] = fit($('#p')); if (!w) return; const tiny = w < 200, fs = tiny ? 9 : 11, pad = tiny ? 14 : 24, r = Math.min(w / 2 - pad, h / 2 - (tiny ? 12 : 20)), cx = w / 2, cy = h / 2 + (tiny ? 3 : 4); PG = { cx, cy, r }; x.font = F(fs); x.textBaseline = 'middle'; const P = (az, k) => [cx + Math.sin(az * RAD) * r * k, cy - Math.cos(az * RAD) * r * k]
  x.fillStyle = C['ink-2']; x.textAlign = 'left'; x.fillText(t('sky from above', '从上面看'), tiny ? 6 : 12, tiny ? 9 : 14); x.textAlign = 'right'; x.fillStyle = C['mark-ink']; const az = deg(idx(S.az)); x.fillText(tiny ? `${S.h}°` : t(`sun ${S.h}° high`, `太阳高 ${S.h}°`), w - (tiny ? 6 : 10), tiny ? 9 : 14)
  x.lineWidth = 1; x.fillStyle = C.ink; x.globalAlpha = .07; x.beginPath(); x.moveTo(cx, cy + r * .36); const fo = Math.asin(clamp(.36 * Math.sin(25 * RAD), -1, 1)); x.arc(cx, cy, r, -Math.PI / 2 - 25 * RAD - fo, -Math.PI / 2 + 25 * RAD + fo); x.fill(); x.globalAlpha = 1
  for (const k of H) { x.strokeStyle = k === S.h ? C['ink-2'] : C.rule; x.beginPath(); x.arc(cx, cy, r * rad[k], 0, 7); x.stroke(); for (let i = 0; i < NA; i++) { const [a, b] = P(deg(i), rad[k]); x.fillStyle = C['ink-2']; x.fillRect(a - .75, b - .75, 1.5, 1.5) } }
  // fish and eye
  x.strokeStyle = C.ink; x.fillStyle = C.paper; x.lineWidth = 1.25; const q = r * .2; x.beginPath(); x.moveTo(cx - q, cy); x.bezierCurveTo(cx - q * .3, cy - q * .34, cx + q * .7, cy - q * .34, cx + q, cy); x.bezierCurveTo(cx + q * .7, cy + q * .34, cx - q * .3, cy + q * .34, cx - q, cy); x.lineTo(cx - q * 1.4, cy - q * .22); x.lineTo(cx - q * 1.4, cy + q * .22); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.arc(cx, cy + r * .36, 3, 0, 7); x.fillStyle = C.ink; x.fill()
  if (S.card) { const [a, b] = P(CARD[S.card][0], .62), u = CARD[S.card][0] * RAD; x.strokeStyle = C.ink; x.lineWidth = 4; x.beginPath(); x.moveTo(a - Math.cos(u) * r * .16, b - Math.sin(u) * r * .16); x.lineTo(a + Math.cos(u) * r * .16, b + Math.sin(u) * r * .16); x.stroke(); x.lineWidth = 1 }
  const [a, b] = P(az, rad[S.h]); x.strokeStyle = C.mark; x.lineWidth = 1.25; x.beginPath(); x.moveTo(a, b); x.lineTo(cx + (a - cx) * .3, cy + (b - cy) * .3); x.stroke(); x.fillStyle = C.mark; x.beginPath(); x.arc(a, b, tiny ? 6 : 8, 0, 7); x.fill()
}
const pick = (e) => { const r = $('#p').getBoundingClientRect(), x = e.clientX - r.left - PG.cx, y = e.clientY - r.top - PG.cy, k = Math.hypot(x, y) / PG.r; S.az = deg(idx((Math.atan2(x, -y) * 180) / Math.PI)); S.h = k > .865 ? 4 : k > .63 ? 14 : 35; S.pre = null; redraw() }
{ const p = $('#p'); let on = false; p.onpointerdown = (e) => { on = true; p.setPointerCapture(e.pointerId); pick(e) }; p.onpointermove = (e) => on && pick(e); p.onpointerup = p.onpointercancel = () => (on = false); p.setAttribute('role', 'slider'); p.setAttribute('aria-label', t('Position of the sun: arrow keys', '太阳的位置：方向键')); p.onkeydown = (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key], v = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (k) S.az = deg(idx(S.az + (k * 360) / NA)); else if (v) S.h = H[clamp(H.indexOf(S.h) + v, 0, 2)]; else return; e.preventDefault(); S.pre = null; redraw() } }

// ---------- spot meter
{ const v = $('#c'), o = $('#spot'); const go = (e) => { if (!last) return; const r = v.getBoundingClientRect(), k = Math.max(r.width / W0, r.height / H0), u = (e.clientX - r.left - r.width / 2) / (k * W0) + .5, w = (e.clientY - r.top - r.height / 2) / (k * H0) + .5, s = G.spot(u, w); if (!s) return; const f = $('#view').getBoundingClientRect(), x = e.clientX - f.left; o.hidden = false; o.style.left = x + 'px'; o.style.top = Math.max(e.clientY - f.top, 28) + 'px'; o.classList.toggle('lf', x > f.width * .7); const m = stops(s); o.textContent = m > 6 ? t('white', '白') : t(`${sgn(m)} stops`, `${sgn(m)} 档`) }; v.onpointermove = go; v.onpointerdown = go; v.onpointerleave = () => (o.hidden = true) }

// ---------- words
function words() {
  const d = R.ratio, az = Math.abs(deg(idx(S.az))), k = S.card && Math.max(0, dot(dir(...CARD[S.card]).map((x) => -x), dir(deg(idx(S.az)), S.h))), a = t(`<b>Hand: light ${d.toFixed(1)} stops over shade.</b> Design: 2.0. `, `<b>手的亮面比暗面高 ${d.toFixed(1)} 档。</b>设计图是 2.0。`)
  $('#say').innerHTML = a + (S.card && k < .15 ? t('The sheet gets no sun here and gives almost nothing.', '白布这会儿照不到太阳，几乎不起作用。') : S.up > 8 ? t(`Real water sends up 6 % of a low sun at most, not ${S.up} %.`, `真的水面最多把低太阳的 6% 送上来，不是 ${S.up}%。`) : S.fill > 1.05 ? t(`Sky light on fish, hand and wood is multiplied by ${S.fill.toFixed(1)}.`, `鱼、手与木头上的天光乘了 ${S.fill.toFixed(1)} 倍。`) : S.card ? t('White sheet, 1 × 1 m, one metre from the fish.', '白布一米见方，离鱼一米。') : az < 45 ? t('Sun behind the fish; the side we see has only the sky.', '太阳在鱼背后，朝我们的一面只有天光。') : az > 150 ? t('Sun behind the viewer: bright, few shadows.', '太阳在人背后：亮，影子少。') : t('Sun from the side: the shape appears.', '太阳在侧面：形体出来了。'))
}

// ---------- controls
const mk = (h) => { const d = document.createElement('template'); d.innerHTML = h; return d.content.firstElementChild }, U = []
const range = (k, name, a, b, st, show, to = (v) => v, from = (v) => v, tick) => { const e = mk(`<label class="ctl"><span>${name}</span><span class="tr"><input type="range" min="${a}" max="${b}" step="${st}"></span><output></output></label>`), i = e.querySelector('input'), o = e.querySelector('output'); if (tick !== undefined) { const p = (tick - a) / (b - a), m = document.createElement('i'); m.style.left = `calc(4.5px + ${p} * (100% - 9px))`; e.querySelector('.tr').append(m) } i.oninput = () => { S[k] = to(+i.value); S.pre = null; redraw() }; U.push(() => { if (document.activeElement !== i || Math.abs(to(+i.value) - S[k]) > 1e-6) i.value = from(S[k]); o.textContent = show(S[k]) }); return e }
const push = (name, on, act) => { const e = mk(`<button type="button">${name}</button>`); e.onclick = () => { act(); redraw() }; U.push(() => e.setAttribute('aria-pressed', !!on())); return e }
$('#set').append(mk(`<span class="lab">${t('Start from', '从这里开始')}</span>`), ...Object.keys(PRE).map((k) => push(NAME[k], () => S.pre === k, () => { Object.assign(S, { card: '', fill: 1, up: 0, sight: 40 }, PRE[k]); S.pre = k })))
const cards = mk(`<span class="grp"><span class="lab" style="color:var(--ink-2)">${t('Sheet', '白布')}</span></span>`); for (const [k, n] of [['b', t('behind me', '背后')], ['l', t('left', '左')], ['r', t('right', '右')]]) cards.append(push(n, () => S.card === k, () => { S.card = S.card === k ? '' : k; S.pre = null }))
$('#bar').append(range('fill', t('Fill', '补光'), 1, 6, .1, (v) => '× ' + v.toFixed(1), undefined, undefined, 2.6), range('up', t('From the water', '水面反光'), 0, 60, 1, (v) => v + ' %', undefined, undefined, 6), range('sight', t('Sight', '能见度'), 0, 1, .01, (v) => (v < 9.5 ? v.toFixed(1) : Math.round(v)) + ' km', (v) => 40 * (1 / 80) ** (1 - v), (v) => 1 - Math.log(v / 40) / Math.log(1 / 80)), range('ev', t('Exposure', '曝光'), -1.5, 4.5, .1, (v) => sgn(v)), cards, push(t('Stops', '看档数'), () => S.stops, () => (S.stops = !S.stops)))
const ui = () => U.forEach((f) => f())

if (Q.has('pre')) { Object.assign(S, PRE[Q.get('pre')]); S.pre = Q.get('pre') } else if (![...Q.keys()].some((k) => k in S)) { Object.assign(S, PRE.nature); S.pre = 'nature' }
addEventListener('resize', () => R && (ladder(), plan())); document.fonts?.ready.then(() => R && (ladder(), plan())); ui(); await draw()
// the neighbours of the sun first, then the ring it lies on
for (const n of ['c_b', 'c_l', 'c_r', 'u', ...[1, -1, 2, -2, 3, -3].map((d) => `s_${(idx(S.az) + d + NA) % NA}_${S.h}`), ...H.map((h) => `s_${idx(S.az)}_${h}`)]) await load(n)
window.S = S; window.go = async (o) => { Object.assign(S, { card: '', fill: 1, up: 0, sight: 40, stops: false, pre: null }, o); await draw(); return { ...R } }
