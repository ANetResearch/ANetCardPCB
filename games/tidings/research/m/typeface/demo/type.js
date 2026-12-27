// The glyph program of Tidings Sans, carried over from Python to the browser line by line.
// Units: x-height 530, cap height 745, descender -172. V = vertical stroke, H = horizontal stroke, S = horizontal stroke of letters with three storeys, R = outer corner radius, c = radius at stroke ends.
// Python joins the pieces with boolean operations; here every piece is kept, and the canvas paints them in order (add, cut), which gives the same black and lets the pieces be shown.
export const X = 530, C = 745, D = -172
const hyp = Math.hypot
/** Polygon with a radius at every corner → canvas path; P: [x, y, r] */
export function rounded(P) {
  const n = P.length, S = P.map(([x, y, r], i) => {
    const a = P[(i + n - 1) % n], b = P[(i + 1) % n], da = hyp(a[0] - x, a[1] - y) || 1e-6, db = hyp(b[0] - x, b[1] - y) || 1e-6
    r = Math.min(r, a[2] ? da / 2 : da, b[2] ? db / 2 : db)
    const ua = [(a[0] - x) / da, (a[1] - y) / da], ub = [(b[0] - x) / db, (b[1] - y) / db], dot = Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1])), th = Math.acos(dot)
    const t = Math.abs(dot) < 0.02 ? r : Math.min(th > 1e-3 ? r / Math.tan(th / 2) : 0, da / 2, db / 2)
    return [[x + ua[0] * t, y + ua[1] * t], [x, y], [x + ub[0] * t, y + ub[1] * t], t]
  }), K = 0.5523, o = [], f = (v) => v.toFixed(2)
  o.push('M' + f(S[0][3] ? S[0][2][0] : S[0][1][0]) + ' ' + f(S[0][3] ? S[0][2][1] : S[0][1][1]))
  for (let j = 1; j <= n; j++) {
    const [p, q, s, t] = S[j % n]
    if (t < 0.5) { o.push('L' + f(q[0]) + ' ' + f(q[1])); continue }
    o.push('L' + f(p[0]) + ' ' + f(p[1]) + 'C' + [p[0] + (q[0] - p[0]) * K, p[1] + (q[1] - p[1]) * K, s[0] + (q[0] - s[0]) * K, s[1] + (q[1] - s[1]) * K, s[0], s[1]].map(f).join(' '))
  }
  return o.join('') + 'Z'
}
class G {
  constructor(V, H, R, c) { Object.assign(this, { V, H, R, c, ops: [], name: '' }) }
  put(kind, P, name, line) { this.ops.push({ kind, P, d: rounded(P), name, line }) }
  add(P) { this.put('add', P, `shape ${P.length} pts`) }
  bar(x0, y0, x1, y1, r = this.c) {
    r = Array.isArray(r) ? r : [r, r, r, r]; const tall = Math.abs(y1 - y0) > Math.abs(x1 - x0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2
    this.put('add', [[x0, y0, r[0]], [x1, y0, r[1]], [x1, y1, r[2]], [x0, y1, r[3]]], `bar ${n0(x0)},${n0(y0)} – ${n0(x1)},${n0(y1)}`, tall ? [[mx, y0], [mx, y1]] : [[x0, my], [x1, my]])
  }
  run(P, R = this.R) {
    const L = [], Q = [], n = P.length, w = (a, b) => (Math.abs(a[1] - b[1]) < 1e-6 ? this.H / 2 : this.V / 2)
    for (const [side, out] of [[1, L], [-1, Q]]) P.forEach((p, i) => {
      if (i === 0 || i === n - 1) { const [a, b] = i === 0 ? [P[0], P[1]] : [P[n - 2], P[n - 1]], d = hyp(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, h = w(a, b); out.push([p[0] + nx * h * side, p[1] + ny * h * side, this.c]); return }
      const a = P[i - 1], b = P[i + 1], d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = hyp(...d1), l2 = hyp(...d2), n1 = [-d1[1] / l1, d1[0] / l1], n2 = [-d2[1] / l2, d2[0] / l2], h1 = w(a, p), h2 = w(p, b)
      const outer = d1[0] * d2[1] - d1[1] * d2[0] < 0 === side > 0
      out.push([p[0] + (n1[0] * h1 + n2[0] * h2) * side, p[1] + (n1[1] * h1 + n2[1] * h2) * side, outer ? R : Math.max(R - Math.min(this.V, this.H), this.R * 0.34)])
    })
    this.put('add', [...L, ...Q.reverse()], `run ${P.map((p) => n0(p[0]) + ',' + n0(p[1])).join(' ')}`, P)
  }
  ring(x0, y0, x1, y1, R = this.R, cor = null, sq = []) {
    const r = cor ?? [R, R, R, R], V = this.V, H = this.H, i = r.map((k) => (k > this.c + 1 ? Math.max(k - Math.min(V, H), this.R * 0.34) : this.c * 0.6)); for (const k of sq) i[k] = this.c * 0.3
    const l = [x0 + V / 2, y0 + H / 2, x1 - V / 2, y1 - H / 2]
    this.put('add', [[x0, y0, r[0]], [x1, y0, r[1]], [x1, y1, r[2]], [x0, y1, r[3]]], `ring ${n0(x0)},${n0(y0)} – ${n0(x1)},${n0(y1)}`, [[l[0], l[1]], [l[2], l[1]], [l[2], l[3]], [l[0], l[3]], [l[0], l[1]]])
    this.put('cut', [[x0 + V, y0 + H, i[0]], [x1 - V, y0 + H, i[1]], [x1 - V, y1 - H, i[2]], [x0 + V, y1 - H, i[3]]], 'cut inside')
  }
  dia(x0, y0, x1, y1, w) { this.put('add', [[x0, y0, this.c], [x0 + w, y0, this.c], [x1 + w, y1, this.c], [x1, y1, this.c]], `slant ${n0(x0)},${n0(y0)} – ${n0(x1)},${n0(y1)}`, [[x0 + w / 2, y0], [x1 + w / 2, y1]]) }
}
const n0 = (v) => Math.round(v)
/** All glyphs for one set of numbers. radius scales R and c (1 = as shipped). */
export function glyphs({ V, H, wd = 1, S = H * 0.9, tr = 0, radius = 1 }) {
  const R0 = Math.min(130, 40 + V * 0.5), R = R0 * radius, c = Math.min(18, V * 0.12) * Math.min(1.6, radius), v = V / 2, h = H / 2, A = {}
  const g = (ch, w, f, sb = [52, 52]) => { const q = new G(V, H, R, c); w = n0(w * wd); f(q, w); A[ch] = { q, w, sb } }
  const slim = (q) => { q.H = S }, thin = (q) => { q.V = Math.min(V, 112); q.H = Math.min(H, 104) }, n = 600, T = V * 1.12
  g('a', 570, (q, w) => { slim(q); q.run([[30, X - S / 2], [w - v, X - S / 2], [w - v, 0]]); q.ring(0, 0, w, X / 2 + S * 0.46, R, [R * 0.8, c, c, R * 0.8], [1, 2]) })
  g('b', n, (q, w) => { q.ring(0, 0, w, X, R, [R, R, R, c], [0, 3]); q.bar(0, X / 2, V, C) })
  g('c', 540, (q, w) => q.run([[w, X - h], [v, X - h], [v, h], [w, h]]), [52, 30])
  g('d', n, (q, w) => { q.ring(0, 0, w, X, R, [R, R, c, R], [1, 2]); q.bar(w - V, X / 2, w, C) })
  g('e', 580, (q, w) => { slim(q); q.run([[w - 6, S / 2], [v, S / 2], [v, X - S / 2], [w - v, X - S / 2], [w - v, X / 2 - S * 0.08], [V * 0.6, X / 2 - S * 0.08]]) })
  g('f', 370, (q, w) => { q.run([[w, C - h], [V * 0.5 + 66, C - h], [V * 0.5 + 66, 0]]); q.bar(0, X - H, w - 16, X) }, [28, 14])
  g('g', n, (q, w) => { slim(q); q.ring(0, X * 0.095, w, X, R, [R, c, c, R], [1, 2]); q.run([[w - v, X * 0.6], [w - v, D + q.H / 2], [9, D + q.H / 2]], R * 1.05) })
  g('h', n, (q, w) => { q.bar(0, 0, V, C); q.run([[v, X - h], [w - v, X - h], [w - v, 0]]) })
  g('i', V, (q) => q.bar(0, 0, V, X - 2))
  g('j', V + 60, (q, w) => q.run([[w - v, X - 2], [w - v, D + h], [-30, D + h]]), [10, 52])
  const leg = (q, x, y, w, top) => { const t = V * 1.22; q.add([[x, y, c * 0.4], [w - t, 0, c], [w, 0, c], [x + t * 0.9, y + H * 0.2, c * 0.4]]); q.add([[x, y - H * 0.1, c * 0.4], [x + t * 0.9, y - H * 0.1, c * 0.4], [w - 10, top, c], [w - 10 - t, top, c]]) }
  g('k', 560, (q, w) => { q.bar(0, 0, V, C); q.bar(V * 0.5, X * 0.5 - h, V + 70, X * 0.5 + h, 2); leg(q, V + 10, X * 0.5, w, X) }, [52, 20])
  g('l', V + 40, (q, w) => q.run([[v, C], [v, h], [w + 34, h]]), [52, 46])
  g('m', 900, (q, w) => { q.bar(0, 0, V, X); q.run([[v, X - h], [w - v, X - h], [w - v, 0]]); q.bar(w / 2 - v, 0, w / 2 + v, X - h) })
  g('n', n, (q, w) => { q.bar(0, 0, V, X); q.run([[v, X - h], [w - v, X - h], [w - v, 0]]) })
  g('o', n, (q, w) => q.ring(0, 0, w, X))
  g('p', n, (q, w) => { q.ring(0, 0, w, X, R, [c, R, R, R], [0, 3]); q.bar(0, D, V, X / 2) })
  g('q', n, (q, w) => { q.ring(0, 0, w, X, R, [R, c, R, R], [1, 2]); q.bar(w - V, D, w, X / 2) })
  g('r', 400, (q, w) => q.run([[v, 0], [v, X - h], [w, X - h]]), [52, 14])
  g('s', 570, (q, w) => { slim(q); q.run([[w - 22, X - S / 2], [v, X - S / 2], [v, X / 2], [w - v, X / 2], [w - v, S / 2], [6, S / 2]], R * 0.92) })
  g('t', 390, (q, w) => { q.run([[V * 0.5 + 66, C - 60], [V * 0.5 + 66, h], [w, h]]); q.bar(0, X - H, w, X) }, [28, 22])
  g('u', n, (q, w) => { q.bar(w - V, 0, w, X); q.run([[v, X], [v, h], [w - v, h]]) })
  const vee = (q, w, top, t) => q.add([[0, top, c], [t, top, c], [w / 2, H * 1.15, 2], [w - t, top, c], [w, top, c], [w / 2 + t * 0.56, 0, c], [w / 2 - t * 0.56, 0, c]])
  g('v', 600, (q, w) => vee(q, w, X, T), [16, 16])
  const dub = (q, w, top) => { const t = V * 1.02, m = w / 2; q.add([[0, top, c], [t, top, c], [w * 0.27, H * 1.25, 2], [m - t * 0.5, top, c], [m + t * 0.5, top, c], [w * 0.73, H * 1.25, 2], [w - t, top, c], [w, top, c], [w * 0.73 + t * 0.52, 0, c], [w * 0.73 - t * 0.52, 0, c], [m, top - H * 1.5, 2], [w * 0.27 + t * 0.52, 0, c], [w * 0.27 - t * 0.52, 0, c]]) }
  g('w', 900, (q, w) => dub(q, w, X), [16, 16])
  g('x', 590, (q, w) => { q.dia(0, 0, w - T * 1.12, X, T * 1.12); q.dia(w - T * 1.12, 0, 0, X, T * 1.12) }, [16, 16])
  g('y', n, (q, w) => { slim(q); q.run([[v, X], [v, X * 0.095 + S / 2], [w - v, X * 0.095 + S / 2]]); q.run([[w - v, X], [w - v, D + S / 2], [9, D + S / 2]], R * 1.05) })
  g('z', 550, (q, w) => { q.bar(0, X - H, w, X); q.bar(0, 0, w, H); q.add([[0, H * 0.5, 2], [T * 1.25, H * 0.5, 2], [w, X - H * 0.5, 2], [w - T * 1.25, X - H * 0.5, 2]]) }, [36, 36])
  const u = 690
  g('A', u, (q, w) => { q.run([[v, 0], [v, C - h], [w - v, C - h], [w - v, 0]], R * 1.15); q.bar(v, C * 0.3, w - v, C * 0.3 + H, 2) })
  g('B', u, (q, w) => { q.ring(0, 0, w, C * 0.52 + h, R, [c, R, R * 0.7, c]); q.ring(0, C * 0.52 - h, w - 26, C, R, [c, R * 0.7, R, c]) })
  g('C', 650, (q, w) => q.run([[w, C - h], [v, C - h], [v, h], [w, h]], R * 1.15), [52, 30])
  g('D', u, (q, w) => q.ring(0, 0, w, C, R, [c, R * 1.25, R * 1.25, c]))
  g('E', 600, (q, w) => { q.bar(0, 0, V, C); q.bar(0, 0, w, H); q.bar(0, C - H, w, C); q.bar(0, C / 2 - h, w - 36, C / 2 + h) }, [52, 28])
  g('F', 580, (q, w) => { q.bar(0, 0, V, C); q.bar(0, C - H, w, C); q.bar(0, C * 0.47 - h, w - 40, C * 0.47 + h) }, [52, 16])
  g('G', u, (q, w) => q.run([[w - 8, C - h], [v, C - h], [v, h], [w - v, h], [w - v, C * 0.45], [w * 0.5, C * 0.45]], R * 1.1))
  g('H', u, (q, w) => { q.bar(0, 0, V, C); q.bar(w - V, 0, w, C); q.bar(v, C / 2 - h, w - v, C / 2 + h, 2) })
  g('I', V, (q) => q.bar(0, 0, V, C))
  g('J', 560, (q, w) => q.run([[w - v, C], [w - v, h], [0, h]], R * 1.1), [20, 52])
  g('K', 660, (q, w) => { q.bar(0, 0, V, C); q.bar(V * 0.5, C * 0.5 - h, V + 80, C * 0.5 + h, 2); leg(q, V + 20, C * 0.5, w, C) }, [52, 18])
  g('L', 560, (q, w) => { q.bar(0, 0, V, C); q.bar(0, 0, w, H) }, [52, 14])
  g('M', 860, (q, w) => { q.bar(0, 0, V, C); q.bar(w - V, 0, w, C); q.add([[0, C, c], [V * 1.15, C, c], [w / 2, C * 0.42, 2], [w - V * 1.15, C, c], [w, C, c], [w / 2 + V * 0.45, C * 0.42 - H * 1.1, c], [w / 2 - V * 0.45, C * 0.42 - H * 1.1, c]]) })
  g('N', 720, (q, w) => { q.bar(0, 0, V, C); q.bar(w - V, 0, w, C); q.add([[0, C, c], [V * 1.2, C, c], [w, 0, c], [w - V * 1.2, 0, c]]) })
  g('O', u + 20, (q, w) => q.ring(0, 0, w, C, R * 1.2))
  g('P', 670, (q, w) => { q.ring(0, C * 0.3, w, C, R, [c, R * 1.1, R * 1.1, c]); q.bar(0, 0, V, C * 0.7) }, [52, 26])
  g('Q', u + 20, (q, w) => { q.ring(0, 0, w, C, R * 1.2); q.add([[w * 0.56, H + 150, c], [w * 0.56 + T, H + 150, c], [w + 50, -96, c], [w + 50 - T, -96, c]]) })
  g('R', u, (q, w) => { q.ring(0, C * 0.34, w - 10, C, R, [c, R * 1.1, R * 1.1, c]); q.bar(0, 0, V, C * 0.7); q.add([[w * 0.42, C * 0.4, 2], [w * 0.42 + T, C * 0.4, 2], [w + 6, 0, c], [w + 6 - T * 1.12, 0, c]]) }, [52, 24])
  g('S', 660, (q, w) => q.run([[w - 20, C - h], [v, C - h], [v, C / 2], [w - v, C / 2], [w - v, h], [4, h]], R * 1.05))
  g('T', u, (q, w) => { q.bar(0, C - H * 1.14, w, C); q.bar(w * 0.5 - v, 0, w * 0.5 + v, C - h) }, [16, 16])
  g('U', u, (q, w) => q.run([[v, C], [v, h], [w - v, h], [w - v, C]], R * 1.15))
  g('V', u, (q, w) => vee(q, w, C, T * 1.06), [12, 12])
  g('W', 1040, (q, w) => dub(q, w, C), [12, 12])
  g('X', 680, (q, w) => { q.dia(0, 0, w - T * 1.16, C, T * 1.16); q.dia(w - T * 1.16, 0, 0, C, T * 1.16) }, [14, 14])
  g('Y', 680, (q, w) => { q.bar(w / 2 - v, 0, w / 2 + v, C * 0.45); q.add([[0, C, c], [T * 1.1, C, c], [w / 2, C * 0.52, 2], [w - T * 1.1, C, c], [w, C, c], [w / 2 + v, C * 0.34, 2], [w / 2 - v, C * 0.34, 2]]) }, [10, 10])
  g('Z', 640, (q, w) => { q.bar(0, C - H, w, C); q.bar(0, 0, w, H); q.add([[0, H * 0.5, 2], [T * 1.25, H * 0.5, 2], [w, C - H * 0.5, 2], [w - T * 1.25, C - H * 0.5, 2]]) }, [34, 34])
  const d = 620, sb = [48, 48]
  g('0', d, (q, w) => q.ring(0, 0, w, C, R * 1.15), sb)
  g('1', d, (q, w) => q.run([[w * 0.18, C - h], [w * 0.56, C - h], [w * 0.56, 0]], c), sb)
  g('2', d, (q, w) => q.run([[10, C - h], [w - v, C - h], [w - v, C / 2], [v, C / 2], [v, h], [w - 6, h]], R), sb)
  g('3', d, (q, w) => { q.run([[10, C - h], [w - v, C - h], [w - v, h], [6, h]], R); q.bar(w * 0.22, C / 2 - h, w - v, C / 2 + h) }, sb)
  g('4', d, (q, w) => { q.bar(w - V - 60, 0, w - 60, C); q.run([[v, C], [v, C * 0.27], [w, C * 0.27]], R * 0.6) }, sb)
  g('5', d, (q, w) => { q.bar(0, C - H, w - 14, C); q.bar(0, C * 0.54 - h, V, C); q.run([[v, C * 0.54], [w - v, C * 0.54], [w - v, h], [6, h]], R) }, sb)
  g('6', d, (q, w) => { q.ring(0, 0, w, C * 0.54 + h, R, [R, R, R, c]); q.run([[v, C * 0.3], [v, C - h], [w - 24, C - h]], R) }, sb)
  g('7', d, (q, w) => { q.bar(0, C - H, w, C); q.add([[w * 0.24, 0, c], [w * 0.24 + T * 1.1, 0, c], [w, C - H * 0.5, 2], [w - T * 1.15, C - H * 0.5, 2]]) }, sb)
  g('8', d, (q, w) => { q.ring(0, 0, w, C * 0.52 + h, R); q.ring(18, C * 0.52 - h, w - 18, C, R) }, sb)
  g('9', d, (q, w) => { q.ring(0, C * 0.46 - h, w, C, R, [R, c, R, R]); q.run([[w - v, C * 0.7], [w - v, h], [24, h]], R) }, sb)
  const s = V, dot = (q, x, y) => q.bar(x, y, x + s, y + s * 0.94, s * 0.24)
  const tail = (q) => q.add([[s * 0.3, 10, 2], [s, 10, 2], [s * 0.62, -s * 0.8, c], [s * 0.1, -s * 0.8, c]])
  g('.', s, (q) => dot(q, 0, 0)); g(',', s, (q) => { dot(q, 0, 0); tail(q) }); g(':', s, (q) => { dot(q, 0, 0); dot(q, 0, X - s * 0.94) }); g(';', s, (q) => { dot(q, 0, X - s * 0.94); dot(q, 0, 0); tail(q) })
  g('·', s, (q) => dot(q, 0, X / 2 - s * 0.47)); g('!', s, (q) => { dot(q, 0, 0); q.bar(0, s * 1.4, s, C) }); g('?', 540, (q, w) => { dot(q, w * 0.36, 0); q.run([[0, C - h], [w - v, C - h], [w - v, C * 0.47], [w * 0.36 + v, C * 0.47], [w * 0.36 + v, s * 1.35]], R * 0.9) })
  g("'", s * 0.8, (q, w) => q.bar(0, C - s * 1.7, w, C)); g('’', s * 0.9, (q, w) => q.add([[w * 0.15, C - s * 1.7, c], [w * 0.7, C - s * 1.7, c], [w, C, c], [0, C, c]]))
  g('-', 340, (q, w) => q.bar(0, X / 2 - h, w, X / 2 + h)); g('–', 560, (q, w) => q.bar(0, X / 2 - h, w, X / 2 + h)); g('+', 520, (q, w) => { q.bar(0, C * 0.42 - h, w, C * 0.42 + h); q.bar(w / 2 - v, C * 0.42 - w / 2, w / 2 + v, C * 0.42 + w / 2) })
  g('/', 420, (q, w) => q.dia(0, -60, w - T, C + 40, T), [10, 10])
  g('&', 720, (q, w) => { q.ring(0, 0, w * 0.78, C * 0.5 + h, R, [R, R, R * 0.6, R * 0.6]); q.ring(w * 0.08, C * 0.5 - h, w * 0.68, C, R); q.add([[w * 0.42, C * 0.5, 2], [w * 0.42 + T, C * 0.5, 2], [w + 10, 0, c], [w + 10 - T * 1.12, 0, c]]) })
  g('%', 840, (q, w) => { thin(q); q.ring(0, C * 0.46, w * 0.42, C, R * 0.6); q.ring(w * 0.58, 0, w, C * 0.54, R * 0.6); q.dia(w * 0.27, 0, w * 0.73 - q.V, C, q.V) })
  // dots of i and j: orange in the title, so they are kept apart
  for (const ch of 'ij') { const { q, w } = A[ch], x = ch === 'j' ? w - V : 0; q.bar(x, C - V * 0.93, x + V, C, V * 0.24); q.ops.at(-1).dot = true }
  for (const a of Object.values(A)) { a.adv = n0(a.w + a.sb[0] + a.sb[1] + 2 * tr); a.x = a.sb[0] + tr }
  return A
}
/** The Chinese title, drawn with the same pieces; in the game V = 114, H = 94, R = 110, c = 12. */
export function title({ V, H, radius = 1 }) {
  const c = 12 * radius, k = radius, A = {}, one = (ch, w, f) => { const q = new G(V, H, 110 * k, c); f(q, (...a) => { q.bar(...a); q.ops.at(-1).dot = true }); A[ch] = { q, w, adv: w + 92, x: 16 } }
  one('海', 800, (q, dot) => { dot(0, 612, 133, 745, 30 * k); q.bar(0, 378, 133, 500); q.bar(0, 0, 133, 268); q.run([[250, 560], [250, 745 - H / 2], [776, 745 - H / 2]], 70 * k); q.ring(222, 0, 752, 524, 110, [c, 90 * k, c, c], [0, 2, 3]); q.bar(170, 226, 800, 226 + H * 0.92); q.bar(434, 340, 540, 408, 8 * k); q.bar(434, 118, 540, 198, 8 * k) })
  one('上', 790, (q) => { q.bar(0, 0, 790, 118); q.bar(296, 60, 418, 745); q.bar(360, 356, 730, 468) })
  one('来', 800, (q) => { q.bar(50, 590, 750, 590 + H); q.bar(343, 0, 457, 745); q.bar(152, 452, 256, 560); q.bar(544, 452, 648, 560); q.bar(0, 318, 800, 318 + H + 4); q.add([[196, 330, 4], [352, 330, 4], [140, 0, c], [-16, 0, c]]); q.add([[604, 330, 4], [448, 330, 4], [660, 0, c], [816, 0, c]]) })
  one('信', 800, (q, dot) => { q.add([[118, 745, c], [246, 745, c], [128, 440, c], [0, 440, c]]); q.bar(92, 0, 204, 560); dot(478, 612, 611, 745, 30 * k); q.bar(272, 500, 800, 500 + H * 0.94); q.bar(322, 376, 764, 376 + H * 0.84); q.bar(322, 254, 764, 254 + H * 0.84); q.ring(322, 0, 764, 206, 110, [c, 60 * k, c, c], [0, 2, 3]) })
  return A
}
/** The three weights that ship. Between them only these numbers are interpolated, never the outlines. */
export const MASTERS = [[400, { V: 90, H: 84, wd: 0.93, tr: 8, S: 75.6 }], [600, { V: 126, H: 116, wd: 0.96, tr: 4, S: 104.4 }], [900, { V: 177, H: 146, wd: 1, tr: 0, S: 132 }]]
export function params(w) { const i = w < 600 ? 0 : 1, [a, p] = MASTERS[i], [b, q] = MASTERS[i + 1], t = (w - a) / (b - a), o = {}; for (const k in p) o[k] = p[k] + (q[k] - p[k]) * t; return o }
