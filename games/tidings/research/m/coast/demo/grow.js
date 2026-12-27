// Tidings: the trees of the game. The code of the game with recorders added; REC only records.
let REC = null; const { floor, imul } = Math
const clamp = (v, a = 0, b = 1) => max(a, min(b, v))
const step = (a, b, v) => ((v = clamp((v - a) / (b - a))), v * v * (3 - 2 * v))
const mix = (a, b, k) => a + (b - a) * k
const hash = (x, y, s = 0) => {
  let h = imul(x | 0, 374761393) ^ imul(y | 0, 668265263) ^ imul(s | 0, 1442695041)
  h = imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const noise = (x, y, s = 0) => {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10)
  const d = (a, b) => { const t = hash(i + a, j + b, s) * 6.2831853; return cos(t) * (f - a) + sin(t) * (g - b) }
  return mix(mix(d(0, 0), d(1, 0), u), mix(d(0, 1), d(1, 1), u), v) * 1.5
}


const { PI, abs, cos, hypot, max, min, sin, sqrt } = Math, G = PI * (3 - sqrt(5))
const norm = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const KINDS = ['scrub', 'stand', 'broad', 'open', 'pine', 'palm']
function grow(kind, seed = 1, fine = 1, card = false) {
  let n = 0; const R = () => hash(n++, seed, 611), P = [], N = [], C = [], U = []
  let from = null, along = 0; const tri = (a, b, c, m, q) => { const f = from ?? [a, b, c]; for (const p of f) REC.O.push(...p); REC.K.push(along); for (const p of [a, b, c]) P.push(...p); for (let i = 0; i < 3; i++) { N.push(...m); C.push(...q); U.push(-1, -1) } }
  
  const leaf = (at, d, up, L, w, q) => { from = [at, at, at]; const s = norm(cross(d, up)), m = norm(cross(s, d)), a = add(add(at, d, L * 0.45), s, w / 2), b = add(add(at, d, L * 0.45), s, -w / 2), t = add(add(at, d, L), m, -L * 0.18); tri(at, a, b, m, q); tri(a, t, b, m, q); from = null; REC.at.push(...at) }
  const spray = (at, d, up, l, w, q) => { from = [at, at, at]; const s = norm(cross(d, up)), m = norm(cross(s, d)), o = add(at, d, -l * 0.35), a = add(o, s, -w / 2), b = add(o, s, w / 2), t = add(add(o, d, l), m, -l * 0.12), e = add(t, s, w / 2), f = add(t, s, -w / 2); tri(a, b, f, m, q); tri(f, b, e, m, q); from = null; REC.at.push(...at); U.splice(-12, 12, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1) }
  const limb = (pts, r0, r1, m = 5, hue = [-1, 0, 0]) => { let s = [0.3, 0.2, 0.93], last = null; along = 1; REC.path.push(pts.map((p) => [...p])); pts.forEach((p, i) => { const u = norm(add(pts[min(i + 1, pts.length - 1)], pts[max(0, i - 1)], -1)), a = norm(cross(s, u)), c = cross(u, a); s = c; const r = mix(r0, r1, i / (pts.length - 1)), ring = Array.from({ length: m }, (_, k) => { const t = (k / m) * 2 * PI, o = add(add([0, 0, 0], a, cos(t)), c, sin(t)); return [add(p, o, r), o] }); if (last) for (let k = 0; k < m; k++) { const j = (k + 1) % m, w = norm(add(ring[k][1], ring[j][1])); from = [pts[i - 1], pts[i - 1], pts[i - 1]]; tri(last[k][0], ring[k][0], last[j][0], w, hue); from = [pts[i - 1], pts[i - 1], pts[i - 1]]; tri(last[j][0], ring[k][0], ring[j][0], w, hue); from = null } last = ring }); along = 0 }
  const few = (k) => max(3, Math.round(k * fine)), big = 1 / sqrt(min(1, fine))
  
  const cloth = (S, { leaves, L, W, droop = 0.2, rough = 0.6, flat = 0.9 }) => {
    REC.lumps = S.map((s) => s.slice()); const area = S.reduce((v, s) => v + s[3] ** 2, 0)
    for (const s of S) { const m = few((leaves * s[3] ** 2) / area); for (let i = 0; i < m; i++) {
      const y = 1 - 2 * ((i + R()) / m), k = sqrt(1 - y * y), t = i * G + R() * 2, d = [cos(t) * k, y, sin(t) * k], e = s[3] * (0.66 + 0.44 * R() + 0.26 * noise(d[0] * 2.4 + s[0], d[2] * 2.4 + d[1] * 2.4 + s[2], seed)), p = [s[0] + d[0] * e, s[1] + d[1] * e * flat, s[2] + d[2] * e]
      if (p[1] < 0.1 || (d[1] < -0.45 && R() < 0.75) || S.some((o) => o !== s && hypot(p[0] - o[0], (p[1] - o[1]) / flat, p[2] - o[2]) < o[3] * 0.66)) { REC.drop.push(...p); continue }
      const out = norm([d[0] + (R() - 0.5) * rough * 2, d[1] * 0.9 + 0.35 + (R() - 0.5) * rough * 2, d[2] + (R() - 0.5) * rough * 2]), g = norm(add(cross(out, [R() - 0.5, R() - 0.5, R() - 0.5]), [0, -1, 0], droop)), l = L * big * (0.7 + 0.6 * R())
      if (card) { const z = L * 2.7 * sqrt(max(1, 0.17 / fine)) * (0.8 + 0.4 * R()); spray(p, g, out, z, z, [0.72 + 0.4 * R(), clamp(0.15 + 0.6 * s[4] * max(0, d[1]) + 0.3 * R() ** 3), 0.6]); continue }
      leaf(p, g, out, l, W * big * (0.8 + 0.4 * R()), [0.72 + 0.4 * R(), clamp(0.15 + 0.6 * s[4] * max(0, d[1]) + 0.3 * R() ** 3), 0.6])
    } }
  }
  
  const lumps = (S, x, z, H, a, b, n, r, low = -0.5) => { const c = [x, H - b * 0.94, z], young = R(); for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * (1 - low), k = sqrt(max(0, 1 - y * y)), t = i * G + R() * 1.4, e = 0.42 + 0.50 * R(); S.push([x + cos(t) * k * a * e, c[1] + y * b * (0.5 + 0.45 * R()), z + sin(t) * k * a * e, a * r * (0.5 + 1.0 * R() ** 1.4), clamp(young * 0.5 + R() * 0.6)]) } S.push([x, c[1], z, a * 0.5, 0.4]); return c }
  const trunk = (x, z, H, r, to, forks) => { const p = [[x, -0.4, z], [x + 0.05 * H * (R() - 0.5), H * 0.22, z + 0.05 * H * (R() - 0.5)], [mix(x, to[0], 0.6), H * 0.45, mix(z, to[2], 0.6)], to]; limb(p, r, r * 0.6, 6); for (const f of forks) limb([p[2], add(add(p[2], add(f, p[2], -1), 0.45), [0, 0.25, 0], R() * 0.8), f], r * 0.42, r * 0.12, 4) }
  if (kind === 'scrub') {
    const S = []; for (let i = 0; i < 40; i++) { const d = sqrt((i + 0.5) / 40) * 6.6, t = i * G + R() * 0.8, big_ = R() ** 2.2, r = mix(0.75, 2.3, big_), h = mix(1.1, 4.2, big_ * 0.6 + 0.4 * R()) * (1 - 0.35 * (d / 6.6) ** 2); S.push([cos(t) * d, h - r * 0.4, sin(t) * d, r, R()]); if (r > 1.3) for (let k = 0; k < 3; k++) S.push([cos(t) * d + (R() - 0.5) * r * 2, h - r * 0.3 + (R() - 0.3) * r * 0.8, sin(t) * d + (R() - 0.5) * r * 2, r * (0.3 + 0.35 * R()), R()]) }
    cloth(S, { leaves: 52000, L: 0.34, W: 0.18, flat: 0.8 })
  } else if (kind === 'stand') {
    const S = []; for (let i = 0; i < 8; i++) { const d = i ? 2.2 + 3.4 * R() : 0, t = i * G + R(), H = mix(6.5, 12.5, R()), a = mix(1.4, 2.5, R()), x = cos(t) * d, z = sin(t) * d, at = S.length, c = lumps(S, x, z, H, a, a * mix(1.1, 1.7, R()), 13, 0.36, -0.8); trunk(x, z, H, 0.13, [c[0] + 0.3 * (R() - 0.5), c[1] + 0.3 * a, c[2]], S.slice(at).filter((_, k) => k % 4 === 1).map((s) => s.slice(0, 3))) }
    cloth(S, { leaves: 62000, L: 0.42, W: 0.10, droop: 0.45, rough: 0.8, flat: 1 })
  } else if (kind === 'broad') { const S = [], c = lumps(S, 0, 0, 11.5, 5.6, 5.0, 40, 0.30, -0.8); lumps(S, 3.6, 1.8, 8.2, 3.4, 3.4, 16, 0.36); lumps(S, -2.8, -3.0, 9.4, 3.1, 3.6, 14, 0.36); trunk(0, 0, 11.5, 0.34, [0.3, c[1], 0], S.filter((_, i) => i % 7 === 1).map((s) => s.slice(0, 3))); cloth(S, { leaves: 46000, L: 0.52, W: 0.30, rough: 0.7 }) }
  else if (kind === 'open') { const S = [], tops = [[0.4, 13.5, 0.2, 2.3], [2.4, 11.2, 1.0, 1.9], [-2.2, 10.4, 0.9, 2.0], [0.6, 9.0, -2.6, 1.7]]; for (const [x, H, z, a] of tops) lumps(S, x, z, H, a, a * 0.9, 12, 0.38, -0.6); trunk(0, 0, 13, 0.24, [0.2, 10.6, 0.1], tops.map(([x, H, z, a]) => [x, H - a, z])); cloth(S, { leaves: 26000, L: 0.42, W: 0.22, rough: 0.7 }) }
  else if (kind === 'pine') {
    const H = 15.5, bend = 1.1, at = (t) => [bend * t * t, H * t, 0.35 * sin(t * 5)]; limb(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.21, 0.02, 6)
    for (let i = 0; i < 58; i++) { const t = 0.24 + 0.74 * ((i + R() * 0.8) / 58), a = i * G + R(), f = (t - 0.24) / 0.76, L = (2.7 * (1 - f) ** 0.8 * min(1, 0.4 + f * 4) + 0.35) * (0.6 + 0.6 * R()), up = mix(0.35, 1.2, f), o = at(t), e = (u) => add(o, norm([cos(a), up, sin(a)]), L * u).map((v, k) => (k === 1 ? v - 0.28 * L * u * u : v)); limb([o, e(0.5), e(1)], 0.045 * (1 - f * 0.7), 0.008, 3)
      for (let j = 0; j < few(24 * L + 12); j++) { const u = 0.22 + 0.80 * R() ** 0.7, p = add(e(min(1, u)), [(R() - 0.5) * 0.34, (R() - 0.5) * 0.22, (R() - 0.5) * 0.34]), q = [0.7 + 0.5 * R(), 0.10 + 0.3 * R() ** 2, 0.45]; for (let k = 0; k < 4; k++) { const d = norm([(R() - 0.5) * 1.1 + cos(a) * 0.4, -0.9 + 1.2 * R() * (k ? 1 : 0.3), (R() - 0.5) * 1.1 + sin(a) * 0.4]); leaf(p, d, norm([R() - 0.5, 0.6, R() - 0.5]), (0.38 + 0.34 * R()) * sqrt(big), 0.030 * big, q) } } }
  } else if (kind === 'palm') {
    const H = 9.4, at = (t) => [1.5 * t ** 1.7, H * t, 0.25 * sin(t * 3)], top = at(1); limb(Array.from({ length: 11 }, (_, i) => at(i / 10)), 0.17, 0.10, 7)
    for (let i = 0; i < 24; i++) { const a = i * G + 0.4 * R(), f = i / 23, el = mix(1.15, -0.55, f ** 0.85) + 0.15 * (R() - 0.5), L = 3.6 + 0.9 * R(), sag = mix(0.55, 1.15, f), dir = [cos(a), 0, sin(a)], e = (u) => { const r = L * u, g = el - sag * u * u * 0.9; return [top[0] + dir[0] * r * cos(g * 0.8), top[1] + r * sin(el) - 0.42 * sag * r * u, top[2] + dir[2] * r * cos(g * 0.8)] }
      limb([0, 0.25, 0.5, 0.75, 1].map(e), 0.035, 0.006, 3, card ? [0.75, 0.6, 0.4] : [-1, 0, 0]); const m = few(34), old = f > 0.86 && R() < 0.6, twist = (R() - 0.5) * 0.7
      for (let j = 1; j < m; j++) { const u = 0.12 + 0.87 * (j / m), p = e(u), q = norm(add(e(min(1, u + 0.03)), e(u - 0.03), -1)), side = norm(cross(q, [sin(twist) * dir[2], 1, -sin(twist) * dir[0]])), l = 0.82 * sin(PI * min(1, 0.16 + 0.80 * u)) ** 0.7; for (const s of [-1, 1]) { const d = norm(add(add(q, side, s * 1.5), [0, -1, 0], 0.55 + 0.4 * R())), up = norm(add(cross(side, q), side, s * 0.25)); leaf(p, d, up[1] < 0 ? up.map((v) => -v) : up, l * (0.9 + 0.2 * R()), 0.055 * big * (card ? 1.5 : 1), old ? [0.8, 1.5, 0.2] : [0.8 + 0.3 * R(), 0.22 + 0.25 * R(), 0.7]) } } }
    for (let i = 0; i < 7; i++) { const a = i * 0.9, c = [top[0] + cos(a) * 0.22, top[1] - 0.22 - 0.1 * R(), top[2] + sin(a) * 0.22]; for (let k = 0; k < 6; k++) { const t = k * 1.047; leaf(add(c, [0, 0.12, 0]), norm([cos(t) * 0.5, -1, sin(t) * 0.5]), [cos(t), 0.2, sin(t)], 0.26, 0.17, [0.7, 0.8, 0]) } }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), U: new Float32Array(U), n: P.length / 9 }
}

