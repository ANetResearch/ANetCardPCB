// The wave spectrum: JONSWAP wind sea with the measured directional spread of Donelan and Banner, one or two crossing swells, and a capillary range.
export const G9 = 9.81, ST = 7.4e-5, TAU = Math.PI * 2
export const omega = (k) => Math.sqrt(G9 * k + ST * k ** 3)
const jonswap = (w, Hs, Tp, gam) => { const wp = TAU / Tp, s = w <= wp ? 0.07 : 0.09, r = Math.exp(-((w - wp) ** 2) / (2 * s * s * wp * wp)), q = (wp / w) ** 4; return ((0.3125 * Hs * Hs * q) / w) * Math.exp(-1.25 * q) * (1 - 0.287 * Math.log(gam)) * gam ** r }
const norm = new Map(), cos2s = (th, s) => { let n = norm.get(s); if (n === undefined) { let a = 0; for (let i = 0; i < 720; i++) a += Math.abs(Math.cos(((i / 720) * TAU - Math.PI) / 2)) ** (2 * s); norm.set(s, (n = 720 / (a * TAU))) } return n * Math.abs(Math.cos(th / 2)) ** (2 * s) }
const banner = (th, r) => { const b = r < 0.95 ? 2.61 * Math.max(r, 0.56) ** 1.3 : r < 1.6 ? 2.28 * r ** -1.3 : 10 ** (-0.4 + 0.8393 * Math.exp(-0.567 * Math.log(r * r))); const x = Math.cosh(Math.min(20, b * Math.abs(Math.atan2(Math.sin(th), Math.cos(th))))); return b / (2 * Math.tanh(b * Math.PI)) / (x * x) }
/** seas = [{ Hs, Tp, dir, gam, s, tail }]; s absent: wind sea spread; tail: share of the energy kept per octave above twice the peak */
export function spectrum(sea) {
  return (kx, ky) => {
    const k = Math.hypot(kx, ky), w = omega(k), th = Math.atan2(ky, kx), dw = (G9 + 3 * ST * k * k) / (2 * w); let s = 0
    for (const q of sea.seas) { const r = (w * q.Tp) / TAU; s += jonswap(w, q.Hs, q.Tp, q.gam ?? 3.3) * (q.s ? cos2s(th - q.dir, q.s) : banner(th - q.dir, r)) * (q.tail ?? 1) ** Math.max(0, Math.log2(r / 2)) }
    const c = k / 330 - 1, cap = k > 25 ? (sea.cap * Math.exp(-0.3 * c * c) * 0.5 * (1 + 0.75 * Math.cos(th - sea.seas[0].dir))) / k ** 4 / TAU : 0
    return ((s * dw) / k + cap) * Math.exp(-k * k * 1.2e-5)
  }
}
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
/** Amplitudes of all cascades in one atlas (h0(k), conj h0(-k)); mss[c][l] = slope variance above the band that mip level l still shows. */
export function amplitudes(sea, N, LL, CUT, seed = 7) {
  const C = LL.length, W = N * C, S = spectrum(sea), h = new Float32Array(W * N * 4), R = rng(seed), g = new Float32Array(N * N * 2), amp = new Float32Array(N * N), mss = []; let m0 = 0
  for (let c = 0; c < C; c++) {
    const dk = TAU / LL[c], ms = new Float64Array(12)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const nx = x < N / 2 ? x : x - N, ny = y < N / 2 ? y : y - N, k = Math.hypot(nx, ny) * dk, i = y * N + x, a = Math.sqrt(-2 * Math.log(Math.max(R(), 1e-9))), b = TAU * R(); g[i * 2] = a * Math.cos(b); g[i * 2 + 1] = a * Math.sin(b)
      const on = k > CUT[c] && k <= CUT[c + 1] && nx !== -N / 2 && ny !== -N / 2; amp[i] = on ? Math.sqrt(S(nx * dk, ny * dk) / 2) * dk : 0
      if (on) { const e = 2 * amp[i] ** 2; m0 += e; for (let l = 0; l < 12; l++) { const kc = (Math.PI * N) / LL[c] / 2 ** l; ms[l] += e * k * k * (1 - Math.exp(-((k / kc) ** 2) * 1.1)) } }
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, m = ((N - y) % N) * N + ((N - x) % N), o = (y * W + c * N + x) * 4, q = Math.SQRT1_2; h[o] = g[i * 2] * amp[i] * q; h[o + 1] = g[i * 2 + 1] * amp[i] * q; h[o + 2] = g[m * 2] * amp[m] * q; h[o + 3] = -g[m * 2 + 1] * amp[m] * q }
    mss.push(Array.from(ms))
  }
  return { h, mss, Hs: 4 * Math.sqrt(m0) }
}
/** NewWave: the most likely shape of a great wave is the autocorrelation of the sea. Weights for the first two cascades, sum of crests = 1. */
export function group(sea, N, LL, CUT) {
  const C = LL.length, W = N * C, S = spectrum(sea), f = new Float32Array(W * N * 4); let sum = 0
  for (let c = 0; c < 2; c++) { const dk = TAU / LL[c]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const nx = x < N / 2 ? x : x - N, ny = y < N / 2 ? y : y - N, k = Math.hypot(nx, ny) * dk; if (k > CUT[c] && k <= CUT[c + 1]) sum += f[(y * W + c * N + x) * 4] = S(nx * dk, ny * dk) * dk * dk } }
  for (let i = 0; i < f.length; i += 4) f[i] /= sum * 2
  for (let c = 0; c < 2; c++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f[(y * W + c * N + x) * 4 + 2] = f[(((N - y) % N) * W + c * N + ((N - x) % N)) * 4]
  return f
}
