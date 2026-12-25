// How the card of the first screen moves as a body: a light thing on calm water. Numbers only, no three.js.
//
//   floats   5 mm above the floor, 1.2 mm up and down, half a degree of roll, one and a half of turn, about seven seconds from
//            crest to crest; every motion is the sum of slow sines whose periods share no multiple, and the turning motions
//            come a little after the rise, as they do on water. It begins and ends without a step (amp).
//   settles  switched off or at rest it sinks to the floor and stands there upright; switched on it comes up like a cork
//   leans    toward the pointer: the side that is near it comes forward, 6 degrees at most; and it shows a side whose switch or wheel is
//            used, 8 degrees more, so that one sees what the hand does
//   turns    with the hand, up to its back; let go, it swings home, or stays at the back when it was past the half
//   gives    a key that goes down pushes the card there: it yields a little and comes back
//   listens  while A is held it comes nearer, bows a little and holds still
//
//   const body = new Body();
//   loop: body.step(dt, { floats, water, lean: [x, y] | null, side: -1 | 0 | 1, forces: [[x, y, way, amount], ...], near, listens })
//   body.moves: the card changes its place or turn; body.stirs: something else moves (it yields, the reader comes nearer);
//   body.afloat: it floats
//   body.rest(): as on the poster; it begins to float from there, without a step
//   body.pose(home) -> numbers for the pose (stage.js); body.drift: the small motions that come on top, floating and yielding (up to
//   a degree or two and a millimetre: the shadows follow them in a cheap way), or null when there are none
import { spring, swing } from './spring.js';

const TAU = Math.PI * 2;
export const HOVER = 0.005;                   // m above the floor
export const SWELL = 0.0012;                  // m up and down
// [share, period in s, phase]: shares of one motion add up to 1
const WATER = {
  y: [[0.74, 7.0, 0.0], [0.17, 11.3, 2.1], [0.09, 4.3, 0.7]],
  roll: [[0.70, 7.9, -1.2], [0.30, 13.1, 0.9]],
  yaw: [[0.64, 9.7, -0.8], [0.36, 16.3, 1.7]],
  pitch: [[0.75, 8.6, -1.6], [0.25, 5.9, 0.4]],
  x: [[0.60, 14.9, 0.5], [0.40, 9.1, 2.6]],
};
const REACH = { y: SWELL, roll: 0.5, yaw: 1.5, pitch: 0.35, x: 0.0004 };
const wave = (list, t) => list.reduce((s, [a, T, p]) => s + a * Math.sin(TAU * t / T + p), 0);

const LEAN = { yaw: 6, pitch: 2.4 };        // degrees at the card's edge; together never more than 6
const SHOW = 8;                             // degrees to show the left (-1) or the right (1) side
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const soft = (v) => v / Math.sqrt(1 + v * v * 0.6);       // even near the middle, gentle toward the end

export class Body {
  constructor() {
    const s = () => ({ x: 0, v: 0 });
    this.t = 0;                               // the water's clock: runs only while the card floats
    this.amp = s();                           // how much of the floating is there, 0..1
    this.lift = { x: 1, v: 0 };               // 1: afloat, 0: on the floor
    this.lean = { yaw: s(), pitch: s() };
    this.turn = s();                          // by the hand, degrees; +-180: its back
    this.tip = s();                           // by the hand, up and down
    this.give = { yaw: s(), pitch: s(), roll: s(), x: s(), y: s(), z: s() };
    this.near = s();                          // 0: at its place, 1: as near as the stage lets it
    this.bow = s();
    this.home = 0;                            // where the turn comes to rest: 0, 180 or -180
    this.hand = null;                         // while it is dragged: { turn, tip }, where the hand wants it
    this.small = { y: 0, x: 0, roll: 0, yaw: 0, pitch: 0 };
    this.drift = null;
  }

  // as the poster has it: at its place, to the reader, the water still
  rest() {
    for (const s of [this.amp, this.near, this.bow, this.turn, this.tip, ...Object.values(this.lean), ...Object.values(this.give)]) s.x = s.v = 0;
    this.lift.x = 1; this.lift.v = 0; this.t = 0; this.face(); this.drift = null; this.moves = this.stirs = this.afloat = false;
  }

  get back() { return this.home !== 0; }
  // the back is turned to the reader (degrees off the front, folded to 0..180)
  get faced() { const a = Math.abs(((this.turn.x + 180) % 360 + 360) % 360 - 180); return a; }

  // the hand takes the card, moves it, lets it go. speed: degrees per second at the end
  hold() { this.hand = { turn: this.turn.x, tip: this.tip.x, from: this.turn.x }; }
  drag(turn, tip) { if (this.hand) { this.hand.turn = clamp(this.hand.from + turn, -205, 205); this.hand.tip = tip; } }
  release(speed = 0) {
    if (!this.hand) return;
    const end = this.hand.turn + clamp(speed * 0.16, -70, 70);
    this.home = end > 90 ? 180 : end < -90 ? -180 : 0;
    this.hand = null;
  }
  face() { this.home = 0; this.hand = null; }
  // a light push at a place of the card (m, card space), as from a finger that taps it
  tap(x, y, k = 1) { const g = this.give; g.yaw.v += 16 * k * x / 0.0446; g.pitch.v -= 11 * k * y / 0.0288; g.z.v -= 0.006 * k; }

