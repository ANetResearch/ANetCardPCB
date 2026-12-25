// Small pictures set by hand, in the manner of ../../game/things.js: more things of the diary (a white edge, so that each is seen on every
// ground), the cat, a flower, the thought; and the inks of the palace.
import { INKS, thing as old } from '../../game/things.js';
import { Pen } from '../../game/pen.js';

// Every number of a drawing is one sign, 0-9 a-z A-Z = 0 to 61; a colour is three of them, one each for red, green and blue
const SIGNS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', at = (c) => SIGNS.indexOf(c);
export const colour = (s) => ((at(s[0]) * 4.181) << 16) | ((at(s[1]) * 4.181) << 8) | (at(s[2]) * 4.181);
// the inks that all rooms share, each by a letter; the tones of a room come on top of them (walls.js)
export const INK = {};
for (const s of 'aydjbHlrcQEudErjeqidfYVSgmuChUKBiXVUjfdjka89lZSGmuyqnnskoQripXGtqTIKrUb9sthntebcuxnhvGwnwZZZxLIKyMExzhnuCwpxFqmoHmglIECMJywEOWQIZmkwYjhrX223Gbbf'.match(/.{4}/g)) INK[s[0]] = colour(s.slice(1));

// a pen whose whole drawing can be moved
export class Hand extends Pen {
  constructor(w, h) { super(w, h); this.x = this.y = 0; }
  dot(x, y, c) { super.dot(x + this.x, y + this.y, c); }
  rect(x, y, w, h, c) { super.rect(x + this.x, y + this.y, w, h, c); }
}

// Drawings made of boxes: a letter for the ink, then four signs for each box: x, y, width, height.
// flip: the width of the picture, when it is wanted the other way round
export function boxes(p, s, ink, x = 0, y = 0, flip = 0) {
  for (const g of s.split(' ')) for (let i = 1; i < g.length; i += 4) { const a = x + at(g[i]), w = at(g[i + 2]); p.rect(flip ? flip - a - w : a, y + at(g[i + 1]), w, at(g[i + 3]), ink[g[0]]); }
}

// Drawings made of letters, one in each line: its name, then its rows. Things of the diary; the cat, who looks to the left (k: her coat, y: her
// eyes, m: what light there is on her back); a flower; a star of the observatory
export const ART = {};
for (const s of `key .WWWWW......... WffffcWWWWWWWW. WfWWWfcccccccfW WfW.WffffffffcW WfWWWfcWWcWcWfW WcffffcW.WcWfcW .WWWWWW..WWWWW.
letter WWWWWWWWWWWWW WlccccccccclW WclcccccccclW WcclccccclccW WccclcbclcccW WcccclbbccccW WcccccccccccW WdddddddddddW WWWWWWWWWWWWW
glasses .WW.......WW.. WkkW.....WkkW. WkWWWWWWWWWkWW WkkkkkWkkkkkW. WkllgkkkllgkW. WkglgkWkglgkW. WWkkkWWWkkkWW. ..WWW...WWW...
shell ....WWWWW.... ..WWfcfcfWW.. .WfcffcffcfW. .WfcfcfcfcfW. WfcfcfcfcfcfW WfcfcfcfcfcfW .WfcfcfcfcfW. ..WWdfcfdWW.. ....WdddW.... ....WWWWW....
watch ....WWWW.... ...WfWWfW... ...WWccWW... ..WWccccWW.. .WcllkllcdW. WcllgkgllcdW WcllgkkkgcdW WcllgggglcdW .WcllllllcW. ..WdccccdW.. ...WWWWWW...
photo WWWWWWWWWWWW WllllllllllW WlssssssfslW WlsskkssfslW WlskkkkssslW WlskWkWksslW WlrrkkrrrslW WllllllllllW WllllllllllW WWWWWWWWWWWW
star .....WW..... ....WffW.... ....WffW.... WWWWWffWWWWW WfffffffffcW .WffffffffW. ..WffffffW.. ..WffffcfW.. .WffcWWfcfW. .WcWW..WWcW. ..W......W..
sleep ...........mmmm... ..k..k...mmkkkkmm. ..kkkkmmmkkkkkkkkm .kkkkkkkkkkkkkkkkk .kmmkmmkkkkkkkkkkk .kkkkkkkkkkkkkkkkk ..kkkkkkkkkkkkkkkk kkkkkkkkkkkkkkkkk. .mkkkkkkkkkkkkk...
sit k...k...... kk.kk...... kkkkkm..... ykkyk...... ykkyk...... kkkkkm..... .kkkkkm.... .kkkkkkm... .kkkkkkkm.. .kkkkkkkk.. .kkkkkkkk.k .k.kkkkkk.k .k.kkkkkkkk .kk.kkkkkk.
walk k...k..........k. kk.kk.........kk. kkkkk.........k.. ykkyk........kk.. ykkykmmmmmmmkk... .kkkkkkkkkkkkk... ...kkkkkkkkkkk... ...kkkkkkkkkkk... ...kk.kk..kk.kk.. ..kk...k..k...k.. ..k....kk.kk..kk.
flower .ww.ww. wllwllw .wlylw. wllwllw .ww.ww. ...g... ..gg...
sky .....l..... .....w..... ....lwl.... ..llwwwll.. lwwwwwwwwwl ..llwwwll.. ....lwl.... .....w..... .....l.....`.split('\n')) { const [name, ...rows] = s.split(' '); ART[name] = rows; }
export function thing(p, kind, x, y, inks = INKS) { const a = ART[kind]; if (a) p.art(a, x - (a[0].length >> 1), y - (a.length >> 1), inks); else old(p, kind, x, y); }

// a thought: a cloud of paper and the small clouds that lead to it from the head (hx, hy); k: how far it has come. True when it is there
export function thought(p, x, y, w, h, hx, hy, k = 1) {
  const e = INKS.k, a = INKS.W, u = (hx + x + w / 2) >> 1, v = (hy + y + h) >> 1;
  if (k > 0.2) { p.disc(hx, hy, 1.4, e); p.dot(hx, hy, a); }
  if (k > 0.45) { p.disc(u, v, 2.4, e); p.disc(u, v, 1.4, a); }
  if (k > 0.7) for (const [o, c] of [[0, e], [1, a]]) for (const [i, j] of [[3, 0], [1, 2], [0, 4]]) p.rect(x + i + o, y + j + o, w - 2 * i - 2 * o, h - 2 * j - 2 * o, c);
  return k > 0.7;
}
