// The contact solver of the game (class Touch and class Slab, taken over by script), with two switches added for this page:
// `thin` (weights and stiffness for sheets) and `stop` (joints at their stop are taken out and the rest is solved again).
import { T } from './v3.js'
const V = () => new T.Vector3(), RAD = Math.PI / 180, clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const FING = ['index', 'middle', 'ring', 'little', 'thumb']
/** holds in which the palm has to lie flat too; in the others only the fingers search */
const PALM = { belly: 1, flank: 1, nape: 1, stem: 0.3, show: 1, page: 0, clasp: 0 }
/** stops of the joints in degrees: knuckle, middle joint, end joint, thumb */
const MCP = [-14, 92], PIP = [0, 104], DIP = [0, 74], TH0 = [-44, 40], TH1 = [-48, 34], TH2 = [-16, 62]
/** how far flesh gives way (metres); how much the end joint follows the middle joint */
const PRESS = 0.0011, TENDON = 0.62
/** every finger has its own pace: they do not arrive together */
const PACE = [25, 21, 18.5, 23, 16]
/** how firmly the starting pose is kept: the pose for a sheet is already solved and may only be trimmed */
const SOFT = [[2.5e-5, 1.6e-5], [6e-5, 9e-5, 4e-5]], STIFF = [[1.5e-3, 6e-4], [2e-3, 3e-3, 8e-4]]
/** pull of the five pads of a finger: a fish wants the whole finger, a sheet only the tip */
const ROUND = [0.55, 0.8, 1, 1, 0.5], THIN = [0.01, 0.05, 0.6, 1, 0.6]
const p0 = V(), p1 = V(), p2 = V(), p3 = V(), p4 = V(), nn = V(), ct = V(), MI = new T.Matrix4()

/** small linear system, solved in place; a is n x (n+1) */
function gauss(a, n, out) {
  for (let i = 0; i < n; i++) {
    let b = i
    for (let r = i + 1; r < n; r++) Math.abs(a[r * (n + 1) + i]) > Math.abs(a[b * (n + 1) + i]) && (b = r)
    if (b !== i) for (let c = i; c <= n; c++) { const t = a[i * (n + 1) + c]; a[i * (n + 1) + c] = a[b * (n + 1) + c]; a[b * (n + 1) + c] = t }
    const d = a[i * (n + 1) + i] || 1e-12
    for (let r = i + 1; r < n; r++) { const k = a[r * (n + 1) + i] / d; for (let c = i; c <= n; c++) a[r * (n + 1) + c] -= k * a[i * (n + 1) + c] }
  }
  for (let i = n - 1; i >= 0; i--) { let s = a[i * (n + 1) + n]; for (let c = i + 1; c < n; c++) s -= a[i * (n + 1) + c] * out[c]; out[i] = s / (a[i * (n + 1) + i] || 1e-12) }
  return out
}

