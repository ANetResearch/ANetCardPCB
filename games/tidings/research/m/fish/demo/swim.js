// The swimming of the fish, as the game computes it, cut down to a fish under water that is not on a line.
// The spine is 40 stations over 1.16 body lengths. For each station the rules below give an ANGLE; the place follows by adding the pieces up. Nothing is a recorded animation.
export const N = 40, DS = 1.16 / 39
const TAU = Math.PI * 2
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k
const step = (a, b, v) => { const r = lim((v - a) / (b - a), 0, 1); return r * r * (3 - 2 * r) }
const ease = (x, to, rate, dt) => to + (x - to) * Math.exp(-rate * dt)
const wobble = (x, seed = 0) => { const n = (e) => { const s = Math.sin(e * 127.1 + seed * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1 }, i = Math.floor(x), f = x - i, a = f * f * f * (f * (f * 6 - 15) + 10); return n(i) * (1 - a) + n(i + 1) * a }
/** A damped spring, solved exactly for the step, so it does not depend on the frame rate. */
class Spring {
  constructor(x, hz, damp) { this.x = x; this.hz = hz; this.damp = damp; this.v = 0 }
  step(to, dt) {
    const w = this.hz * TAU, z = this.damp, d = this.x - to
    if (z >= 1) { const e = Math.exp(-w * dt), a = this.v + w * d; this.x = to + (d + a * dt) * e; this.v = (this.v - a * w * dt) * e } else { const q = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(q * dt), s = Math.sin(q * dt), u = (this.v + z * w * d) / q; this.x = to + e * (d * c + u * s); this.v = e * ((u * q - z * w * d) * c - (d * q + z * w * u) * s) }
    return this.x
  }
}
const quat = (a, ang) => { const s = Math.sin(ang / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(ang / 2)] }
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l) }

