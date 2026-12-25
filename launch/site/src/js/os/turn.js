// A change of page on the display: the picture that stands gives way to the next one, through each other on black, a few pixels to the
// side. Used by the software of the first screen (index.js) and by the pages of the other sections (scene/display.js).
import { ease } from './pages.js';

export const TURN = 160;               // ms
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class Turn {
  // d: the screen (screen.js); canvas(w, h): makes a canvas
  constructor(d, canvas = make) { this.d = d; this.canvas = canvas; this.at = null; }
  get on() { return this.at !== null; }
  // the picture as it stands is kept; dir: 1 the next page comes from the right, -1 from the left, 0 it stays in its place
  start(now, dir = 1, old = true) { this.at = now; this.dir = dir; this.old = old ? this.keep() : null; }
  stop() { this.at = null; }
  // a second sheet, as large as the display is now
  sheet(name) { const c = this.d.canvas; if (this[name]?.width !== c.width) { this[name] = this.canvas(c.width, c.height); } return this[name]; }
  keep() {
    const c = this.d.canvas, k = this.sheet('kept'), g = k.getContext('2d');
    g.globalCompositeOperation = 'copy'; g.drawImage(c, 0, 0);
    return k;
  }
  // draws the page, or, while it changes, both; page(g, s) draws it whole. The background is black, so light adds up.
  paint(g, s, now, page) {
    const t = this.on ? Math.max(0, (now - this.at) / TURN) : 1, { W, H } = this.d;
    if (t >= 1) { this.stop(); page(g, s); return; }
    const was = this.next, k = ease(t), b = this.sheet('next'), q = b.getContext('2d');
    if (b !== was) this.d.withFallbacks?.(q);
    q.save(); q.setTransform(this.d.scale, 0, 0, this.d.scale, 0, 0);
    s.g = q; try { page(q, s); } finally { s.g = g; q.restore(); }
    s.clear();
    g.save(); g.globalCompositeOperation = 'lighter';
    if (this.old) { g.globalAlpha = 1 - k; g.drawImage(this.old, -this.dir * 12 * k, 0, W, H); }
    g.globalAlpha = k; g.drawImage(b, this.dir * 12 * (1 - k), 0, W, H);
    g.restore();
  }
}
