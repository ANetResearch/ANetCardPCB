// The evening of "Small things": what the day has brought, in rows, and the line for the diary. Drawn like a page of the diary, with the
// letters of the display; the things are the pictures of the game. What one has walked past is there, too, hardly to be seen.
import { Pen } from './pen.js';
import { thing } from './things.js';
import { picture } from './picture.js';

const W = 320, clamp = (v) => Math.min(1, Math.max(0, v));
const pictures = {};
const sticker = (kind, missed) => { const k = kind + (missed ? '-' : ''); if (!pictures[k]) { const p = new Pen(16, 14); thing(p, kind, 8, 7, { fade: missed ? 0.8 : 0, ground: 0 }); pictures[k] = picture(p); } return pictures[k]; };

export class Evening {
  // things: all of the day, in the order of the way; taken: found
  constructor(things) { this.things = things; this.n = things.filter((q) => q.taken).length; this.each = Math.min(80, 1200 / Math.max(1, things.length)); this.shown = 0; }
  // t: ms since the day was over. o: { T: words, T.line(n, all) the line, foot(word, a) the keys, sound(name, n), still }. Returns whether everything stands
  draw(g, s, t, o) {
    if (o.still) t = 1e6;
    const f = this.n ? this.things : [], m = f.length, all = this.n === m, per = m > 9 ? Math.ceil(m / 2) : m || 1, rows = m > 9 ? 2 : 1, size = 2 * Math.floor(Math.min(30, 292 / per) / 2), y0 = rows > 1 ? 10 : 24, end = 160 + m * this.each;
    let n = 0;
    g.save(); g.imageSmoothingEnabled = false;
    for (let i = 0; i < m; i++) {
      const at = t - 160 - i * this.each, k = clamp(at / 160), q = f[i]; if (!k) break;
      if (q.taken) n++;
      // everything of the day: once more they all hop, one after the other
      const w = all && m > 5 ? clamp((t - end - 260 - i * 34) / 220) : 0, hop = !q.taken ? 0 : k < 1 ? Math.sin(k * Math.PI) * 3 : Math.sin(w * Math.PI) * 3;
      const row = Math.floor(i / per), in_ = row < rows - 1 ? per : m - per * (rows - 1), c = sticker(q.kind, !q.taken), x = (W - in_ * size) / 2 + (i % per + 0.5) * size, y = y0 + row * 28 + 14 - 2 * Math.round(hop);
      g.drawImage(c, 2 * Math.round(x / 2) - c.width, y - c.height, c.width * 2, c.height * 2);
    }
    g.restore();
    if (n > this.shown) { this.shown = n; if (!o.still) o.sound('count', n); }
    const line = o.T.line(this.n, m), k = Math.floor((t - end - 140) / 34);
    if (k > 0) { let left = k; s.wrap('pager', W - 32, line).forEach((l, i) => { s.text('pager', 18, (rows > 1 ? 72 : m ? 66 : 42) + i * 33, l.slice(0, Math.max(0, left)), '#fff'); left -= l.length + 1; }); }
    if (k > line.length) o.foot(o.T.tomorrow, clamp((k - line.length) / 6));
    return k > line.length + 8 && t > end + 500 + m * 34;
  }
}
