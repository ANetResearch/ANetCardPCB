// "Memory palace": a room shows itself for a moment, then it is dark, and one walks by heart to the small thing that lies there. Each thing
// opens a door, and the palace grows. One of the games on the shelf; pen, smiley, things and light are those of "Small things" (../../game/).
//
//   index.js   this: what the shelf calls            rooms.js   the seven kinds of rooms, their floors, the plan
//   visit.js   the rules, in fixed steps             player.js  the one who plays when nobody is there
//   view.js    the picture and its light             walls.js, plan.js, art.js   what is drawn
import { picture } from '../../game/picture.js';
import { visit, STEP } from './visit.js';
import { view, VW, VH } from './view.js';
import { player } from './player.js';
import { label } from './plan.js';
import { Hand } from './art.js';

export const meta = {
  id: 'palace', title: 'Memory palace', pointer: 'walk',
  say: {
    begin: 'Memory palace: look at the room, then walk to the small thing in the dark, with the arrow keys or a press on the floor.',
    ask: 'Which room was it in? Choose with the arrow keys and press A.',
    over: 'The last candle is out. Things found: {n}.',
  },
};

export class Game {
  constructor({ seed = 1, best = 0 } = {}) { this.visit = visit(seed, best); this.view = view(this.visit); this.seed = seed; this.rest = 0; }
  run(dt, input, on = () => {}) {
    this.rest = Math.min(this.rest + dt, 0.16);
    while (this.rest >= STEP - 1e-6) {
      this.rest -= STEP;
      const out = this.visit.step(input && input());
      this.view.update(out);
      for (const e of out) on(e);
    }
  }
  // somebody who plays as a person would: step() gives the keys for the next step
  auto() { return (this.player ??= player(this.visit, this.seed + this.visit.t)); }
  draw(g, w, h) {
    const v = this.view; v.draw(); this.canvas = picture(v.pen, this.canvas);
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(this.canvas, 0, 0, VW, VH, v.shakeX * w / VW, v.shakeY * h / VH, w, h); g.restore();
  }
  get score() { return this.visit.score; }
  get over() { return this.visit.over; }
  get lamps() { return this.visit.lamps; }
}

// the label of the cartridge: 72 x 48 pixels, t seconds since it was chosen
const pen = new Hand(72, 48);
export function cover(g, t) { label(pen, t); picture(pen, g.canvas); }
