// What is held, and where the palm goes. Angles of the starting poses, the four attempts at the letter, and the fish.
import { T } from './v3.js'
import { Touch, Slab } from './touch.js'
const V = (...a) => new T.Vector3(...a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), RAD = Math.PI / 180
export const LETTER = { wide: 0.168, high: 0.108, thick: 0.0036 }
export const OPEN = [2, 10, 6, -9, 4, 12, 7, -2, 6, 14, 8, 6, 8, 14, 8, 15, -6, -12, -2, 4, 8, 2]
const PAGE = [[0.0172, -0.0804, 0.0371], [0.0465, -0.7566, -0.6522], [0.4832, -0.5544, 0.6776]]
/** The four attempts of 27 December, with the numbers each of them had */
export const TRY = [
  { q: [46, 44, 24, -4, 52, 48, 26, -1, 56, 50, 28, 3, 58, 50, 28, 8, 2, 6, -2, 4, 8, 3], ring: true, cup: [0.012, -0.02, -0.078], no: [1, 0, -0.42], dz: [0.42, -1, -0.3], up: 0.012 },
  { q: [26, 20, 10, -5, 30, 22, 12, -1, 34, 24, 13, 4, 36, 26, 14, 10, 2, 6, -2, 4, 14, 8], cup: [0.004, -0.021, -0.088], no: [0.5, -0.22, -0.84], dz: [0.74, -0.66, 0], up: 0.012 },
  { q: [58, 5, 3, -5, 56, 5, 3, -1, 47, 6, 3, 4, 24, 9, 5, 10, 10, -21, -2, 6, 14, 17], page: PAGE, up: 0 },
  { q: [58, 5, 3, -5, 56, 5, 3, -1, 47, 6, 3, 4, 24, 9, 5, 10, 10, -21, -2, 14, 17, 6], page: PAGE, up: 0, thin: true, stop: true },
]
const PLACE = { show: { down: -1, lean: -52, slant: 30, cup: [-0.004, -0.02, -0.066] }, belly: { down: -1, lean: 34, slant: 42, cup: [0.003, -0.021, -0.057] }, stem: { down: 1, lean: 38, slant: 24, cup: [0.002, -0.019, -0.08] } }
const START = { show: [30, 40, 22, -8, 36, 44, 24, -2, 40, 44, 24, 5, 34, 40, 22, 13, 2, 8, -2, 8, 12, 3], belly: [22, 40, 24, -7, 30, 42, 24, -2, 34, 40, 22, 5, 30, 36, 20, 13, 2, -6, -2, 6, 12, 3], stem: [50, 62, 36, -4, 56, 66, 38, -1, 60, 66, 38, 3, 60, 62, 36, 8, 8, -12, -2, 14, 24, 3] }

