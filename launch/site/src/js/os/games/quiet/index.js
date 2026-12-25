// "Quiet": dodge what wants something. The little face lies in its chair on the roof; then the first letter comes. rules.js is the game in
// numbers, waves.js what comes and when, view.js the picture, scene.js what stands behind it, art.js the drawings, player.js the one who
// plays when nobody is there. Here: time, input, sounds and lamps, as the shelf wants them (README, "Games").
import { picture } from '../../game/picture.js';
import { Quiet, STEP, VW, VH } from './rules.js';
import { View, STRIKES, LIES } from './view.js';
import { Player, SHOWN } from './player.js';
export { cover } from './cover.js';

export const meta = {
  id: 'quiet', title: 'Quiet', pointer: 'move',
  say: {
    begin: 'Quiet. Keep the little face clear of letters, bells and numbers, with the pointer or the cross key. When the moon is full, A sends them all to sleep.',
    night: 'Night. It is quiet.',
    over: 'The round is over. Points: {n}.',
  },
};

// what comes sounds its own note: low at the left, high at the right; from the side: high above, low below
const NONE = { left: false, right: false, up: false, down: false, a: false, b: false, point: null };
const note = (q) => Math.max(0, Math.min(9, Math.round(q.dx && !q.dy ? 9 - q.y / 9 : (q.x - 8) / 16)));
const LATER = 21;                                                   // steps from the last hit to the sound of the end

export class Game {
  constructor({ seed = 1, best = 0 } = {}) {
    this.world = new Quiet(seed); this.view = new View(this.world);
    this.seed = seed; this.best = best; this.rest = 0; this.after = 0; this.player = null; this.canvas = undefined;
  }
  // dt seconds go by; input(): what the hands do, asked for before each step; on(event): sounds, and the end
  run(dt, input, on) {
    this.rest = Math.min(this.rest + (dt > 0 ? dt : 0), 0.16);
    while (this.rest >= STEP - 1e-9) {
      this.rest -= STEP;
      const w = this.world, was = w.over, out = w.step(input() ?? NONE);
      this.view.update(STEP, out);
      for (let i = 0; i < out.length; i++) this.tell(out[i], on);
      if (was && ++this.after === LATER) on({ type: 'sound', name: w.score > this.best ? 'best' : 'over', n: 0 });
      if (was && this.after === Math.round(STRIKES * 60)) on({ type: 'sound', name: 'cat', n: 1 });
      if (was && this.after === LIES * 60) on({ type: 'sound', name: 'cat', n: 0 });                  // and then it is quiet
    }
  }
  tell(e, on) {
    const w = this.world, q = e.q, sound = (name, n = 0) => on({ type: 'sound', name, n });
    switch (e.type) {
      case 'beat': if (!w.night && w.b > w.still) sound('pulse', e.n); break;
      case 'come': if (!q.mute) { if (q.kind === 'day' || q.kind === 'box') sound('page'); else if (!['ring', 'phone', 'window'].includes(q.kind)) sound('ping', note(q)); } break;
      case 'go': if (q.way === 'ring') sound('ring', q.n); break;
      case 'open': sound('window', 0); break;
      case 'closed': sound('window', 1); break;
      case 'near': sound('near', Math.min(5, e.n - 1)); break;
      case 'take': sound('take', e.n); if (q.kind === 'cat') sound('cat', 0); else if (q.kind === 'leaf') sound('wind'); break;
      case 'paw': sound('cat', 1); break;
      case 'friends': sound('touch'); break;
      case 'split': sound('words'); break;
      case 'land': if (q.kind === 'clock') sound('alarm'); else sound('land', q.kind === 'big' ? 1 : 0); break;
      case 'words': case 'full': case 'hush': case 'hit': sound(e.type); break;
      case 'night': sound('place'); on({ type: 'say', name: 'night' }); break;
      case 'over': on({ type: 'over' }); break;
      default:
    }
  }
  // the card plays on from where the face is
  auto() { return (this.player ??= new Player(this.world, this.seed + this.world.n, SHOWN)); }
  draw(g, w, h) {
    this.canvas = picture(this.view.draw(), this.canvas);
    g.save();
    g.imageSmoothingEnabled = false;
    g.drawImage(this.canvas, 0, 0, VW, VH, 0, 0, w, h);
    g.restore();
  }
  get score() { return this.world.score; }
  get over() { return this.world.over; }
  // five under the display from left to right, then the light at its corner: always the same six numbers, 0 to 1
  get lamps() { return this.view.lamps; }
}
