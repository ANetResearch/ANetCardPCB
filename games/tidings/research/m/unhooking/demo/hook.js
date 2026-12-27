// A hook in soft tissue, small enough for a page. Units: N, mm, s. The tissue is a stack of slices across the hole. Each slice holds the wire
// sideways with a spring until it tears, rubs along it and catches on the barb. The hook is stiff; a hand pulls at one point of it.
// Rubbing comes from a smooth porcupine quill (0.11 N over 10 mm), the tearing of the lip from skin of striped bass (energy x thickness). All else is our choice.
export const PLACES = { lip: { k: 9, tear: 23, barb: 2.4, thick: 3 }, corner: { k: 6, tear: 12, barb: 2.4, thick: 4 }, tongue: { k: 3, tear: 5, barb: 1.6, thick: 5 } }
export const SEAT = { J: 3.4, circle: 3.4, treble: 3.4 }, RIM = 6, BONE = 9, R0 = 0.45
export const SLACK = 5
const TAU = 0.0028, MU = 0.15, N = 13, HOLD = { bend: 4, pliers: 4, line: 4 }, D = 180 / Math.PI
/** the wire from eye to point. A treble with two points in the lip: seen from the side both points lie behind each other, at half the width */
export function wire(kind) {
  const p = [], R = 4.5, full = kind === 'circle' ? 171 : 180, L = 6, n = 24
  for (let y = 15; y > 0; y -= 0.5) p.push([0, y])
  for (let a = 0; a <= full; a += 4.5) p.push([R - R * Math.cos(a / D), -R * Math.sin(a / D)])
  let [x, y] = p[p.length - 1], ang = Math.PI / 2
  for (let i = 0; i < n; i++) { if (kind === 'circle') ang += 80 / D / n; x += (L / n) * Math.cos(ang); y += (L / n) * Math.sin(ang); p.push([x, y]) }
  const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
  if (kind === 'treble') for (const q of p) q[0] *= 0.5
  return { p, s, L: s[s.length - 1] }
}
export const at = (w, s) => { const S = w.s, n = S.length - 1; if (s <= 0) return w.p[0]; if (s >= w.L) return w.p[n]; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; S[m] <= s ? (a = m) : (b = m) } const k = (s - S[a]) / (S[b] - S[a]), p = w.p[a], q = w.p[b]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export class Hook {
  constructor({ kind = 'J', barb = true, place = 'corner', seat = SEAT[kind], hold = 'bend' } = {}) {
    Object.assign(this, { kind, barb, place: PLACES[place], seat, hold, n: kind === 'treble' ? 2 : 1 }); const w = (this.w = wire(kind)), H = this.place.thick, s0 = w.L - seat, a = at(w, s0 - 0.3), b = at(w, s0 + 0.3), c = at(w, s0), th = Math.PI / 2 - Math.atan2(b[1] - a[1], b[0] - a[0])
    this.th = this.thT = th; this.x = -(Math.cos(th) * c[0] - Math.sin(th) * c[1]); this.y = -(Math.sin(th) * c[0] + Math.cos(th) * c[1]); this.U = [0, 0]
    this.bend = w.p.reduce((m, q) => (q[1] < m[1] ? q : m)); this.grip = hold === 'line' ? w.p[0] : this.bend
    this.sl = []; for (let j = 0; j < N; j++) { const y = ((j + 0.5) / N - 0.5) * H, s = this.cross(y, s0 + y); this.sl.push({ y, s, x: s === null ? 0 : this.world(at(w, s))[0], cut: 0, hc: 0, u: 0, in: s !== null }) }
    this.sb = w.L - 2.9; this.bh = barb ? 0.5 : 0; this.tear = 0; this.F = [0, 0]; this.now = 0; this.peak = 0; this.out = this.ripped = false; this.clicks = 0; this.th0 = th
    const g = this.world(this.grip); this.hand = hold === 'line' ? [g[0], g[1] + SLACK] : g
    for (let i = 0; i < 60; i++) this.step(1 / 120, this.hand); this.tear = this.peak = this.now = 0; this.th0 = this.th; for (const q of this.sl) q.cut = q.hc = 0 // it comes to rest first
    const e = this.world(this.grip); this.hand = hold === 'line' ? [e[0], e[1] + SLACK] : e
  }
  world([x, y]) { const c = Math.cos(this.th), s = Math.sin(this.th); return [c * x - s * y + this.x, s * x + c * y + this.y] }
  /** where on the wire, close to where it was, the slice at height y sits; null: the point has gone by */
  cross(y, near) {
    const w = this.w, c = Math.cos(this.th), sn = Math.sin(this.th), p = w.p, S = w.s, n = S.length; let a = 0, b = n - 1
    while (b - a > 1) { const m = (a + b) >> 1; S[m] <= near ? (a = m) : (b = m) }
    for (let d = 0; d < 8; d++) for (let e = d ? -1 : 1; e < 2; e += 2) { const i = a + d * e; if (i < 0 || i + 1 >= n) continue; const u = sn * p[i][0] + c * p[i][1] + this.y - y, v = sn * p[i + 1][0] + c * p[i + 1][1] + this.y - y; if ((u <= 0 && v > 0) || (u >= 0 && v < 0)) { const s = S[i] + ((S[i + 1] - S[i]) * u) / (u - v); if (Math.abs(s - near) < 2.4) return s } }
    return null
  }
  forces() {
    const P = this.place, w = this.w, k = P.k / N, h = P.thick / N, T = P.tear / N; let fx = 0, fy = 0, mz = 0, live = 0
    const add = (X, a, b) => { fx += a; fy += b; mz += (X[0] - this.x) * b - (X[1] - this.y) * a }
    for (const q of this.sl) {
      if (!q.in) continue
      const y = q.y + this.U[1], s = this.cross(y, q.s)
      if (s === null) {
        if (q.s > w.L - 1.2) { q.in = false; q.u = 0; continue } // the point has gone by
        live++; let d = 1e9, X = null, z = q.s // the tissue hangs in the bend, bears on it as a whole and tears towards the rim
        for (let a = Math.max(0, q.s - 2.4); a <= Math.min(w.L, q.s + 2.4); a += 0.3) { const p = this.world(at(w, a)), e = Math.abs(p[1] - y); if (e < d) (d = e), (X = p), (z = a) }
        const dir = Math.sign(X[1] - y); let n = k * Math.max(0, d - q.hc)
        if (n > T) { const more = (n - T) / k; q.hc += more; this.tear += more * h; n = T; if (q.hc > RIM) (q.in = false), (this.ripped = true) }
        q.u = X[0] - q.x - this.U[0] - q.cut; add(X, clamp(-k * q.u, -T, T) * 0.5, -dir * n); q.s += clamp(z - q.s, -0.5, 0.5); continue
      }
      live++; const X = this.world(at(w, s)), a = this.world(at(w, s - 0.2)), b = this.world(at(w, s + 0.2)), tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / tl, ty = (b[1] - a[1]) / tl, r = clamp((w.L - s) / 2.6, 0.12, 1) * R0, u = X[0] - (q.x + this.U[0]) - q.cut
      let n = -k * u; q.u = u
      if (Math.abs(n) > T && q.cut < BONE) { const more = (Math.abs(n) - T) / k; q.cut += Math.sign(u) * more; this.tear += more * h; n = Math.sign(n) * T; q.u = u - Math.sign(u) * more; if (q.cut < -RIM) (q.in = false), (this.ripped = true) }
      const nn = n * Math.abs(ty), ds = s - q.s; let bf = 0
      if (this.bh && s > this.sb - 0.5 && s < this.sb + 0.35 && !q.past) { const g = Math.max(0, 1 - Math.max(0, -nn * ty) / k / this.bh); bf = ((P.barb / 3.2) * g * clamp((s - this.sb + 0.5) / 0.5, 0, 1)) * (ds < 0 ? 0.3 : 1); if (s > this.sb + 0.25) { q.past = true; this.tear += 0.5 * g * h; if (g > 0.3) this.clicks++ } }
      const ax = (((TAU * 2 * Math.PI * r * h) / Math.max(0.3, Math.abs(ty)) + MU * Math.abs(nn)) * Math.tanh(ds / 0.004)) + bf // rubbing and barb act along the wire
      add(X, n * ty * ty + tx * ax, -n * tx * ty + ty * ax); q.s = s
    }
    return [fx * this.n, fy * this.n, mz * this.n, live]
  }
  /** the hand moves to t = [x, y]; one step of a 120th of a second in 12 small ones */
  step(dt, t, rigid) {
    const sub = 12, h = dt / sub
    for (let i = 0; i < sub; i++) {
      if (rigid) (this.x = rigid.x), (this.y = rigid.y), (this.th = rigid.th)
      const f = this.forces(), K = [2.5, 1.6]; for (let a = 0; a < 2; a++) this.U[a] += (-f[a] / this.n / K[a] - this.U[a]) * Math.min(1, 40 * h)
      if (!f[3]) { this.out = true; this.F = [0, 0]; break }
      if (rigid) { this.F = [f[0], f[1]]; continue }
      const g = this.world(this.grip), st = HOLD[this.hold]; let px = (t[0] - g[0]) * st, py = (t[1] - g[1]) * st
      if (this.hold === 'line') { const l = Math.hypot(t[0] - g[0], t[1] - g[1]), k = Math.max(0, l - SLACK) / (l || 1); px *= k; py *= k }
      const rx = g[0] - this.x, ry = g[1] - this.y, c = 0.035, m = rx * py - ry * px + f[2] + (this.hold === 'pliers' ? 600 * (this.thT - this.th) : 0), vx = (px + f[0]) / c, vy = (py + f[1]) / c, v = Math.hypot(vx, vy), z = v > 60 ? 60 / v : 1
      this.x += vx * z * h; this.y += vy * z * h; const o = this.world(this.grip); this.th += clamp(m / 2.2, -9, 9) * h; const q = this.world(this.grip), kk = this.hold === 'pliers' ? 1 : 0.5; this.x += (o[0] - q[0]) * kk; this.y += (o[1] - q[1]) * kk; this.F = [px, py]
    }
    const F = Math.hypot(...this.F); this.now += (F - this.now) * Math.min(1, dt / 0.05); this.peak = Math.max(this.peak, this.now)
  }
  get turned() { return (this.th - this.th0) * D } /** mean length of the tear, mm, and the part of it that is not the barb's */ get slot() { return this.tear / this.place.thick } get wide() { return this.sl.reduce((a, q) => a + Math.abs(q.cut) + q.hc, 0) / N }
}
/** the ideal way: the wire back through its own hole, u mm along it. Gives the pose of the hook */
export function wayOut(k, u) {
  const w = k.w, s = w.L - k.seat + u, g = (z) => { if (z <= w.L) return at(w, z); const a = at(w, w.L - 0.4), b = at(w, w.L), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [b[0] + ((b[0] - a[0]) / l) * (z - w.L), b[1] + ((b[1] - a[1]) / l) * (z - w.L)] }
  const a = g(s - 0.3), b = g(s + 0.3), c = g(s), th = Math.PI / 2 - Math.atan2(b[1] - a[1], b[0] - a[0]); return { x: -(Math.cos(th) * c[0] - Math.sin(th) * c[1]), y: -(Math.sin(th) * c[0] + Math.cos(th) * c[1]), th }
}
