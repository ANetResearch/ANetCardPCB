// The sea of the title, live: spectral waves, foam with a life of its own, light from absorption, scattering, sky and single sun facets.
import { context } from './gl.js'
import { amplitudes, group, omega, rng, TAU } from './spec.js'
import * as G from './glsl.js'

const D = Math.PI / 180, mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
const WIND = 205 * D                                                                  // where the wind blows to: down and to the left
export const SEAS = [
  { seas: [{ Hs: 0.95, Tp: 3.9, dir: WIND, gam: 3.3, tail: 0.80 }, { Hs: 0.85, Tp: 5.8, dir: WIND + 62 * D, gam: 5, s: 14 }, { Hs: 0.35, Tp: 3.0, dir: WIND - 48 * D, gam: 3, s: 5 }], cap: 0.006 },
  { seas: [{ Hs: 2.1, Tp: 5.2, dir: WIND, gam: 3.3, tail: 0.86 }, { Hs: 1.6, Tp: 7.6, dir: WIND + 48 * D, gam: 5, s: 12 }, { Hs: 0.6, Tp: 3.6, dir: WIND - 50 * D, gam: 3, s: 5 }], cap: 0.009 },
]
const GROUP = { seas: [{ Hs: 1, Tp: 4.3, dir: WIND + 8 * D, gam: 2, s: 9 }], cap: 0 }
// sun: [elevation, azimuth] in degrees, azimuth 0 = right, 90 = up
export const MOODS = {
  noon: { sun: [46, 50], power: 1, haze: 1.0, clouds: 0.35, over: 0, storm: 0, wind: 9, foam: 1, exp: 4.1, gamma: 1.24, bloom: 0.045, vig: 0.42, sat: 1.06, lift: 0.0, grain: 0.020, tint: [1, 1, 1], cloud: 0.35, body: [0.0006, 0.0128, 0.0240], glint: 1, warm: [1, 1, 1] },
  dawn: { sun: [17, 150], power: 1.4, haze: 1.6, clouds: 0.45, over: 0, storm: 0, wind: 8, foam: 0.9, exp: 7.6, gamma: 1.18, bloom: 0.06, vig: 0.4, sat: 1.0, lift: 0.004, grain: 0.022, tint: [1.02, 0.98, 1.03], cloud: 0.3, body: [0.0010, 0.0125, 0.0245], glint: 1.8, warm: [1.18, 0.88, 0.70] },
  dusk: { sun: [18, 40], power: 1.5, haze: 3.4, clouds: 0.5, over: 0, storm: 0, wind: 9, foam: 1, exp: 7.4, gamma: 1.2, bloom: 0.09, vig: 0.5, sat: 1.12, lift: 0.0, grain: 0.024, tint: [1.04, 0.98, 0.95], cloud: 0.4, body: [0.0008, 0.0140, 0.0300], glint: 2.6, warm: [1.24, 0.84, 0.54] },
  night: { sun: [44, 58], power: 1, haze: 0.8, clouds: 0.3, over: 0, storm: 0, wind: 8, foam: 0.9, exp: 2.0, gamma: 1.3, bloom: 0.06, vig: 0.7, sat: 0.80, lift: 0.0, grain: 0.05, tint: [0.40, 0.82, 1.18], cloud: 0.5, body: [0.0010, 0.0090, 0.0205], glint: 0.8, warm: [1, 1, 1] },
  storm: { sun: [38, 60], power: 1, haze: 3, clouds: 1, over: 1, storm: 1, wind: 16, foam: 0.80, exp: 5.2, gamma: 1.2, bloom: 0.03, vig: 0.55, sat: 0.82, lift: 0.002, grain: 0.03, tint: [0.86, 1, 1.05], cloud: 0, body: [0.0014, 0.0190, 0.0290], glint: 0, warm: [1, 1, 1] },
}
export const QUALITY = { high: { N: 512, LL: [236, 47, 12.7, 64], CUT: [1e-4, TAU / 2.4, TAU / 0.36, TAU / 0.062], foam: 0.055, dpr: 2, ss: 2, vtx: 0.13, pre: 200 }, mid: { N: 256, LL: [164, 31, 8.6, 48], CUT: [1e-4, TAU / 2.9, TAU / 0.5, TAU / 0.082], foam: 0.075, dpr: 2, ss: 1.5, vtx: 0.18, pre: 160 }, low: { N: 128, LL: [96, 18, 5.2, 40], CUT: [1e-4, TAU / 3.4, TAU / 0.62, TAU / 0.105], foam: 0.11, dpr: 1.25, ss: 1.25, vtx: 0.26, pre: 110 } }
/** What the graphics chip is likely to manage. */
function guess(gl) { const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; return /Adreno|Mali|PowerVR|Apple A\d|SwiftShader|Intel|Apple GPU/i.test(n) || matchMedia('(pointer: coarse)').matches ? 'low' : /Apple|Radeon.*Graphics/i.test(n) ? 'mid' : 'high' }
/** Colour of the sun after the air (same air as in the sky shader). */
function sunlight(el, haze) {
  const Re = 6360e3, Ra = 6420e3, bR = [5.8e-6, 13.5e-6, 33.1e-6], bO = [0.65e-6, 1.881e-6, 0.085e-6], bM = haze * 21e-6 * 1.1, s = Math.sin(el), c = Math.cos(el), b = Re * s, L = -b + Math.sqrt(b * b + Ra * Ra - Re * Re), n = 40, t = [0, 0, 0]
  for (let i = 0; i < n; i++) { const u = (L * (i + 0.5)) / n, h = Math.max(0, Math.hypot(u * c, Re + u * s) - Re), r = Math.exp(-h / 8000), m = Math.exp(-h / 1200), o = Math.max(0, 1 - Math.abs(h - 25000) / 15000); for (let j = 0; j < 3; j++) t[j] += ((bR[j] * r + bM * m + bO[j] * o) * L) / n }
  return t.map((x) => Math.exp(-x))
}
const image = async (u) => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' }) }

