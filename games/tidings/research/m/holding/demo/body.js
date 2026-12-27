// The fish of this page: sections of the body as the game has them, a spine that bends, and the distance of any point to its skin.
import { T } from './v3.js'
const V = (...a) => new T.Vector3(...a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), PI = Math.PI
export async function readFish(url) {
  const r = await fetch(url), b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return parseFish(b)
}
export function parseFish(b) {
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n; h.raw = b; h.at = at
  h.S = new Int16Array(b, at + h.sec, h.N * h.A * 2); return h
}
const K = 48 // samples of the spine
const a0 = V(), a1 = V(), a2 = V(), a3 = V()
export class Fish {
  ok = true
  constructor(data) {
    this.d = data; this.pivot = data.pivot; this.tEnd = data.tEnd; this.root = { matrixWorld: new T.Matrix4() }; this.L = 0.3
    this.X = new Float32Array(K + 1); this.Z = new Float32Array(K + 1); this.H = new Float32Array(K + 1); this.zLo = -this.pivot - 0.02; this.zHi = 1.25 - this.pivot // spine in body lengths
    const s = this, S = data.S, { N, A } = data
    this.F = { tEnd: data.tEnd, row(t) { const g = clamp(t / s.tEnd, 0, 1) * (N - 1), i = Math.min(N - 2, g | 0), k = g - i, at = (j) => (S[(i * A + j) * 2 + 1] * (1 - k) + S[((i + 1) * A + j) * 2 + 1] * k) / 5e4; this.top = at(0); this.bot = at(A - 1); let w = 0; for (let j = 0; j < A; j++) w = Math.max(w, (S[(i * A + j) * 2] * (1 - k) + S[((i + 1) * A + j) * 2] * k) / 5e4); this.hw = w } }
    this.fish = { bodyPoint: (t, y, x, out) => this.bodyPoint(t, y, x, out) }
    this.bend(0, 0); const f = data.field; this.g = { ...f, D: new Int8Array(data.raw, data.at + f.o, f.n[0] * f.n[1] * f.n[2]) }
    let w = 9; for (let t = 0.72; t < Math.min(0.97, this.tEnd - 0.01); t += 0.01) { this.F.row(t); const h = this.F.top - this.F.bot; h < w && ((w = h), (this.stem = t)) }
  }
  at() { return 0.4 }
  /** the wave of a beating fish: curvature grows towards the tail and runs backwards. a: strength, ph: phase; still is a small constant bend */
  bend(a, ph, still = 0) {
    const h = (this.zHi - this.zLo) / K, o = Math.round(-this.zLo / h), k = (i) => { const t = this.zLo + i * h + this.pivot, u = clamp(t, 0, 1); return still + a * Math.sin(ph - u * 3.4) * (0.35 + 1.5 * u) }
    this.X[o] = 0; this.Z[o] = this.zLo + o * h; this.H[o] = 0
    for (let i = o + 1; i <= K; i++) (this.H[i] = this.H[i - 1] + k(i - 0.5) * h, this.X[i] = this.X[i - 1] + Math.sin((this.H[i] + this.H[i - 1]) / 2) * h, this.Z[i] = this.Z[i - 1] + Math.cos((this.H[i] + this.H[i - 1]) / 2) * h)
    for (let i = o - 1; i >= 0; i--) (this.H[i] = this.H[i + 1] - k(i + 0.5) * h, this.X[i] = this.X[i + 1] - Math.sin((this.H[i] + this.H[i + 1]) / 2) * h, this.Z[i] = this.Z[i + 1] - Math.cos((this.H[i] + this.H[i + 1]) / 2) * h)
  }
  bodyPoint(t, y, x, out) { const g = clamp((t - this.pivot - this.zLo) / (this.zHi - this.zLo), 0, 0.99999) * K, i = g | 0, k = g - i, L = this.L, H = this.H[i] + (this.H[i + 1] - this.H[i]) * k, c = Math.cos(H), s = Math.sin(H); return out.set((this.X[i] + (this.X[i + 1] - this.X[i]) * k + x * c) * L, y * L, (this.Z[i] + (this.Z[i + 1] - this.Z[i]) * k - x * s) * L).applyMatrix4(this.root.matrixWorld) }
  point(t, a, out) {
    const { N, A, S } = this.d, g = clamp(t / this.tEnd, 0, 1) * (N - 1), i = Math.min(N - 2, g | 0), k = g - i, b = Math.atan2(Math.sin(a), Math.cos(a)), q = (Math.abs(b) / PI) * (A - 1), j = Math.min(A - 2, q | 0), l = q - j, o = (i * A + j) * 2, p = o + A * 2
    const x = ((S[o] * (1 - l) + S[o + 2] * l) * (1 - k) + (S[p] * (1 - l) + S[p + 2] * l) * k) / 5e4, y = ((S[o + 1] * (1 - l) + S[o + 3] * l) * (1 - k) + (S[p + 1] * (1 - l) + S[p + 3] * l) * k) / 5e4
    return this.bodyPoint(t, y, Math.sign(b) * x, out)
  }
  skin(t, a, at, n) {
    this.point(t, a, at); this.point(Math.max(0.01, t - 0.012), a, a0); this.point(Math.min(this.tEnd, t + 0.012), a, a1); this.point(t, a - 0.09, a2); this.point(t, a + 0.09, a3)
    n.crossVectors(a3.sub(a2), a1.sub(a0)).normalize(); this.F.row(t); this.fish.bodyPoint(t, (this.F.top + this.F.bot) / 2, 0, a0); if (a0.subVectors(at, a0).dot(n) < 0) n.negate(); return at
  }
  /** world point to the straight body: x across, y up, t along (all in body lengths) */
  unbend(x, y, z, out) {
    const e = this.inv, L = this.L, px = (e[0] * x + e[4] * y + e[8] * z + e[12]) / L, py = (e[1] * x + e[5] * y + e[9] * z + e[13]) / L, pz = (e[2] * x + e[6] * y + e[10] * z + e[14]) / L, h = (this.zHi - this.zLo) / K
    let s = pz, X = 0, c = 1, sn = 0; for (let n = 0; n < 4; n++) { const g = clamp((s - this.zLo) / h, 0, K - 1e-4), i = g | 0, k = g - i, H = this.H[i] + (this.H[i + 1] - this.H[i]) * k; X = this.X[i] + (this.X[i + 1] - this.X[i]) * k; const Z = this.Z[i] + (this.Z[i + 1] - this.Z[i]) * k; c = Math.cos(H); sn = Math.sin(H); s += (px - X) * sn + (pz - Z) * c; if (s < this.zLo) s = this.zLo; X = (px - X) * c - (pz - Z) * sn }
    out[0] = X; out[1] = py; out[2] = s + this.pivot; return out
  }
  ready() { const m = new T.Matrix4().copy(this.root.matrixWorld).invert(); this.inv = m.elements }
  /** signed distance in metres (negative: inside), from a table that was computed once for the straight body; 9 when far away */
  dist(x, y, z) {
    const q = this.unbend(x, y, z, UB), { D, n: [nx, ny, nz], c, y0, z0, s: k0 } = this.g, a = Math.abs(q[0]) / c[0], b = (q[1] - y0) / c[1], d = (q[2] - z0) / c[2]; if (a >= nx - 1 || b < 0 || b >= ny - 1 || d < 0 || d >= nz - 1) return 9
    const i = a | 0, j = b | 0, k = d | 0, u = a - i, v = b - j, w = d - k, o = i + nx * (j + ny * k), s = nx * ny, l = (o) => (D[o] * (1 - u) + D[o + 1] * u) * (1 - v) + (D[o + nx] * (1 - u) + D[o + nx + 1] * u) * v
    return this.L * k0 * (l(o) * (1 - w) + l(o + s) * w)
  }
}
const UB = [0, 0, 0]