function sprigs(n = 256) {
  const D = new Uint8Array(n * n * 4 * 4), W = n * 2, K = [[46, 0.18, 0.50, 1], [70, 0.25, 0.20, 0.7], [30, 0.27, 0.56, 1], [44, 0.23, 0.42, 1]]
  K.forEach(([m, L, fat, wide], k) => {
    const R = (i) => hash(i, k, 77), S = Array.from({ length: m }, (_, i) => { const f = (i + 0.6) / m, side = i % 2 ? 1 : -1, a = (i === m - 1 ? 0 : side * mix(1.25, 0.5, f) * wide) + (R(i) - 0.5) * 0.5, x = 0.5 + side * 0.30 * (1 - f * 0.75) * R(i + 40), y = 0.06 + 0.68 * f, l = L * (0.8 + 0.45 * R(i + 80)); return { x, y, c: cos(a), s: sin(a), l, w: l * fat * 0.5, t: 0.62 + 0.38 * R(i + 120), u: R(i + 160) - 0.5, v: R(i + 200) - 0.5 } })
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const px = (i + 0.5) / n, py = (j + 0.5) / n; let best = -9, q = S[0], h = 0
      for (const o of S) { const X = px - o.x, Y = py - o.y; if (X * X + Y * Y > (o.l + 0.04) ** 2) continue; const v = (X * o.s + Y * o.c) / o.l, u = X * o.c - Y * o.s, b = v <= 0 || v >= 1 ? -max(-v, v - 1) * o.l : 0, g = v > 0 && v < 1 ? o.w * sin(PI * v ** 0.8) ** 0.8 - abs(u) : b - abs(u); if (g > 0 || best <= 0 && g > best) { best = g; q = o; h = u / o.w } }
      const stem = 0.006 - abs(px - 0.5 - 0.02 * sin(py * 7)) - max(0, py - 0.8) - max(0, 0.04 - py); if (stem > best && best < 0) { best = stem; q = { t: 0.5, u: 0, v: 0 }; h = 0 }
      const e = (((k >> 1) * n + j) * W + (k & 1) * n + i) * 4, rim = min(px, py, 1 - px, 1 - py); D[e] = 255 * clamp(q.t * (abs(h) < 0.07 ? 1.18 : 0.94 + 0.10 * abs(h))); D[e + 1] = 127 + 127 * clamp(q.u * 1.2 + h * 0.35, -1, 1); D[e + 2] = 127 + 127 * clamp(q.v * 1.2, -1, 1); D[e + 3] = 255 * clamp(0.5 + min(best, rim - 0.01) * 14)
    }
  })
  return { D, W }
}


