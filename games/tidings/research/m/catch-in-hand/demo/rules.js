// The rules of the game, copied from its source (guess.js, decide.js, handling.js); only names are longer. Lengths in metres, weights in kilograms, time in seconds.
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }, damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt)

// —— Hefting (decide.js) ——
export const heftDepth = (kg) => clamp(0.014 + 0.017 * Math.sqrt(kg), 0.018, 0.075), heftPeriod = (kg) => 0.62 + 0.1 * Math.min(4, Math.sqrt(kg))
/** Height of the hands h seconds after the start: two dips, each smaller than the one before. */
export const heftAt = (kg, h) => { const x = h / heftPeriod(kg); return x < 0 || x >= 2 ? 0 : -heftDepth(kg) * 1.35 * Math.sin(2 * Math.PI * x) * Math.exp(-0.55 * x) * clamp((2 - x) * 4) }
// —— The guess (guess.js) ——
const step = (kg) => (kg < 3 ? 0.5 : kg < 20 ? 1 : kg < 60 ? 5 : kg < 200 ? 10 : 50), lot = (kg, seed) => { const v = Math.sin(kg * 91.7 + seed * 12.9898) * 43758.5453; return (v - Math.floor(v)) * 2 - 1 }
export function guess(kg, { n = 0, seed = 1, tries = 1 } = {}) {
  const skill = 1 - Math.exp(-n / 5), off = 0.3 - 0.22 * skill - 0.04 * Math.min(2, tries - 1), v = kg * (1 + lot(kg, seed) * Math.max(0.04, off * 0.8)), s = step(v)
  if (v < 5) { const a = v < 0.35 ? 0.25 : Math.max(0.5, Math.round(v / s) * s); return [a, a] }
  const wide = Math.max(1, Math.round((v * (0.05 + off)) / s)), lo = Math.max(s, Math.round((v - (wide * s) / 2) / s) * s)
  return [lo, lo + wide * s]
}
// —— How tight the hand must be (handling.js, holds.json) ——
export const NAPE = { grip: 0.95, harm: 0.3 }, SNAPPER = { slick: 0.4, soft: 0.25 }
export const need = (kg, beat) => { const size = clamp(kg / 6); return 0.16 + 0.1 * size + beat * (0.34 + 0.4 * size) }, can = (force, cover = 1) => force * NAPE.grip * (1 - 0.3 * SNAPPER.slick) * (0.5 + 0.5 * cover)
/** Not pressed 0.35; pressed at once 0.62, full after 2.5 s. */
export const wanted = (pressed) => (pressed > 0 ? Math.min(1, 0.62 + 0.38 * (pressed / 2.5)) : 0.35)
/** Angle of the hook about its own bend, s from 0 to 1: a little inwards first, then over. */
export const hookAngle = (s) => -0.16 * ease(0, 0.12, s) * (1 - ease(0.12, 0.3, s)) + 1.95 * ease(0.14, 0.86, s)
export const skill = (n) => 1 - Math.exp(-n / 9)
/** Bouts of beats: some quick ones, each weaker, then a pause (the fish in the hand). */
export class Bout {
  left = 0; lull = 1.2; gap = 0; amp = 0
  step(dt, fight) { if (this.left <= 0) { if ((this.lull -= dt) > 0) return 0; this.left = 2 + Math.round(mix(0.2, 2.8, Math.random()) * (0.35 + fight)); this.amp = clamp(0.42 + 0.7 * fight); this.gap = 0 } if ((this.gap -= dt) > 0) return 0; const e = this.amp * mix(0.82, 1.08, Math.random()); this.amp *= 0.87; this.gap = mix(0.16, 0.26, Math.random()); if (--this.left <= 0) this.lull = mix(0.8, 1.9, Math.random()) * (1 + 1.5 * (1 - fight)); return e }
}
// —— Letting it go (handling.js) ——
export const holdNeed = ({ harm, dry, air, kg }) => clamp(1.9 + 5 * harm + (dry ? 0.8 : 0) + 0.05 * Math.max(0, air - 20) + 0.25 * kg, 1.9, 9), pace = (meet, list = 0) => (0.35 + 0.65 * meet ** 3) * (list > 0.3 ? 0.3 : 1)