  // still: no floating, no yielding, no swinging (reduced motion)
  step(dt, { floats = true, water = 1, lean = null, side = 0, forces = [], near = 0, listens = false, still = false } = {}) {
    let moves = false, stirs = false, amp = 0;
    const go = (moved) => { if (moved) moves = true; };
    if (still) { this.lift.x = floats ? 1 : 0; this.lift.v = 0; this.amp.x = 0; } else {
      const goal = (floats ? 1 : 0) + (this.hand ? 0.3 : 0);                      // in the hand it is held a little higher
      go(goal ? swing(this.lift, goal, 3.1, 0.5, dt, 1e-3) : spring(this.lift, 0, 3.4, dt, 1e-3));
      if (this.lift.x < 0) { this.lift.x = 0; this.lift.v = 0; }
      amp = floats ? water * (listens ? 0.25 : 1) : 0;
      spring(this.amp, amp, floats ? 1.3 : 3.2, dt);
      if (floats) this.t += dt;
    }
    // toward the pointer; on the floor it only turns, and less
    const a = still ? 0 : clamp(this.lift.x, 0, 1);
    let ly = 0, lp = 0;
    if (lean && !still) {
      ly = -LEAN.yaw * soft(lean[0]) * 1.2649 * (0.4 + 0.6 * a); lp = LEAN.pitch * soft(lean[1]) * 1.2649 * a;
      const l = Math.hypot(ly, lp); if (l > 6) { ly *= 6 / l; lp *= 6 / l; }
    }
    if (side && !still) ly = -side * (SHOW + (lean ? LEAN.yaw : LEAN.yaw * 0.5));
    if (!this.hand) { go(spring(this.lean.yaw, ly, 5.6, dt, 2e-3)); go(spring(this.lean.pitch, lp, 5.6, dt, 2e-3)); }
    // by the hand
    if (this.hand) {
      go(spring(this.turn, this.hand.turn, 24, dt, 2e-2)); go(spring(this.tip, this.hand.tip, 24, dt, 2e-2)); moves = true;
    } else if (still) { go(spring(this.turn, this.home, 14, dt, 2e-2)); go(spring(this.tip, 0, 14, dt, 2e-2)); } else {
      go(swing(this.turn, this.home, 3.9, 0.68, dt, 1e-2)); go(swing(this.tip, 0, 4.6, 0.6, dt, 1e-2));
    }
    // what presses on it
    let yaw = 0, pitch = 0, roll = 0, x = 0, y = 0, z = 0;
    if (!still) for (const [px, py, dir, k] of forces) {
      const m = k * (0.3 + 0.7 * a);
      if (dir === 'in') { yaw += 0.95 * m * px / 0.0446; pitch -= 0.8 * m * py / 0.0288; z -= 0.00035 * m; }
      else if (dir === 'left') { x -= 0.0005 * m; roll += 0.12 * m; } else if (dir === 'up') { y += 0.0004 * m; roll += 0.35 * m * Math.sign(px); } else if (dir === 'down') { y -= 0.0004 * m; roll -= 0.35 * m * Math.sign(px); }
    }
    const g = this.give, w = 8.5, d = 0.4;
    for (const [k, to, eps] of [['yaw', yaw, 4e-3], ['pitch', pitch, 4e-3], ['roll', roll, 4e-3], ['x', x, 4e-6], ['y', y, 4e-6], ['z', z, 4e-6]]) if (swing(g[k], to, w, d, dt, eps)) stirs = true;
    if (still) { this.near.x = near; this.near.v = 0; this.bow.x = 0; } else {
      if (spring(this.near, near, near > this.near.x ? 5.2 : 3.4, dt, 5e-4)) stirs = true;
      go(spring(this.bow, listens && !this.home ? 1 : 0, 4.4, dt, 1e-3));
    }
    const f = this.small, m = this.amp.x;
    for (const k of Object.keys(WATER)) f[k] = (m > 0 ? REACH[k] * m * wave(WATER[k], this.t) : 0) + g[k].x * (k === 'pitch' || k === 'roll' || k === 'y' ? a : 1);
    f.z = g.z.x;
    this.moves = moves; this.stirs = stirs; this.afloat = m > 1e-3 || amp > 0;
    this.drift = this.afloat || stirs || Math.abs(g.yaw.x) + Math.abs(g.pitch.x) + Math.abs(g.roll.x) > 0.02 ? f : null;
  }

  // numbers for the pose. home: the pose at rest (degrees, m)
  pose(home) {
    const l = this.lift.x, up = clamp(l, 0, 1), p = { ...home };
    p.yaw = home.yaw + this.turn.x + this.lean.yaw.x;
    p.pitch = home.pitch * up + this.lean.pitch.x + this.tip.x + 1.6 * this.bow.x;
    p.roll = home.roll * up;
    p.y = home.y * l;
    return p;
  }
}