export class Swim {
  /** fish: { swim, L (metres), pivot, tEnd, tRear, hinge, gape, fins, rows: [t, top, bottom, half width] … } */
  constructor(fish, seed = 78) {
    const { swim: s, L } = fish, r = (this.sq = Math.sqrt(Math.max(0.12, L)))
    Object.assign(this, { f: fish, seed, phase: seed * 1.7, time: seed * 3.1, breath: seed * 0.77, flut: 0, amp: new Spring(0.5, 1.2, 1), turn: new Spring(0, lim(7 / r, 3, 14), 0.85), tailTurn: new Spring(0, lim(3.4 / r, 1.6, 6), 0.42), tailLag: new Spring(0, lim(9 / r, 4, 18), 0.45), dorsal: new Spring(0.3, lim(4.5 / r, 2.2, 8), 0.5), pec: new Spring(0.3, lim(4 / r, 1.8, 7), 0.55), pecT: new Spring(0, lim(4 / r, 1.8, 7), 0.6), mouth: new Spring(0.05, lim(8 / r, 4, 14), 0.75), gill: new Spring(0.1, lim(7 / r, 3.5, 12), 0.8) })
    this.fMax = (s.beat ?? 9.2) * Math.max(0.1, L) ** -0.35                       // the smaller, the faster
    this.stiff = 1 - step(1.15, 1.7, s.flex); this.ribbon = 1 - step(1.9, 2.3, s.flex); this.wr = seed * 2.3
    this.sp = new Float32Array(N * 8); this.th = new Float64Array(N); this.bent = new Float64Array(N); this.fp = new Float32Array(48); this.fq = new Float32Array(48); this.jaw = [fish.hinge[1], fish.hinge[0] - fish.pivot, 0, 0]; this.flap = [0, 0, 0, fish.tRear]
    const row = (t) => { const R = fish.rows, k = lim((t / fish.tEnd) * (R.length - 1), 0, R.length - 1), i = Math.min(R.length - 2, k | 0); return [1, 2, 3].map((j) => mix(R[i][j], R[i + 1][j], k - i)) }
    const norm = (a) => { const q = a.reduce((x, y) => x + y, 0); return a.map((x) => x / q) }, at = Array.from({ length: N }, (_, i) => i * DS)
    this.mass = norm(at.map((t) => { if (t >= fish.tEnd) return 8e-5; const [a, b, w] = row(t); return w * (a - b) }))
    this.bend = norm(at.map((t) => step(fish.tRear * 0.75, fish.tRear + 0.08, t) * (0.35 + Math.exp(-(((t - 0.58) / 0.2) ** 2))) * (1 - 0.75 * step(0.97, 1.06, t))))   // where a turn bends the body
    this.ped = norm(at.map((t) => Math.exp(-(((t - 0.8) / 0.13) ** 2))))
    this.gate = at.map((t) => { const i = lim((t - 0.42) / 0.5, 0, 1); return [i * i * (3 - 2 * i), i < 1 ? (6 * i * (1 - i)) / 0.5 : 0] })
    this.restZ = this.mass.reduce((a, m, i) => a + m * at[i], 0) - fish.pivot
    this.old = Array.from({ length: 160 }, () => [-1e9, 0]); this.lastX = 0; this.side = 0; this.pace = 0; this.speed = 0
    for (let i = 0; i < fish.fins.length; i++) { const m = fish.fins[i].mode; this.fq[i * 4 + 3] = m === 2 ? 0 : m === 3 ? -2 : 1; this.fp[i * 4] = 1 }
  }
  /** speed in body lengths a second, turn -1 … 1 */
  update({ speed = 1, turn = 0, dorsal = 0.3, pectoral = 0.3, mouth = 0.05, gill = 0.2, drive = 0 }, dt) {
    const { swim: s, tRear } = this.f, x = Math.max(0, speed), o = (this.time += dt), r = this.sq, still = 1 - step(0.12, 0.7, x)
    this.speed = x; this.pace = ease(this.pace, x, 1.7, dt)
    const push = lim((x - this.pace) * 0.34, 0, 1), fast = step(2, 5, x) * (1 - 0.8 * drive) * (1 - push)
    const glide = this.ribbon * step(-0.05, 0.35, wobble((o * 0.5) / r, this.seed + 80)) * (1 - step(1.1, 2, x)) * (1 - still)
    const hz = (this.hz = this.fMax * Math.tanh((1.6 * x + 0.12) / this.fMax) * (1 + 0.05 * wobble(o * 0.7, this.seed)) * (1 - 0.25 * drive) * (1 - 0.35 * glide))
    const A = this.amp.step(mix(0.16, 1, step(0.05, 0.9, x)) * (1 + 0.6 * push + 0.5 * drive - 0.12 * fast) * (1 - 0.72 * glide) * (1 + 0.17 * wobble(this.phase * 0.32, this.seed + 9)), dt)
    const hold = (this.hold = lim(0.66 * this.stiff + 0.5 * fast - 0.3 * drive, 0, 0.88))         // how far the front half is kept straight
    this.phase += TAU * hz * dt
    const T = this.turn.step(lim(turn, -1.2, 1.2) + still * 0.05 * wobble(o * 0.31, this.seed + 3), dt), tt = this.tailTurn.step(T, dt)
    this.old.unshift([o, T]); this.old.length = 160
    const k = TAU / s.lam, [e0, e1, e2] = s.env, coil = s.coil ?? 0, loose = coil * (1 - step(0.25, 1.1, x)); let mean = 0, j = 0
    if (loose) this.wr += dt * 0.45 * (1 + 0.5 * wobble(o * 0.4, this.seed + 60))
    for (let i = 0; i < N; i++) {
      const t = i * DS, g = 1 - hold * (1 - this.gate[i][0]), q = e0 + e1 * t + e2 * t * t, a = q * g, da = (e1 + 2 * e2 * t) * g + q * hold * this.gate[i][1]
      const lag = t > 0.95 ? ((t - 0.95) / 0.17) ** 1.4 : 0, w = k * t - this.phase - lag * (0.55 + 0.25 * A)
      const slope = A * (da * Math.sin(w) + a * k * Math.cos(w))                                    // the wave: y = a(t) sin(kt - phase), its slope is the angle
      const when = o - 0.16 * r * DS * i; while (j < this.old.length - 2 && this.old[j + 1][0] > when) j++
      const [t1, v1] = this.old[j], [t0, v0] = this.old[j + 1], late = t1 > t0 && t0 > -1e8 ? mix(v0, v1, lim((when - t0) / (t1 - t0), 0, 1)) : v1       // a turn runs down the body: the tail does what the head did a moment ago
      this.bent[i] = s.flex * (late * 0.84 * this.bend[i] + tt * 0.24 * this.ped[i])
      this.th[i] = Math.atan(slope)
      if (loose) { const n = Math.max(t, tRear); this.th[i] += loose * (0.62 + 0.12 * wobble(o * 0.23, this.seed + 61)) * (0.3 + 0.7 * step(0.04, 0.5, n)) * Math.sin(6.1 * n - this.wr) }
    }
    let sum = 0; for (let i = 0; i < N; i++) { sum += this.bent[i]; this.th[i] += sum; mean += this.mass[i] * this.th[i] }
    this.place(mean)
    const xt = this.sp[272]; if (dt > 1e-5) this.side = ease(this.side, lim((xt - this.lastX) / dt, -6, 6), 30, dt); this.lastX = xt
    const lag = this.tailLag.step(this.side * 0.05, dt)
    this.head(mouth, gill, still, dt); this.fins(dorsal, pectoral, turn, lag, still, dt)
  }
  /** Angles to places: go along the spine, then put the centre of mass back where it was. */
  place(mean) {
    const S = this.sp; let x = 0, z = 0, px = 0, pz = 0, mx = 0, mz = 0
    for (let i = 0; i < N; i++) { const a = this.th[i] - mean, sx = Math.sin(a), cz = Math.cos(a); if (i) { x += ((sx + px) * DS) / 2; z += ((cz + pz) * DS) / 2 } px = sx; pz = cz; const o = i * 8; S[o] = x; S[o + 1] = 0; S[o + 2] = z; S[o + 4] = 0; S[o + 5] = Math.sin(a / 2); S[o + 6] = 0; S[o + 7] = Math.cos(a / 2); mx += this.mass[i] * x; mz += this.mass[i] * z }
    for (let i = 0; i < N; i++) { S[i * 8] -= mx; S[i * 8 + 2] -= mz - this.restZ }
    const h = this.th; for (let i = 0; i < N; i++) { const a = Math.max(0, i - 2), b = Math.min(N - 1, i + 2), c = Math.max(0, i - 1), d = Math.min(N - 1, i + 1); S[i * 8 + 3] = (((h[b] - h[a]) / (b - a) + (h[d] - h[c]) / (d - c)) * 0.5) / DS }   // the curvature, per body length: squeezes the inner flank
  }
  head(mouth, gill, still, dt) {
    const b = this.f.swim.breathe ?? 0.6; this.breath += (TAU * (0.55 + 0.5 * gill) * 1.25 * dt) / this.sq
    const u = b * (0.4 + 0.6 * still), m = this.mouth.step(mouth + 0.07 * u * (0.5 - 0.5 * Math.cos(this.breath)) + 0.05 * (1 - Math.min(1, b)), dt), g = this.gill.step(gill * 0.72 + 0.2 * u * (0.5 - 0.5 * Math.cos(this.breath - 1.1)) + 0.3 * step(0.45, 1, m), dt), w = lim(this.turn.x, -1, 1) * 0.12, G = (this.f.gape * Math.PI) / 180
    this.jaw[2] = Math.max(-0.01, m) * G; this.jaw[3] = Math.max(0, m) * G * 0.32; this.flap[0] = lim(g + w, 0, 1.2); this.flap[1] = lim(g - w, 0, 1.2)
  }
  fins(dorsal, pectoral, turn, lag, still, dt) {
    const s = this.speed, c = this.f.swim, F = this.f.fins, f = this.dorsal.step(dorsal, dt), p = this.pec.step(pectoral, dt), m = this.pecT.step(lim(turn, -1, 1), dt), sway = -this.side * 0.05
    this.flut += TAU * dt * lim((1.2 + 0.9 * s) / this.sq, 0.8, 13); const g = 0.02 + 0.03 * Math.min(1, s * 0.3), paddle = (c.paddle ?? 0) * still
    for (let i = 0; i < F.length; i++) {
      const a = F[i], l = i * 4
      if (a.mode === 2) { this.fp[l + 1] = lag; continue }
      if (a.mode === 3) { if (a.t >= 0.45) { this.fp[l + 1] = lim(-lag * 2.2, -0.7, 0.7); this.fp[l + 2] = 0.03 + 0.05 * Math.min(1, s * 0.4); this.fp[l + 3] = this.flut * 1.7 } continue }
      if (a.mode === 0) { const first = a.kind === 'dorsal1' || a.kind === 'dorsal'; this.fp[l] = first ? (a.len > 0.27 ? step(0.28, 0.9, f) : f) : a.kind === 'dorsal2' ? 0.7 + 0.3 * f : 0.88 + 0.12 * f; this.fp[l + 1] = lim(sway * (1 + 4 * a.len), -0.8, 0.8); this.fp[l + 2] = g * (0.5 + 3 * a.len); this.fp[l + 3] = this.flut * 1.3 + a.t * 9; continue }
      const d = a.left ? -1 : 1, b = a.kind === 'pectoral' ? 1 : 0.6, x = Math.max(0, m * d), S = this.flut * 0.9 + (a.left ? 2.4 : 0) + a.t * 5, C = lim(p * b + 0.45 * x * b, 0, 1.1) + paddle * b * (0.3 + 0.24 * Math.sin(S))
      let w = a.spread.cruise + (a.spread.brake - a.spread.cruise) * C, T = (paddle * 0.5 * Math.sin(S + 1.3) + 0.25 * x) * (a.hug ? step(0.12, 0.8, C) : 1)
      let q = mul(quat(a.axis, (w * Math.PI) / 180), quat(unit(a.tip.map((v, k) => v - a.root[k])), T * d)); if (a.fold) q = mul(q, quat([1, 0, 0], a.fold * (1 - step(0.12, 0.8, C))))
      this.fq.set(q, l); this.fp[l] = a.kind === 'pelvic' ? step(0.12, 0.8, C) : 1; this.fp[l + 1] = lim(-this.pec.v * 0.03 + sway * d * 0.5, -0.7, 0.7); this.fp[l + 2] = g * (0.4 + 2 * a.len); this.fp[l + 3] = S
    }
  }
}
