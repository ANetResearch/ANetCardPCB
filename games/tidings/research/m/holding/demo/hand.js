// Where the palm goes and how the hand closes. Rules, places and starting poses are those of the game.
import { T } from './v3.js'
import { Touch } from './touch.js'
const V = (...a) => new T.Vector3(...a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), RAD = Math.PI / 180
/** the shoulder, seen from the eye; pose() sets it by the pitch of the head */
const S = [0.17, -0.2, 0]
export const OPEN = [2, 10, 6, -9, 4, 12, 7, -2, 6, 14, 8, 6, 8, 14, 8, 15, -6, -12, -2, 4, 8, 2]
const PLACE = { belly: { down: -1, lean: 34, slant: 42, cup: [0.003, -0.021, -0.057] }, stem: { down: 1, lean: 38, slant: 24, cup: [0.002, -0.019, -0.08] } }
const START = { belly: [22, 40, 24, -7, 30, 42, 24, -2, 34, 40, 22, 5, 30, 36, 20, 13, 2, -6, -2, 6, 12, 3], fork: [28, 35, 21, -9, 44, 34, 20, -2, 38, 31, 19, 5, 27, 18, 11, 13, 19, -6, -22, 20, 20, 15], stem: [50, 62, 36, -4, 56, 66, 38, -1, 60, 66, 38, 3, 60, 62, 36, 8, 8, -12, -2, 14, 24, 3] }
const FORK = { at: [0.0067, -0.0809, 0.0347], y: [0.3179, -0.6006, -0.7337], z: [-0.2099, -0.7992, 0.5633], high: 0.058 }
const LOOKS = { hand1: { low: 0.004, fan: 20, lean: 24, to: 4, roll: 14, at: [0.01, 0.06], pitch: -39 }, slim: { fan: 22, lean: -3, to: 3, roll: 6, at: [-0.05, 0.05], pitch: -6 }, big: { lean: 2, to: 3, roll: 4, at: [0, 0.05], pitch: -12 } }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** the rule of the game: small and slim, slim, or deep */
export const rule = (F, L) => { F.F.row(0.4); const h = (F.F.top - F.F.bot) * L; return h >= 0.095 ? 'big' : L < 0.34 && h < 0.082 ? 'hand1' : 'slim' }
export const kindOf = (name, t) => (t >= 0.78 ? 'stem' : name === 'big' ? (t < 0.6 ? 'belly' : 'stem') : 'fork')
/** the fish before the eye, as the game shows it. The eye is at the origin. sh: shake { x, y, roll, twist } */
export function pose(F, name, sh = {}) {
  const s = LOOKS[name], L = F.L, D = RAD, z = clamp(0.335 + 0.3 * (L - 0.2), 0.33, 0.5), span = { hand1: 1.1, slim: 1.48, big: 1.4 }[name], wd = L * Math.cos(s.to * D), fov = clamp((2 * Math.atan(wd / (2 * span * z))) / D, 22, 56), h = 2 * z * Math.tan((fov * D) / 2), e = s.pitch * D
  const f = [0, Math.sin(e), -Math.cos(e)], r = [1, 0, 0], u = cross(r, f), a = s.lean * D, b = s.to * D + (sh.twist ?? 0), hd = unit(r.map((_, i) => -r[i] * Math.cos(a) * Math.cos(b) - u[i] * Math.sin(a) * Math.cos(b) - f[i] * Math.sin(b)))
  let up = u.map((v, i) => v - 0.12 * f[i]); up = unit(up.map((v, i) => v - hd[i] * dot(up, hd))); const zz = hd.map((v) => -v), xx = unit(cross(up, zz)), q = s.roll * D + (sh.roll ?? 0), c = Math.cos(q), n = Math.sin(q), x2 = xx.map((v, i) => v * c + up[i] * n), y2 = up.map((v, i) => v * c - xx[i] * n)
  const p = f.map((v, i) => v * z + r[i] * (s.at[0] * h + (sh.x ?? 0)) + u[i] * (s.at[1] * h + (sh.y ?? 0)))
  F.root.matrixWorld.elements = [...x2, 0, ...y2, 0, ...zz, 0, ...p, 1]; F.ready(); const k = clamp(-e, 0, 1.35); const w = [0.188 + k * 0.012, -0.19 + k * 0.034, 0.085 + k * 0.062]; for (let i = 0; i < 3; i++) S[i] = r[i] * w[0] + u[i] * w[1] - f[i] * w[2]; return { p, f, u, fov, z }
}
const at = V(), al = V(), xx = V(), dn = V(), no = V(), dz = V(), nz = V(), EYE = V(0, 0, 0)
export class Hand {
  constructor(rig, side) {
    this.rig = rig; this.m = side === 'R' ? 1 : -1; this.side = side; this.R0 = new Float64Array(9); this.P0 = new Float64Array(3); this.R = new Float64Array(9); this.P = new Float64Array(3)
    this.arm = { left: side === 'L', rig, ik: { hand: (o, g, h, k, R, P) => { R.set(this.R0); P.set(this.P0) } } }; this.touch = new Touch(this.arm, rig.meta); this.grip = { q: new Float64Array(22) }; this.start = OPEN; this.solve = true; this.sink = 0; this.keep = false; this.way = 0
  }
  frame() { const m = this.m, R = this.R0, y = [no.x * m, no.y, no.z], z = [dz.x * m, dz.y, dz.z], x = cross(y, z); for (let k = 0; k < 3; k++) (R[k] = x[k], R[3 + k] = y[k], R[6 + k] = z[k]); this.P0[0] = at.x * m; this.P0[1] = at.y; this.P0[2] = at.z }
  /** sink: how far the shoulder has given way (m), as in the game when both arms reach forward. slip: metres the fish has moved through the hand */
  place(F, name, t0, slip = 0) {
    const m = this.m, kind = kindOf(name, t0), t = clamp(t0 + slip / F.L, 0.05, 0.95)
    F.bodyPoint(t, 0, 0, at); dn.subVectors(EYE, at).setY(0).normalize(); F.point(Math.max(0.02, t - 0.05), 0, al); F.point(Math.min(F.tEnd, t + 0.05), 0, xx); al.sub(xx).normalize(); dn.addScaledVector(al, -dn.dot(al)).normalize()
    if (kind === 'fork') this.fork(F, t, LOOKS[name].low ?? 0, LOOKS[name].fan ?? 0)
    else {
      const P = PLACE[kind], CUP = P.cup; xx.set(0, P.down < 0 ? -1 : 1, 0).addScaledVector(al, (P.down < 0 ? 1 : -1) * al.y).normalize().addScaledVector(dn, Math.tan(P.lean * RAD)).normalize()
      let best = -9, w = 0; for (let i = 0; i < 16; i++) { F.skin(t, (i * Math.PI) / 8, at, no); const d = no.dot(xx); d > best && ((best = d), (w = i)) }
      F.skin(t, (w * Math.PI) / 8, at, no); dz.set(S[0] * m + 0.13 * m, S[1] - this.sink - 0.3, S[2] + 0.02 - this.sink * 0.56).sub(at); dz.addScaledVector(no, -dz.dot(no)).normalize(); dn.crossVectors(al, no).normalize()
      // two ways to lay a palm on a belly. The game asks on every frame which is nearer to the elbow; with `keep` it is asked once, for the arm as it will be
      if (this.keep) { const k = kind + t0 + name; if (this.key !== k || !this.way) { xx.set(S[0] * m + 0.13 * m, S[1] - 0.49, S[2] - 0.086).sub(at); this.way = dn.dot(xx) < 0 ? -1 : 1 } dn.multiplyScalar(this.way) } else dn.dot(dz) < 0 && dn.negate()
      const s = clamp(Math.atan2(dz.dot(al), dz.dot(dn)), -P.slant * RAD, P.slant * RAD); dz.copy(dn).multiplyScalar(Math.cos(s)).addScaledVector(al, Math.sin(s)).normalize(); xx.crossVectors(no, dz); at.addScaledVector(xx, -CUP[0] * m).addScaledVector(no, -CUP[1]).addScaledVector(dz, -CUP[2])
    }
    this.frame(); this.start = START[kind]; const h = this.touch, key = kind + t0 + name; h.set(F, kind, h.t1); if (this.key !== key) { this.key = key; h.set(null, ''); h.set(F, kind, t0) } this.kind = kind; this.elbow = [0.3 * m, -0.46, 0.02]
  }
  fork(F, t, low, fan) {
    const f = FORK, m = this.m, mix = (o, a) => o.copy(xx).multiplyScalar(a[0]).addScaledVector(dn, a[1]).addScaledVector(nz, a[2])
    F.point(t, 0, dn); F.point(t, Math.PI, at); dn.sub(at); const high = dn.length(); dn.normalize(); xx.copy(al).addScaledVector(dn, -al.dot(dn)).normalize(); nz.crossVectors(xx, dn); no.subVectors(EYE, at); nz.dot(no) < 0 && nz.negate(); F.point(t, Math.PI / 2, al); F.point(t, -Math.PI / 2, no); const thick = al.sub(no).length()
    al.crossVectors(dn, nz); xx.copy(al).multiplyScalar(m); at.addScaledVector(dn, high / 2); const cf = Math.cos(fan * RAD), sf = Math.sin(fan * RAD), a2 = xx.clone(); xx.multiplyScalar(cf).addScaledVector(dn, sf); dn.multiplyScalar(cf).addScaledVector(a2, -sf)
    at.addScaledVector(xx, f.at[0]).addScaledVector(dn, f.at[1] - high / 2 - low - Math.max(0, f.high - high) * 1.15).addScaledVector(nz, f.at[2] - thick / 2); const Y = mix(al, f.y).normalize().clone(); mix(dz, f.z).addScaledVector(Y, -dz.dot(Y)).normalize(); no.copy(Y)
  }
  /** one step. shut 0 open … 1 closed */
  step(e, shut = 1) {
    this.R.set(this.R0); this.P.set(this.P0); const q = this.grip.q; q.set(this.start); if (this.solve) this.touch.solve(e, this.grip, this.R, this.P); else this.touch.spot.fill(0)
    if (shut < 1) { const s = shut; for (let i = 0; i < 22; i++) q[i] = OPEN[i] + (q[i] - OPEN[i]) * s; const k = (1 - s) * 0.05, R = this.R; for (let i = 0; i < 3; i++) this.P[i] += R[3 + i] * k + R[6 + i] * k * 0.8; const w = s > 0.9 ? (s - 0.9) * 10 : 0; for (let i = 3; i < 92; i += 4) this.touch.spot[i] *= w }
    const r = this.rig, R = this.R, P = this.P, E = this.elbow; r.fk(q); const x = E[0] * this.m - P[0], y = E[1] - P[1], z = E[2] - P[2]; r.arm([R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z])
  }
}
