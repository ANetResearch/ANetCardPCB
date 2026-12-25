// Any sample rate -> 16 kHz, piece by piece: a windowed sinc with a table of 64 phases. Used by the worklet and by its fallback.
export const RATE = 16000;
const PHASES = 64;

export class Resampler {
  constructor(from, to = RATE) {
    this.step = from / to;                                  // input samples per output sample
    const cut = Math.min(1, to / from) * 0.94, half = Math.ceil(14 / cut);
    this.half = half; this.taps = half * 2;
    this.table = new Float32Array((PHASES + 1) * this.taps);
    for (let p = 0; p <= PHASES; p++) {
      let sum = 0; const row = p * this.taps;
      for (let i = 0; i < this.taps; i++) {
        const x = i - half + 1 - p / PHASES, a = Math.PI * x * cut, w = Math.cos((Math.PI * x) / (2 * (half + 1)));
        sum += (this.table[row + i] = (Math.abs(a) < 1e-9 ? 1 : Math.sin(a) / a) * w * w);
      }
      for (let i = 0; i < this.taps; i++) this.table[row + i] /= sum;
    }
    this.rest = new Float32Array(this.taps); this.kept = half - 1; this.at = 0;   // silence before the first sample
  }

  push(input) {
    if (this.step === 1) return input.slice();
    const x = new Float32Array(this.kept + input.length);
    x.set(this.rest.subarray(0, this.kept)); x.set(input, this.kept);
    const last = x.length - this.taps, n = Math.max(0, Math.floor((last - this.at) / this.step) + 1), y = new Float32Array(n), { table, taps } = this;
    for (let k = 0; k < n; k++) {
      const t = this.at + k * this.step, i0 = Math.floor(t), f = (t - i0) * PHASES, p = Math.floor(f), g = f - p, a = p * taps, b = a + taps;
      let s = 0;
      if (g < 1e-6) for (let i = 0; i < taps; i++) s += x[i0 + i] * table[a + i];
      else for (let i = 0; i < taps; i++) s += x[i0 + i] * (table[a + i] * (1 - g) + table[b + i] * g);
      y[k] = s;
    }
    const next = this.at + n * this.step, drop = Math.min(Math.floor(next), x.length);
    this.at = next - drop; this.kept = x.length - drop;
    if (this.kept > this.rest.length) this.rest = new Float32Array(this.kept * 2);
    this.rest.set(x.subarray(drop));
    return y;
  }
}

// Collects samples into blocks of a fixed length.
export class Blocks {
  constructor(size, out) { this.size = size; this.out = out; this.buf = new Float32Array(size); this.n = 0; }
  push(y) {
    for (let i = 0; i < y.length;) {
      const m = Math.min(this.size - this.n, y.length - i);
      this.buf.set(y.subarray(i, i + m), this.n); this.n += m; i += m;
      if (this.n === this.size) { this.out(this.buf); this.buf = new Float32Array(this.size); this.n = 0; }
    }
  }
}