/** The chub mackerel of the game: 24 stations of its outline, in body lengths */
const FISH = { top: [0.002, 0.0115, 0.0245, 0.042, 0.0545, 0.064, 0.079, 0.089, 0.096, 0.1005, 0.1025, 0.1025, 0.1, 0.0955, 0.0895, 0.082, 0.073, 0.0625, 0.051, 0.0395, 0.0285, 0.0182, 0.0152, 0.0168], bot: [0.002, 0.011, 0.0235, 0.0395, 0.0515, 0.0605, 0.075, 0.0855, 0.093, 0.0985, 0.1015, 0.1025, 0.1015, 0.0985, 0.093, 0.085, 0.075, 0.0635, 0.051, 0.039, 0.028, 0.0182, 0.0152, 0.0165], hw: [0.002, 0.0088, 0.0175, 0.029, 0.0382, 0.0455, 0.056, 0.063, 0.0675, 0.07, 0.0705, 0.069, 0.066, 0.061, 0.055, 0.048, 0.0405, 0.033, 0.026, 0.02, 0.0155, 0.0125, 0.0113, 0.004], t: [0, 0.01, 0.025, 0.05, 0.075, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.93, 0.96] }
export const FINS = [[[0.335, 0.1022], [0.3744, 0.1458], [0.4082, 0.1751], [0.4131, 0.1695], [0.4216, 0.17], [0.4316, 0.1381], [0.4509, 0.1085], [0.465, 0.0989]], [[0.63, 0.0768], [0.6777, 0.1039], [0.7015, 0.0821], [0.7391, 0.0601], [0.722, 0.0575]], [[0.655, -0.0739], [0.6896, -0.0938], [0.7059, -0.0993], [0.7208, -0.0771], [0.7499, -0.0572], [0.738, -0.054]], [[0.93, 0.0152], [1.0225, 0.0998], [1.0559, 0.1149], [1.0811, 0.1183], [0.9992, 0.0045], [1.0036, -0.0126], [1.0748, -0.1186], [1.0468, -0.112], [1.0153, -0.0947], [0.93, -0.0152]]]
const tab = (k, t) => { const X = FISH.t, Y = FISH[k]; let i = 0; while (i < X.length - 2 && X[i + 1] < t) i++; const h = X[i + 1] - X[i], u = clamp((t - X[i]) / h, 0, 1), m = (j) => (j < 1 || j > X.length - 2 ? 0 : (Y[j + 1] - Y[j - 1]) / (X[j + 1] - X[j - 1])), a = u * u, b = a * u; return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + u) * h * m(i) + (3 * a - 2 * b) * Y[i + 1] + (b - a) * h * m(i + 1) }
const a0 = V(), a1 = V(), a2 = V(), a3 = V()
export class Fish {
  ok = true
  constructor(root, L, fat = 1) {
    this.root = root; this.L = L; this.pivot = 0.42; const E = 2.1
    this.F = { tEnd: 0.96, row(t) { this.top = tab('top', t) * fat; this.bot = -tab('bot', t) * fat; this.hw = tab('hw', t) * fat }, skinX(t, y) { this.row(t); const m = (this.top + this.bot) / 2, r = Math.abs(y - m) / ((this.top - this.bot) / 2 || 1); return r >= 1 ? 0 : this.hw * (1 - r ** E) ** (1 / E) } }
    this.fish = { bodyPoint: (t, y, x, out) => out.set(x * L, y * L, (t - this.pivot) * L).applyMatrix4(root.matrixWorld) }
  }
  at(kind) { return { show: 0.3, belly: 0.4, stem: 0.9 }[kind] ?? 0.4 }
  point(t, a, out) { const F = this.F; F.row(t); const y = (F.top + F.bot) / 2 + ((F.top - F.bot) / 2) * Math.cos(a) * 0.999; return this.fish.bodyPoint(t, y, Math.sign(Math.sin(a)) * F.skinX(t, y), out) }
  skin(t, a, at, n) {
    this.point(t, a, at); this.point(Math.max(0.01, t - 0.012), a, a0); this.point(Math.min(0.96, t + 0.012), a, a1); this.point(t, a - 0.09, a2); this.point(t, a + 0.09, a3)
    n.crossVectors(a3.sub(a2), a1.sub(a0)).normalize(); this.F.row(t); this.fish.bodyPoint(t, (this.F.top + this.F.bot) / 2, 0, a0); if (a0.subVectors(at, a0).dot(n) < 0) n.negate(); return at
  }
}

