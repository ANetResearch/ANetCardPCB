// The few vector and matrix operations the solver needs, with the names of three.js.
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this }
  copy(v) { return this.set(v.x, v.y, v.z) }
  clone() { return new Vector3(this.x, this.y, this.z) }
  add(v) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z) }
  sub(v) { return this.set(this.x - v.x, this.y - v.y, this.z - v.z) }
  subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z) }
  addScaledVector(v, k) { return this.set(this.x + v.x * k, this.y + v.y * k, this.z + v.z * k) }
  multiplyScalar(k) { return this.set(this.x * k, this.y * k, this.z * k) }
  divideScalar(k) { return this.multiplyScalar(1 / k) }
  negate() { return this.multiplyScalar(-1) }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z }
  length() { return Math.hypot(this.x, this.y, this.z) }
  normalize() { return this.divideScalar(this.length() || 1) }
  crossVectors(a, b) { return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x) }
  setY(y) { this.y = y; return this }
  applyMatrix4(m) { const e = m.elements, { x, y, z } = this; return this.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]) }
  transformDirection(m) { const e = m.elements, { x, y, z } = this; return this.set(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z).normalize() }
  setFromMatrixPosition(m) { const e = m.elements; return this.set(e[12], e[13], e[14]) }
}
class Matrix4 {
  elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  copy(m) { for (let i = 0; i < 16; i++) this.elements[i] = m.elements[i]; return this }
  /** rigid transforms only */
  invert() {
    const e = this.elements, [a, b, c, , d, f, g, , h, i, j, , x, y, z] = e
    this.elements = [a, d, h, 0, b, f, i, 0, c, g, j, 0, -(a * x + b * y + c * z), -(d * x + f * y + g * z), -(h * x + i * y + j * z), 1]
    return this
  }
}
export const T = { Vector3, Matrix4 }
