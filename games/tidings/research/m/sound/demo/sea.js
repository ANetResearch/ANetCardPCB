// The stand-in sea of this page: three bands of filtered noise that rise and fall on slow swells. One class for both places, as in the game:
// loaded into the sound thread it registers a processor, loaded into the page it can be called there as well.
class Sea {
  constructor(sr) { Object.assign(this, { sr, s: 20261227, lo: 0, lo2: 0, a: 0, b: 0, hp: 0, n: 0, e: [0, 0, 0], to: [0.5, 0.5, 0.5], from: [0.5, 0.5, 0.5] }) }
  rnd() { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return s / 2147483648 }
  process(out) {
    const { sr } = this, k = (f) => 1 - Math.exp((-2 * Math.PI * f) / sr), k1 = k(160), k2 = k(620), k3 = k(2300), T = [0.11, 0.17, 0.29]
    for (let i = 0; i < out.length; i++) {
      if (!(this.n & 63)) for (let j = 0; j < 3; j++) { let u = this.e[j] + (T[j] * 64) / sr; if (u >= 1) { u -= 1; this.from[j] = this.to[j]; this.to[j] = 0.5 + 0.5 * this.rnd() } this.e[j] = u; const w = u * u * (3 - 2 * u); this['g' + j] = 0.3 + 0.7 * (this.from[j] + (this.to[j] - this.from[j]) * w) }
      this.n++; const x = this.rnd()
      this.lo += (x - this.lo) * k1; this.a += (x - this.a) * k2; this.b += (this.a - this.b) * k1; this.hp += (x - this.hp) * k3
      out[i] = GAIN * (1.5 * this.lo * this.g0 + 1.1 * (this.a - this.b) * this.g1 + 0.16 * (x - this.hp) * this.g2)
    }
  }
}
const GAIN = 0.197 // brings the mean level to -35 dB(A), the level of the sea measured on the beach
if (typeof registerProcessor === 'function') {
  registerProcessor('sea', class extends AudioWorkletProcessor { k = new Sea(sampleRate); process(_, [[o]]) { this.k.process(o); return true } })
  // The probe sits behind the sea, in the sound thread, and looks at every block of 128 samples. Noise is never exactly zero and never the same twice:
  // a block of zeros is silence (1), a block equal to the one 2048 or 4096 samples before is an old buffer played again (2).
  registerProcessor('probe', class extends AudioWorkletProcessor {
    q = []; on = false; n = 0; ring = Array.from({ length: 33 }, () => new Float32Array(128))
    constructor() { super(); this.port.onmessage = () => { this.on = false; this.n = 0 } }
    process([[i]], [[o]]) {
      let p = 0; if (i) for (let n = 0; n < i.length; n++) { o[n] = i[n]; const v = Math.abs(i[n]); if (v > p) p = v }
      if (p > 0) this.on = true; if (!this.on) return true
      const same = (d) => { if (this.n < d) return false; const r = this.ring[(this.n - d) % 33]; for (let n = 0; n < 128; n += 7) if (r[n] !== i[n]) return false; return true }
      const bad = p === 0 ? 1 : same(16) || same(32) ? 2 : 0; if (i) this.ring[this.n % 33].set(i); this.n++
      this.q.push([p, bad]); if (this.q.length === 8) { this.port.postMessage([currentTime + 128 / sampleRate, this.q]); this.q = [] }
      return true
    }
  })
} else globalThis.Sea = Sea