/** One hand: place the palm, then let the solver close it. Everything in metres; m = -1 mirrors the right hand into a left one */
export class Hand {
  constructor(rig, side) {
    this.rig = rig; this.m = side === 'R' ? 1 : -1; this.side = side; this.R0 = new Float64Array(9); this.P0 = new Float64Array(3); this.R = new Float64Array(9); this.P = new Float64Array(3)
    const put = (R, P) => { R.set(this.R0); P.set(this.P0) }
    this.arm = { left: side === 'L', rig, ik: { hand: (o, g, h, k, R, P) => put(R, P) } }; this.touch = new Touch(this.arm, rig.meta); this.grip = { q: new Float64Array(22) }; this.start = OPEN; this.on = false
  }
  /** palm from three world vectors: point, back of the hand, towards the wrist */
  frame(at, no, dz) {
    const m = this.m, R = this.R0, y = [no.x * m, no.y, no.z], z = [dz.x * m, dz.y, dz.z], x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]]
    for (let k = 0; k < 3; k++) (R[k] = x[k], R[3 + k] = y[k], R[6 + k] = z[k]); this.P0[0] = at.x * m; this.P0[1] = at.y; this.P0[2] = at.z
  }
  cup(at, no, dz, c) { const m = this.m, x = V().crossVectors(no, dz); at.addScaledVector(x, -c[0] * m).addScaledVector(no, -c[1]).addScaledVector(dz, -c[2]); this.frame(at, no, dz) }
  letter(body, n, home) {
    const T0 = TRY[n], m = this.m, W = LETTER.wide / 2, H = LETTER.high / 2, no = V(), dz = V(), at = V(), up = m < 0 ? T0.up : -T0.up
    if (T0.page) { const [p, y, z] = T0.page, u = m < 0 ? 0.004 : -0.004; at.set(m * (W + p[0]), -H + p[1] + u, p[2]); no.set(m * y[0], y[1], y[2]).normalize(); dz.set(m * z[0], z[1], z[2]); dz.addScaledVector(no, -dz.dot(no)).normalize(); this.frame(at, no, dz) }
    else { no.set(m * T0.no[0], T0.no[1], T0.no[2]).normalize(); dz.set(m * T0.dz[0], T0.dz[1], T0.dz[2]); dz.addScaledVector(no, -dz.dot(no)).normalize(); at.set(m * (W - 0.004), up, 0); this.cup(at, no, dz, T0.cup) }
    const t = this.touch; t.thin = !!T0.thin; t.stop = !!T0.stop; body.flat = !T0.ring; this.start = T0.q; this.on = true; t.set(null, ''); t.set(body, 'page', m > 0 ? 0.1 : 0.9); this.elbow = V(m * 0.27, -0.39, 0.05)
  }
  fish(body, kind, t, eye) {
    const P = PLACE[kind], m = this.m, at = V(), al = V(), xx = V(), dn = V(), no = V(), dz = V()
    body.fish.bodyPoint(t, 0, 0, at); dn.subVectors(eye, at).setY(0).normalize(); body.point(Math.max(0.02, t - 0.05), 0, al); body.point(t + 0.05, 0, xx); al.sub(xx).normalize(); dn.addScaledVector(al, -dn.dot(al)).normalize()
    xx.set(0, P.down < 0 ? -1 : 1, 0).addScaledVector(al, (P.down < 0 ? 1 : -1) * al.y).normalize().addScaledVector(dn, Math.tan(P.lean * RAD)).normalize()
    let best = -9, w = 0; for (let i = 0; i < 16; i++) { body.skin(t, (i * Math.PI) / 8, at, no); const d = no.dot(xx); if (d > best) ((best = d), (w = i)) }
    body.skin(t, (w * Math.PI) / 8, at, no)
    dz.set(eye.x + 0.3 * m, eye.y - 0.5, eye.z + 0.02).sub(at); dz.addScaledVector(no, -dz.dot(no)).normalize(); dn.crossVectors(al, no).normalize(); if (dn.dot(dz) < 0) dn.negate()
    const s = clamp(Math.atan2(dz.dot(al), dz.dot(dn)), -P.slant * RAD, P.slant * RAD); dz.copy(dn).multiplyScalar(Math.cos(s)).addScaledVector(al, Math.sin(s)).normalize()
    this.cup(at, no, dz, P.cup); const h = this.touch; h.thin = false; h.stop = true; this.start = START[kind]; this.on = true; if (h.body !== body || h.kind !== kind || h.t1 !== t) (h.set(null, ''), h.set(body, kind, t)); this.elbow = V(eye.x + 0.24 * m, eye.y - 0.46, eye.z + 0.02)
  }
  /** one frame */
  step(e) {
    this.R.set(this.R0); this.P.set(this.P0); this.grip.q.set(this.start); this.touch.solve(e, this.grip, this.R, this.P); this.pose()
  }
  open() { this.touch.now.set(OPEN) }
  pose() {
    const r = this.rig, R = this.R, P = this.P, E = this.elbow; r.fk(this.grip.q); const x = E.x * this.m - P[0], y = E.y - P[1], z = E.z - P[2]
    r.arm([R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z])
  }
  /** a point of a joint in the world: y and l as in the pad table */
  at(name, y = 0, l = 0) {
    const { O, W, id } = this.rig, i = id[name], h = [0, 1, 2].map((k) => O[i * 3 + k] + W[i * 9 + 3 + k] * y - W[i * 9 + 6 + k] * l), R = this.R, P = this.P
    return [(P[0] + R[0] * h[0] + R[3] * h[1] + R[6] * h[2]) * this.m, P[1] + R[1] * h[0] + R[4] * h[1] + R[7] * h[2], P[2] + R[2] * h[0] + R[5] * h[1] + R[8] * h[2]]
  }
}
/** pads of the hand against a sheet at depth z0: gap on the side where the finger belongs (behind for fingers, in front for the thumb), or null beyond the edge */
export function paperGap(p, thumb, z0) { return Math.abs(p[0]) > LETTER.wide / 2 || Math.abs(p[1]) > LETTER.high / 2 ? null : (thumb ? 1 : -1) * (p[2] - z0) - LETTER.thick / 2 }
export { Slab }
