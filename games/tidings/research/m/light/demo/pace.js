// The rules by which the game chooses the size of its picture, written out for this page. Only the way up is here: within the range of the sliders no frame is ever late, so the rules for late frames and for sizes above the window never act.
const SHARE = [1, 0.92, 0.85, 0.78, 0.72, 0.66] // edge of the picture as a share of the edge of the window, largest first
const FRAME = 1000 / 60, SECOND = 60, REST = 4 // length of a frame in ms; frames in one reading; frames left out after a change

/** The wall clock's correction: true length over reading, the middle of the first three readings, between 0.35 and 1. */
const discount = (seen) => Math.min(1, Math.max(0.35, [...seen].sort((a, b) => a - b)[seen.length >> 1]))

/**
 * wall: true length of a frame at the first size, in ms. reads: how many times too long the timer says it is. known: correct the timer by the wall clock.
 * Gives [seconds, width, true ms, ms the timer says] at the start and at every change of size.
 */
export function run({ wall, reads, known, width = 2048, height = 1152, seconds = 20 }) {
  // what a frame costs at a size, in units of its own: a fixed part and a part that grows with the pixels
  const cost = (i) => 4.2 + (3.3 * width * height * SHARE[i] ** 2) / 1e6
  const start = SHARE.length - 1, seen = [], out = []
  let at = start, calm = 0, frames = 0, rest = 0, fair = 1
  const real = () => (wall * cost(at)) / cost(start), note = () => out.push([(frames * FRAME) / 1000, width * SHARE[at], real(), real() * reads])
  note()
  for (;;) {
    frames += rest + SECOND; rest = 0
    if (frames * FRAME >= seconds * 1000) return out
    let said = real() * reads
    if (known) { if (seen.length < 3) { seen.push(real() / said); fair = discount(seen) } said *= fair }
    calm++
    let to = at
    while (calm > 1 && to > 0 && at - to < 4 && (said * cost(to - 1)) / cost(at) < FRAME * 0.72) to-- // up to four steps, as long as the size aimed at would read under 12 ms
    if (to === at && calm >= 4 && at > 0 && said < FRAME * 0.85) to-- // otherwise one careful step after four quiet seconds, if it reads under 14.2 ms now
    if (to !== at) { at = to; calm = 0; rest = REST; note() }
  }
}
