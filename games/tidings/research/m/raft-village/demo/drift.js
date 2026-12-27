// Movement of the raft village in Tidings: every raft and moored boat is a damped spring with its own period, pushed by the water at four points and pulled by its neighbours at the joints.
// Copied from the game; only soft and short were made adjustable for this page.
const { sin, cos, exp, hypot, min, max, abs, PI } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hash = (i, k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }
export const AXIS = { x: 0, z: 62, dx: -0.9659, dz: -0.2588, half: 16 }
export const across = (x, z) => (x - AXIS.x) * AXIS.dz - (z - AXIS.z) * AXIS.dx
export class Drift {
  wakes = []
  soft = 0.35 // share of the gap at a joint that both neighbours close: 0.35 in the game
  short = false // true: the first version, rafts on the 6.6 m wave of the hull
  wake = null
  swell = 0.03
  wind = 0.2
  constructor(F, boats, data) {
    this.a = data; const N = (this.n = F.length + boats.length), f = (k) => (this[k] = new Float32Array(N)); for (const k of ['x', 'z', 'c', 's', 'A', 'B', 'w', 'zt', 'h', 'p', 'q', 'vh', 'vp', 'vq', 'y', 'dx', 'dz', 'inn', 'own']) f(k); this.prev = new Int16Array(N).fill(-1); this.next = new Int16Array(N).fill(-1); this.blocks = F.length
    F.forEach((b, i) => { const m = b.W * b.D; this.set(i, b.cx, b.cz, b.yaw, b.W / 2, b.D / 2, (2 * PI) / clamp(2.2 + m / 330 + 0.9 * hash(i, 1), 2.4, 5.6), 0.22 + 0.1 * hash(i, 2), 1); if (b.prev !== undefined) this.prev[i] = b.prev; if (b.next !== undefined) this.next[i] = b.next })
    boats.forEach((b, k) => this.set(F.length + k, b.x, b.z, b.yaw, b.w / 2, b.L / 2, (2 * PI) / (1.5 + 0.7 * hash(k, 3) + b.L * 0.05), 0.13, 2.3))
  }
  set(i, x, z, yaw, A, B, w, zt, own) { this.x[i] = x; this.z[i] = z; this.c[i] = cos(yaw); this.s[i] = sin(yaw); this.A[i] = A * 0.8; this.B[i] = B * 0.8; this.w[i] = w; this.zt[i] = zt; this.own[i] = own; this.inn[i] = max(0, abs(across(x, z)) - AXIS.half); this.a[i * 8 + 4] = x; this.a[i * 8 + 5] = z }
  track(b, x, z, wide = false) { const f = sin(b.yaw), g = cos(b.yaw), ax = b.x - x, az = b.z - z, s = ax * f + az * g, l = abs(ax * g - az * f); if (s < -4 || s > 260 || l > 95) return 0; const u = l - max(0, s) * 0.36
    if (wide) return min(1, b.speed / 5) * 0.34 * exp(-(u * u) / 130) * cos(u * 0.16) * exp(-l / 62) * clamp((s + 4) / 12, 0, 1)
    const k = 0.95; return min(1, b.speed / 5) * 0.2 * exp(-(u * u) / 14) * cos(u * k) * exp(-s / 80) * clamp((s + 4) / 8, 0, 1) / Math.sqrt(1 + l / 9) }
  level(x, z, t, wide = true) { let y = this.swell * (0.75 + 0.45 * sin(t * 0.071 + x * 0.004)) * (sin(0.185 * (x * 0.966 + z * 0.259) + t * -1.02) + 0.5 * sin(0.27 * (x * 0.90 - z * 0.42) - t * 1.33 + 1.7)); if (this.wake && !wide) y += this.wakes.length ? 0.55 * this.wake(x, z, t) : 0; else for (const b of this.wakes) y += this.track(b, x, z, wide); return y }
  update(dt, t, eye) {
    dt = min(dt, 0.05); const { x, z, c, s, A, B, w, zt, h, p, q, vh, vp, vq, a, inn, own, prev, next, blocks, n } = this, calm = 0.006 + 0.010 * this.wind, big = this.wakes.length
    for (let i = 0; i < n; i++) {
      const X = x[i], Z = z[i], far = hypot(X - eye.x, Z - eye.z) + eye.y; let k = dt; if (far > 320) { if ((i + this.beat) & 1) continue; k = 2 * dt }
      const g = 0.40 + 0.60 * exp(-inn[i] / 60), C = c[i], S = s[i], a1 = A[i], b1 = B[i], e = i * 2.399, o = own[i], L1 = this.level(X + C * a1, Z - S * a1, t, o < 2 && !this.short), L2 = this.level(X - C * a1, Z + S * a1, t, o < 2 && !this.short), L3 = this.level(X + S * b1, Z + C * b1, t, o < 2 && !this.short), L4 = this.level(X - S * b1, Z - C * b1, t, o < 2 && !this.short)
      let H = ((L1 + L2 + L3 + L4) / 4) * g + calm * o * (sin(t * w[i] * 0.83 + e) + 0.6 * sin(t * w[i] * 0.51 + e * 1.7)), P = ((L1 - L2) / (2 * a1)) * g * 0.8 + (calm * o * 0.55 * sin(t * w[i] * 0.71 + e * 2.3)) / a1, Q = ((L3 - L4) / (2 * b1)) * g * 0.8 + (calm * o * 0.55 * sin(t * w[i] * 0.63 + e * 3.1)) / b1
      if (i < blocks) { const m = prev[i], r = next[i], E = a1 * 1.25; if (m >= 0) { const d = h[m] + p[m] * A[m] * 1.25 - (h[i] - p[i] * E); H += d * this.soft; P -= (d * this.soft) / E } if (r >= 0) { const d = h[r] - p[r] * A[r] * 1.25 - (h[i] + p[i] * E); H += d * this.soft; P += (d * this.soft) / E } }
      const W = w[i], W2 = W * W, D = 2 * zt[i] * W; vh[i] += (W2 * (H - h[i]) - D * vh[i]) * k; vp[i] += (W2 * 1.5 * (P - p[i]) - D * 1.2 * vp[i]) * k; vq[i] += (W2 * 1.5 * (Q - q[i]) - D * 1.2 * vq[i]) * k; h[i] = clamp(h[i] + vh[i] * k, -0.45, 0.45); p[i] = clamp(p[i] + vp[i] * k, -0.09, 0.09); q[i] = clamp(q[i] + vq[i] * k, -0.09, 0.09)
      const u = (0.05 + 0.05 * this.wind) * (o > 1 ? 1.5 : 1), j = i * 8; a[j] = o > 1 ? max(h[i], -0.09 + abs(p[i]) * A[i] + abs(q[i]) * B[i]) : h[i];  a[j + 1] = p[i] * C + q[i] * S; a[j + 2] = -p[i] * S + q[i] * C; a[j + 3] = (o > 1 ? 0.018 : 0.0035) * sin(t * 0.23 + e) + p[i] * 0.05
      a[j + 6] = u * sin(t * 0.31 + e * 1.3) * C + (big ? h[i] * 0.4 * S : 0); a[j + 7] = -u * sin(t * 0.31 + e * 1.3) * S + (big ? h[i] * 0.4 * C : 0)
    }
    this.beat ^= 1
  }
  beat = 0
}
