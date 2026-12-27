// The camera solver of the page: a port of match_camera.py and pinhole.py of gary-hometown-3d (MIT, Copyright (c) 2026 Gary) to JavaScript, checked against the original on the same points. The licence stands beside this file.
// q = eye x y z, yaw, pitch, roll, horizontal field of view, then x, y, turn of the envelope. Metres and radians; +x right, +y away, +z up, the table is z = 0.
export const W = 2048, H = 1152, SOFT = .012
const D = Math.PI / 180, { sin, cos, tan, hypot, sqrt, abs } = Math
export function axes(yaw, pitch, roll) {
  const f = [sin(yaw) * cos(pitch), cos(yaw) * cos(pitch), sin(pitch)], n = hypot(f[1], f[0]), r = [f[1] / n, -f[0] / n, 0], u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]], c = cos(roll), s = sin(roll)
  return { f, r: r.map((a, i) => a * c + u[i] * s), u: u.map((a, i) => a * c - r[i] * s) }
}
export const camera = (q) => ({ p: q.slice(0, 3), k: W / 2 / tan(q[6] / 2), ...axes(q[3], q[4], q[5]) })
export function project(c, v, near = .02) { const d = [v[0] - c.p[0], v[1] - c.p[1], v[2] - c.p[2]], t = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], z = Math.max(t(c.f), near); return [W / 2 + c.k * t(c.r) / z, H / 2 - c.k * t(c.u) / z, t(c.f)] }
/** Where the solved camera would draw the horizon in the middle column. */
export const horizon = (q) => H / 2 + W / 2 / tan(q[6] / 2) * tan(q[4]) / cos(q[5])
export const START = [.02, -.3, .42, 0, Math.atan2(-.42, .42), 0, 60 * D, -.05, .22, -15 * D]
const TRUST = { p: .4, fov: 15 * D, roll: 3 * D, at: .2, turn: 30 * D }
/** points: { on: 'sheet' | 'envelope' | 'sea', at: [x, y, z], px: [u | null, v | null], w } */
export function place(q, p) { if (p.on !== 'envelope') return p.at; const [x, y, a] = q.slice(7), [f, l, z] = p.at; return [x + cos(a) * f - sin(a) * l, y + sin(a) * f + cos(a) * l, z] }
export const misses = (q, P) => { const c = camera(q); return P.map((p) => { const s = project(c, place(q, p)); return [p.px[0] == null ? 0 : s[0] - p.px[0], p.px[1] == null ? 0 : s[1] - p.px[1], s] }) }
function residual(q, P) {
  const r = []; misses(q, P).forEach((m, i) => r.push(m[0] / (W * SOFT) * (P[i].w ?? 1), m[1] / (W * SOFT) * (P[i].w ?? 1)))
  for (let i = 0; i < 3; i++) r.push((q[i] - START[i]) / TRUST.p * .3); r.push((q[6] - START[6]) / TRUST.fov * .3, q[5] / TRUST.roll * .3)
  r.push((q[7] - START[7]) / TRUST.at * .3, (q[8] - START[8]) / TRUST.at * .3, (q[9] - START[9]) / TRUST.turn * .3); return r
}
const cost = (r) => r.reduce((s, x) => s + sqrt(1 + x * x) - 1, 0)   // soft L1
function linear(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let m = i; for (let j = i + 1; j < n; j++) if (abs(A[j][i]) > abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]; for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; for (let k = i; k < n; k++) A[j][k] -= f * A[i][k]; b[j] -= f * b[i] } } for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) b[i] -= A[i][k] * b[k]; b[i] /= A[i][i] } return b }
/** Levenberg-Marquardt with soft L1 weights. */
export function descend(P, q, steps = 120) {
  q = [...q]; let r = residual(q, P), c = cost(r), mu = 1e-3; const n = q.length
  for (let s = 0; s < steps; s++) {
    const J = q.map((_, k) => { const h = 1e-6, a = [...q]; a[k] += h; return residual(a, P).map((x, i) => (x - r[i]) / h) }), w = r.map((x) => 1 / sqrt(1 + x * x)), A = J.map((a) => J.map((b) => a.reduce((t, x, i) => t + x * b[i] * w[i], 0))), g = J.map((a) => -a.reduce((t, x, i) => t + x * r[i] * w[i], 0)); let ok = false
    for (let t = 0; t < 12 && !ok; t++) { const M = A.map((a, i) => a.map((x, j) => (i === j ? x * (1 + mu) + 1e-12 : x))), d = linear(M, [...g]), a = q.map((x, i) => x + d[i]); if (a[6] > .05 && a[6] < 2.8 && abs(a[4]) < 1.5) { const ra = residual(a, P), ca = cost(ra); if (ca < c) { ok = true; const gain = c - ca; q = a; r = ra; c = ca; mu = Math.max(mu / 5, 1e-9); if (gain < 1e-11) return { q, c } } } ok || (mu *= 4) }
    if (!ok) break
  }
  return { q, c }
}
/** Always from the same first guess, as in the original: the answer depends on the points and not on the way they were dragged. */
export const solve = (P) => descend(P, START).q
/** Leaves out one point at a time; far = the longest way the eye moves from the answer q that all points give, in metres. */
export function wobble(P, q = solve(P)) { const eyes = P.map((_, i) => solve(P.filter((_, k) => k !== i)).slice(0, 3)); return { eyes, far: Math.max(...eyes.map((e) => hypot(...e.map((x, k) => x - q[k])))) } }
export const POINTS = [
  { id: 'sheet-tl', on: 'sheet', at: [-.105, .1485, 0], px: [617, 568] }, { id: 'sheet-tr', on: 'sheet', at: [.105, .1485, 0], px: [1333, 510] }, { id: 'sheet-l', on: 'sheet', at: [-.105, 0, 0], px: [634, null], w: .5, show: 768 },
  { id: 'env-r', on: 'envelope', at: [.057, -.081, .004], px: [988, 480] }, { id: 'env-t', on: 'envelope', at: [.057, .081, .004], px: [865, 360] }, { id: 'env-l', on: 'envelope', at: [-.057, .081, .004], px: [530, 437] }, { id: 'env-b', on: 'envelope', at: [-.057, -.081, .004], px: [610, 562] },
]
export const SEA = [{ id: 'sea-l', on: 'sea', at: [0, 2000, 0], px: [null, 140] }, { id: 'sea-r', on: 'sea', at: [700, 2000, 0], px: [null, 140] }]
