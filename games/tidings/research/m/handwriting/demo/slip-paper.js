// 纸：底色、纤维、水渍、折痕、鱼鳞、撕口；印泥、复写粉、指印。单位都是毫米。
import { rng } from './slip-pen.js'
const can = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
let grains = null
// 纸纹：一次做好，处处取用
function grain() {
  if (grains) return grains; const c = can(512, 512), g = c.getContext('2d'), d = g.createImageData(512, 512), r = rng(5), f = new Float32Array(512 * 512)
  for (let i = 0; i < f.length; i++) f[i] = r() - 0.5
  for (let i = 0; i < f.length; i++) { const v = 246 + 15 * (f[i] * 0.45 + (f[(i + 1) % f.length] + f[(i + 512) % f.length] + f[(i + 513) % f.length]) * 0.2); d.data.set([v, v, v, 255], i * 4) }
  g.putImageData(d, 0, 0); g.globalAlpha = 0.1; g.lineWidth = 0.7
  for (let i = 0; i < 900; i++) { const x = r() * 512, y = r() * 512, a = r() * 7, l = 5 + r() * 16; g.strokeStyle = r() < 0.5 ? '#8a8878' : '#fff'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, x + Math.cos(a + 0.5) * l, y + Math.sin(a + 0.5) * l); g.stroke() }
  return (grains = c)
}
let blots = null
function blot() { if (blots) return blots; const c = can(256, 256), g = c.getContext('2d'), r = rng(9); for (let k = 0; k < 2600; k++) { const s = r() ** 3 * 5 + 0.5; g.globalAlpha = r.r(0.15, 0.8); g.beginPath(); g.ellipse(r() * 256, r() * 256, s, s * r.r(0.5, 1), r() * 3, 0, 7); g.fill() } return (blots = c) }
/** 撕口与裁边：edge 是打孔线所在的边 */
export function outline(w, h, { edge = 'left', seed = 1, torn = true } = {}) {
  const p = new Path2D(), r = rng(seed + 77), bite = 0.28, step = 1.05, pt = []
  const side = (x0, y0, x1, y1, on) => { const n = on && torn ? Math.round(Math.hypot(x1 - x0, y1 - y0) / step) * 2 : 1, nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny); for (let i = 0; i < n; i++) { const t = i / n, k = on && torn ? (i % 2 ? bite : 0) + r() * 0.16 : 0; pt.push([x0 + (x1 - x0) * t + (nx / l) * k, y0 + (y1 - y0) * t + (ny / l) * k]) } }
  side(0, 0, w, 0, edge === 'top'); side(w, 0, w, h, edge === 'right'); side(w, h, 0, h, edge === 'bottom'); side(0, h, 0, 0, edge === 'left')
  pt.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p
}
export function stock(g, w, h, { tone = '#f4f3ec', seed = 1, thin = 0 } = {}) {
  const r = rng(seed * 3 + 1); g.fillStyle = tone; g.fillRect(-1, -1, w + 2, h + 2); g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.8; g.translate(-r() * 40, -r() * 40); g.scale(0.11, 0.11)
  const c = grain(); for (let y = 0; y < (h + 41) / 0.11; y += 512) for (let x = 0; x < (w + 41) / 0.11; x += 512) g.drawImage(c, x, y); g.restore()
  for (let i = 0; i < 5; i++) { const x = r() * w, y = r() * h, s = r.r(20, 55), a = g.createRadialGradient(x, y, 0, x, y, s); a.addColorStop(0, i % 2 ? `rgba(110,104,80,${0.035 + thin})` : 'rgba(255,255,255,.18)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h) }
}
/** 用过的样子：水渍、折痕、一片鱼鳞。印好、写好以后再加 */
export function wear(g, w, h, { seed = 1, water = 1, fold = 0, scale = 0, at } = {}) {
  const r = rng(seed * 11 + 5); g.save(); g.globalCompositeOperation = 'multiply'
  for (let i = 0; i < water; i++) {
    const x = r() < 0.5 ? r.r(-4, w * 0.16) : r.r(w * 0.8, w + 4), y = r.r(h * 0.5, h), s = r.r(5, 11), p = new Path2D(), a = [r() * 6, r() * 6, r() * 6]
    for (let k = 0; k <= 90; k++) { const t = (k / 90) * Math.PI * 2, l = s * (1 + 0.14 * Math.sin(t * 2 + a[0]) + 0.07 * Math.sin(t * 5 + a[1]) + 0.025 * Math.sin(t * 13 + a[2])); p[k ? 'lineTo' : 'moveTo'](x + Math.cos(t) * l * 1.2, y + Math.sin(t) * l) }
    p.closePath(); g.fillStyle = 'rgba(140,140,120,.06)'; g.fill(p); g.save(); g.clip(p); g.strokeStyle = 'rgba(118,112,84,.07)'; g.lineWidth = 1.5; g.stroke(p); g.strokeStyle = 'rgba(108,102,74,.13)'; g.lineWidth = 0.45; g.stroke(p); g.restore()
  }
  g.restore()
  for (let i = 0; i < fold; i++) { const v = i % 2 === 0, m = (v ? w : h) * r.r(0.47, 0.53), a = v ? g.createLinearGradient(m - 5, 0, m + 5, 0) : g.createLinearGradient(0, m - 5, 0, m + 5); a.addColorStop(0, 'rgba(60,56,44,0)'); a.addColorStop(0.3, 'rgba(60,56,44,.02)'); a.addColorStop(0.49, 'rgba(60,56,44,.08)'); a.addColorStop(0.505, 'rgba(255,255,255,.34)'); a.addColorStop(0.56, 'rgba(255,255,255,.1)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h) }
  if (scale) { const [x, y] = at ?? [w * r.r(0.55, 0.9), h * r.r(0.1, 0.9)]; fishScale(g, x, y, r.r(2.6, 3.4), r() * 6) }
}
function fishScale(g, x, y, s, a) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(40,44,46,.2)'; g.beginPath(); g.ellipse(0.35, 0.5, s, s * 0.86, 0, 0, 7); g.fill()
  const f = g.createLinearGradient(-s, -s, s, s); f.addColorStop(0, 'rgba(255,255,255,.75)'); f.addColorStop(0.45, 'rgba(196,210,214,.55)'); f.addColorStop(0.6, 'rgba(238,222,214,.55)'); f.addColorStop(1, 'rgba(150,168,176,.6)'); g.fillStyle = f; g.beginPath(); g.ellipse(0, 0, s, s * 0.86, 0, 0, 7); g.fill()
  g.strokeStyle = 'rgba(90,108,116,.28)'; g.lineWidth = 0.09; for (let k = 1; k < 9; k++) { g.beginPath(); g.ellipse(-s * 0.25, 0, (s * k) / 11, (s * 0.86 * k) / 10, 0, 0, 7); g.stroke() } g.strokeStyle = 'rgba(80,92,98,.5)'; g.lineWidth = 0.14; g.beginPath(); g.ellipse(0, 0, s, s * 0.86, 0, 0, 7); g.stroke(); g.restore()
}
/** 印泥：先画在一张透明纸上，再按颗粒掉色，正片叠底盖上去 */
export function press(g, w, h, k, draw, { alpha = 0.9, lack = 0.5, seed = 1 } = {}) {
  const c = can(w * k, h * k), q = c.getContext('2d'); q.scale(k, k); draw(q); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-out'; q.globalAlpha = lack; const r = rng(seed), b = blot(), s = k * 0.16; q.scale(s, s); q.translate(-r() * 200, -r() * 200); for (let y = 0; y < c.height / s + 200; y += 256) for (let x = 0; x < c.width / s + 200; x += 256) q.drawImage(b, x, y)
  g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = alpha; g.drawImage(c, 0, 0, w, h); g.restore()
}
/** 一枚拇指印（竖着，宽约 15 毫米） */
export function thumb(g, x, y, turn, color = [84, 42, 150], seed = 1, s = 1) {
  const W = 170, H = 236, c = can(W, H), q = c.getContext('2d'), d = q.createImageData(W, H), r = rng(seed), n = [r() * 6, r() * 6, r() * 6, r() * 6]
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i - W / 2) / (W / 2), v = (j - H * 0.52) / (H / 2), e = Math.hypot(u, v); if (e > 1) continue
    const wu = u + 0.05 * Math.sin(v * 5 + n[0]) + 0.02 * Math.sin(v * 17 + n[1]), wv = v + 0.05 * Math.sin(u * 5 + n[2]), cy = wv - 0.02, loop = cy > 0.1 ? Math.hypot(wu * 1.02, (cy - 0.1) * 0.34) : Math.hypot(wu, (cy - 0.1) * 0.92), arch = Math.max(0, cy - 0.45) * 1.1 // 中间一个斗，下边渐渐平成弓
    let m = Math.sin((loop + arch * (1 - Math.abs(wu)) * 0.9) * 62 + Math.sin(u * 9 + v * 7 + n[3]) * 0.7) * 0.5 + 0.5; m = Math.min(1, Math.max(0, (m - 0.36) * 3.2))
    const patch = 0.62 + 0.38 * Math.sin(u * 3.1 + n[1]) * Math.sin(v * 2.7 + n[0]), a = m * patch * Math.min(1, (1 - e) * 3.6) * (0.72 + 0.28 * r()) * (r() < 0.05 ? 0.2 : 1); d.data.set([...color, Math.max(0, a) * 215], (j * W + i) * 4)
  }
  q.putImageData(d, 0, 0); g.save(); g.translate(x, y); g.rotate(turn); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.85; g.drawImage(c, -7.4 * s, -10.2 * s, 14.8 * s, 20.4 * s); g.restore()
}
/** 复写纸蹭上去的粉 */
export function smudge(g, w, h, seed = 1, color = '92,56,160') {
  const r = rng(seed + 40); g.save(); g.globalCompositeOperation = 'multiply'
  for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h, s = r.r(6, 26), a = g.createRadialGradient(x, y, 0, x, y, s); a.addColorStop(0, `rgba(${color},${r.r(0.02, 0.075)})`); a.addColorStop(1, `rgba(${color},0)`); g.fillStyle = a; g.save(); g.translate(x, y); g.rotate(r() * 3); g.scale(1, r.r(0.25, 0.7)); g.translate(-x, -y); g.fillRect(x - s, y - s, s * 2, s * 2); g.restore() }
  g.strokeStyle = `rgba(${color},.1)`; g.lineWidth = 0.3; for (let i = 0; i < 5; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.r(6, 22), y + r.r(-3, 3)); g.stroke() }
  g.restore()
}
