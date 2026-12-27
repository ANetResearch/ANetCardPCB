// 手写：一张纸上的字，一笔一笔写出来。同一个字写两遍，不会一样。
// 用法：await open('jason', 'homemade')；const w = write(正文, { hand: 'letter', size: 30, width: 600, seed: 7 })；
//   写给人看：const v = live(w)，每一帧 v.draw(ctx, 秒)；直接写完：paint(ctx, w)。字形的来源与许可见 LICENCES.txt
// 一笔一笔描出来、按轮廓里的中线走笔的想法，出自 hanzi-writer（MIT，版权 2014 David Chanin）；这里没有用它的程序与字形。
const shelf = new Map(), wait = new Map(), PI = Math.PI
const rng = (seed) => { let a = (seed * 2654435761) >>> 0; const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; f.n = () => (f() + f() + f() - 1.5) / 1.5; f.r = (a, b) => a + (b - a) * f(); return f }
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)

/** 字形文件：几个字；每个字：码位、字宽、几笔；每一笔：几点、与上一笔连不连；每一点：横、竖、笔有多粗 */
export function read(buf) {
  const d = new DataView(buf), M = new Map(); let i = 0; const n = d.getUint16(i); i += 2
  for (let g = 0; g < n; g++) {
    const ch = String.fromCodePoint(d.getUint16(i)), w = d.getUint8(i + 2) / 128, k = d.getUint8(i + 3), s = []; i += 4
    for (let a = 0; a < k; a++) { const c = d.getUint8(i++), m = c & 127, p = []; for (let j = 0; j < m; j++, i += 3) p.push([d.getUint8(i) / 170 - 0.2, d.getUint8(i + 1) / 170 - 0.2, d.getUint8(i + 2) / 2000]); s.push({ p, on: c > 127 }) }
    // 挨着别的笔的，写的时候一起走，免得接头处裂开
    for (const a of s) a.near = s.some((b) => b !== a && [a.p, b.p].some((q, i) => { const o = i ? a.p : b.p; return [q[0], q[q.length - 1]].some((e) => o.some((m, x) => { const c = o[x + 1] ?? m, X = c[0] - m[0], Y = c[1] - m[1], t = clamp(((e[0] - m[0]) * X + (e[1] - m[1]) * Y) / (X * X + Y * Y || 1)); return Math.hypot(m[0] + X * t - e[0], m[1] + Y * t - e[1]) < e[2] + m[2] + 0.01 })) }))
    const o = { w, s }; if (M.has(ch)) (M.get(ch).alt ??= []).push(o); else M.set(ch, o) // 同一个字存了几种写法
  }
  return M
}
export const open = (...ids) => Promise.all(ids.map((id) => { if (!wait.has(id)) wait.set(id, fetch(`./pen/${id}.bin`).then((r) => r.arrayBuffer()).then((b) => shelf.set(id, read(b)))); return wait.get(id) }))
export const put = (id, buf) => shelf.set(id, read(buf))
/** 这几种字里有没有 */
export const has = (hand, ch) => { const h = HANDS[hand]; return !!(shelf.get(h.zh)?.has(ch) || shelf.get(h.en)?.has(ch)) }

/**
 * 各人的手。zh、en：用哪一套笔画；en 的大小与粗细另外配。
 * slant 斜，drift 整行往上还是往下走，wave 行里起伏，size 大小不匀，gap 字距，loose 每个字歪扭多少，shake 手抖（老人、冷、船晃），join 笔与笔相连，
 * v 一秒写几个字高，press 用力，w 粗细，dry 笔尖干，slip 多少字写错一个，care 仔细（停得久），round 转角圆，pen 什么笔，ink 墨色
 */
