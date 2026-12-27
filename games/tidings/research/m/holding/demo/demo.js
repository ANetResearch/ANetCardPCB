// Holding a fish: the hand and the contact solver of the game on four of its fish. Everything that is shown is computed while it is shown.
import { readFish, Fish } from './body.js'
import { Rig, readHand } from './rig.js'
import { Hand, rule, kindOf, pose } from './hand.js'
import { Skin } from './skin.js'
import { renderer } from './gl.js'
const Q = new URLSearchParams(location.search), zh = (Q.get('lang') ?? (/\/zh\//.test(document.referrer) ? 'zh' : /^https?:/.test(document.referrer) && document.referrer.startsWith(location.origin) ? 'en' : navigator.language)).startsWith('zh'), $ = (i) => document.getElementById(i), R = document.documentElement, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
R.lang = zh ? 'zh-CN' : 'en'; if (Q.has('shot')) document.body.classList.add('shot')
const W = zh
  ? { title: '拿住一条鱼', fish: ['鲭鱼', '黑鲷', '带鱼', '沙尖鱼'], how: '手指怎么合拢', sv: ['存好的', '游戏里', '认准一边', '再加张开'], size: '大小', soft: '鱼肉软硬', wet: '黏液', place: '拿在哪里', tilt: '倾斜', shut: ['合上', '松开'], beat: '挣扎', heat: '看距离', zone: '眼和鳃', fing: ['拇指', '食指', '中指', '无名指', '小指', '手掌'], in: '深', off: '离', key: ['离皮不到 3 毫米', '贴着，压进 0–3', '3–6', '深过 6', '不该碰'], keyS: ['3 毫米内', '贴着', '进 3–6', '进 6 以上', '不该碰'], kind: { belly: '托着肚皮', stem: '握尾柄', fork: '虎口托着，拇指在前' }, need: '每边要压', give: '手能给', limit: '20 牛（我们定的）', mu: '摩擦系数', kg: '鱼重', st: { lie: '躺在手上，不用捏', hold: '捏得住', slip: '捏不住，在滑', gone: '滑出去了', open: '手张着' }, drag: '拖动可以转着看。', head: '碰到了眼或鳃盖：', none: '没有手指陷进 3 毫米以上。', sunk: (n, d) => `${n}陷进去 ${d} 毫米。`, s: '秒', mm: '毫米', n: ' 牛', sep: '、', dry: '擦干', slime: '带黏液', no: '这个演示需要 WebGL2。', head_: '头', tail: '尾', deg: '°' }
  : { title: 'Holding a fish', fish: ['Mackerel', 'Seabream', 'Hairtail', 'Sillago'], how: 'How the fingers close', sv: ['Stored', 'Game', 'One side', '+ open'], size: 'Size', soft: 'Softness', wet: 'Slime', place: 'Place of the grip', tilt: 'Tilt', shut: ['Close', 'Let go'], beat: 'Beat', heat: 'Distance', zone: 'Eye, gills', fing: ['Thumb', 'Index', 'Middle', 'Ring', 'Little', 'Palm'], in: 'in', off: 'off', key: ['closer than 3 mm', 'touch, 0–3 in', '3–6', 'deeper than 6', 'keep off'], keyS: ['within 3 mm', 'touch', '3–6 in', 'over 6', 'keep off'], kind: { belly: 'under the belly', stem: 'round the root of the tail', fork: 'from below, thumb in front' }, need: 'Needed, each side', give: 'Hand gives', limit: '20 N (our choice)', mu: 'Friction', kg: 'Fish', st: { lie: 'Lies on the hand. No squeeze needed', hold: 'Held by squeezing', slip: 'Slides: the hand is not enough', gone: 'Out of the hand', open: 'Hand open' }, drag: 'Drag to look around.', head: 'On the eye or gill cover: ', none: 'No finger deeper than 3 mm.', sunk: (n, d) => `${n} ${d} mm inside.`, s: 's', mm: 'mm', n: ' N', sep: ', ', dry: 'wiped', slime: 'slime', no: 'This demo needs WebGL2.', head_: 'head', tail: 'tail', deg: '°' }
document.title = W.title
const IDS = ['chub_mackerel', 'black_seabream', 'hairtail', 'silver_sillago'], SIZE = [[0.2, 0.34, 0.45], [0.15, 0.32, 0.45], [0.5, 0.9, 1.15], [0.12, 0.19, 0.28]], T0 = [0.24, 0.24, 0.24, 0.47]
const st = { k: +(Q.get('fish') ?? 1), sv: +(Q.get('sv') ?? 1), L: 0.32, soft: +(Q.get('soft') ?? 1), wet: +(Q.get('wet') ?? 1), t: 0.24, tilt: +(Q.get('tilt') ?? 0), heat: Q.get('heat') !== '0', zone: Q.get('zone') === '1' }
const C = {}, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
const css = () => { let s = null; try { s = localStorage['tidings-theme'] } catch {} R.dataset.theme = Q.get('theme') ?? (s === 'dark' || s === 'light' ? s : matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'); const v = getComputedStyle(R); for (const n of ['paper', 'paper-2', 'ink', 'ink-2', 'mark', 'rule', 'rule-strong', 'c0', 'c1', 'c2', 'c3']) C[n] = v.getPropertyValue('--' + n).trim() }
css(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', css); addEventListener('storage', css)
// —— controls
const seg = (el, names, get, set) => { names.forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { set(i); show() }; el.append(b) }); el.sync = () => [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', i === get())) }
seg($('kd'), W.fish, () => st.k, (i) => pick(i)); $('t1').textContent = W.how; seg($('sv'), W.sv, () => st.sv, (i) => { st.sv = i; again() })
const MU = (w) => 1.07 * (0.037 / 1.07) ** w, SL = [['size', () => SIZE[st.k][0], () => SIZE[st.k][2], 0.005, 'L', () => `${Math.round(st.L * 100)} ${zh ? '厘米' : 'cm'}, ${kg() < 1 ? Math.round(kg() * 1e3) + (zh ? ' 克' : ' g') : kg().toFixed(1) + (zh ? ' 千克' : ' kg')}`], ['soft', () => 0, () => 6, 0.5, 'soft', () => `${st.soft} ${W.mm}`], ['wet', () => 0, () => 1, 0.01, 'wet', () => (st.wet < 0.03 ? W.dry + ' ' : st.wet > 0.97 ? W.slime + ' ' : '') + `μ ${MU(st.wet).toFixed(MU(st.wet) < 0.1 ? 3 : 2)}`], ['place', () => 0.14, () => 0.88, 0.01, 't', () => `${Math.round(st.t * 100)} %`], ['tilt', () => 0, () => 90, 1, 'tilt', () => `${st.tilt}°`]]
for (const [n, lo, hi, step, key, txt] of SL) { const l = document.createElement('label'), o = document.createElement('output'), i = document.createElement('input'); l.append(W[n], o, i); i.type = 'range'; i.step = step; i.oninput = () => { st[key] = +i.value; if (key === 'L' || key === 't') again(); show() }; l.sync = () => { i.min = lo(); i.max = hi(); i.value = st[key]; o.textContent = txt() }; $('sl').append(l) }
const tog = (id, f, get, name) => { $(id).onclick = () => { f(); show() }; $(id).sync = () => { $(id).textContent = name(); get && $(id).setAttribute('aria-pressed', get()) } }
let goal = 1, shut = Q.has('open') ? 0 : 1, kick = 9, slip = 0, vel = 0, gone = 0, clock = 0, first = true
tog('shut', () => { goal = 1 - goal; if (goal) again() }, null, () => W.shut[goal]); tog('beat', () => { kick = 0 }, null, () => W.beat); tog('heat', () => (st.heat = !st.heat), () => st.heat, () => W.heat); tog('zone', () => (st.zone = !st.zone), () => st.zone, () => W.zone)
const again = () => { for (const h of Object.values(hands)) h.key = ''; slip = vel = gone = 0; if (goal) shut = Math.min(shut, 0.35) }
const narrow = matchMedia('(max-width:640px)'); narrow.addEventListener('change', () => show())
const show = () => { for (const i of ['kd', 'sv', 'shut', 'beat', 'heat', 'zone']) $(i).sync(); for (const l of $('sl').children) l.sync(); $('key').innerHTML = st.heat ? (narrow.matches ? W.keyS : W.key).map((k, i) => (i < 4 ? `<span style="--k:var(--c${i})">${k}</span>` : st.zone ? `<span class="z">${k}</span>` : '')).join('') : st.zone ? `<span class="z">${W.key[4]}</span>` : '' }
// —— data
const img = async (u) => createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'none' })
const [H, hc, hh, hm] = await Promise.all([fetch('hand.bin').then((r) => r.arrayBuffer()).then(readHand), img('hand_c.webp'), img('hand_h.webp'), img('hand_m.webp')])
const cv = $('cv'), G = await renderer(cv, H, { hand_c: hc, hand_h: hh, hand_m: hm }).catch((e) => (console.error(e), null)); if (!G) { $('no').style.display = 'grid'; $('no').textContent = W.no; throw Error('no webgl2') }
const hands = { L: new Hand(new Rig(H.meta), 'L'), R: new Hand(new Rig(H.meta), 'R') }, skin = new Skin(H), fishes = [], EYE = { x: 0, y: 0, z: 0 }; let F = null, hand = hands.L
$('side').inert = false
const kg = () => (F ? (F.d.weight.a * (st.L * 100) ** F.d.weight.b) / 1e3 : 0)
async function pick(i) { st.k = i; st.L = +(first && Q.get('L') ? Q.get('L') : SIZE[i][1]); st.t = +(first && Q.get('t') ? Q.get('t') : T0[i]); first = false; const id = IDS[i]; fishes[i] ??= (async () => { const [d, a, b] = await Promise.all([readFish(id + '.bin'), img(id + '.webp'), img(id + '-fins.webp')]); return { f: new Fish(d), g: G.makeFish(d, a, b) } })(); const x = await fishes[i]; if (st.k !== i) return; F = x.f; G.use(x.g); again(); show(); hist.length = 0 }
// —— one step of 1/60 s
const g9 = 9.81, HAND = 20, DT = 1 / 60, dentN = new Float32Array(92), dentC = new Float32Array(92), spine = new Float32Array(49 * 3), hist = []; let P = null, need = 0, state = 'open', beatK = 0
function step() {
  clock += DT; kick += DT; beatK = 0.8 * ease(0, 0.12, kick) * (1 - ease(0.9, 1.4, kick)); const k = beatK, t = clock, th = (st.tilt * Math.PI) / 180, mu = MU(st.wet), m = kg()
  F.L = st.L; F.bend(k * 2.6, t * 12.5, 0.1 + 0.03 * Math.sin(t * 1.3)); const name = rule(F, st.L), side = kindOf(name, st.t) === 'stem' || st.t >= 0.5 ? 'R' : 'L'
  P = pose(F, name, { x: Math.sin(t * 19) * k * 0.012, y: Math.sin(t * 16.3) * k * 0.014, roll: Math.sin(t * 13) * k * 0.22, twist: Math.sin(t * 11.7) * k * 0.12 })
  if (hand !== hands[side]) (hand = hands[side]), (hand.key = '')
  shut = goal ? Math.min(1, shut + DT / 0.42) : Math.max(0, shut - DT / 0.3); hand.solve = st.sv > 0; hand.keep = st.sv > 1; hand.touch.openFirst = st.sv === 3; hand.sink = 0.19 * ease(0.35, 0.9, shut); hand.touch.force = clamp(0.6 + 0.4 * k, 0, 1); hand.touch.give = st.soft * 0.6e-3
  // weight along the fish against friction: what each side has to press
  need = Math.max(0, (m * g9 * (Math.sin(th) - mu * Math.cos(th))) / (2 * mu)); const held = shut >= 1
  if (gone) { gone += DT; if (gone > 1.4) (slip = vel = gone = 0), (hand.key = '') }
  else if (held && need > HAND) { vel += (g9 * (Math.sin(th) - mu * Math.cos(th)) - (2 * mu * HAND) / m) * DT * 0.25; slip += vel * DT; if (slip > Math.max(0.07, st.L * (1 - st.t) * 0.7)) (gone = DT), (vel = Math.max(vel, 0.5)) } else vel = 0
  state = !held ? 'open' : gone ? 'gone' : need > HAND ? 'slip' : need > 0 ? 'hold' : 'lie'
  if (slip && !gone) { const e = F.root.matrixWorld.elements, d = slip; F.root.matrixWorld.elements = e.map((v, i) => (i > 11 && i < 15 ? v + e[i - 4] * d : v)); F.ready() }
  hand.place(F, name, st.t, gone ? 0 : -slip); hand.step({ dt: DT, eye: EYE }, shut >= 1 ? 1 : ease(0, 1, shut))
  const s = hand.touch.spot, p = hand.touch.plane, y = st.soft / 1e3; for (let i = 0; i < 23; i++) { const o = i * 4, gap = p[o] * s[o] + p[o + 1] * s[o + 1] + p[o + 2] * s[o + 2] - p[o + 3], d = s[o + 3] > 0 ? Math.min(y, Math.max(0, -gap)) : 0; for (let c = 0; c < 3; c++) (dentN[o + c] = p[o + c] * d), (dentC[o + c] = s[o + c]); dentC[o + 3] = d > 0 ? s[o + 3] : 0; if (s[o + 3] > 0) p[o + 3] -= d }
}
function measure() { if (gone) skin.dist.fill(0.05), skin.deep.fill(0), skin.gap.fill(99), skin.head.fill(0); else skin.measure(hand, F, st.soft / 1e3); G.dist(skin.dist) }
// —— view
let yaw = +(Q.get('yaw') ?? 0), pitch = +(Q.get('pitch') ?? 0), zoom = +(Q.get('zoom') ?? 1), pts = new Map(), pinch = 0, tilt = null
cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); cv.classList.add('on') }
cv.onpointermove = (e) => { const p = pts.get(e.pointerId); if (!p) return; const q = [e.clientX, e.clientY]; if (pts.size === 1) (yaw -= (q[0] - p[0]) * 0.008), (pitch = clamp(pitch + (q[1] - p[1]) * 0.008, -1.4, 1.4)); pts.set(e.pointerId, q); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom = clamp(zoom * (d / pinch), 0.6, 3); pinch = d } }
cv.onpointerup = cv.onpointercancel = (e) => { pts.delete(e.pointerId); pinch = 0; pts.size || cv.classList.remove('on') }; cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom = clamp(zoom * Math.exp(-e.deltaY * 0.0012), 0.6, 3) }, { passive: false }); cv.ondblclick = () => (yaw = pitch = 0, zoom = 1)
cv.onkeydown = (e) => { const k = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (k) (yaw += k[0]), (pitch = clamp(pitch + k[1], -1.4, 1.4)), e.preventDefault() }
const mat = (r, c, a) => { // turn by a about the axis through c towards the viewer
  const co = Math.cos(a), s = Math.sin(a), x = c[0], y = c[1]; return new Float32Array([co, s, 0, 0, -s, co, 0, 0, 0, 0, 1, 0, x - co * x + s * y, y - s * x - co * y, 0, 1]) }
