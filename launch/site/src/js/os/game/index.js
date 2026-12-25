// "Small things": one day, played by the visitor or by the card. The software of the card (../index.js) loads this file when the
// first game begins, gives it time and keys, and shows the picture.
import { makeDay } from './day.js';
import { Walk, STEP } from './walk.js';
import { Player } from './player.js';
import { View, VW, VH } from './view.js';
import { Pen } from './pen.js';
import { smiley } from './smiley.js';
import { THINGS, thing } from './things.js';

export { Pen, smiley, thing, THINGS };

const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// a picture of whole pixels as a canvas
export function picture(pen, canvas = sheet(pen.w, pen.h)) {
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pen.data.buffer), pen.w, pen.h), 0, 0);
  return canvas;
}

export class Game {
  constructor(seed) {
    this.day = makeDay(seed);
    this.walk = new Walk(this.day);
    this.view = new View(this.walk);
    this.seed = seed;
    this.rest = 0;
    this.player = null;
  }
  // the card plays on from where the smiley stands
  auto() { return (this.player ??= new Player(this.walk, this.seed + Math.round(this.walk.t * 60))); }
  // dt seconds go by. keys(): the keys for the next step, asked for before each; on(event): what has happened
  run(dt, keys, on) {
    this.rest = Math.min(this.rest + dt, 0.16);
    while (this.rest >= STEP) {
      this.rest -= STEP;
      const out = this.walk.step(keys());
      this.view.update(STEP, out);
      for (const e of out) on(e);
      if (this.walk.over) break;
    }
  }
  get found() { return this.walk.found; }
  get over() { return this.walk.over; }
  draw(g, w, h) {
    this.view.draw();
    this.canvas = picture(this.view.pen, this.canvas);
    g.save();
    g.imageSmoothingEnabled = false;
    g.drawImage(this.canvas, 0, 0, VW, VH, 0, 0, w, h);
    g.restore();
  }
}