export const HANDS = {
  letter: { zh: 'jason', en: 'homemade', enSize: 0.86, enW: 1, slant: 0.03, drift: 0.006, wave: 0.035, size: 0.09, gap: -0.02, loose: 0.032, shake: 0.0015, join: 0.12, v: 9, space: 0.46, press: 0.9, w: 0.95, dry: 0.25, slip: 0.006, care: 0.6, round: 0.3, pen: 'nib', ink: '#1d2a44' },
  diary: { zh: 'yozai', en: 'caveat', enSize: 1.12, enW: 0.9, slant: 0.05, drift: -0.004, wave: 0.045, size: 0.11, gap: -0.03, loose: 0.042, shake: 0.005, join: 0.22, v: 13, press: 0.8, w: 0.95, dry: 0.45, slip: 0.012, care: 0.35, round: 0.4, pen: 'nib', ink: '#26303a' },
  book: { zh: 'maoken', en: 'kalam', enSize: 0.92, enW: 0.95, slant: 0.02, drift: 0.002, wave: 0.02, size: 0.06, gap: 0, loose: 0.024, shake: 0.001, join: 0.08, v: 12, press: 1, w: 0.95, dry: 0.12, slip: 0.004, care: 0.5, round: 0.15, pen: 'ball', ink: '#1f3f8f' },
  map: { zh: 'longcang', en: 'nothing', enSize: 0.95, enW: 1.15, slant: 0, drift: 0, wave: 0.035, size: 0.09, gap: 0.02, loose: 0.034, shake: 0.002, join: 0.1, v: 10, press: 0.85, w: 1, dry: 0.5, slip: 0, care: 0.6, round: 0.3, pen: 'pencil', ink: '#3b3a38' },
  note: { zh: 'zhimang', en: 'kalam', enSize: 0.9, enW: 0.9, slant: 0.1, drift: 0.02, wave: 0.05, size: 0.13, gap: -0.05, loose: 0.05, shake: 0.002, join: 0.45, v: 22, press: 0.85, w: 0.95, dry: 0.7, slip: 0.004, care: 0.05, round: 0.6, pen: 'ball', ink: '#22262b' },
  child: { zh: 'xiaolai', en: 'caveat', enSize: 1.2, enW: 1.05, slant: -0.01, drift: -0.012, wave: 0.09, size: 0.22, gap: 0.04, loose: 0.07, shake: 0.008, join: 0, v: 5, press: 1.1, w: 0.68, dry: 0.3, slip: 0.014, care: 0.8, round: 0.1, pen: 'pencil', ink: '#3a3f46' },
  sign: { zh: 'mashan', en: 'marker', enSize: 0.86, enW: 1, slant: 0, drift: 0, wave: 0.008, size: 0.02, gap: 0.02, loose: 0.01, shake: 0.001, join: 0, v: 5, press: 1, w: 1, dry: 0.55, slip: 0, care: 1, round: 0, pen: 'brush', ink: '#9d2a1f' },
  story: { zh: 'wenkai', en: 'caveat', enSize: 1, enW: 1, slant: 0, drift: 0, wave: 0.006, size: 0.015, gap: 0, loose: 0.006, shake: 0, join: 0, v: 12, press: 0.9, w: 0.9, dry: 0.1, slip: 0, care: 0.5, round: 0.1, pen: 'nib', ink: '#24211d' },
}
const WIDE = /[\u2e80-\u9fff\uff00-\uffef\u3000-\u303f]/, TAIL = /[，。、！？；：”’）》…,.!?;:)]/

// 点连成弧
function curve(p, step) {
  if (p.length < 3) return p.map((a) => a.slice())
  const out = [p[0].slice()]
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], d = p[i + 2] ?? c, l = Math.hypot(c[0] - b[0], c[1] - b[1]), n = Math.max(1, Math.ceil(l / step))
    // 折角两边不许鼓出去：切线按两边短的那一截收
    const e = Math.min(1, l / (Math.hypot(b[0] - a[0], b[1] - a[1]) + 1e-6)), f = Math.min(1, l / (Math.hypot(d[0] - c[0], d[1] - c[1]) + 1e-6))
    for (let k = 1; k <= n; k++) { const t = k / n, u = t * t, v = u * t; out.push([0, 1, 2].map((m) => { const g = ((c[m] - a[m]) / 2) * e, h = ((d[m] - b[m]) / 2) * f; return (2 * v - 3 * u + 1) * b[m] + (v - 2 * u + t) * g + (3 * u - 2 * v) * c[m] + (v - u) * h })) }
  }
  return out
}
const soft = (p, n) => { for (; n > 0 && p.length > 4; n--) p = p.map((a, i) => (i && i < p.length - 1 ? [0, 1, 2].map((k) => (p[i - 1][k] + 2 * a[k] + p[i + 1][k]) / 4) : a)); return p }

/**
 * 写一段。返回 { s: [{ p: [[x,y,粗]…], t0, t1, wet, ch }], T 一共几秒, w, h, ink, pen }；x、y 从左上角算，单位同 size
 * more：临时改这只手的脾气，比如 { shake: 0.01 }（浪大、手冷），{ v: 20 }（赶时间）；damp 纸潮不潮
 */
