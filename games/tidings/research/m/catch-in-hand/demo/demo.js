// Three moments with one fish. Shapes and colours were taken from the running game (one frame each); the rules are in rules.js.
import * as R from './rules.js'
const { clamp, mix, ease, damp } = R, $ = (s) => document.querySelector(s), D = document.documentElement, Q = new URLSearchParams(location.search)
let ref = ''; try { ref = new URL(document.referrer).pathname } catch {}
const zh = Q.has('lang') ? Q.get('lang') === 'zh' : ref ? /\/zh\//.test(ref) : /^zh/.test(navigator.language); D.lang = zh ? 'zh-CN' : 'en'
const L = zh
  ? { title: '鱼在手里', tabs: ['摘钩', '拿在手里', '放回去'], hint: ['按住橙色的点，沿着细线往回拖。鱼挣的时候按“握紧”，不挣就松开。', '拖着转过来看。词就是按钮。', '按住扶着它，左右拖让头迎着水流。尾巴有劲了再松手。'], name: '紫红笛鲷', keep: '留下', free: '放走', size: '量一量', photo: '拍照', about: '约 {0} 公斤', range: '{0} 到 {1} 公斤', half: '约半公斤', small: '半斤上下', len: '{0} 厘米', back: '往回退', grip: '握紧', steady: '扶稳', let: '松手', again: '再掂一掂', scale: '上岸过秤', kg: '鱼重', n: '这一种钓过', nn: '条', press: '握紧', slip: '滑了', harm: '伤', out: '出来了', lost: '脱手了，掉在板上', caught: '两只手捞住了', air: '离水', sec: '秒', hurt: '伤', hold: '按住扶着', next: '再来一条', gone: '它自己走了', early: '放早了，它侧过去了', cA: '手的高低 毫米', cB: '估数 公斤', cG: '握鱼的力', cN: '鱼要的', cC: '手给的', cH: '钩转过的角度', barb: '倒刺', cV: '缓过来几成', cF: '头与水流', t: ['掂一回', '掂两回', '掂三回'], real: '实重', cur: '流', head: '头', rate: '恢复快慢', wait: '要扶' }
  : { title: 'The catch in the hand', tabs: ['Unhook', 'In the hand', 'Release'], hint: ['Hold the orange point and drag along the thin line. Grip while the fish struggles, ease off when it is still.', 'Drag to turn it. The words are the buttons.', 'Press and hold to steady it, drag sideways to bring the head into the current. Let go when the tail is strong.'], name: 'Mangrove red snapper', keep: 'Keep', free: 'Release', size: 'Measure', photo: 'Photo', about: 'about {0} kg', range: '{0} to {1} kg', half: 'about half a kilo', small: 'under half a kilo', len: '{0} cm', back: 'Back it out', grip: 'Grip', steady: 'Hold steady', let: 'Let go', again: 'Heft again', scale: 'Weigh ashore', kg: 'Weight', n: 'Caught before', nn: '', press: 'Grip', slip: 'slipped', harm: 'harm', out: 'Out', lost: 'Dropped on the deck', caught: 'Both hands caught it', air: 'Out of water', sec: 's', hurt: 'Harm', hold: 'Hold', next: 'Another fish', gone: 'It left by itself', early: 'Too early: it rolls over', cA: 'hands, mm', cB: 'guess, kg', cG: 'grip', cN: 'fish needs', cC: 'hand gives', cH: 'angle of the hook', barb: 'barb', cV: 'recovery', cF: 'head and current', t: ['1st heft', '2nd heft', '3rd heft'], real: 'true', cur: 'current', head: 'head', rate: 'pace', wait: 'to hold' }
document.title = L.title
const theme = () => { try { const t = localStorage['tidings-theme']; t ? (D.dataset.theme = t) : delete D.dataset.theme } catch {} const v = getComputedStyle(D); for (const k of ['ink', 'ink-2', 'mark', 'mark-ink', 'rule', 'rule-strong', 'paper', 'paper-2']) C[k] = v.getPropertyValue('--' + k).trim() }, C = {}
theme(); addEventListener('storage', theme); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme); if (Q.has('theme')) { D.dataset.theme = Q.get('theme'); const v = D.dataset.theme; setTimeout(() => ((D.dataset.theme = v), (() => { const s = getComputedStyle(D); for (const k in C) C[k] = s.getPropertyValue('--' + k).trim() })()), 0) }
const still = matchMedia('(prefers-reduced-motion:reduce)').matches

// —— small vectors and matrices ——
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const I4 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o }, move = (v) => { const m = I4(); m[12] = v[0]; m[13] = v[1]; m[14] = v[2]; return m }
const turn = (ax, a, c = [0, 0, 0]) => { const [x, y, z] = ax, s = Math.sin(a), k = Math.cos(a), t = 1 - k, m = [t * x * x + k, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + k, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + k, 0, 0, 0, 0, 1], q = ap(m, c); m[12] = c[0] - q[0]; m[13] = c[1] - q[1]; m[14] = c[2] - q[2]; return m }
const ap = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]