function open_(g) {
  const h = 0.45, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < g.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], g.P[i]); hi[i % 3] = Math.max(hi[i % 3], g.P[i]) }
  const n = lo.map((v, k) => Math.ceil((hi[k] - v) / h) + 2), V = new Float32Array(n[0] * n[1] * n[2]), cell = (x, y, z) => { const i = ((x - lo[0]) / h + 0.5) | 0, j = ((y - lo[1]) / h + 0.5) | 0, k = ((z - lo[2]) / h + 0.5) | 0; return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : (k * n[1] + j) * n[0] + i }
  for (let t = 0; t < g.n; t++) { const a = t * 9, P = g.P, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2], c = cell((P[a] + P[a + 3] + P[a + 6]) / 3, (P[a + 1] + P[a + 4] + P[a + 7]) / 3, (P[a + 2] + P[a + 5] + P[a + 8]) / 3); if (c >= 0) V[c] += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 / (h * h) }
  const D = [[0, 1, 0, 1.2], [0.7, 0.7, 0, 0.8], [-0.7, 0.7, 0, 0.8], [0, 0.7, 0.7, 0.8], [0, 0.7, -0.7, 0.8], [0.85, 0.15, 0.5, 0.45], [-0.85, 0.15, -0.5, 0.45], [0.5, 0.15, -0.85, 0.45], [-0.5, 0.15, 0.85, 0.45]], W = D.reduce((s, d) => s + d[3], 0), memo = new Float32Array(V.length).fill(-1)
  return (x, y, z) => { const c = cell(x, y, z); if (c < 0) return 1; if (memo[c] >= 0) return memo[c]; let s = 0; for (const [a, b, e, w] of D) { let t = 0; for (let k = 1.2; k < 16; k++) { const q = cell(x + a * h * k, y + b * h * k, z + e * h * k); if (q < 0) break; t += V[q]; if (t > 6) break } s += w * Math.exp(-t * 0.62) } return (memo[c] = s / W) }
}


