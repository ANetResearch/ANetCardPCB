// The thump of the game: a fish landing on a deck, computed from the modes of the deck, one wet slap of the body and small loose parts. No recording.
// Same code as in the game (render, loud, DECK), with the comments translated and one deck added.
// m: modes [hertz, decay in seconds, amount]; wet: the body [centre, decay, amount]; soft: length of the contact in ms; rattle: loose parts;
// glide: how far the pitch starts above; slap: a short bright hit; after: wet drops that follow [delay, centre, decay, amount]; drive: how hard the peak is pressed.
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const DECK = {
  tin: { m: [[96, 0.12, 0.72], [171, 0.1, 0.4], [243, 0.15, 0.8], [328, 0.12, 0.55], [472, 0.11, 1.1], [618, 0.1, 1.2], [861, 0.08, 1.3], [1290, 0.055, 1.1], [2150, 0.035, 0.9]], wet: [1050, 0.022, 1.5], soft: 1.1, rattle: 0.6 },
  steel: { m: [[74, 0.15, 0.55], [138, 0.13, 0.6], [214, 0.14, 0.9], [297, 0.11, 0.7], [431, 0.09, 1], [702, 0.07, 1.1], [1130, 0.05, 0.9]], wet: [950, 0.022, 1.4], soft: 1.2, rattle: 0.25 },
  wood: { m: [[88, 0.06, 0.6], [152, 0.07, 0.8], [236, 0.055, 0.9], [385, 0.045, 1.2], [610, 0.032, 1.3], [990, 0.022, 1.1]], wet: [1000, 0.018, 1.3], soft: 1.3, rattle: 0.12 },
  grp: { m: [[82, 0.09, 0.6], [146, 0.085, 0.9], [221, 0.075, 0.9], [352, 0.055, 1], [540, 0.04, 1], [880, 0.026, 0.8]], wet: [950, 0.02, 1.3], soft: 1.4, rattle: 0.1 },
  pvc: { m: [[104, 0.06, 0.55], [214, 0.085, 1.25], [236, 0.06, 0.6], [345, 0.05, 1], [463, 0.038, 1.25], [640, 0.026, 1.5], [890, 0.017, 1.3]], wet: [780, 0.016, 2.6], soft: 1, rattle: 0, glide: 0.1, slap: [2300, 0.005, 4.6], after: [0.045, 1250, 0.034, 1.1], drive: 2, gain: 1.25 },
  first: { m: [[68, 0.15, 0.28], [108, 0.12, 0.5], [157, 0.1, 0.9], [224, 0.08, 1], [331, 0.055, 1.1], [470, 0.035, 1]], wet: [640, 0.026, 1.7], soft: 2, rattle: 0 }, // the board in its first version, 27 December, morning
  plank: { m: [[79, 0.085, 0.7], [131, 0.09, 1], [187, 0.07, 1], [296, 0.045, 1], [488, 0.03, 1.2], [760, 0.02, 1.2], [1180, 0.013, 0.9]], wet: [980, 0.016, 1.3], soft: 1.1, rattle: 0.22, slap: [2000, 0.003, 1.6], after: [0.06, 210, 0.05, 0.9], drive: 1.9, gain: 1.08 },
  crate: { m: [[112, 0.09, 0.5], [186, 0.12, 0.85], [259, 0.09, 0.9], [398, 0.065, 1.2], [566, 0.05, 1.3], [905, 0.032, 1.2], [1420, 0.02, 1]], wet: [920, 0.022, 1.6], soft: 1.2, rattle: 0.4 },
  ice: { m: [[120, 0.05, 0.6], [205, 0.045, 0.7], [390, 0.03, 0.8]], wet: [1300, 0.03, 1.2], soft: 1.8, rattle: 0, grit: 1.6 },
}
export function render(kind, kg, v, rate = 48000, seed = 1) {
  const D = DECK[kind] ?? DECK.grp, n = Math.round(rate * 0.62), out = new Float32Array(n)
  let s = (seed * 7919) % 2147483647 || 7
  const rnd = () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646
  const w = clamp(kg / 2.4, 0.08, 12), low = w ** -0.09, tc = (D.soft / 1000) * w ** 0.22 * clamp(3.4 / Math.max(0.6, v), 0.7, 2.4)
  for (const [f0, d, a] of D.m) {
    const f = f0 * low * (0.985 + 0.03 * rnd()), k = Math.PI * f * tc, g = a / (1 + (k * 0.62) ** 2), dec = d * w ** 0.1, ph = rnd() * 0.5
    const up = Math.max(0.0006, 0.22 / f), end = Math.min(n, Math.round(rate * dec * 7)), r1 = Math.exp(-1 / (rate * dec)), r2 = Math.exp(-1 / (rate * up))
    let x = g * Math.cos(ph), y = g * Math.sin(ph), e = 1, c = 1, q = 0
    for (let i = 0; i < end; i++) {
      if (!(i & 31)) { const th = (TAU * f * (1 + (D.glide ?? 0.035) * Math.exp(-i / rate / 0.018))) / rate; ((c = r1 * Math.cos(th)), (q = r1 * Math.sin(th))) }
      out[i] += y * (1 - e)
      const z = x * c - y * q
      ;((y = x * q + y * c), (x = z), (e = e > 1e-6 ? e * r2 : 0))
    }
  }
  const band = (at, f0, q, dec, g) => {
    const a = TAU * f0 / rate, al = Math.sin(a) / (2 * q), b0 = al / (1 + al), a1 = (-2 * Math.cos(a)) / (1 + al), a2 = (1 - al) / (1 + al)
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0
    const from = Math.round(at * rate), m = Math.min(n, from + Math.round(rate * dec * 7)), k1 = Math.exp(-1 / (rate * dec)), k2 = Math.exp(-1 / (rate * 0.0005))
    for (let i = from, e1 = 1, e2 = 1; i < m; i++, e1 *= k1, e2 = e2 > 1e-6 ? e2 * k2 : 0) { const x = (rnd() * 2 - 1) * e1 * (1 - e2), y = b0 * (x - x2) - a1 * y1 - a2 * y2; ((x2 = x1), (x1 = x), (y2 = y1), (y1 = y), (out[i] += y * g)) }
  }
  const [wf, wd, wa] = D.wet
  band(0, wf * low, 0.7, wd * w ** 0.12, wa * 4.5)
  band(0.001, 230 * low, 0.8, 0.03 * w ** 0.12, 3.4)
  band(0.0, 3600, 0.8, 0.006, 0.5 * clamp(v / 4, 0.3, 1))
  band(0.024 + 0.02 * rnd(), wf * 1.25 * low, 0.8, 0.018, wa * 1.1)
  if (D.slap) band(0, D.slap[0], 0.6, D.slap[1], D.slap[2] * clamp(v / 4, 0.25, 1.15))
  if (D.after) for (let i = 0; i < 4; i++) band(D.after[0] * (1 + 0.55 * i + 0.3 * rnd()), D.after[1] * (0.8 + 0.5 * rnd()) * low, 0.9, D.after[2] * (0.6 + 0.6 * rnd()), D.after[3] * 0.8 ** i * clamp(v / 3, 0.3, 1.1))
  if (D.rattle) for (let i = 0, t = 0.045; i < 4; i++, t += 0.03 + 0.045 * rnd()) band(t, 700 + 900 * rnd(), 5, 0.012, D.rattle * 1.5 * 0.62 ** i)
  if (D.grit) for (let i = 0; i < 26; i++) band(0.002 + 0.14 * rnd() ** 1.7, 1800 + 3600 * rnd(), 3, 0.003 + 0.006 * rnd(), 1.1 * rnd())
  let peak = 1e-6
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]))
  const tail = Math.round(rate * 0.05), dr = D.drive ?? 1.5, full = 1 / Math.tanh(dr)
  for (let i = 0; i < n; i++) out[i] = Math.tanh((out[i] / peak) * dr) * full * (i > n - tail ? (n - i) / tail : 1)
  return out
}
export const loud = (kg, v) => clamp(0.34 + 0.2 * Math.log10(1 + 6 * kg) + 0.5 * Math.log10(Math.max(0.2, v)), 0.05, 1.06)

