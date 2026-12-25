// "Small things": one day, played by the visitor or by the card; one of the games on the shelf (../games). The cross key walks, A jumps. The
// mouse leads, and a press jumps; a finger that stays down leads, and each time it comes down is a jump.
import { makeDay } from './day.js';
import { Walk, STEP } from './walk.js';
import { Player } from './player.js';
import { View, VW, VH } from './view.js';
import { Evening } from './evening.js';
import { picture } from './picture.js';

export { cover } from './cover.js';
export const meta = {
  id: 'small', title: 'Small things', pointer: 'move', hands: 'both',
  say: { begin: 'Small things: a day full of them. The cross key walks, A jumps. Start pauses, B leads back to the games.', over: 'The day is over. Small things found: {n}. A begins the next day.' },
};
const NEAR = 14, FAR = 24, ON = 15;                  // px of the display round the smiley where the pointer does not lead; steps it goes on when the finger is lifted

export class Game {
  constructor({ seed }) {
    this.day = makeDay(seed); this.walk = new Walk(this.day); this.view = new View(this.walk);
    this.seed = seed; this.rest = 0; this.player = null; this.evening = null; this.joy = 9;
    this.keys = { left: false, right: false, a: false }; this.dir = 0; this.lifted = 99;
    this.lamps = [0, 0, 0, 0, 0, 0];
  }
  get score() { return this.walk.found.length; }
  get over() { return this.walk.over; }
  // the card plays on from where the smiley stands
  auto() { return (this.player ??= new Player(this.walk, this.seed + Math.round(this.walk.t * 60))); }

  // dt seconds go by. input(): the hands for the next step, asked for before each; on(event): what has happened
  run(dt, input, on) {
    this.rest = Math.min(this.rest + dt, 0.16);
    while (this.rest >= STEP && !this.walk.over) {
      this.rest -= STEP;
      const out = this.walk.step(this.hands(input()));
      this.joy += STEP; this.view.update(STEP, out);
      for (const e of out) this.heard(e, on);
    }
    this.light();
  }
  hands(i) {
    const k = this.keys, p = i.point, w = this.walk;
    k.left = i.left; k.right = i.right; k.a = i.a;
    if (p && (!p.touch || p.down)) {
      const d = p.x - (w.x - this.view.cam) * 2, q = this.dir * d > 0 ? NEAR : FAR;
      this.dir = d > q ? 1 : d < -q ? -1 : 0; this.lifted = 0;
      if (p.touch) k.a = true;
    } else if (++this.lifted > ON) this.dir = 0;
    if (this.dir && !i.left && !i.right) k[this.dir > 0 ? 'right' : 'left'] = true;
    return k;
  }
  heard(e, on) {
    const w = this.walk, sound = (name, n) => on({ type: 'sound', name, n });
    switch (e.type) {
      case 'take': this.joy = 0; sound('take', w.found.length - 1); break;
      case 'step': sound('step', w.steps); break;
      case 'land': if (e.speed > 90) sound('land'); break;
      case 'jump': case 'hop': sound('jump'); break;
      case 'dip': sound(w.gap?.place === 'harbour' ? 'dip' : 'land'); break;
      case 'splash': case 'place': case 'home': sound(e.type); break;
      case 'over': on(e); break;
      default:
    }
  }
  // five lamps, five places: the day fills them; a find lets the present one flare up
  light() {
    const w = this.walk, l = this.lamps, q = w.day.places;
    for (let i = 0; i < 5; i++) l[i] = i < w.place ? 0.42 : i === w.place ? 0.12 + 0.3 * Math.min(1, Math.max(0, (w.x - q[i].from) / (q[i].to - q[i].from))) : 0;
    l[w.place] += 0.75 * Math.max(0, 1 - this.joy / 0.38);
  }
  draw(g, w, h) {
    this.view.draw();
    this.canvas = picture(this.view.pen, this.canvas);
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(this.canvas, 0, 0, VW, VH, 0, 0, w, h); g.restore();
  }
  // its last page, instead of the score in figures
  page(g, s, t, o) { return (this.evening ??= new Evening(this.day.things)).draw(g, s, t, o); }
}
