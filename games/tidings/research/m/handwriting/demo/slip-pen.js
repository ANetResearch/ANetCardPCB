// 写字：把一行字变成一笔一笔，有先后、有轻重、每次不一样，再按时间画到纸上。
import { letter } from './slip-glyphs.js'
export const rng = (seed) => { let a = (seed * 2654435761) >>> 0; const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; f.r = (lo, hi) => lo + (hi - lo) * f(); f.n = () => (f() + f() + f() - 1.5) / 1.5; return f }
const han = new Map()
/** 汉字与假名的笔画中线：{ 字: [[x,y,x,y…]…] }，0…1000 的整数，y 向下 */
export const learn = (table) => { for (const k in table) han.set(k, table[k].map((s) => { const p = []; for (let i = 0; i < s.length; i += 2) p.push([s[i] / 1000, s[i + 1] / 1000, false]); return p })) }
export const knows = (ch) => ch === ' ' || han.has(ch) || !!letter(ch)
const isHan = (ch) => /[\u3040-\u30ff\u3400-\u9fff々]/.test(ch)
// 几种手：slant 斜，rise 往右上走，wob 抖，join 连笔，fast 快慢，w 笔粗（毫米），press 轻重，wide 宽窄，gap 字距，round 圆，eu 欧洲写法
export const HANDS = {
  hawker: { slant: 0.1, rise: 0.045, wob: 0.022, join: 0.62, round: 0.5, w: 0.42, press: 0.9, wide: 0.94, gap: 0.02, fast: 1.2 }, // 鱼行里写了二十年
  clerk: { slant: 0.02, rise: 0.012, wob: 0.01, join: 0.08, round: 0.16, w: 0.34, press: 0.7, wide: 0.96, gap: 0.05, fast: 1 }, // 日本，一格一格
  dock: { slant: 0.12, rise: 0.012, wob: 0.02, join: 0.1, round: 0.3, w: 0.46, press: 1, wide: 1.02, gap: 0.07, fast: 1.2, caps: true }, // 美国码头，大写字母
  shop: { slant: 0.24, rise: 0.02, wob: 0.022, join: 0.3, round: 0.45, w: 0.42, press: 0.85, wide: 0.92, gap: 0.0, fast: 1.25, eu: true }, // 欧洲鱼店
  plain: { slant: 0.12, rise: 0.01, wob: 0.02, join: 0.15, round: 0.35, w: 0.4, press: 0.85, wide: 0.96, gap: 0.03, fast: 1.1 },
}
// 点连成弧（Catmull-Rom），折角处断开
function curve(p, step) {
  const out = []; let from = 0
  const run = (q) => {
    if (q.length === 1) return out.push(q[0].slice(0, 2))
    for (let i = 0; i < q.length - 1; i++) {
      const a = q[i - 1] ?? q[i], b = q[i], c = q[i + 1], d = q[i + 2] ?? c, n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step))
      for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, u = t * t, v = u * t; out.push([0, 1].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * v))) }
    }
  }
  for (let i = 1; i < p.length; i++) if (p[i][2]) { run(p.slice(from, i)); from = i }
  run(p.slice(from)); return out
}
const soft = (p, k) => { if (k <= 0 || p.length < 4) return p; let q = p; for (let r = 0; r < Math.round(k * 10); r++) q = q.map((a, i) => (i && i < q.length - 1 ? [(q[i - 1][0] + 2 * a[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * a[1] + q[i + 1][1]) / 4] : a)); return q }
/**
 * 写一行。x、y 是基线左端（毫米），size 是大写或数字的字高（毫米），汉字边长取 size×1.18。
 * 返回 { s: [{p:[[x,y,重]…], len}], len, w }，len 是笔走的路，供计时。
 */
export function write(text, { x = 0, y = 0, size = 5, hand = 'plain', seed = 1, width = 0, align = 'left', big = 1, turn = 0 } = {}) {
  const h = typeof hand === 'string' ? HANDS[hand] : hand, r = rng(seed * 7919 + 13), s = []; let cx = 0
  const drift = r.r(0, 6), str = h.caps ? text.toUpperCase() : text, em = size * 1.18
  for (const ch of str) {
    if (ch === ' ') { cx += size * (isHan(str[0] ?? '') ? 0.3 : 0.42); continue }
    const H = isHan(ch) && han.get(ch), L = !H && letter(ch, h.eu)
    if (!H && !L) { cx += size * 0.5; continue }
    const k = 1 + r.n() * 0.06, S = (H ? em : size) * k, tilt = r.n() * (H ? 0.035 : 0.05), dy = Math.sin(drift + cx * 0.13) * size * 0.03 + r.n() * size * 0.025
    const form = H || L.forms[Math.floor(r() * L.forms.length)], w0 = H ? 1 : L.w, w = w0 * h.wide, gx = r.n() * h.wob, gy = r.n() * h.wob
    const bend = [r.r(0, 6), r.r(0, 6), r.r(3, 6), r.r(3, 6)]
    const put = ([u, v], j) => { // 字内坐标 → 纸上
      const a = u - w0 / 2, b = H ? v - 0.86 : v - 1
      const wx = Math.sin(bend[0] + v * bend[2] + j) * h.wob * 0.9, wy = Math.sin(bend[1] + u * bend[3] + j * 1.7) * h.wob * 0.9
      let px = (a * h.wide + wx + gx - b * h.slant), py = b + wy + gy - (H ? a * h.rise * 2.2 : 0)
      const c = Math.cos(tilt), d = Math.sin(tilt), q = px * c - (py + 0.4) * d, z = px * d + (py + 0.4) * c - 0.4
      return [cx + w * S / 2 + q * S, z * S + dy - (cx * h.rise)]
    }
    let last = null
    form.forEach((st, j) => {
      let p = st
      if (H && h.join > 0.3) { // 行笔：收笔朝着下一笔的起笔偏一点
        const nx = form[j + 1]; p = st.map((a) => a.slice())
        if (nx && r() < h.join) { const e = p[p.length - 1], f = nx[0], d = Math.hypot(f[0] - e[0], f[1] - e[1]); if (d < 0.5) { e[0] += (f[0] - e[0]) * 0.13; e[1] += (f[1] - e[1]) * 0.13 } }
      }
      let q = soft(curve(p, 0.03), h.round * (H ? 0.7 : 0.4)).map((a) => put(a, j)), n = q.length
      const heavy = h.press * r.r(0.88, 1.1)
      const link = last && r() < h.join * (H ? 1 : 0.5) && Math.hypot(q[0][0] - last[0], q[0][1] - last[1]) < S * (H ? 0.42 : 0.3)
      const pts = q.map(([a, b], i) => { const t = n > 1 ? i / (n - 1) : 0; return [a, b, heavy * (0.72 + 0.34 * Math.sin(Math.min(1, t * 1.25 + 0.2) * 2.6)) * (t > 0.86 ? 1 - (t - 0.86) * (H ? 2.4 : 1.6) : 1)] })
      if (link) { const a = last, b = q[0], m = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.08, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.08]; const l = curve([[...a, false], [...m, false], [...b, false]], S * 0.03).map((c, i, arr) => [c[0], c[1], heavy * (0.2 + 0.25 * Math.abs(i / arr.length - 0.5))]); s[s.length - 1].p.push(...l, ...pts) } else s.push({ p: pts })
      last = q[n - 1]
    })
    cx += (w + (H ? h.gap * 0.6 : h.gap) + r.n() * 0.02) * S
  }
  // 放不下就写小一点、挤一点
  const fit = width && cx > width ? width / cx : 1, off = align === 'right' ? -cx * fit : align === 'center' ? (-cx * fit) / 2 : 0, fy = fit < 1 ? Math.max(fit, 0.6 + 0.4 * fit) : 1
  const c = Math.cos(turn), d = Math.sin(turn); let len = 0, px = null
  for (const k of s) { k.p = k.p.map(([a, b, f]) => { const u = a * fit + off, v = b * fy; return [x + u * c - v * d, y + u * d + v * c, f] }); k.len = 0; for (let i = 1; i < k.p.length; i++) k.len += Math.hypot(k.p[i][0] - k.p[i - 1][0], k.p[i][1] - k.p[i - 1][1]); k.air = px ? Math.min(size, Math.hypot(k.p[0][0] - px[0], k.p[0][1] - px[1])) * 0.5 : 0; px = k.p[k.p.length - 1]; len += k.len + k.air }
  return { s, len, w: cx * fit, pen: h.w * big, size }
}
/** 自由的一笔（签名、圈、勾） */
export function sketch(strokes, { x = 0, y = 0, size = 10, pen = 0.42, press = 0.9, seed = 1 } = {}) {
  const r = rng(seed * 31 + 7); let len = 0
  const s = strokes.map((st) => { const q = curve(st.map((a) => [a[0] + r.n() * 0.02, a[1] + r.n() * 0.02, a[2]]), 0.03), n = q.length, p = q.map(([a, b], i) => [x + a * size, y + b * size, press * (0.55 + 0.45 * Math.sin((i / n) * Math.PI))]); let l = 0; for (let i = 1; i < n; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); len += l; return { p, len: l, air: 0 } })
  return { s, len, w: size, pen, size }
}
/** 画出前 t（0…1）的路。g 的单位是毫米。ink 颜色；kind：ball 圆珠笔，carbon 复写 */
export function ink(g, w, t = 1, color = '#1f3fa8', kind = 'ball', seed = 1) {
  const r = rng(seed + w.s.length * 3), upto = w.len * t; let gone = 0, tip = null
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineCap = 'round'; g.lineJoin = 'round'
  for (const k of w.s) {
    gone += k.air; if (gone >= upto) break
    const p = k.p; let a = p[0]; const phase = r() * 9
    if (p.length === 1 || k.len < w.pen * 0.6) { g.globalAlpha = kind === 'ball' ? 0.86 : 0.7; g.beginPath(); g.arc(a[0], a[1], w.pen * 0.62, 0, 7); g.fill() }
    for (let i = 1; i < p.length; i++) {
      const b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (gone + l > upto && t < 1) { gone = upto; break }
      const f = (a[2] + b[2]) / 2, skip = Math.sin(gone * 1.9 + phase) * Math.sin(gone * 0.61 + phase * 2)
      if (kind === 'ball') { g.lineWidth = w.pen * (0.5 + 0.62 * f); g.globalAlpha = Math.max(0.12, Math.min(0.96, 0.34 + 0.66 * f - (skip > 0.72 ? 0.22 : 0))) } else { g.lineWidth = w.pen * (0.85 + 0.75 * f); g.globalAlpha = Math.max(0.06, 0.2 + 0.62 * f + skip * 0.16) }
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); a = b; gone += l; tip = b
    }
    if (gone >= upto && t < 1) break
  }
  g.restore(); return tip
}