export async function sea(canvas, { mood = 'noon', quality = 'auto', base = './', t = null, place = 'title', scale = 0, bare = false, debug = 0 } = {}) {
  const X = context(canvas), { gl } = X, Q = QUALITY[quality] ?? QUALITY[guess(gl)], { N, LL, CUT } = Q, [iB, iN, iL] = await Promise.all(['board_c.webp', 'board_n.webp', 'lace.webp'].map((f) => image(base + f)))
  const SEED = 11; const A0 = amplitudes(SEAS[0], N, LL.slice(0, 3), CUT, 11), A1 = amplitudes(SEAS[1], N, LL.slice(0, 3), CUT, 11), W = N * 4, pad = (h) => { const o = new Float32Array(W * N * 4); for (let y = 0; y < N; y++) o.set(h.subarray(y * N * 3 * 4, (y + 1) * N * 3 * 4), y * W * 4); return o }
  const data = (h) => X.texture(W, N, { format: 'rgba32f', linear: false, data: pad(h) }), tH = data(A0.h), tH2 = data(A1.h), tF = data(group(GROUP, N, LL.slice(0, 3), CUT))
  const tBc = X.texture(iB.width, iB.height, { format: 'srgba8', image: iB, mips: true, ani: 4 }), tBn = X.texture(iN.width, iN.height, { format: 'rgba8', image: iN, mips: true }), tLace = X.texture(iL.width, iL.height, { format: 'rgba8', image: iL, mips: true, wrap: 'repeat', ani: 4 })
  const tN = (() => { const n = 256, c = 32, s = n / c, R = rng(3), o = new Float32Array(n * n * 4), g = Array.from({ length: 4 }, () => Float32Array.from({ length: c * c }, R)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), f = u - i, k = v - j, w = (f) => [(1 - f) ** 3 / 6, (4 - 6 * f * f + 3 * f ** 3) / 6, (1 + 3 * f + 3 * f * f - 3 * f ** 3) / 6, f ** 3 / 6], a = w(f), b = w(k); for (let q = 0; q < 4; q++) { let z = 0; for (let m = 0; m < 4; m++) for (let l = 0; l < 4; l++) z += a[l] * b[m] * g[q][((j + m - 1 + c) % c) * c + ((i + l - 1 + c) % c)]; o[(y * n + x) * 4 + q] = clamp(0.5 + (z - 0.5) * 1.75, 0, 1) } } return X.texture(n, n, { data: o, wrap: 'repeat', mips: true }) })()
  for (const i of [iB, iN, iL]) i.close()
  const P = { turn: X.program(null, G.turn(N), 'turn'), fft: X.program(null, G.fft(N), 'fft'), split: X.program(null, G.split(N), 'split'), pose: X.program(null, G.poseFS(N), 'pose'), push: X.program(null, G.pushFS(N), 'push'), wave: X.program(null, G.waveFS(N), 'wave'), foam: X.program(null, G.foamFS(N), 'foam'), sky: X.program(null, G.skyFS, 'sky'), sea: X.program(G.seaVS(N), G.seaFS(N), 'sea'), post: X.program(null, G.postFS, 'post') }
  const f32 = { linear: false, format: 'rgba32f' }; let A = X.rt(W, N, { ...f32, count: 2 }), B = X.rt(W, N, { ...f32, count: 2 }), Sa = X.rt(N, N, f32), Sb = X.rt(N, N, f32), Pa = X.rt(N, N, { ...f32, count: 2 }), Pb = X.rt(N, N, { ...f32, count: 2 })
  const arr = { layers: 4, wrap: 'repeat', mips: true, ani: 2 }, tDisp = X.texture(N, N, arr), tDeriv = X.texture(N, N, arr), out = [0, 1, 2, 3].map((l) => X.target(N, N, [tDisp, tDeriv], { layer: l })), tPose = X.rt(4, 1, f32), sky = X.rt(192, 192, { mips: true })
  for (const T of [Sa, Sb]) { X.bind(T); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }

  let view, hdr, Fa, Fb, grid, fw, fh, fsize, fc = null
  const S = { dpr: 1, rs: 1, slow: 0, t: t === null ? -8 : t - 24, now: 0, last: 0, x: 0, y: 0, a: 0, turn: 0, steer: 0, v: 1.55, lean: 0, cam: [0, 0], touches: [], groups: [], nextGroup: 0, sky: 0, R: rng(17) }, cur = {}, from = {}; let to = MOODS[mood] ?? MOODS.noon, fade = 1, fadeT = 1; Object.assign(cur, structuredClone(to)); if (bare) Object.assign(cur, { sun: [50, 52], haze: 1, clouds: 0, body: [0.0005, 0.0047, 0.0222] })
  const PLACES = { title: { at: [0.0, -0.235], h: 34 }, menu: { at: [0.30, -0.16], h: 24 } }; let pl = place, off = [...PLACES[place].at], tall = PLACES[place].h
  const U = { tDisp, tDeriv, tN, tPose: tPose.tex, tH, tH2, tF, tLace, tBc, tBn, tSky: sky.tex, uL: LL, uAmp: [1, 1, 1, 1], uChop: 1.05, uFoc: new Float32Array(16), uTouch: new Float32Array(16), uGlint: 1, uFirst: 1, uDbg: debug }

  function size() {
    const f = Math.min(1, 1920 / Math.max(1, canvas.width / S.dpr)) * Math.max(1, Q.ss / S.dpr) * S.rs, w = Math.round(canvas.width * f), h = Math.round(canvas.height * f), asp = w / h, Ht = scale || (asp > 1 ? tall : tall * mix(1, 1.55, sm(1, 0.5, asp))), Wd = Ht * asp, H = Math.max(Wd, Ht) * (bare ? 12 : 0.94)
    view = { w: Wd, h: Ht, H }; if (!hdr || hdr.w !== w || hdr.h !== h) { hdr?.free(); hdr = X.target(w, h, [X.texture(w, h, { mips: true })], { depth: true }) }
    const k = scale || (asp > 1 ? 34 : 34 * mix(1, 1.55, sm(1, 0.5, asp))), mx = 5, my = 8; if (!Fa) { fw = Math.min(2048, Math.ceil((k * asp + mx * 2) / Q.foam / 8) * 8); fh = Math.min(2048, Math.ceil((k + my * 2) / Q.foam / 8) * 8); fsize = [fw * Q.foam, fh * Q.foam]; const o = { count: 2, wrap: 'repeat' }; Fa = X.rt(fw, fh, o); Fb = X.rt(fw, fh, o); fc = null }
    const gw = Wd + 8, gh = Ht + 8; grid = { w: gw, h: gh, nx: Math.ceil(gw / Q.vtx), ny: Math.ceil(gh / Q.vtx) }
  }
  function waves(dt) {
    U.uT = bare ? 0 : S.t; U.uMix = cur.storm; U.uTime = S.t; U.uFoc.fill(0); S.groups.forEach((g, i) => i < 4 && U.uFoc.set([g.x, g.y, g.t, g.a * sm(0, 3, S.t - g.born) * sm(g.t + 9, g.t + 5, S.t)], i * 4))
    // free waves of the board and of splashes
    X.pass(P.push, U, Pa); let a = Pa, b = Pb; for (let d = 0; d < 2; d++) for (let s = 1; s < N;) { const r = N / s === 2 || N / s === 8 ? 2 : 4; X.pass(P.fft, { t0: a.texs[0], t1: a.texs[1], uNs: s, uDir: d, uR: r }, b); [a, b] = [b, a]; s *= r }
    X.pass(P.wave, { tS: Sa.tex, tP: a.tex, uDt: dt, uLen: LL[3] }, Sb); [Sa, Sb] = [Sb, Sa]; U.tS = Sa.tex
    X.pass(P.turn, U, A); a = A; b = B; for (let d = 0; d < 2; d++) for (let s = 1; s < N;) { const r = N / s === 2 || N / s === 8 ? 2 : 4; X.pass(P.fft, { t0: a.texs[0], t1: a.texs[1], uNs: s, uDir: d, uR: r }, b); [a, b] = [b, a]; s *= r }
    for (let c = 0; c < 4; c++) X.pass(P.split, { t0: a.texs[0], t1: a.texs[1], uC: c }, out[c]); tDisp.mip(); tDeriv.mip()
    U.uB = [S.x, S.y, S.a, S.lean]; X.pass(P.pose, U, tPose)
  }
  function foam(dt) {
    const h = Q.foam, c = [Math.round(S.cam[0] / h) * h, Math.round(S.cam[1] / h) * h]; X.pass(P.foam, { ...U, tA: Fa.texs[0], tB: Fa.texs[1], uC: c, uPc: fc ?? c, uSize: fsize, uRes: [fw, fh], uDt: dt, uFirst: fc ? 0 : 1 }, Fb); [Fa, Fb] = [Fb, Fa]; fc = c
  }
  /** One step of the world: board, camera, wave groups, waves, foam. */
  function step(dt) {
    S.t += dt; S.turn += (S.steer * 0.34 - S.turn) * (1 - Math.exp(-dt * 1.6)); S.a -= S.turn * dt; if (!S.steer) S.a += (Math.sin(S.t * 0.11) * 0.10 - S.a) * dt * 0.10; S.lean += (S.turn * 0.10 - S.lean) * dt * 2
    S.x += -Math.sin(S.a) * S.v * dt; S.y += Math.cos(S.a) * S.v * dt; const pt = PLACES[pl], e = 1 - Math.exp(-dt * 1.4); off = mix(off, pt.at, e); tall += (pt.h - tall) * e; const k = view ?? { w: 60, h: 34 }; S.cam = bare ? [0, 0] : [S.x - off[0] * k.w * (k.w > k.h ? 1 : 0.6), S.y - off[1] * k.h]
    // sets of great waves, sent to places where the picture wants them, away from the name
    if (!bare && S.t > S.nextGroup) { const spots = [[-0.36, -0.22], [0.33, -0.30], [0.40, 0.12], [-0.42, 0.20], [-0.12, -0.42], [0.16, -0.06]], q = spots[S.spot = ((S.spot ?? 0) + 1 + Math.floor(S.R() * 2)) % spots.length], T = 7.5; S.groups = S.groups.filter((g) => S.t < g.t + 9); if (S.groups.length < 4) S.groups.push({ born: S.t, t: S.t + T, a: (0.95 + 0.5 * S.R()) * (1 + cur.storm * 0.9), x: S.cam[0] + (q[0] + (S.R() - 0.5) * 0.14) * k.w, y: S.cam[1] + S.v * T + (q[1] + (S.R() - 0.5) * 0.12) * k.h }); S.nextGroup = S.t + 3.4 + 2.6 * S.R() }
    U.uTouch.fill(0); S.touches = S.touches.filter((q) => S.t - q.t < 1.5).slice(-4); S.touches.forEach((q, i) => U.uTouch.set([q.x, q.y, S.t - q.t, q.k], i * 4)); if (!S.touches.length) U.uTouch[2] = 9
    U.uDt = dt; U.uSpeed = S.v; U.uWind = [Math.cos(WIND), Math.sin(WIND), cur.wind, 1]; U.uCam = S.cam; U.uCalm = [0, 0.16 * k.h, 0.34 * k.w, 0.24 * k.h]; U.uFoam = bare ? 0 : cur.foam; U.uBare = bare ? 1 : 0; U.uJ = [0.545 + 0.02 * cur.storm, 0.12, 0.50, 4.6 + 2 * cur.storm]
    waves(dt); foam(dt)
  }
  function sun() { const e = cur.sun[0] * D, a = cur.sun[1] * D; return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)] }
  function light(force) {
    if (force || S.sky++ % 6 === 0) { X.pass(P.sky, { tN, uSun: sun(), uSky: [cur.haze, cur.clouds, cur.over, 0], uTime: S.t }, sky); sky.tex.mip() }
  }
  function draw() {
    const asp = hdr.w / hdr.h, s = sunlight(cur.sun[0] * D, cur.haze).map((x, i) => x * cur.power * (1 - cur.over) * cur.warm[i]), fp = view.w / hdr.w, m = [0, 1, 2].map((c) => mix2(A0.mss[c], A1.mss[c], cur.storm))
    Object.assign(U, { tA: Fa.texs[0], tB: Fa.texs[1], uSize: fsize, uRes: [fw, fh], uView: [S.cam[0], S.cam[1], view.H, 0], uAsp: [2 / view.w, 2 / view.h], uGrid: [S.cam[0] - grid.w / 2, S.cam[1] - grid.h / 2, grid.w, grid.h], uNum: [grid.nx, grid.ny], uSun: sun(), uEs: s, uBody: cur.body, uKd: [0.38, 0.082, 0.050], uMilk: [0.55, 1, 1], uPx: fp, uGlint: cur.glint, uCloud: cur.cloud, uRain: cur.over, uVar: [m[2][0] * 0.5, (m[2][3] - m[2][0]) / 6, 0.0022 * (cur.wind / 9), 0], uVar2: [(m[1][2] - m[1][0]) / 4, 0, 0, 0] })
    X.use(P.sea, U); X.bind(hdr); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.clearColor(0, 0.01, 0.03, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(X.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (grid.nx + 1) * 2, grid.ny); gl.disable(gl.DEPTH_TEST); hdr.tex.mip()
    X.pass(P.post, { tC: hdr.tex, uRes: [hdr.w, hdr.h], uExp: [cur.exp, cur.gamma, cur.bloom, cur.vig], uGrade: [cur.sat, cur.lift, cur.grain, bare ? 1 : 0], uTint: cur.tint, uTime: S.t }, null)
  }
  const mix2 = (a, b, k) => a.map((v, i) => mix(v, b[i], k))
  function resize() { const r = canvas.getBoundingClientRect(), d = (S.dpr = Math.min(globalThis.devicePixelRatio || 1, Q.dpr)), w = Math.max(2, Math.round((r.width || canvas.width) * d)), h = Math.max(2, Math.round((r.height || canvas.height) * d)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h } }
  resize(); size(); step(0.02); for (let i = 1, len = t === null ? 30 : 24, n = Math.round((Q.pre * len) / 24), dt = len / n; i < n; i++) step(dt); light(true)
  const api = {
    frame(ms) {
      const dt = clamp((ms - (S.last || ms - 16)) / 1000, 0.001, 0.05); S.last = ms; if (dt < 0.2) { S.slow += dt > 0.0205 ? 1 : -1.5; S.slow = Math.max(0, S.slow); if (S.slow > 90 && S.rs > 0.45) { S.rs *= 0.82; S.slow = 0 } } if (fadeT < fade) { fadeT = Math.min(fade, fadeT + dt); const k = sm(0, 1, fadeT / fade); for (const n in to) cur[n] = mix(from[n], to[n], k) }
      resize(); size(); X.clock.begin(); step(dt); light(fadeT < fade); draw(); X.clock.end(); api.board.x = (0.5 + (S.x - S.cam[0]) / view.w); api.board.y = (0.5 - (S.y - S.cam[1]) / view.h); api.board.a = -S.a
    },
    mood(name, seconds = 4) { if (!MOODS[name]) return; to = structuredClone(MOODS[name]); if (seconds <= 0) { Object.assign(cur, structuredClone(to)); fadeT = fade; S.sky = 0; return } Object.assign(from, structuredClone(cur)); fade = seconds; fadeT = 0 },
    /** x, y from 0 to 1 on the canvas, from the upper left, k = strength 0 to 1 */
    touch(x, y, k = 1) { S.touches.push({ x: S.cam[0] + (x - 0.5) * view.w, y: S.cam[1] - (y - 0.5) * view.h, t: S.t, k: clamp(k, 0.1, 1.5) }) },
    steer(x) { S.steer = clamp(x, -1, 1) }, place(n) { if (PLACES[n]) pl = n }, board: { x: 0, y: 0, a: 0 }, still() { draw(); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c }, gpuMs: () => X.clock.ms(), info: { Hs: [A0.Hs, A1.Hs], mss: A0.mss, S, cur, X, U }, dispose() { X.dispose() },
  }
  return api
}