const FINE = [0.34, 0.15, 0.06], fineOf = (kind, lod) => (kind === 'palm' ? [1, 1, 0.6][lod] : kind === 'pine' ? [1, 0.5, 0.3][lod] : FINE[lod])
let leafDone = false
onmessage = ({ data: { kind, seed, id } }) => {
  if (!leafDone) { const t = performance.now(), l = sprigs(); leafDone = true; postMessage({ leaf: l, ms: performance.now() - t }, [l.D.buffer]) }
  for (const lod of [0, 1, 2]) {
    REC = { O: [], K: [], at: [], path: [], lumps: [], drop: [] }; const t0 = performance.now(), g = grow(kind, seed, fineOf(kind, lod), true), t1 = performance.now(), ao = open_(g), n = g.n * 3, S = new Float32Array(n); for (let i = 0; i < n; i++) S[i] = ao(g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]); const t2 = performance.now()
    const O = new Float32Array(REC.O), K = new Uint8Array(REC.K), m = { id, kind, seed, lod, n, tris: g.n, P: g.P, N: g.N, C: g.C, U: g.U, S, O, K, at: new Float32Array(REC.at), drop: new Float32Array(REC.drop), lumps: REC.lumps, path: REC.path, grow: t1 - t0, sky: t2 - t1 }
    postMessage(m, [m.P.buffer, m.N.buffer, m.C.buffer, m.U.buffer, S.buffer, O.buffer, K.buffer, m.at.buffer, m.drop.buffer])
  }
}