export class Touch {
  thin = false
  stop = true
  plane = new Float32Array(23 * 4)
  spot = new Float32Array(23 * 4)
  constructor(arm, meta) {
    ;((this.arm = arm), (this.pads = FING.map((f) => meta.pad[f])), (this.palm = meta.palm), (this.body = null), (this.kind = ''))
    this.uv = Array.from({ length: 33 }, () => [0.3, 0, 0])
    this.q = new Float64Array(22)
    this.q0 = new Float64Array(22)
    this.now = new Float64Array(22)
    ;((this.lift = 0), (this.tx = 0), (this.tz = 0), (this.fresh = true), (this.cover = 0), (this.gap = 0), (this.force = 0.6))
    this.A = new Float64Array(12)
    this.B = new Float64Array(12)
    this.u = new Float64Array(3)
    this.RR = new Float64Array(9)
  }
  set(body, kind, t) {
    if (this.body === body && this.kind === kind && this.t1 === t) return
    ;((this.t1 = t), (this.body = body), (this.kind = kind), (this.fresh = true), (this.lift = this.tx = this.tz = 0))
    body || (this.spot.fill(0), (this.cover = 0))
  }
  probe(slot, x, y, z, steps = 1) {
    const s = this.uv[slot], b = this.body, L = b.L
    if (b.flat) return this.sheet(b, slot > 24 ? 0 : this.over ? 1 : -1, x, y, z)
    this.off = false
    for (let k = 0; ; k++) {
      const [t, a] = s
      b.point(t, a, ct)
      const e = 0.012
      b.point(Math.max(0.01, t - e), a, p1), b.point(Math.min(b.F.tEnd - 0.002, t + e), a, p2), b.point(t, a - 0.12, p3), b.point(t, a + 0.12, p4)
      p2.sub(p1).divideScalar(2 * e), p4.sub(p3).divideScalar(0.24)
      nn.crossVectors(p4, p2).normalize()
      b.F.row(t), b.fish.bodyPoint(t, (b.F.top + b.F.bot) / 2, 0, p0)
      p1.subVectors(ct, p0).dot(nn) < 0 && nn.negate()
      p0.set(x, y, z).sub(ct)
      if (k >= steps) break
      const uu = p2.dot(p2), vv = p4.dot(p4), w = p2.dot(p4), ru = p0.dot(p2), rv = p0.dot(p4), d = uu * vv - w * w || 1e-12
      ;((s[0] = clamp(t + clamp((ru * vv - rv * w) / d, -0.05, 0.05), 0.015, b.F.tEnd - 0.012)), (s[1] = a + clamp((rv * uu - ru * w) / d, -0.55, 0.55)))
    }
    return p0.dot(nn)
  }
  sheet(b, side, x, y, z) {
    const e = b.root.matrixWorld, k = side || 1
    p0.set(x, y, z).applyMatrix4(MI.copy(e).invert())
    const g = k * p0.z - b.d / 2 - k * (b.bow?.(p0.x) ?? 0)
    this.off = !side || Math.abs(p0.x) > b.L / 2 || Math.abs(p0.y) > b.h / 2
    nn.set(e.elements[8] * k, e.elements[9] * k, e.elements[10] * k).normalize()
    ct.set(x, y, z).addScaledVector(nn, -g)
    return g
  }
  seek(slot, x, y, z, t0) {
    const b = this.body, s = this.uv[slot]
    if (b.flat) return
    let best = 1e9
    for (let i = -3; i < 4; i++)
      for (let j = 0; j < 12; j++) {
        const t = clamp(t0 + (i * 0.035) / b.L, 0.02, b.F.tEnd - 0.012), a = (j * Math.PI) / 6
        b.point(t, a, ct)
        const d = (ct.x - x) ** 2 + (ct.y - y) ** 2 + (ct.z - z) ** 2
        d < best && ((best = d), (s[0] = t), (s[1] = a))
      }
  }
  world(R, P, eye, m, x, y, z, out) {
    return out.set((P[0] + R[0] * x + R[3] * y + R[6] * z) * m + eye.x, P[1] + R[1] * x + R[4] * y + R[7] * z + eye.y, P[2] + R[2] * x + R[5] * y + R[8] * z + eye.z)
  }
  local(R, m, out) {
    const x = nn.x * m, y = nn.y, z = nn.z
    ;((out[0] = R[0] * x + R[1] * y + R[2] * z), (out[1] = R[3] * x + R[4] * y + R[5] * z), (out[2] = R[6] * x + R[7] * y + R[8] * z))
    return out
  }
  tilt(R, P) {

    const { lift: d, tx, tz, RR: r } = this, c = [0.003, -0.02, -0.055], cx = Math.cos(tx), sx = Math.sin(tx), cz = Math.cos(tz), sz = Math.sin(tz)

    const m = [cz, sz, 0, -sz * cx, cz * cx, sx, sz * sx, -cz * sx, cx]
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) r[k * 3 + i] = R[i] * m[k * 3] + R[3 + i] * m[k * 3 + 1] + R[6 + i] * m[k * 3 + 2]
    for (let i = 0; i < 3; i++) P[i] += R[i] * c[0] + R[3 + i] * c[1] + R[6 + i] * c[2] - (r[i] * c[0] + r[3 + i] * c[1] + r[6 + i] * c[2]) + R[3 + i] * d
    for (let i = 0; i < 9; i++) R[i] = r[i]
  }
  lay(R, P, eye, m, first) {
    const A = this.A.fill(0), n = [0, 0, 0], w0 = PALM[this.kind] ?? 0, c = [0.003, -0.02, -0.055]
    let near = 0
    for (let i = 0; i < 8; i++) {
      const [x, y, z] = this.palm[i]
      this.world(R, P, eye, m, x, y, z, p0)
      const wx = p0.x, wy = p0.y, wz = p0.z
      first && this.seek(25 + i, wx, wy, wz, this.t0)
      const g = this.probe(25 + i, wx, wy, wz, first ? 4 : 1)
      this.mark(15 + i, g, eye, wx, wy, wz)
      near += g < 0.0025
      if (!w0) continue
      this.local(R, m, n)
      const r = g + PRESS * 1.3, w = r < 0 ? 5 : 1 / (1 + (r / 0.012) ** 2), X = x - c[0], Y = y - c[1], Z = z - c[2]

      const j = [n[1], -n[1] * Z + n[2] * Y, -n[0] * Y + n[1] * X]
      for (let a = 0; a < 3; a++) { for (let b = 0; b < 3; b++) A[a * 4 + b] += w * j[a] * j[b]; A[a * 4 + 3] -= w * j[a] * r }
    }
    this.palmNear = near / 8
    if (!w0) return

    ;((A[0] += 0.02), (A[3] -= 0.02 * this.lift), (A[5] += 1.6e-3), (A[7] -= 1.6e-3 * this.tx), (A[10] += 1.6e-3), (A[11] -= 1.6e-3 * this.tz))
    const u = gauss(A, 3, this.u), k = first ? 1 : 0.35
    ;((this.lift = clamp(this.lift + u[0] * k, this.kind === 'stem' ? -0.01 : -0.05, 0.05)), (this.tx = clamp(this.tx + u[1] * k, -0.5, 0.5)), (this.tz = clamp(this.tz + u[2] * k, -0.5, 0.5)))
  }
  mark(i, gap, eye, x, y, z) {
    const s = this.spot, p = this.plane, o = i * 4
    ;((p[o] = nn.x), (p[o + 1] = nn.y), (p[o + 2] = nn.z), (p[o + 3] = nn.x * (ct.x - eye.x) + nn.y * (ct.y - eye.y) + nn.z * (ct.z - eye.z)))
    ;((s[o] = x - eye.x), (s[o + 1] = y - eye.y), (s[o + 2] = z - eye.z), (s[o + 3] = this.off ? 0 : clamp(1 - (gap - 0.001) / 0.006, 0, 1)))
  }
  fingers(R, P, eye, m, first) {
    const { rig } = this.arm, { O, W, id } = rig, q = this.q, q0 = this.q0, n = [0, 0, 0], F = FING
    rig.fk(q)
    let near = 0, all = 0, slot = 0
    for (let f = 0; f < 5; f++) {
      const th = f === 4, N = th ? 3 : 2, A = this.A.fill(0), pads = this.pads[f], b = f * 4
      let deep = 9
      this.over = th
      for (let k = 0; k < pads.length; k++, slot++) {
        const [j, y, l] = pads[k], i = id[F[f] + (j + (th ? 0 : 1))]
        const hx = O[i * 3] + W[i * 9 + 3] * y - W[i * 9 + 6] * l, hy = O[i * 3 + 1] + W[i * 9 + 4] * y - W[i * 9 + 7] * l, hz = O[i * 3 + 2] + W[i * 9 + 5] * y - W[i * 9 + 8] * l
        this.world(R, P, eye, m, hx, hy, hz, p0)
        const wx = p0.x, wy = p0.y, wz = p0.z
        first && this.seek(slot, wx, wy, wz, this.t0)
        let g = this.probe(slot, wx, wy, wz, first ? 4 : 1), r = g + PRESS * (0.6 + 0.9 * this.force)
        ;((all += 1), (near += g < 0.0022 && !this.off))
        if (j < 2 || g < deep) ((deep = j < 2 ? 9 : g), this.mark(f * 3 + j, g, eye, wx, wy, wz))
        this.local(R, m, n)

        const own = th || j < 1 || hz < -0.092 ? 1 : -hy - 0.0295
        own < r && own < 0.02 && ((r = own), (n[0] = n[2] = 0), (n[1] = -1))
        const w = (r < 0 ? 7 : (this.thin ? THIN : ROUND)[k]) / (1 + (Math.max(r, 0) / 0.03) ** 2)

        const J = [0, 0, 0], arm = (jj, ax, s) => {
          const c = id[F[f] + (jj + (th ? 0 : 1))], X = hx - O[c * 3], Y = hy - O[c * 3 + 1], Z = hz - O[c * 3 + 2], a = c * 9 + ax * 3, u = W[a] * s, v = W[a + 1] * s, z = W[a + 2] * s
          return n[0] * (v * Z - z * Y) + n[1] * (z * X - u * Z) + n[2] * (u * Y - v * X)
        }
        if (th) ((J[0] = arm(0, 0, -1)), (J[1] = arm(0, 1, 1)), (J[2] = (j > 0 ? arm(1, 0, -1) : 0) + (j > 1 ? 0.8 * arm(2, 0, -1) : 0)))
        else ((J[0] = arm(0, 0, -1)), (J[1] = (j > 0 ? arm(1, 0, -1) : 0) + (j > 1 ? TENDON * arm(2, 0, -1) : 0)))
        for (let a = 0; a < N; a++) { for (let c = 0; c < N; c++) A[a * (N + 1) + c] += w * J[a] * J[c]; A[a * (N + 1) + N] -= w * J[a] * r }
      }
      const at = th ? [16, 17, 19] : [b, b + 1], hold = (this.thin ? STIFF : SOFT)[+th]
      for (let a = 0; a < N; a++) ((A[a * (N + 1) + a] += hold[a]), (A[a * (N + 1) + N] -= hold[a] * (q[at[a]] - q0[at[a]]) * RAD))
      const u = this.stop ? this.free(A, N, th ? [TH0, TH1, TH2] : [MCP, PIP], at, q) : gauss(A, N, this.u), s = (first ? 0.8 : 0.55) / RAD, go = (v, d, lim) => clamp(v + clamp(d * s, -16, 16), lim[0], lim[1])
      if (th) ((q[16] = go(q[16], u[0], TH0)), (q[17] = go(q[17], u[1], TH1)), (q[19] = go(q[19], u[2], TH2)), (q[20] = clamp(q[20] + clamp(u[2] * s, -16, 16) * 0.8, -12, 66)))
      else ((q[b] = go(q[b], u[0], MCP)), (q[b + 1] = go(q[b + 1], u[1], PIP)), (q[b + 2] = clamp(q0[b + 2] + (q[b + 1] - q0[b + 1]) * TENDON, DIP[0], DIP[1])))
    }
    this.cover = (near / all) * 0.75 + this.palmNear * 0.25
  }
  free(A, N, lim, at, q) {
    const B = this.B
    for (let k = 0; ; k++) {
      B.set(A)
      const u = gauss(B, N, this.u)
      let hit = -1
      for (let a = 0; a < N && k < N; a++) { const v = q[at[a]] + u[a] / RAD, d = v < lim[a][0] ? lim[a][0] : v > lim[a][1] ? lim[a][1] : null; if (d !== null && Math.abs(v - d) > 0.05) { hit = a; for (let c = 0; c < N; c++) A[a * (N + 1) + c] = +(c === a); A[a * (N + 1) + N] = (d - q[at[a]]) * RAD; break } }
      if (hit < 0) return u
    }
  }
  solve(e, grip, R, P) {
    const b = this.body
    if (!b?.ok) return
    const m = this.arm.left ? -1 : 1, eye = e.eye, first = this.fresh
    this.t0 = this.t1 ?? b.at(this.kind)
    if (first) (this.q0.set(grip.q), this.q.set(grip.q))
    this.tilt(R, P)
    const n = first ? 9 : 2
    for (let i = 0; i < n; i++) {
      if (first && i) (this.arm.ik.hand(this.arm.O, grip, grip, 0, R, P), this.tilt(R, P))
      this.lay(R, P, eye, m, first && i === 0)
      this.fingers(R, P, eye, m, first && i === 0)
    }
    if (first) (this.now.set(this.q), (this.fresh = false))
    else
      for (let i = 0; i < 22; i++) {
        const d = this.q[i] - this.now[i], f = i > 15 ? 4 : i >> 2
        this.now[i] += d * (1 - Math.exp(-(d < 0 ? 44 : PACE[f]) * e.dt))
      }
    grip.q.set(this.now)
  }
}
export class Slab {
  ok = true
  flat = true
  spots = {}
  constructor(root, wide, high, thick) {
    ;((this.root = root), (this.L = wide), (this.h = high), (this.d = thick))
    this.F = { tEnd: 1, top: 0, bot: 0, row() {} }
    this.fish = { bodyPoint: (t, y, z, out) => out.set((0.5 - t) * wide, y, z).applyMatrix4(root.matrixWorld) }
  }
  at() { return 0.5 }
  point(t, a, out) {
    const k = Math.atan2(Math.sin(a), Math.cos(a)), y = Math.abs(k) < Math.PI / 2 ? k / (Math.PI / 2) : Math.sign(k) * (2 - Math.abs(k) / (Math.PI / 2)), c = Math.cos(k) * 9
    return out.set((0.5 - t) * this.L, (y * this.h) / 2, (Math.max(-1, Math.min(1, c)) * this.d) / 2).applyMatrix4(this.root.matrixWorld)
  }
  skin(t, a, at, normal) { this.point(t, a, at), normal.set(0, 0, Math.cos(a) < 0 ? -1 : 1).transformDirection(this.root.matrixWorld) }
}

export { MCP, PIP, DIP, TH0, TH1, TH2, PACE, PRESS }
