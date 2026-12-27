// The section of a splash: 320 x 180 cells of one millimetre, computed in WebAssembly (source: a small C file, the scheme of our solver on the graphics card).
const w = 320, h = 180, api = (await WebAssembly.instantiate(await (await fetch(new URL('lattice.wasm', import.meta.url))).arrayBuffer(), {})).instance.exports
export class Lattice {
  constructor() { Object.assign(this, { w, h, dt: 4e-5, br: 13, rate: 0, slow: 0, busy: 0 }); this.B = new Float32Array(api.memory.buffer, api.ball.value, 8); this.start('ball') }
  get bx() { return this.B[0] } get by() { return this.B[1] } get on() { return this.B[4] > .5 }
  start(kind) { api.start(kind === 'ball' ? 0 : 1); this.time = 0; this.seen = [this.B[0] + 20, 84] }
  grab(x, y) { if (!this.on) { this.B.set([x, Math.max(y, 118), 0, 0, 1]) } this.move(x, y); this.B[7] = 1 }
  move(x, y) { this.B[5] = x; this.B[6] = y } free() { this.B[7] = 0 }
  look() { const s = this.seen, a = Math.min(w - 12, Math.max(12, this.on ? this.bx + 20 : w / 2 + 20)); s[0] += (a - s[0]) * .1; s[1] += (Math.min(h - 8, Math.max(8, api.level(Math.round(s[0])))) - s[1]) * .06; return s }
  run(k) { const t = performance.now(), c = api.run(k), e = performance.now(), q = (c / Math.max(e - t, .02)) * 1000; this.time += k * this.dt; this.cost = e - t; this.rate = this.rate ? this.rate * .95 + q * .05 : q; if (this.at && e - this.at < 200) { const v = (e - this.at) / 1000 / (k * this.dt); this.sm = this.sm ? this.sm * .95 + v * .05 : v; this.slow = Math.round(this.sm) } this.at = e }
  image() { return new Uint8Array(api.memory.buffer, api.image(), w * h * 2) }
}
export const probe = api