function draw() {
  const wide = cv.width / cv.height, small = cv.clientWidth < 700; tilt ??= st.tilt; tilt += (st.tilt - tilt) * 0.18; const a = (-tilt * Math.PI) / 180, palm = [hand.P0[0] * hand.m, hand.P0[1], hand.P0[2]], c0 = P.p, near = clamp(0.42 / st.L, 0.42, 1), mid = [0, 1, 2].map((i) => c0[i] * near + (c0[i] * 0.4 + palm[i] * 0.6) * (1 - near) + (i === 1 && small && !st.tilt ? 0.012 : 0))
  const span = clamp(st.L * 1.26 * near, 0.25, 0.54) * (small ? 0.98 : 1) / zoom, fov = 0.5, fit = Math.max(span / Math.min(wide, 1.75), (st.tilt > 20 ? span * 0.95 : span * 0.55)), dist = fit / (2 * Math.tan(fov / 2)) + 0.05, base = Math.asin(clamp(-P.f[1], -1, 1)) * 0.6
  const ya = yaw, pi = clamp(pitch + base, -1.5, 1.5), cam = [mid[0] + dist * Math.sin(ya) * Math.cos(pi), mid[1] + dist * Math.sin(pi), mid[2] + dist * Math.cos(ya) * Math.cos(pi)], T = mat(0, mid, a), un = (v, d = 0) => { const x = v[0] - (d ? 0 : mid[0]), y = v[1] - (d ? 0 : mid[1]), c = Math.cos(-a), s = Math.sin(-a); return [x * c - y * s + (d ? 0 : mid[0]), x * s + y * c + (d ? 0 : mid[1]), v[2]] }
  for (let i = 0; i <= 48; i++) (spine[i * 3] = F.X[i]), (spine[i * 3 + 1] = F.Z[i]), (spine[i * 3 + 2] = F.H[i]); const key = [-0.42, 0.72, 0.62], kl = Math.hypot(...key)
  G.draw({ eye: cam, cam: un(cam), at: mid, turn: T, fov, bg: hex(C['paper-2']), key: un(key.map((v) => v / kl), 1), mid, reach: clamp(st.L * 0.6, 0.2, 0.62), wet: st.wet, soft: 1, hand, fish: F, spine, dentN, dentC, heat: st.heat, zone: st.zone ? Math.round(10 * devicePixelRatio) : 0, ramp: ['c0', 'c1', 'c2', 'c3'].flatMap((k) => hex(C[k])), mark: hex(C.mark), gone: !!gone })
}
// —— numbers
const rd = $('rd'); rd.innerHTML = W.fing.map((f) => `<dt>${f}</dt><i><b></b></i><dd></dd>`).join(''); const bars = [...rd.querySelectorAll('i b')], dds = [...rd.querySelectorAll('dd')]
const smooth = new Float32Array(6); let tick = 0
function text() {
  const { deep, gap, head } = skin, name = rule(F, st.L); for (let i = 0; i < 6; i++) { smooth[i] += (deep[i] - smooth[i]) * 0.5; const d = deep[i]; bars[i].style.width = clamp(d * 4, 0, 100) + '%'; bars[i].style.background = `var(--c${d > 6 ? 3 : d > 3 ? 2 : 1})`; dds[i].textContent = d >= 0.05 ? `${d.toFixed(1)} ${W.in}` : gap[i] > 40 ? '–' : `${Math.max(0, gap[i]).toFixed(1)} ${W.off}` }
  const w = [...deep].map((d, i) => [d, i]).filter((x) => x[0] > 3).sort((a, b) => b[0] - a[0]), hd = [...head].map((h, i) => (h ? W.fing[i] : '')).filter(Boolean); let s = shut < 1 || gone ? '' : w.length ? w.slice(0, 2).map(([d, i]) => W.sunk(W.fing[i], d.toFixed(1))).join(zh ? '' : ' ') : W.none; if (narrow.matches && state !== 'lie' && state !== 'open') s = W.st[state] + (zh ? '。' : '.'); if (st.zone && hd.length && shut >= 1) s += (zh ? '' : ' ') + W.head + hd.join(W.sep) + (zh ? '。' : '.'); const kd = W.kind[kindOf(name, st.t)]
  const html = `<b>${W.fish[st.k]}${zh ? '，' : ', '}${kd}</b>${s || W.drag}`; if ($('say').innerHTML !== html) $('say').innerHTML = html
  const over = need > HAND, N = (v) => (v < 0.05 ? '0' : v < 100 ? v.toFixed(1) : Math.round(v)) + W.n; $('force').innerHTML = `<p><span>${W.need}</span><b>${N(need)}</b></p><div class="bar${over ? ' bad' : ''}"><i style="width:${clamp((need / 80) * 100, 0, 100)}%"></i><u style="left:25%"></u></div><p><span>${W.give}</span><b>${W.limit}</b></p><p class="st">${W.st[state]}</p>`
}
const ch = $('ch'), X = ch.getContext('2d')
function strip() {
  const w = ch.clientWidth, h = ch.clientHeight; if (!w) return; const r = Math.min(2, devicePixelRatio); if (ch.width !== Math.round(w * r)) (ch.width = Math.round(w * r)), (ch.height = Math.round(h * r)); X.setTransform(r, 0, 0, r, 0, 0); X.clearRect(0, 0, w, h); const big = h > 130, l = big ? 84 : 66, rh = (h - (big ? 34 : 24)) / 6, y0 = big ? 12 : 7, n = 360, cw = (w - l - 14) / n; X.font = `${big ? 12 : 10.5}px ${getComputedStyle(R).getPropertyValue('--mono')}`; X.textBaseline = 'middle'
  for (let f = 0; f < 6; f++) { X.fillStyle = C['ink-2']; X.textAlign = 'right'; X.fillText(W.fing[f], l - 8, y0 + rh * (f + 0.5)); X.fillStyle = C.rule; X.fillRect(l, y0 + rh * f, n * cw, rh - 1.5); for (let i = 0; i < hist.length; i++) { const d = hist[i][f]; if (d < 0.5) continue; X.fillStyle = d > 6 ? C.c3 : d > 3 ? C.c2 : C.c1; X.fillRect(l + (n - hist.length + i) * cw, y0 + rh * f, cw + 0.6, rh - 1.5) } }
  X.fillStyle = C['ink-2']; X.textBaseline = 'alphabetic'; for (let s = 0; s <= 6; s += 2) { X.textAlign = s === 6 ? 'left' : s ? 'center' : 'right'; X.fillText((s ? '−' : '') + s + ' ' + W.s, l + (n - s * 60) * cw, h - (big ? 7 : 4)) }
}
// —— run
const size = () => { const r = Math.min(devicePixelRatio, 2) * (+Q.get('ss') || 1), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (cv.width !== w || cv.height !== h) (cv.width = w), (cv.height = h) }
await pick(st.k); if (Q.has('beat')) kick = 0; let last = performance.now(), acc = 0, cost = 0
globalThis.DEMO = { st, skin, hands, get F() { return F }, get hand() { return hand }, step, measure, run(n) { for (let i = 0; i < n; i++) step(); measure(); return { deep: [...skin.deep].map((v) => +v.toFixed(1)), q: [...hand.grip.q].map(Math.round) } }, set: (o) => { Object.assign(st, o); again(); show() } }
globalThis.gpuMs = () => ({ cpu: +cost.toFixed(2) })
if (Q.has('still')) { shut = 1; for (let i = 0; i < +(Q.get('n') ?? 60); i++) step(); measure() }
function frame(now) {
  requestAnimationFrame(frame); acc = Math.min(0.1, acc + (now - last) / 1e3); last = now; const t = performance.now(); if (!Q.has('still')) { let n = 0; while (acc >= DT) { step(); acc -= DT; if (++n > 5) acc = 0; hist.push(null); hist[hist.length - 1] = null } if (n) { measure(); const d = Float32Array.from(skin.deep); for (let i = hist.length - n; i < hist.length; i++) hist[i] = d; while (hist.length > 360) hist.shift() } }
  size(); if (!F || !P || !cv.width) return; draw(); if (tick++ % 6 === 0) text(); if (tick % 2) strip(); cost += (performance.now() - t - cost) * 0.05
}
requestAnimationFrame(frame)
