// The skeleton of the hand: 22 angles in, one matrix per joint out. Angles in degrees: four per finger
// (knuckle, middle joint, end joint, spread), then the thumb (16 to 20) and the hollow of the palm (21).
const RAD = Math.PI / 180, F4 = ['index', 'middle', 'ring', 'little']
const mul = (a, b) => { const o = new Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o }
const tr = (a) => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]]
const app = (a, v) => [a[0] * v[0] + a[3] * v[1] + a[6] * v[2], a[1] * v[0] + a[4] * v[1] + a[7] * v[2], a[2] * v[0] + a[5] * v[1] + a[8] * v[2]]
const rx = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [1, 0, 0, 0, c, s, 0, -s, c] }
const ry = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [c, 0, -s, 0, 1, 0, s, 0, c] }
const rz = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [c, s, 0, -s, c, 0, 0, 0, 1] }
const EYE = [1, 0, 0, 0, 1, 0, 0, 0, 1]
/** half of the rotation m */
function half(m) {
  const a = Math.acos(Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2))) / 2; if (a < 1e-5) return EYE
  let x = m[5] - m[7], y = m[6] - m[2], z = m[1] - m[3]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l
  const c = Math.cos(a), s = Math.sin(a), k = 1 - c
  return [c + x * x * k, y * x * k + z * s, z * x * k - y * s, x * y * k - z * s, c + y * y * k, z * y * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k]
}
export class Rig {
  constructor(meta) {
    this.meta = meta; const n = meta.joints.length
    this.id = Object.fromEntries(meta.joints.map((k, i) => [k, i]))
    this.O = new Float64Array(n * 3); this.W = new Float64Array(n * 9); this.M = new Float32Array(n * 12)
    this.L = Object.fromEntries(Object.entries(meta.L).map(([k, v]) => [k, v.map((x) => x / 1e3)])); this.R = {}
    for (let i = 0; i < n; i++) this.set(i, EYE, [0, 0, 0])
  }
  set(i, m, t) { this.R[i] = [m, t]; const M = this.M, o = i * 12; for (let r = 0; r < 3; r++) (M[o + r * 4] = m[r], M[o + r * 4 + 1] = m[3 + r], M[o + r * 4 + 2] = m[6 + r], M[o + r * 4 + 3] = t[r]) }
  /** joint `name` stands at o with the axes w */
  put(name, o, w) {
    const i = this.id[name], b = this.meta.bones[name], m = mul(w, tr(b.r)), p = app(m, b.o)
    for (let k = 0; k < 3; k++) this.O[i * 3 + k] = o[k]
    for (let k = 0; k < 9; k++) this.W[i * 9 + k] = w[k]
    this.set(i, m, [o[0] - p[0], o[1] - p[1], o[2] - p[2]])
  }
  fk(q) {
    const B = this.meta.bones, id = this.id, step = (o, w, l) => [o[0] - w[6] * l, o[1] - w[7] * l, o[2] - w[8] * l]
    for (const [k, s] of [['mc4', 0.45], ['mc5', 1]]) { const m = rx(-q[21] * s), o = B[k].o, p = app(m, o); this.set(id[k], m, [o[0] - p[0], o[1] - p[1], o[2] - p[2]]) }
    F4.forEach((f, c) => {
      const [m, t] = c > 1 ? this.R[id[c === 2 ? 'mc4' : 'mc5']] : [EYE, [0, 0, 0]], b = B[f + 1], a = c * 4, L = this.L[f]
      let o = app(m, b.o).map((v, i) => v + t[i]), w = mul(mul(mul(m, b.k), ry(-q[a + 3])), rx(-q[a]))
      this.put(f + 1, o, w); o = step(o, w, L[0]); w = mul(w, rx(-q[a + 1])); this.put(f + 2, o, w); o = step(o, w, L[1]); w = mul(w, rx(-q[a + 2])); this.put(f + 3, o, w)
    })
    const b = this.meta.thumbBend, L = this.L.thumb
    let o = B.thumb0.o, w = mul(mul(mul(B.thumb0.k, ry(q[17])), rx(-q[16])), rz(-q[18]))
    this.put('thumb0', o, w); o = step(o, w, L[0]); w = mul(mul(w, ry(b[0])), rx(-(q[19] + b[1]))); this.put('thumb1', o, w); o = step(o, w, L[1]); w = mul(w, rx(-(q[20] + b[2]))); this.put('thumb2', o, w)
    // a half-way bone at every joint keeps the outside of the bend from collapsing
    F4.forEach((f, c) => { const a = c === 2 ? 'mc4' : c === 3 ? 'mc5' : 'hand'; this.mid(f + 'h1', a, f + 1), this.mid(f + 'h2', f + 1, f + 2), this.mid(f + 'h3', f + 2, f + 3) })
    this.mid('thumbh0', 'hand', 'thumb0'); this.mid('thumbh1', 'thumb0', 'thumb1'); this.mid('thumbh2', 'thumb1', 'thumb2')
  }
  mid(h, a, b) { const i = this.id[b], A = this.R[this.id[a]][0], m = mul(A, half(mul(tr(A), this.R[i][0]))), p = app(m, this.meta.bones[b].o), O = this.O; this.set(this.id[h], m, [O[i * 3] - p[0], O[i * 3 + 1] - p[1], O[i * 3 + 2] - p[2]]) }
  /** forearm: rest along +z, turned toward `to` (hand space) about the wrist, within what a wrist can do */
  arm(to) {
    let f = Math.atan2(to[1], to[2]), d = Math.atan2(to[0], Math.hypot(to[1], to[2])); f = Math.max(-1.05, Math.min(1.05, f)); d = Math.max(-0.45, Math.min(0.5, d))
    const m = mul(rx(-f / RAD), ry(d / RAD)), id = this.id; for (const k of ['fore0', 'fore1', 'fore']) this.set(id[k], m, [0, 0, 0]); this.set(id.wristh, half(m), [0, 0, 0])
  }
  /** how far each joint is bent, 0..1, for the correction of the skin (order: three per finger, thumb last) */
  flex(q, out) { const n = this.meta.flexRef, r = (e) => (e < 0 ? 0 : e > 1 ? Math.min(e, 1.1) : 1 - (1 - e) ** 1.7); for (let i = 0; i < 4; i++) for (let a = 0; a < 3; a++) out[i * 3 + a] = r(q[i * 4 + a] / n[i][a]); out[12] = r(q[16] / n[4][0]); out[13] = r(q[19] / n[4][1]); out[14] = r(q[20] / n[4][2]); return out }
}
export function readHand(buf) {
  const d = new DataView(buf), n = d.getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), at = 8 + n
  const get = (k, C) => new C(buf, at + meta.buf[k][0], meta.buf[k][1])
  return { meta, pos: get('pos', Uint16Array), nor: get('nor', Int8Array), dpos: get('dpos', Int8Array), dnor: get('dnor', Int8Array), uv: get('uv', Uint16Array), wi: get('wi', Uint8Array), ww: get('ww', Uint8Array), flex: get('flex', Uint8Array), ao: get('ao', Uint8Array), idx: get('idx', Uint16Array) }
}