export function write(text, { hand = 'letter', size = 30, width = Infinity, line = 1.55, seed = 1, more = null, damp = 0, x = 0, y = 0, indent = 0 } = {}) {
  const h = { ...HANDS[hand], ...more }, MARK = /[\p{P}\p{S}]/u, r = rng(seed * 7919 + 17), Z = shelf.get(h.zh), L = shelf.get(h.en), s = [], fresh = [...text]
  const tilt = h.slant + r.n() * 0.025, rise = h.drift + r.n() * 0.006, big = 1 + r.n() * h.size * 0.5, wa = r.r(0, 7), wb = r.r(0.5, 0.9), PEN = h.w * mix(0.85, 1.12, h.press) * r.r(0.94, 1.06)
  let cx = indent * size, row = 0, T = 0, ink = r.r(0.6, 1), last = null, wander = 0, right = 0, spoilt = -9; const lead = size * line
  // 整封信里慢慢变的脾气：斜度、大小、词距各走各的；越写越累，行尾往上翘
  const slow = (k) => { const a = r.r(0, 7), b = r.r(0, 7), f = r.r(0.05, 0.11), g = r.r(0.17, 0.3); return (n) => (Math.sin(a + n * f) + 0.6 * Math.sin(b + n * g)) * k }, lean = slow(h.loose * 1.5), grow = slow(h.size * 0.55), air = slow(0.16); let at = 0
  const zh = [...text].filter((c) => WIDE.test(c)).length * 2 > text.length
  const unit = (ch) => (WIDE.test(ch) ? Z?.get(ch) ?? L?.get(ch) : L?.get(ch) ?? Z?.get(ch)), em = (ch) => size * big * (WIDE.test(ch) || !L?.has(ch) ? 1 : h.enSize)
  const next = () => { row++; cx = -r() * size * 0.12 + (row > 0 ? r.r(0, 0.1) * size * (1 - h.care) : 0); T += 0.35 + 0.3 * h.care; wander = 0; last = null; ink = Math.min(1, ink + 0.25) }
  const lay = (ch, { wreck = 0 } = {}) => {
    let g = unit(ch); if (!g) return
    if (g.alt && r() < 0.38) g = g.alt[Math.floor(r() * g.alt.length)]
    const W = WIDE.test(ch), S = em(ch) * (1 + r.n() * h.size * 0.8 + grow(++at)), k = W ? 1 : 0.6, pen = PEN * (W ? 1 : h.enW)
    // 整个字慢慢歪过去：两个长波，不在边上加毛刺
    const A = h.loose * (wreck ? 1.8 : 1) * k, tip = tilt + lean(at) + (h.tired ?? 0) * row * 0.012, f = Array.from({ length: 16 }, (_, i) => (i % 4 > 1 ? r.r(0, 7) : i < 8 ? r.r(1.6, 3.4) : r.r(4, 8.5))), rot = r.n() * A * 1.6, sx = 1 + r.n() * A * 1.6, sy = 1 + r.n() * A * 1.6
    wander = wander * 0.8 + r.n() * h.wave * 0.6; const base = row * lead + lead * 0.5 + size * 0.4 + (Math.sin(wa + (cx / size) * wb) * h.wave * 0.5 + wander) * size - cx * (rise + (h.tired ?? 0) * (0.006 * row + Math.max(0, cx / size - 6) * 0.0016)), wide = g.w * S * sx
    const to = ([a, b, c], j) => { let u = a - g.w / 2, v = b - 0.5; const U = u, V = v; u += A * (Math.sin(f[0] * V + f[1] * U * 0.6 + f[2]) + 0.55 * Math.sin(f[8] * U + f[9] * V + f[10]) + j[0]); v += A * (Math.sin(f[4] * U + f[5] * V * 0.6 + f[6]) + 0.55 * Math.sin(f[12] * V + f[13] * U + f[14]) + j[1]); const q = u * j[2] - v * j[3], z = u * j[3] + v * j[2]; const n = (q * sx - z * tip - z * rot) * S, m = (z * sy + q * rot) * S; return [cx + wide / 2 + n, base - 0.38 * S + m, c * S * pen] }
    const some = wreck ? Math.max(1, Math.round(g.s.length * wreck)) : g.s.length; T += last ? (W ? 0.05 : 0.02) + 0.1 * h.care * r() * (W ? 1 : 0.4) : 0
    for (let a = 0; a < some; a++) {
      const st = g.s[a], j = st.near ? [0, 0, 1, 0] : [r.n() * 0.8, r.n() * 0.8, 1 + r.n() * A * 1.6, r.n() * A * 1.8], turned = Math.cos(j[3]); j[2] *= turned
      let q = soft(curve(st.p.map((o) => to(o, j)), size * 0.035), Math.round(h.round * 5 * Math.min(1, h.v / 12))), n = q.length, len = 0
      if (h.shake) { const b = r.r(0, 9), w1 = r.r(0.7, 1.1), w2 = r.r(1.7, 2.6); let l = 0; q = q.map((o, i) => { const e = q[Math.min(n - 1, i + 1)], d = q[Math.max(0, i - 1)], X = e[0] - d[0], Y = e[1] - d[1], D = Math.hypot(X, Y) || 1; l += i ? Math.hypot(o[0] - d[0], o[1] - d[1]) : 0; const m = h.shake * size * (Math.sin(b + (l / size) * 22 * w1) + 0.6 * Math.sin(b * 3 + (l / size) * 22 * w2)); return [o[0] - (Y / D) * m, o[1] + (X / D) * m, o[2]] }) }
      // 轻重：起笔、中间、收笔；快的手收得尖
      const f0 = r.r(0.9, 1.1), quick = clamp(h.v / 22); q = q.map((o, i) => { const t = n > 1 ? i / (n - 1) : 0.5; return [o[0], o[1], Math.max(size * 0.006, o[2] * f0 * (1 + 0.1 * Math.sin(t * PI + 0.6)) * (t > 0.8 ? 1 - (t - 0.8) * 1.6 * quick : 1))] })
      const from = q[0], gap = last ? Math.hypot(from[0] - last[0], from[1] - last[1]) : 0, tie = last && !wreck && a && !MARK.test(ch) && (st.on || (r() < h.join && gap < S * 0.5 && gap > S * 0.05))
      if (tie && gap > size * 0.02) { const [px, py, pr] = last, thin = Math.min(pr, from[2]) * (st.on ? 0.75 : 0.42), bx = (px + from[0]) / 2 + (from[1] - py) * 0.1, by = (py + from[1]) / 2 - (from[0] - px) * 0.1; q = [...curve([[px, py, thin], [bx, by, thin * 0.8], [from[0], from[1], thin]], size * 0.04), ...q.slice(1)] }
      for (let i = 1; i < q.length; i++) len += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])
      if (!tie) T += last ? 0.018 + (Math.min(gap, size * 2) / size) * 0.11 / (h.v / 9) + 0.03 * h.care * r() : 0
      const wet = ink; ink -= (len / size) * 0.012 * (0.4 + h.dry); if (ink < 0.05 || r() < 0.004) ink = r.r(0.75, 1)
      const d = Math.max(0.025, len / size / h.v / r.r(0.85, 1.15)); s.push({ p: q, t0: T, t1: (T += d), wet, ch, k: s.length }); last = q[q.length - 1]
    }
    right = Math.max(right, cx + wide)
    if (wreck) { // 写坏了：划掉，接着写
      T += 0.25; for (let i = 0, m = r() < 0.5 ? 1 : 2; i < m; i++) { const Y = base - S * r.r(0.25, 0.5), q = curve([[cx + wide * r.r(-0.06, 0.05), Y + S * r.r(-0.05, 0.1), 0.02 * S * pen], [cx + wide * 0.5, Y + S * r.r(-0.03, 0.03), 0.026 * S * pen], [cx + wide * r.r(0.95, 1.06), Y - S * r.r(-0.03, 0.12), 0.016 * S * pen]], size * 0.05); s.push({ p: q, t0: T, t1: (T += 0.13), wet: ink, ch: '', k: s.length }); T += 0.05 }
      T += 0.15; last = null
    }
    cx += wide + (W ? h.gap + r.n() * 0.02 * (1 + h.size * 8) : h.gap * 0.3 + r.n() * 0.012) * size
  }
  for (let i = 0; i < fresh.length; i++) {
    const ch = fresh[i]
    if (ch === '\n') { next(); cx += indent * size; continue }
    if (ch === ' ' || ch === '\u3000') { cx += size * (ch === ' ' ? (h.space ?? 0.3) * h.enSize * (1 + r.n() * 0.25 + air(at) * 1.4) : 1); last = null; T += 0.04; continue }
    // 写不下就换行：西文整个词走，标点不放行首
    let need = 0; if (WIDE.test(ch)) { need = (unit(ch)?.w ?? 1) * em(ch); if (fresh[i + 1] && TAIL.test(fresh[i + 1])) need += 0.45 * size } else if (i === 0 || !fresh[i - 1].trim() || WIDE.test(fresh[i - 1])) for (let j = i; j < fresh.length && fresh[j].trim() && !WIDE.test(fresh[j]); j++) need += (unit(fresh[j])?.w ?? 0.4) * em(fresh[j])
    if (need && cx + need > width + size * 0.08 && !TAIL.test(ch)) next()
    if (h.slip && i - spoilt > 24 && r() < h.slip * (WIDE.test(ch) ? 1 : 0.25) && unit(ch)?.s.length > 2 && cx + need * 2.2 < width) { spoilt = i; lay(ch, { wreck: r.r(0.4, 0.8) }) }
    lay(ch); if (/[，、,;；]/.test(ch)) T += 0.12 + 0.2 * h.care; if (/[。！？.!?]/.test(ch)) T += 0.3 + 0.4 * h.care
  }
  for (const k of s) for (const o of k.p) ((o[0] += x), (o[1] += y))
  return { s, T, w: Math.min(width, right), h: (row + 1) * lead, x, y, ink: h.ink, pen: h.pen, dry: h.dry, damp, size, seed, zh }
}

