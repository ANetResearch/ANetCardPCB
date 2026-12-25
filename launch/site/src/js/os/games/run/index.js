// "Run": the smiley runs by itself, through a year in one day, and one key jumps. What the shelf asks of a game is written in ../index.js.
// course.js the way, written like music; run.js the rules; player.js the one who plays when nobody does; view.js and places.js the picture.
import { picture } from '../../game/picture.js';
import { Course, STEP, abs, floor, max, min, round, sin } from './course.js';
import { Run } from './run.js';
import { Player } from './player.js';
import { View } from './view.js';

export const meta = { id: 'run', title: 'Run', pointer: 'tap', hands: 'a', say: { begin: 'Run. It runs by itself; A jumps, and a longer press jumps higher.', over: 'It ran {n} meters.' } };
// the hundreds with which a place begins: a round begins in one that this visitor has reached before
const DOORS = [1, 3, 5, 8];

// events of the round that have the name of another sound
const NAMES = { beat: 'pulse', fly: 'wind', record: 'hundred' };

export class Game {
  constructor({ seed, best = 0 }) {
    const open = [0, ...DOORS.filter((k) => k * 100 <= best)];
    this.seed = seed; this.w = new Run(new Course(seed, { from: open[seed % open.length], skip: best < 300 ? 0 : 1, guide: best < 100 }), best); this.view = new View(this.w);
    this.rest = 0; this.lamps = [0, 0, 0, 0, 0, 0]; this.last = false; this.e = { type: 'sound', name: '', n: 0 };
  }
  get score() { return this.w.score; }
  get over() { return this.w.over; }
  // now one who plays it for the first time, now one with some practice
  auto() { return new Player(this.w, this.seed, this.seed & 1 ? 'first' : 'practised'); }

  run(dt, input, on) {
    this.rest = min(0.16, this.rest + dt);
    while (this.rest >= STEP) { this.rest -= STEP; this.step(input(), on); }
    this.shine();
  }
  step(k, on) {
    const w = this.w, q = floor(w.beat * 4), out = w.step(k.a || k.up, k.down), beat = floor(w.beat * 4), play = (name, n = 0) => { const e = this.e; e.name = name; e.n = n; on(e); };
    this.view.update(STEP, out);
    if (beat > q && w.b.ground && w.mode === 'run') play('step', beat);
    for (const e of out) {
      const q = e.type, h = q === 'hit' && (e.hit.kind ?? w.place);
      if (q === 'saved') { play('friend', 1); play('jump', 1); }
      else if (h) { play(h === 'puddle' ? 'splash' : h === 'harbour' ? 'dip' : h === 'roofs' ? 'wind' : 'hit'); if (/cat|comes/.test(h)) play('cat'); on({ type: 'over' }); }
      else if (q !== 'off') play(NAMES[q] ?? q, q === 'land' ? +(e.speed > 170) : q === 'beat' ? e.n % 4 : q === 'record' ? 8 : e.n ?? 0);
    }
    // a little later, when the shelf writes the number: further than ever, or home
    if (w.over && !this.last && w.modeT > 0.35) { this.last = true; play(w.best && w.score > w.best ? 'best' : 'over'); }
  }
  // the five lamps of the card are the five small things; with a friend beside one they beat with the steps; every hundred they run once
  shine() {
    const w = this.w, l = this.lamps, p = this.view.pop / 0.12, m = w.over ? w.modeT : 0, n = w.friend ? 5 : w.lamps, b = 1 - w.beat % 1;
    for (let i = 0; i < 5; i++) l[i] = max(m > 2.2 && i === 2 ? 0.16 + 0.1 * sin(m * 1.6) : 0, max(i < n ? (w.friend ? 0.5 + 0.4 * b * b : 0.7) : 0, p < 8 ? 1 - abs(p - i) : 0) - m * 2.5);
    l[5] = m ? max(0, 1 - m * 2.5) : 0;
  }

  draw(g, w, h) { this.view.draw(); show(g, this.canvas = picture(this.view.pen, this.canvas), 0, 0, w, h); }
}
function show(g, c, x, y, w, h) { g.save(); g.imageSmoothingEnabled = false; g.drawImage(c, x, y, w, h); g.restore(); }

// The label: a window on a round that goes on behind it, played by a good hand, from the park in blossom to the harbour and the roofs; when
// it is over, the next one begins.
let label;
export function cover(g, t) {
  const again = label && t > label.t - STEP;
  if (!again || (label.w.over && label.w.modeT > 6)) { const w = new Run(new Course(12, { from: 2, skip: 1 })); label = { t: again ? label.t : 0, w, view: new View(w), hand: new Player(w, 12, 'good'), canvas: label?.canvas }; }
  const { w, view, hand } = label;
  w.c.arches.length = 0;
  for (; label.t < t; label.t += STEP) view.update(STEP, w.step(hand.step().a, false));
  view.draw();
  show(g, label.canvas = picture(view.pen, label.canvas), -10, round(max(0, w.h - 8) * 0.55) - 27, 160, 86);
}