// —— the picture ——
const cv = $('#gl'), gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }), fc = $('#fl'), fg = fc.getContext('2d'), st = $('#st'), svg = $('#st svg')
const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uT; uniform vec4 uCam,uArm,uBend; uniform vec3 uC,uAx,uSd; uniform vec2 uZ; out vec3 vP,vN,vM;
void main(){ vec3 p=aP,n=aN; vP=aP; vN=n; if(uBend.w>0.){ float s=dot(p-uC,uAx)/uBend.w,a=max(uBend.z-s,0.),b=max(s-uBend.z,0.); p+=uSd*(uBend.x*a*a+uBend.y*b*b); }
float w=uArm.w>0.?1.-smoothstep(0.,1.,(distance(p,uArm.xyz)-.075)/uArm.w):1.; p=mix(p,(uT*vec4(p,1.)).xyz,w); n=mix(n,mat3(uT)*n,w); vM=n;
float d=-p.z; vec2 q=p.xy*uCam.x/d; gl_Position=vec4((q.x-uCam.y)*uZ.x*d,(q.y-uCam.z)*uZ.y*d,(d-.12)*1.06-.06,d); }`
const FS = `#version 300 es
precision highp float; in vec3 vP,vN,vM; uniform sampler2D uTex; uniform vec4 uBox,uAt; uniform vec3 uWin,uSun; uniform vec2 uP; uniform float uFin,uFade; out vec4 o;
void main(){ vec2 q=vec2(vP.x*uP.x,vP.y*uP.y)/-vP.z,u=(q-uWin.xy)*uWin.z*.5+.5; u=clamp((u-uBox.xy)/(uBox.zw-uBox.xy),.004,.996); vec4 c=texture(uTex,vec2(uAt.x+uAt.z*u.x,uAt.y+uAt.w*(1.-u.y)));
float a=max(dot(normalize(vN),uSun),0.),b=max(dot(normalize(vM),uSun),0.),r=clamp((.62+b)/(.62+a),.6,1.45); vec3 l=pow(c.rgb,vec3(2.2))*r; c.rgb=pow(l,vec3(1./2.2)); float al=uFin>.5?smoothstep(.12,.6,c.a):1.; if(al<.02) discard; al*=uFade; o=vec4(c.rgb*al,al); }`
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr)
const U = new Proxy({}, { get: (t, k) => (t[k] ??= gl.getUniformLocation(pr, k)) })
/** Positions are 14-bit differences, indices the distance from the next new vertex; the whole file deflated. */
async function load(name) {
  const [b, img] = await Promise.all([fetch(name + '.bin').then((r) => new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), fetch(name + '.webp').then((r) => r.blob()).then((x) => createImageBitmap(x, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))])
  const u = new Uint8Array(b), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))); let at = 4 + n
  H.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, H.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3)
  for (const p of H.parts) {
    const P = new Float32Array(p.v * 3), N = new Int8Array(p.v * 4), X = new Uint16Array(p.t), v = p.v, m = [0, 0, 0]
    for (let k = 0; k < 3; k++) { let a = 0, s = 0; for (let i = 0; i < v; i++) { const z = u[at + k * v + i] | (u[at + 3 * v + k * v + i] << 8); a += (z >>> 1) ^ -(z & 1); s += P[i * 3 + k] = p.lo[k] + (a / 16383) * p.e[k] } m[k] = s / v } at += 6 * v
    for (let k = 0; k < 3; k++) for (let i = 0; i < v; i++) N[i * 4 + k] = (u[at + k * v + i] << 24) >> 24; at += 3 * v
    let top = 0; for (let i = 0; i < p.t; i++) { const d = u[at + i] | (u[at + p.t + i] << 8); X[i] = top - d; if (!d) top++ } at += 2 * p.t
    p.mid = m; p.va = gl.createVertexArray(); gl.bindVertexArray(p.va); const f = (t, a) => { gl.bindBuffer(t, gl.createBuffer()); gl.bufferData(t, a, gl.STATIC_DRAW) }; f(gl.ARRAY_BUFFER, P); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); f(gl.ARRAY_BUFFER, N); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0); f(gl.ELEMENT_ARRAY_BUFFER, X)
    if (/^hand|^sleeve/.test(p.n)) p.arm = 1; (H.part ??= {})[p.n] = p
  }
  const order = ['sleeve', 'hand', 'fish', 'eye', 'lure', 'hook', 'pliers', 'fins'], rank = (p) => order.findIndex((o) => p.n.startsWith(o)); H.parts.sort((a, b) => rank(a) - rank(b))
  return H
}
// Where the eye rests: centre and half size, in units of half the picture height of the game
const VIEW = { turn: [0.02, 0.08, 0.8, 0.62], show: [0.26, 0.01, 1.0, 0.56], hold: [0.02, 0.06, 0.74, 0.46] }
let W = 0, H = 0, K = 1, cam = [1, 0, 0, 1]
const fit = (n) => { let [x, y, a, b] = VIEW[n]; if (W < 640 && n === 'show') a *= 1.2; const k = Math.min(1 / b, W / H / a) * (W < 640 ? 1.02 : 0.98); return [x, y, k * (H / W), k] }
const size = () => { K = Math.min(devicePixelRatio || 1, 2); W = st.clientWidth; H = st.clientHeight; for (const c of [cv, fc]) { c.width = W * K; c.height = H * K } for (const c of [$('#ca'), $('#cb')]) { c.width = c.clientWidth * K; c.height = c.clientHeight * K } }
new ResizeObserver(size).observe(st)
const px = (p) => { const f = S.h.P[1] / -p[2]; return [(((p[0] * f - cam[0]) * cam[2]) * 0.5 + 0.5) * W, (0.5 - (p[1] * f - cam[1]) * cam[3] * 0.5) * H] }
function paint(h, group, fade = 1) {
  gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, h.tex)
  gl.uniform4f(U.uCam, h.P[1], cam[0], cam[1], 0); gl.uniform2f(U.uZ, cam[2], cam[3]); gl.uniform2fv(U.uP, h.P); gl.uniform3fv(U.uSun, h.sun)
  for (const p of h.parts) {
    const g = group(p); if (!g) continue
    gl.bindVertexArray(p.va); gl.uniformMatrix4fv(U.uT, false, g.T ?? I4()); const a = p.arm && h.part['hand' + p.n.slice(-1)].mid; gl.uniform4f(U.uArm, ...(a || [0, 0, 0]), a ? 0.3 : 0); gl.uniform4f(U.uBend, ...(g.bend ?? [0, 0, 0]), g.bend ? h.len : 0); gl.uniform3fv(U.uC, h.center); gl.uniform3fv(U.uAx, h.axis); gl.uniform3fv(U.uSd, h.side)
    gl.uniform3fv(U.uWin, p.win); gl.uniform4fv(U.uBox, p.box); gl.uniform4fv(U.uAt, p.at); gl.uniform1f(U.uFin, +(p.n === 'fins')); gl.uniform1f(U.uFade, g.fade ?? fade); gl.drawElements(gl.TRIANGLES, p.t, gl.UNSIGNED_SHORT, 0)
  }
}

// —— words that point at the place ——
const words = {}
function word(k, text, at, { side = 1, up = -1, flat = false, sub = '', now = false, key = '', on = null, dim = false, off = 9, dx = 7 } = {}) {
  let w = words[k]; if (!w) { const e = document.createElement(on ? 'button' : 'div'), l = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'), d = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); e.className = 'w'; for (const [a, b] of [['width', 5], ['height', 5], ['fill', 'var(--mark)'], ['stroke', 'none']]) d.setAttribute(a, b); st.append(e); svg.append(l, d); if (on) { e.addEventListener('pointerdown', (v) => v.stopPropagation()); e.addEventListener('click', () => words[k].on()) } w = words[k] = { e, l, d } }
  w.on = on; w.seen = tick; const t = text + '|' + sub + '|' + key; if (w.t !== t) { w.t = t; w.e.replaceChildren(...(key ? [Object.assign(document.createElement('kbd'), { textContent: key })] : []), text, ...(sub ? [Object.assign(document.createElement('small'), { textContent: sub })] : [])); w.w = w.e.offsetWidth; w.h = w.e.offsetHeight }
  const [x, y] = px(at), u = Math.min(W * 0.75, H) * 0.01, m = 8; let tx = x + side * dx * u, ty = flat ? y : y + up * off * u; tx = side > 0 ? Math.min(tx, W - m - w.w - 6) : Math.max(tx, m + w.w + 6); ty = clamp(ty, w.h / 2 + 4, H - w.h / 2 - 4)
  w.e.style.transform = `translate(${(side > 0 ? tx + 6 : tx - 6 - w.w).toFixed(1)}px,${(ty - (sub ? 14 : w.h / 2)).toFixed(1)}px)`; const over = side * (tx - x) < 8 && Math.abs(ty - y) > w.h / 2, ed = ty - Math.sign(ty - y) * (w.h / 2 + 1); w.l.setAttribute('points', over ? `${x.toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${ed.toFixed(1)}` : `${x.toFixed(1)},${y.toFixed(1)} ${(x + (tx - x) * 0.55).toFixed(1)},${ty.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`); w.d.setAttribute('x', x - 2.5); w.d.setAttribute('y', y - 2.5)
  w.e.classList.toggle('now', now); w.l.style.stroke = now ? 'var(--mark)' : ''; for (const e of [w.e, w.l, w.d]) e.style.opacity = dim ? 0.45 : 1
}
const sweep = () => { for (const w of Object.values(words)) for (const e of [w.e, w.l, w.d]) e.classList.toggle('off', w.seen !== tick) }
let extra = null
const path = (pts, k, on) => { extra ??= ['a', 'b', 'c'].map((n) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n === 'c' ? 'circle' : 'polyline'); svg.append(e); return e }); const [a, b, c] = extra; for (const e of extra) e.style.display = pts ? '' : 'none'; if (!pts) return; const s = (q) => q.map((p) => p.map((v) => v.toFixed(1)).join()).join(' '), n = Math.max(1, Math.round(k * (pts.length - 1))); a.setAttribute('points', s(pts)); a.style.strokeDasharray = '3 4'; b.setAttribute('points', s(pts.slice(0, n + 1))); b.style.cssText = 'stroke:var(--mark);stroke-width:2.5'; const p = pts[n]; c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); c.setAttribute('r', on ? 9 : 7); c.style.cssText = 'stroke:var(--mark);stroke-width:1.5;fill:' + (on ? 'var(--mark)' : 'transparent') }

// —— plots ——
function plot(id, title, X, Y, draw, yt = []) {
  const c = $(id), g = c.getContext('2d'), w = c.clientWidth, h = c.clientHeight, l = 14, r = 14, t = 27, b = 20; g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, w, h); g.font = `10.5px ${mono}`; g.textBaseline = 'middle'; g.lineJoin = 'round'
  const x = (v) => l + ((v - X[0]) / (X[1] - X[0])) * (w - l - r), y = (v) => h - b - ((v - Y[0]) / (Y[1] - Y[0])) * (h - t - b); g.fillStyle = C['ink-2']; g.textAlign = 'left'; g.fillText(title, l, 14)
  const line = (f, col, wd = 1, dash = []) => { g.beginPath(); f((a, z) => g.lineTo(x(a), y(z))); g.strokeStyle = col; g.lineWidth = wd; g.setLineDash(dash); g.stroke(); g.setLineDash([]) }, text = (s, a, z, col = C['ink-2'], al = 'left', dx = 0, dy = 0) => { g.textAlign = al; g.strokeStyle = C.paper; g.lineWidth = 4; g.strokeText(s, x(a) + dx, y(z) + dy); g.fillStyle = col; g.textAlign = al; g.fillText(s, x(a) + dx, y(z) + dy) }
  for (const [v, s, left] of yt) { line((p) => (p(X[0], v), p(X[1], v)), C.rule); s && text(s, X[left ? 0 : 1], v, C['ink-2'], left ? 'left' : 'right', 0, -7) }
  draw({ g, x, y, w, h, l, r, t, b, line, text })
}
const mono = getComputedStyle(D).getPropertyValue('--mono')

// —— controls ——
const val = { kg: 1.6, n: 0, air: 18, harm: 0.05 }
const slider = (k, name, a, b, s, show, log) => { const l = document.createElement('label'), v = document.createElement('span'), i = Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step: s }); const put = () => (v.textContent = show(val[k])); i.value = log ? Math.log(val[k]) : val[k]; put(); i.addEventListener('input', () => { val[k] = log ? Math.exp(+i.value) : +i.value; if (k === 'kg') val.kg = +(val.kg < 1 ? val.kg.toFixed(2) : val.kg.toFixed(1)); put(); S.changed?.(k) }); l.append(name, v, i); l.set = () => { i.value = log ? Math.log(val[k]) : val[k]; put() }; return (S.ctl[k] = l) }
const buttons = (...L) => { const d = document.createElement('div'); d.className = 'bt'; for (const [t, f, hold] of L) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t }); hold ? (b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); f(true, b) }), ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => b.addEventListener(n, () => f(false, b))), b.addEventListener('contextmenu', (e) => e.preventDefault())) : b.addEventListener('click', () => f(b)); d.append(b) } return d }
// Length from weight with the exponent of the species table (2.96); the fish of the three frames has 1.6 kg and 44 cm.
const cmOf = (kg) => Math.round(44 * (kg / 1.6) ** (1 / 2.96)), kgs = (v) => `${v} ${zh ? '公斤' : 'kg'}`, W_kg = () => slider('kg', L.kg, Math.log(0.2), Math.log(12), 0.01, kgs, true), W_n = () => slider('n', L.n, 0, 30, 1, (v) => (v + ' ' + L.nn).trim())
const say = (g) => { if (!g) return ''; const f = (s, ...v) => s.replace(/\{(\d)\}/g, (_, i) => v[i]), [a, b] = g; return b < 0.4 ? L.small : a !== b ? f(L.range, a, b) : a === 0.5 ? L.half : f(L.about, a) }

let S = null, tick = 0, beat = 0, bend = [0, 0], time = 0
const kick = (e) => { beat = Math.max(beat, e); wave = { e, t: 0, s: Math.random() < 0.26 ? (wave.s || 1) : -(wave.s || 1) } }; let wave = { e: 0, t: 9, s: 1 }
const swing = (dt) => { wave.t += dt; return still ? 0 : wave.s * wave.e * Math.sin(wave.t * 21) * Math.exp(-wave.t * 7) }

const MODES = {
  // 01 —— the hook goes back along the arc it came in on
  turn: {
    start() { Object.assign(this, { s: 0, stuck: 0, force: 0.35, pressed: 0, held: false, slid: 0, harm: 0, drop: 0, age: 0, fuss: 0, near: false, falls: 0, out: 0, bout: new R.Bout(), log: [], note: '', noteT: 0, fall: 0, awake: false }); beat = 0; $('#ct').append(W_kg(), W_n(), buttons([L.press + (matchMedia('(hover:hover)').matches ? (zh ? '（空格）' : ' (Space)') : ''), (on, b) => ((this.held = on), b.setAttribute('aria-pressed', on)), true])) },
    key(k, on) { if (k === ' ') { this.held = on; $('.bt button').setAttribute('aria-pressed', on); return true } },
    // The game counts the part of the movement along the way out (h.dir). Here the drawn line counts as well, so that the pointer can follow it.
    drag(dx, dy) {
      const h = this.h, unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }, k = 0.0032 * (620 / Math.max(300, H + 160)), n = this.line ? Math.min(37, Math.round(this.s * 40)) : 0
      const best = [unit(px(this.P0), px(add(this.P0, h.dir, 0.03))), ...(this.line ? [unit(this.line[n], this.line[n + 3])] : [])].map((g) => [(dx * g[0] + dy * g[1]) * k, Math.abs(dx * g[1] - dy * g[0]) * k]).sort((a, b) => b[0] - a[0])[0]
      this.pull = (this.pull ?? 0) + best[0] / (0.75 - 0.3 * R.skill(val.n)); if (best[1] > Math.abs(best[0]) * 1.4 && best[1] > 0.012 && this.s > 0.1) this.harm += best[1] * 0.12
    },
    agitate(e) { this.fuss = Math.max(this.fuss, e); kick(e) },
    step(dt) {
      this.age += dt; this.fuss = damp(this.fuss, 0, 1.1, dt); this.drop = damp(this.drop, 0, 5, dt); beat *= Math.exp(-dt / 0.3); const kg = val.kg
      if (this.out) { this.out += dt; if (this.out > 1.3) return go('show') }
      this.awake ||= this.on || this.held; const e = this.fall || !this.awake ? 0 : this.bout.step(dt, clamp(0.2 + 0.4 * Math.exp(-this.age / 11) + 0.5 * this.fuss)); if (e) kick(e)
      this.pressed = this.held ? this.pressed + dt : 0; const want = R.wanted(this.pressed); this.force = damp(this.force, want, want > this.force ? 14 : 6, dt)
      const n = (this.need = R.need(kg, beat)), c = (this.can = R.can(this.force)), over = n - c; this.over = over; this.slid = over > 0 ? this.slid + over * dt * 1.15 : Math.max(0, this.slid - dt * 0.05); if (this.force > 0.78 && beat < 0.12) this.harm += (this.force - 0.78) * R.NAPE.harm * (0.3 + R.SNAPPER.soft) * dt * 0.9
      if (this.slid > 0.07) { beat = 0.2; this.slid = 0.02; if ((this.near || (this.force < 0.45 && Math.random() < 0.5)) && this.falls < 2) { this.harm += 0.16; this.falls++; this.near = false; this.fall = 0.001; this.note = L.lost } else { this.near = true; this.drop = 1; this.harm += 0.05; this.note = L.caught } this.noteT = 2.2 }
      if (this.fall) { this.fall += dt; if (this.fall > 1.5) ((this.fall = 0), (this.drop = 0.5), (this.s = this.stuck = 0)) }
      this.noteT -= dt
      if (this.on && !this.fall) { let ds = clamp(this.pull ?? 0, -dt * 2, dt * (0.6 + 0.7 * R.skill(val.n))); if (this.s > 0.44 && this.s < 0.56) { this.stuck += Math.max(0, ds); ds *= 0.3; if (this.stuck > 0.05) ((this.s = 0.6), (this.stuck = 0), this.agitate(0.35 + 0.3 * Math.random())) } this.s = clamp(this.s + ds) } else this.s = this.out ? 1 : Math.max(0, this.s - dt * 0.25)
      this.pull = 0; if (this.s >= 1 && !this.out) { this.out = 0.001; path(null) }
      this.log.push([time, n, c]); while (this.log[0][0] < time - 5) this.log.shift()
    },
    draw(dt) {
      const h = this.h, v1 = nrm(sub(h.eye, h.bend)), long = clamp(len(sub(h.eye, h.bend)), 0.01, 0.2), out = nrm(sub(h.out, [0, 0, 0])), ax = nrm(cross(v1, out)), Cn = add(h.bend, out, 0.004), sagH = -this.slid * 0.6 - 0.07 * this.drop, sag = sagH - (this.fall ? 2.6 * this.fall * this.fall : 0), down = move(h.up.map((v) => v * sag)), downH = move(h.up.map((v) => v * sagH)), sh = (s) => add(out.map((v) => v * 0.035 * ease(0.8, 1, s)), v1, -0.02 * ease(0.8, 1, s)), T = (s) => mul(move(sh(s)), turn(ax, R.hookAngle(s), Cn)), P = add(h.bend, v1, Math.min(0.024, 0.55 * long)); this.P0 = P
      const at = (s) => ap(T(s), P), g = this.out ? ease(0, 0.6, this.out) : 0, aw = [0.22 * g, -0.42 * g, 0.02 * g], hook = mul(down, mul(move(aw), T(this.s))), grab = mul(downH, move(add(aw, sub(at(this.s), P)))), sw = swing(dt), b = [0, sw * 0.32, -0.15]
      paint(h, (p) => (/^fish|^fins|^eye/.test(p.n) ? { T: down, bend: b } : /^hook|^lure/.test(p.n) ? { T: hook } : /R$|^pliers/.test(p.n) ? { T: grab } : {}))
      if (!this.out && !this.fall) { const pts = []; for (let i = 0; i <= 40; i++) pts.push(px(ap(down, at(i / 40)))); this.line = pts; path(pts, this.s, this.on); this.hot = pts[Math.round(this.s * 40)]; word('back', L.back, ap(down, at(this.s)), { side: 1, off: 13 }) } else path(null)
      if (this.over > 0.03 && this.slid > 0.004) word('grip', L.grip, h.spots.nape.at, { side: 1, now: true, off: 10 })
      $('#rd').innerHTML = `${L.slip} <b class="${this.slid > 0.02 ? 'hot' : ''}">${(this.slid * 100).toFixed(1)}</b> / 7 ${zh ? '厘米' : 'cm'}<br>${L.harm} <b>${this.harm.toFixed(2)}</b>${this.noteT > 0 ? `<br><b class="hot">${this.note}</b>` : ''}`
      plot('#ca', $('#ca').clientWidth > 230 ? L.cG : '', [time - 5, time + 0.05], [0, 0.95], ({ g, x, y, line, text, w, h: hh }) => { const l = this.log; if (l.length < 2) return; g.fillStyle = C.mark; g.globalAlpha = 0.35; for (let i = 1; i < l.length; i++) if (l[i][1] > l[i][2]) g.fillRect(x(l[i - 1][0]), y(l[i][1]), x(l[i][0]) - x(l[i - 1][0]) + 0.6, y(l[i][2]) - y(l[i][1])); g.globalAlpha = 1; line((p) => l.forEach((q) => p(q[0], q[2])), C.ink, 1.4); line((p) => l.forEach((q) => p(q[0], q[1])), C.mark, 1.4); g.textAlign = 'right'; g.fillStyle = C.ink; g.fillText(L.cC, w - 14, 14); const a = g.measureText(L.cC).width; g.fillStyle = C['mark-ink']; g.fillText(L.cN, w - 26 - a, 14) }, [[0]])
      plot('#cb', L.cH, [0, 1], [-14, 116], ({ g, x, y, line, text, t, b: bb, h: hh }) => { g.save(); g.beginPath(); g.rect(x(0.44), t, x(0.56) - x(0.44), hh - t - bb); g.clip(); g.strokeStyle = C['rule-strong']; g.lineWidth = 1; for (let i = -hh; i < 200; i += 5) { g.beginPath(); g.moveTo(x(0.44) + i, hh); g.lineTo(x(0.44) + i + hh, 0); g.stroke() } g.restore(); text(L.barb, 0.42, 72, C['ink-2'], 'right'); line((p) => { for (let i = 0; i <= 60; i++) p(i / 60, R.hookAngle(i / 60) * 57.3) }, C.ink, 1.2); line((p) => { for (let i = 0; i <= 60 * this.s; i++) p(i / 60, R.hookAngle(i / 60) * 57.3) }, C.mark, 2.4); g.fillStyle = C.mark; g.beginPath(); g.arc(x(this.s), y(R.hookAngle(this.s) * 57.3), 4, 0, 7); g.fill() }, [[0, '0°'], [90, '90°', 1]])
    },
  },
  // 02 —— the arms say what it weighs
  show: {
    start() { Object.assign(this, { yaw: 0, roll: 0, yt: 0, rt: 0, near: 1, nt: 1, h0: -0.7, sag: 0, tries: 0, G: [], next: 4, t: 0, len: 0, hide: 0, leave: 0, weighed: this.weighed ?? false }); beat = 0; $('#ct').append(W_kg(), W_n(), buttons([L.again, () => this.heft()], [L.scale, (b) => ((this.weighed = !this.weighed), b.setAttribute('aria-pressed', this.weighed))])); $('.bt').lastChild.setAttribute('aria-pressed', this.weighed) },
    heft() { if (this.h0 < -0.9 || this.h0 >= 2 * R.heftPeriod(val.kg) || this.idle) ((this.h0 = 0), (this.idle = false)) },
    changed() { this.tries = 0; this.G = []; this.h0 = -0.35; this.idle = false },
    key(k, on) { if (!on) return; const f = { e: 'keep', ' ': 'free', g: 'size', p: 'photo', h: 'heft' }[k]; if (f) { this[f](); return true } if (k === 'w') this.nt = clamp(this.nt - 0.06, 0.7, 1.2); if (k === 's') this.nt = clamp(this.nt + 0.06, 0.7, 1.2) },
    keep() { if (!this.leave && this.t > 0.45) ((this.leave = 0.001), (this.then = () => { val.n = Math.min(30, val.n + 1); val.kg = +(0.4 * 20 ** Math.random()).toFixed(1); S.ctl.n.set(); S.ctl.kg.set(); this.len = 0; this.weighed = false; $('.bt').lastChild.setAttribute('aria-pressed', false); this.t = 0; this.changed() })) },
    free() { if (!this.leave && this.t > 0.45) ((this.leave = 0.001), (this.then = () => go('hold'))) },
    size() { this.len = this.len ? 0 : 0.001 }, photo() { this.hide = 2.2 },
    drag(dx, dy) { this.yt = clamp(this.yt + dx * 0.0021 * 1.7, -0.42, 0.42); this.rt = clamp(this.rt + dy * 0.0021 * 1.7, -0.4, 0.4) },
    step(dt) {
      this.t += dt; this.yaw = damp(this.yaw, this.yt, 9, dt); this.roll = damp(this.roll, this.rt, 9, dt); this.near = damp(this.near, this.nt, 8, dt); this.hide -= dt; const kg = val.kg, P = R.heftPeriod(kg), was = this.h0
      if (!this.idle) { this.h0 += dt; if (was < P && this.h0 >= P) { this.tries++; this.G[Math.min(2, this.tries - 1)] = R.guess(kg, { n: val.n, seed: 44, tries: this.tries }) } if (this.h0 >= 2 * P) this.idle = true }
      this.lift = this.idle ? 0 : R.heftAt(kg, this.h0); this.sag = damp(this.sag, -0.25 * R.heftDepth(kg), 3, dt); if (this.len) this.len = Math.min(1, this.len + dt * 1.8)
      if ((this.next -= dt) < 0) { this.next = 2.5 + 3.5 * Math.random() + Math.min(5, this.t * 0.08); kick((0.25 + 0.3 * Math.random()) * Math.exp(-this.t / 60)) }
      if (this.leave) { this.leave += dt; if (this.leave > 0.5) { this.leave = 0; this.then() } }
    },
    draw(dt) {
      const h = this.h, y = this.lift + this.sag + 0.009, idle = still ? 0 : 1, a = 0.05 * Math.sin(0.8 * time) * idle + this.yaw, c = h.center, gone = this.leave ? -0.5 * ease(0, 0.5, this.leave) : this.t < 0.3 ? -0.3 * (1 - ease(0, 0.3, this.t)) : 0, T = mul(move(add(h.up.map((v) => v * (y + gone)), c, this.near - 1)), mul(turn(h.up, a, c), turn(h.axis, this.roll + 0.05 * Math.sin(1.1 * time) * idle, c))), sw = swing(dt), b = [sw * 0.5, 0, 0.3]
      this.T = T; paint(h, (p) => (/^fish|^fins|^eye/.test(p.n) ? { T, bend: b } : { T })); path(null)
      if (this.hide < 0 && !this.leave && this.t > 0.25) {
        const q = (k) => ap(T, h.pts[k]), key = (k) => k, G = this.G[Math.min(2, this.tries - 1)], cf = ap(T, h.spots.lip.at), ct = ap(T, h.pts.size)
        word('name', L.name, q('name'), { side: -1, sub: this.weighed && this.tries ? kgs(val.kg) : say(G), off: 15 }); word('size', this.len ? L.len.replace('{0}', cmOf(val.kg)) : L.size, q('size'), { side: 1, off: W < 640 ? 15 : 9, dx: 14, key: this.len ? '' : key('G'), on: () => this.size() }); word('keep', L.keep, q('keep'), { side: -1, up: 1, key: key('E'), on: () => this.keep() }); word('free', L.free, q('free'), { side: 1, up: 1, off: 17, dx: W < 640 ? 7 : 3, key: zh ? '空格' : 'Space', on: () => this.free() }); word('photo', L.photo, q('photo'), { side: -1, flat: W >= 640, off: 13, key: key('P'), on: () => this.photo() })
        if (this.len) { const u = h.up.map((v) => v * -0.16), A = px(add(q('photo'), u)), B = px(add(add(q('photo'), sub(q('size'), q('photo')), this.len * 1.04), u)); this.rule = [A, B] } else this.rule = null
      } else this.rule = null
      $('#rd').textContent = ''
      const kg = val.kg, P2 = 2.3, ms = [0.5, 2, 6, 12]
      plot('#ca', L.cA, [0, P2], [-88, 62], ({ g, x, y: Y, line, text, w }) => { for (const m of ms) { line((p) => { for (let i = 0; i <= 90; i++) { const t = (i / 90) * 2 * R.heftPeriod(m); p(t, 1000 * R.heftAt(m, t)) } }, C['rule-strong'], 1) } g.fillStyle = C['ink-2']; g.textAlign = 'right'; w > 230 && g.fillText(zh ? '0.5、2、6、12 公斤' : '0.5, 2, 6, 12 kg', w - 14, 14); const e = this.idle ? 9 : this.h0; line((p) => { for (let i = 0; i <= 120; i++) { const t = (i / 120) * 2 * R.heftPeriod(kg); if (t > e) break; p(t, 1000 * R.heftAt(kg, t)) } }, C.mark, 2.2); if (e > 0 && e < 3) { g.fillStyle = C.mark; g.beginPath(); g.arc(x(e), Y(1000 * R.heftAt(kg, e)), 4, 0, 7); g.fill() } const tt = 0.25 * R.heftPeriod(kg), d = Math.round(1000 * R.heftAt(kg, tt)); if (e > tt) text(`${d}`, tt, d, C['mark-ink'], 'center', 0, 11) }, [[0, '']])
      const lx = (v) => Math.log2(v), X = [lx(0.17), lx(20)]
      plot('#cb', L.cB, X, [0, 4], ({ g, x, y: Y, line, text, t, b: bb, w, h: hh }) => { for (const v of w > 230 ? [0.25, 0.5, 1, 2, 5, 10] : [0.5, 1, 2, 5, 10]) { line((p) => (p(lx(v), 0), p(lx(v), 4)), C.rule); g.fillStyle = C['ink-2']; g.textAlign = 'center'; g.fillText(v, x(lx(v)), hh - 9) } for (let i = 0; i < 3; i++) { const q = this.G[i], r = 3.35 - i * 1.25, z = Y(r); if (!q) continue; const single = q[0] === q[1], a = single ? Math.max(0.17, q[0] - (q[0] < 0.4 ? 0.1 : 0.25)) : q[0], o = single ? q[1] + (q[0] < 0.4 ? 0.1 : 0.25) : q[1], last = i === Math.min(2, this.tries - 1); g.fillStyle = last ? C.mark : C['rule-strong']; g.globalAlpha = last ? 0.9 : 0.8; g.fillRect(x(lx(a)), z - 4, Math.max(2, x(lx(o)) - x(lx(a))), 8); g.globalAlpha = 1; const s = `${single ? q[0] : q[0] + '–' + q[1]}`, right = x(lx(o)) < x(X[1]) - 60; g.fillStyle = last ? C['mark-ink'] : C['ink-2']; g.textAlign = right ? 'left' : 'right'; g.fillText(s, right ? x(lx(o)) + 7 : x(lx(a)) - 7, z) } if (this.weighed) { const v = lx(kg); line((p) => (p(v, 0), p(v, 4)), C.ink, 1.4); g.fillStyle = C.ink; g.textAlign = 'right'; g.fillText(`${L.real} ${kgs(kg)}`, x(X[1]), 14) } })
    },
  },
  // 03 —— held into the current until it goes by itself
  hold: {
    start() { this.fresh(); $('#ct').append(slider('air', L.air, 0, 90, 1, (v) => `${v} ${L.sec}`), slider('harm', L.hurt, 0, 1, 0.01, (v) => v.toFixed(2)), buttons([L.hold, (on, b) => { if (this.gone) return on && this.fresh(); this.on2 = on; b.setAttribute('aria-pressed', on) }, true])) },
    fresh() { Object.assign(this, { v: 0, list: 0, goal: mix(-0.6, 0.95, Math.random()), head: 0.36, gap: 0.5, gone: 0, log: [], t: 0, run: 0, touched: false, held: false, was: 0, note: '', noteT: 0, rings: [], on2: false }); if (Math.abs(this.goal - 0.36) < 0.5) this.goal = 0.36 + (this.goal < 0.3 ? -0.8 : 0.58); beat = 0; const b = $('.bt button'); b && ((b.textContent = L.hold), b.setAttribute('aria-pressed', false)) },
    key(k, on) { if (k === ' ') { if (this.gone > 1.2 && on) this.fresh(); else this.on2 = on; return true } if (on && k === 'ArrowLeft') this.head = clamp(this.head - 0.1, -0.8, 1.1); if (on && k === 'ArrowRight') this.head = clamp(this.head + 0.1, -0.8, 1.1) },
    drag(dx) { if (!this.gone) this.head = clamp(this.head + dx * 0.0021 * 1.6, -0.8, 1.1) },
    tap() { if (this.gone > 1.2) this.fresh() },
    step(dt) {
      this.t += dt; this.noteT -= dt; beat *= Math.exp(-dt / 0.2); this.rings = this.rings.filter((r) => (r.t += dt) < 1.6); const kg = val.kg; this.need = R.holdNeed({ harm: val.harm, dry: false, air: val.air, kg }); if (this.gone) { this.gone += dt; return }
      const on = this.on || this.on2; this.meet = Math.max(0, Math.cos(this.head - this.goal)); if (on) this.touched = true; if (this.touched) { this.run += dt; this.v = Math.min(1.1, this.v + (dt / this.need) * R.pace(this.meet, this.list)) } this.list = damp(this.list, this.list, 0, dt); this.list = damp(this.list, 0, 2, dt)
      if ((this.gap -= dt) < 0) { this.gap = mix(1.15, 0.34, this.v) * mix(0.8, 1.2, Math.random()); const e = 0.18 + 0.75 * this.v; kick(e); if (e > 0.5) this.rings.push({ t: 0, e }) }
      if (this.held && !on) { if (this.v < 0.5) ((this.list = 1), (this.note = L.early), (this.noteT = 1.8)); else this.leave() } this.held = on; if (this.v >= 1.05) this.leave()
      if (this.touched) this.log.push([this.run, this.v])
    },
    leave() { this.gone = 0.001; this.note = L.gone; this.noteT = 99; kick(1); for (const e of [1, 0.7]) this.rings.push({ t: e === 1 ? 0 : -0.25, e }); $('.bt button').textContent = L.next },
    draw(dt) {
      const h = this.h, c = h.center, up = h.up, th = -(this.head - (h.head ?? 0.36)), bob = still ? 0 : 0.03 * Math.sin(this.t * 0.9) * 0.2, f0 = nrm(h.axis.map((v) => -v)), T = mul(move(add(up.map((v) => v * bob), f0, 0.05 * beat * 0.4)), turn(up, th, c)), sw = swing(dt), b = [sw * 0.12, sw * 0.22, 0.05], k = this.gone, fT = mul(T, mul(move(f0.map((v) => v * (k ? 0.15 * k + 1.5 * k * k : 0))), turn(h.axis, 0.9 * this.list, c)))
      paint(h, (p) => (/^fish|^fins|^eye/.test(p.n) ? { T: fT, bend: k ? [0, 0.35 * Math.sin(k * 26) * Math.exp(-k), 0.05] : b, fade: k ? 1 - ease(0.35, 0.95, k) : 1 } : { T }))
      // the water: lines that drift with the current, seen on the level of the fish
      const e1 = nrm(sub([1, 0, 0], up.map((v) => v * up[0]))), e2 = cross(up, e1), base = nrm(sub(f0, up.map((v) => v * dot(f0, up)))), hd = (a) => { const m = turn(up, -(a - (h.head ?? 0.36))); return ap(m, base) }, into = hd(this.goal), cu = into.map((v) => -v), cr = cross(up, cu); fg.setTransform(K, 0, 0, K, 0, 0); fg.clearRect(0, 0, W, H); fg.lineWidth = 1; fg.strokeStyle = C['rule-strong']
      const s = (v) => { const x = Math.sin(v * 127.1) * 43758.5453; return x - Math.floor(x) }
      for (let i = 0; i < 130; i++) { const a = (s(i) - 0.5) * 2.6, u = ((s(i + 0.5) + (still ? 0 : this.t * (0.1 + 0.05 * s(i + 0.2)))) % 1) * 2.6 - 1.3, l = 0.05 + 0.09 * s(i + 0.7), al = Math.min(1, (1.3 - Math.abs(u)) * 3); fg.globalAlpha = al * (0.35 + 0.6 * s(i + 0.3)); fg.beginPath(); for (let j = 0; j <= 6; j++) { const p = add(add(c, cu, u + (l * j) / 6), cr, a + 0.006 * Math.sin(j * 1.1 + i + this.t) * (1 - j / 6)); if (p[2] > -0.1) continue; fg.lineTo(...px(p)) } fg.stroke(); if (i % 3 === 0) { const e = add(add(c, cu, u + l), cr, a), z = add(e, cu, 0.02); if (e[2] < -0.12 && z[2] < -0.12) { const [x, y] = px(z), [x0, y0] = px(e), d = Math.hypot(x - x0, y - y0) || 1, ux = (x - x0) / d, uy = (y - y0) / d; fg.fillStyle = C['ink-2']; fg.beginPath(); fg.moveTo(x, y); fg.lineTo(x - 7 * ux - 2.6 * uy, y - 7 * uy + 2.6 * ux); fg.lineTo(x - 7 * ux + 2.6 * uy, y - 7 * uy - 2.6 * ux); fg.fill() } } }
      fg.globalAlpha = 1; for (const r of this.rings) if (r.t > 0) { const t0 = ap(T, add(c, h.axis, 0.42 * h.len)); for (const q of [0, 0.045]) { const R_ = 0.04 + 0.26 * r.t - q; if (R_ < 0.02) continue; fg.globalAlpha = Math.max(0, 1 - r.t / 1.6) * r.e; fg.strokeStyle = C.ink; fg.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * 6.2832; fg.lineTo(...px(add(add(t0, e1, R_ * Math.cos(a)), e2, R_ * Math.sin(a)))) } fg.stroke() } } fg.globalAlpha = 1
      const ready = this.v >= 0.62; if (!k) word('hold', ready ? L.let : L.steady, ap(T, h.spots.nape.at), { side: -1, now: ready, off: 13 }); path(null)
      $('#rd').innerHTML = `${L.rate} <b>${Math.round(100 * R.pace(this.meet ?? 1, this.list))} %</b><br>${L.wait} <b>${this.need?.toFixed(1)} ${L.sec}</b>${this.noteT > 0 ? `<br><b class="hot">${this.note}</b>` : ''}`
      const TT = Math.max(8, this.run + 0.5); plot('#ca', L.cV, [0, TT], [0, 1.1], ({ g, x, y, line, text }) => { const n = this.need ?? 2; line((p) => (p(0, 0), p(n, 1)), C['rule-strong'], 1, [3, 3]); line((p) => (p(0, 0), p(Math.min(TT, n / 0.35), Math.min(1, (TT * 0.35) / n))), C['rule-strong'], 1, [3, 3]); text('0°', n * 0.86, 0.86, C['ink-2'], 'right', -5); { const a = Math.min(TT, n / 0.35) * 0.8; text('90°', a, (a * 0.35) / n, C['ink-2'], 'left', 6, 8) } line((p) => this.log.forEach((q) => p(...q)), C.mark, 2.2); const q = this.log.at(-1); if (q) { g.fillStyle = C.mark; g.beginPath(); g.arc(x(q[0]), y(q[1]), 4, 0, 7); g.fill() } }, [[0], [0.5, zh ? '半' : '0.5'], [1, '1']])
      plot('#cb', L.cF, [0, 1], [0, 1], ({ g, w, h: hh }) => { const r = Math.min(hh * 0.3, 46), X = w * 0.36, Y = hh * 0.6, ln = (a, l0, l1, col, wd, arrow) => { const dx = -Math.cos(a), dy = -Math.sin(a); g.strokeStyle = g.fillStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(X + dx * l0, Y + dy * l0); g.lineTo(X + dx * l1, Y + dy * l1); g.stroke(); if (arrow) { const s = Math.sign(l1 - l0) || 1; g.beginPath(); g.moveTo(X + dx * l1, Y + dy * l1); g.lineTo(X + dx * (l1 - 9 * s) - dy * 3.5, Y + dy * (l1 - 9 * s) + dx * 3.5); g.lineTo(X + dx * (l1 - 9 * s) + dy * 3.5, Y + dy * (l1 - 9 * s) - dx * 3.5); g.fill() } }; g.strokeStyle = C['rule-strong']; g.lineWidth = 1; g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke(); ln(this.goal, r + 16, r - 12, C.ink, 1.2, true); ln(this.head, -r * 0.7, r * 0.72, C.mark, 2.2, true); g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, r * 0.4, Math.PI + Math.min(this.head, this.goal), Math.PI + Math.max(this.head, this.goal)); g.closePath(); g.fillStyle = C.mark; g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1; g.textAlign = 'left'; const tx = X + r + 26; g.fillStyle = C.ink; g.fillText(L.cur, tx, Y - 12); g.fillStyle = C['mark-ink']; g.fillText(L.head, tx, Y + 4); g.fillStyle = C['ink-2']; g.fillText(Math.round(Math.abs(this.head - this.goal) * 57.3) + '°', tx, Y + 20) })
    },
  },
}

// —— moving from one moment to the next ——
const order = ['turn', 'show', 'hold'], nav = $('nav'), cache = {}; let busy = 0
order.forEach((k, i) => { const b = document.createElement('button'); b.setAttribute('role', 'tab'); b.innerHTML = `<i>0${i + 1}</i>${L.tabs[i]}`; b.addEventListener('click', () => go(k)); nav.append(b) })
async function go(k) {
  const me = ++busy; cv.style.opacity = 0; [...nav.children].forEach((b, i) => b.setAttribute('aria-selected', order[i] === k)); const h = await (cache[k] ??= load(k)); if (me !== busy) return
  setTimeout(() => { if (me !== busy) return; S = Object.assign(MODES[k], { h, ctl: {}, name: k, on: false, touched: false }); size(); fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, fc.width, fc.height); path(null); wave.t = 9; $('#ct').replaceChildren(); $('#hint').textContent = L.hint[order.indexOf(k)]; $('#rd').textContent = ''; S.start(); cv.style.opacity = 1; for (const o of order) cache[o] ??= load(o) }, S ? 200 : 0)
}
const ptr = new Map(); let pinch = 0
st.addEventListener('pointerdown', (e) => { if (!S) return; st.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (S.name === 'turn') { const r = st.getBoundingClientRect(), q = S.hot; S.on = !!q && Math.hypot(e.clientX - r.left - q[0], e.clientY - r.top - q[1]) < 60 } else S.on = true; S.tap?.(); st.classList.add('drag') })
st.addEventListener('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p || !S) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (ptr.size === 2 && S.name === 'show') { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) S.nt = clamp(S.nt * (pinch / d), 0.7, 1.2); pinch = d; return } if (S.on) S.drag(dx, dy) })
for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, (e) => { ptr.delete(e.pointerId); pinch = 0; if (S && !ptr.size) S.on = false; st.classList.remove('drag') })
for (const [n, on] of [['keydown', true], ['keyup', false]]) addEventListener(n, (e) => { if (e.metaKey || e.ctrlKey || (e.repeat && e.key === ' ') || /^(BUTTON|INPUT)$/.test(e.target.tagName) && e.key === ' ' && !/bt/.test(e.target.parentElement?.className)) return; if (S?.key?.(e.key.length === 1 ? e.key.toLowerCase() : e.key, on)) e.preventDefault() })
const rule = [0, 1, 2].map(() => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.style.stroke = 'var(--mark)'; svg.append(l); return l })
function ruler(r) { rule.forEach((l) => (l.style.display = r ? '' : 'none')); if (!r) return; const [a, b] = r, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(-(b[1] - a[1]) / d) * 6, ((b[0] - a[0]) / d) * 6]; [[a, b], [[a[0] - n[0], a[1] - n[1]], [a[0] + n[0], a[1] + n[1]]], [[b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]]]].forEach(([p, q], i) => { const l = rule[i]; l.setAttribute('x1', p[0]); l.setAttribute('y1', p[1]); l.setAttribute('x2', q[0]); l.setAttribute('y2', q[1]) }) }
let last = 0, seen = true; new IntersectionObserver(([e]) => (seen = e.isIntersecting)).observe(st)
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms; if (!S || !seen || !W) return; time += dt; tick++; cam = fit(S.name); const me = S
  S.step(dt); if (S !== me) return; S.draw(dt); ruler(S.name === 'show' ? S.rule : null); sweep()
}
requestAnimationFrame(frame); go(order.includes(Q.get('at')) ? Q.get('at') : 'show'); globalThis.__D__ = { go, get S() { return S }, val }