// 一笔的外形：两边各让出半个笔宽，两头圆
function body(g, p, n, extra = 0) {
  const a = p[0]; if (n < 1 || p.length < 2) { g.moveTo(a[0] + a[2], a[1]); g.arc(a[0], a[1], a[2] + extra, 0, 2 * PI, true); return }
  const m = Math.min(p.length - 1, Math.floor(n)), k = n - m, q = p.slice(0, m + 1); if (k > 0.001 && p[m + 1]) q.push([0, 1, 2].map((i) => mix(p[m][i], p[m + 1][i], k)))
  const e = q.length - 1, N = q.map((o, i) => { const u = q[Math.max(0, i - 1)], v = q[Math.min(e, i + 1)], X = v[0] - u[0], Y = v[1] - u[1], D = Math.hypot(X, Y) || 1; return [-Y / D, X / D] })
  for (let i = 0; i <= e; i++) { const o = q[i], R = o[2] + extra; g[i ? 'lineTo' : 'moveTo'](o[0] + N[i][0] * R, o[1] + N[i][1] * R) }
  for (let i = e; i >= 0; i--) { const o = q[i], R = o[2] + extra; g.lineTo(o[0] - N[i][0] * R, o[1] - N[i][1] * R) }
  g.closePath(); for (const i of [0, e]) { const o = q[i]; g.moveTo(o[0] + o[2] + extra, o[1]); g.arc(o[0], o[1], o[2] + extra, 0, 2 * PI, true) }
  for (let i = 2; i < e - 1; i++) { const c = N[i - 1][0] * N[i][0] + N[i - 1][1] * N[i][1]; if (c < 0.75) { const o = q[i]; g.moveTo(o[0] + o[2] + extra, o[1]); g.arc(o[0], o[1], o[2] + extra, 0, 2 * PI, true) } } // 折角补圆；都朝一个方向转，不然会互相抵掉
}
const PENS = { nib: [0.9, 0.35, 0.5], ball: [0.88, 0.12, 0.35], pencil: [0.72, 0, 1], brush: [0.96, 0.12, 0.9], marker: [0.92, 0.1, 0.3] } // 浓，边上积的墨，干的时候露多少纸
function stroke(g, w, k, f = 1) {
  const p = k.p, n = f * (p.length - 1), r = rng(w.seed * 131 + k.k * 17 + 3), [al, edge, bare] = PENS[w.pen], dryness = clamp((0.42 - k.wet) / 0.42) * w.dry
  g.save(); g.fillStyle = g.strokeStyle = w.ink; g.lineCap = 'round'; g.lineJoin = 'round'
  if (w.damp) for (const [e, a] of [[0.05, 0.1], [0.025, 0.16]]) { g.globalAlpha = a * w.damp; g.beginPath(); body(g, p, n, e * w.size * w.damp); g.fill('nonzero') }
  g.globalAlpha = al * mix(1, 0.72, dryness) * r.r(0.94, 1.04 / Math.max(1, al)); g.beginPath(); body(g, p, n); g.fill('nonzero')
  if (edge) { g.globalAlpha = edge * k.wet * 0.5; g.lineWidth = w.size * 0.008; g.stroke() ; const o = p[Math.min(p.length - 1, Math.floor(n))]; if (f >= 1 && r() < 0.5) { g.globalAlpha = edge * k.wet; g.beginPath(); g.arc(o[0], o[1], o[2] * 0.85, 0, 7); g.fill() } }
  // 露出纸来：顺着笔走的几丝；铅笔是一粒一粒的
  g.globalCompositeOperation = 'destination-out'
  const grain = w.pen === 'pencil', thin = grain ? 0.22 + 0.4 * dryness : dryness * bare
  if (thin > 0.05 && p.length > 2) {
    const L = Math.max(2, Math.round((p.reduce((a, o) => a + o[2], 0) / p.length / w.size) * 90))
    for (let i = 0; i < L; i++) { const c = r.r(-0.92, 0.92), from = r() * n * 0.8, to = Math.min(n, from + r.r(0.15, 0.7) * (p.length - 1)); g.globalAlpha = thin * r.r(0.25, 0.8); g.lineWidth = w.size * (grain ? r.r(0.004, 0.008) : r.r(0.004, 0.012)); if (grain) g.setLineDash([w.size * r.r(0.004, 0.016), w.size * r.r(0.012, 0.04)]); g.beginPath(); for (let j = Math.floor(from); j <= to; j++) { const o = p[j], u = p[Math.max(0, j - 1)], v = p[Math.min(p.length - 1, j + 1)], X = v[0] - u[0], Y = v[1] - u[1], D = Math.hypot(X, Y) || 1; g[j === Math.floor(from) ? 'moveTo' : 'lineTo'](o[0] - (Y / D) * o[2] * c, o[1] + (X / D) * o[2] * c) } g.stroke() }
  }
  g.restore()
}
const sheet = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
/** 边写边看。draw(ctx, 第几秒) 画出写到这一秒的样子；返回笔尖 [x, y, 在不在纸上]。scale：一个单位几个像素；on(kind, 笔)：起笔 down、收笔 up，给声音用 */
export function live(w, { scale = 1, on = null } = {}) {
  const m = Math.ceil(w.size * 0.8), width = Math.ceil(w.w + w.x + 2 * m), height = Math.ceil(w.h + w.y + 2 * m), c = sheet(Math.ceil(width * scale), Math.ceil(height * scale)), g = c.getContext('2d'); g.scale(scale, scale); g.translate(m, m); /* 四周多留一点：有的笔画伸出行外 */ let i = 0, open_ = -1, c2 = null, g2 = null
  return { canvas: c, get done() { return i >= w.s.length }, draw(ctx, t) {
    let tip = null
    for (; i < w.s.length && w.s[i].t1 <= t; i++) { if (on && open_ !== i) on('down', w.s[i]); on?.('up', w.s[i]); stroke(g, w, w.s[i]) }
    ctx?.drawImage(c, -m, -m, width, height); const k = w.s[i]
    if (k && k.t0 < t) { if (open_ !== i) { open_ = i; on?.('down', k) } const f = (t - k.t0) / (k.t1 - k.t0), e = f * f * (3 - 2 * f) * 0.4 + f * 0.6; if (ctx) { if (!c2) { c2 = sheet(c.width, c.height); g2 = c2.getContext('2d'); g2.scale(scale, scale); g2.translate(m, m) } g2.clearRect(-m, -m, width, height); stroke(g2, w, k, e); ctx.drawImage(c2, -m, -m, width, height) } const o = k.p[Math.min(k.p.length - 1, Math.round(e * (k.p.length - 1)))]; tip = [o[0], o[1], 1] } else if (k) { const a = w.s[i - 1]?.p.at(-1) ?? k.p[0], b = k.p[0], u = w.s[i - 1] ? clamp((t - w.s[i - 1].t1) / (k.t0 - w.s[i - 1].t1 || 1)) : 1; tip = [mix(a[0], b[0], u), mix(a[1], b[1], u), 0] }
    return tip } }
}
/** 写好的样子，画到纸上 */
export function paint(ctx, w, { scale = 2 } = {}) { const v = live(w, { scale }); v.draw(ctx, Infinity) }
