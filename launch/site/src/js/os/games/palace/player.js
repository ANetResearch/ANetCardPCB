// The one who plays when nobody touches the card. It sees what a person sees (rooms.js, `shows`), keeps as much of it in mind as a person
// can, and walks by that: a way is remembered in straight pieces, the first and the last best; a piece can be forgotten, or be
// wrong by one tile. Where it is not sure it stands still until the light has grown, or it risks the step. It never looks at the true
// floor in the dark.
import { random } from '../../game/day.js';
import { around, way, free, shows, flash, ATTIC, floor, max, min } from './rooms.js';
import { STILL } from './visit.js';

// span: straight pieces kept in mind; err: how often one of them is wrong; care: waits instead of guessing; pace: steps between two hops
const PRACTISED = { span: 4.6, err: 0.05, care: 0.7, pace: 16, react: 14, recall: 0.86, early: 0.1 };

export function player(v, seed, g = PRACTISED) {
  const r = random(seed ^ 0x2545f491), any = (n) => floor(r() * n), bell = () => r() + r() + r() + r() - 2;
  const keys = { left: false, right: false, up: false, down: false, a: false, point: null }, mind = new Int8Array(32), seen = new Uint8Array(32), me = v.me;
  let wait = 20, press = 0, held, goal = -1, was = '', from = -1, dir = 0, stood, go, learned, fell, pick, care = 0, tries = 0;
  const tap = (k) => { keys[k] = true; held = k; press = 5 + any(4); }, turn = (d) => tap(d === 1 ? 'right' : d === -1 ? 'left' : d > 0 ? 'down' : 'up');

  // what stays of a look at the room: the way from here to the thing, in pieces
  function learn(less = 0) {
    const map = v.room.map, w = way(map, me.i, goal = v.thing); if (!w) return;
    mind[me.i] = 1;
    // a straight piece takes a third of a second to be taken in; a room one knows comes back as well as one remembers
    const span = (v.room.echo ? g.span * g.recall : min(g.span, v.since / 18)) - less + bell() * 1.3;
    for (let i = 1, k = 0; i < w.length; k++) {
      const d = w[i] - w[i - 1], a = i; while (i < w.length && w[i] - w[i - 1] === d) i++;
      if (!w.slice(a, i).every((z) => seen[z])) continue;                           // it was never lit
      if (r() >= 1 / (1 + Math.exp((k + 1 - span) / 0.75)) && !(i === w.length && r() < 0.5)) continue;
      const off = r() < g.err * (1 + k * 0.4) ? (r() < 0.5 ? 1 : -1) * (d * d < 2 ? 8 : 1) : 0;
      for (const at of w.slice(a, i)) {
        const z = at + off; if (z >= 0 && z < 32 && (off * off > 1 || z >> 3 === at >> 3)) mind[z] = 1;
        for (const n of around(at)) if (!free(map[n]) && r() < 0.8 && n + off >= 0 && n + off < 32 && !w.includes(n + off)) mind[n + off] = -1;
      }
    }
  }
  // the next step as this head sees it: over tiles it believes in, over unknown ones only where it must
  function next() {
    const cost = Array(32).fill(1e9), q = [goal], over = (i) => (mind[i] > 0 ? 1 : 2.6); if (goal < 0 || goal === me.i) return 0;
    for (let i = 0; i < 32; i++) if (v.known[i]) mind[i] = free(v.room.map[i]) ? 1 : -1;     // what is lit is certain
    cost[goal] = 0;
    for (const a of q) for (const n of around(a)) if (mind[n] >= 0 && cost[a] + over(a) < cost[n] - 0.01) { cost[n] = cost[a] + over(a); q.push(n); }
    let best = me.i, low = 1e8; for (const n of around(me.i)) if (mind[n] >= 0) { const c = cost[n] + over(n) + (n - me.i === dir ? -0.2 : 0) + (n === from ? 0.6 : 0); if (c < low) { low = c; best = n; } }
    return best - me.i;
  }
  const CHANGED = {
    look() { mind.fill(0); seen.fill(0); from = -1; dir = stood = 0; go = r() < g.early && v.room.type !== ATTIC && !v.room.pace ? v.room.light * (0.5 + r() * 0.3) : 0; },
    dark() { if (learned !== v.room || fell) learn(v.room.type === ATTIC ? 1 : 0); learned = v.room; fell = false; wait = g.react + bell() * 4; },
    oops() { fell = true; mind.fill(0); },
    ask() { wait = 70 + r() * 40; pick = -1; },
  };
  function walk() {
    if (me.hop) return;
    if (v.room.type === ATTIC && flash(v.since) > 1) { seen.fill(1); if (!stood) learn(0.6); stood = 1; wait = 16; return; }
    stood = 0;
    if (v.cat && v.cat.eyes) goal = v.thing;                                          // it follows the eyes
    let d = next(); if (!d) { wait = 14; return; }
    const sure = mind[me.i + d] > 0;
    if (!sure && me.still < STILL + 8 && r() < g.care && v.wax > 150) { wait = STILL + 14 - me.still + r() * 14; care = 1; return; }
    if (r() < 0.006 + 0.012 * (4.6 / g.span - 0.6) && !care) { const o = around(me.i); d = o[any(o.length)] - me.i; }      // a slip of the thumb
    care = 0; turn(d); wait = max(11, g.pace + bell() * 2.5 + (d !== dir ? 5 + r() * 9 : 0) + (sure ? 0 : 16)); dir = d; from = me.i;
  }
  // "where was the key?"
  function choose() {
    const q = v.rooms;
    if (pick < 0) { const at = q.findIndex((q) => q.kind === v.asked); pick = r() < g.recall - 0.03 * (q.length - at) ? at : any(q.length); }
    if (pick === v.at) { tap('a'); wait = 40; return; }
    if (++tries > 14) { pick = v.at; tries = 0; return; }
    const x = q[pick].cell[0] - q[v.at].cell[0], y = q[pick].cell[1] - q[v.at].cell[1];
    turn(x && (r() < 0.7 || !y) ? Math.sign(x) : y > 0 ? -8 : 8); wait = 16 + r() * 12;
  }

  return {
    step() {
      const st = v.state;
      if (press && --press === 0) keys[held] = false;
      if (st !== was) CHANGED[was = st]?.();
      if (st === 'look' || (st === 'oops' && v.s > 37)) for (let i = 0; i < 32; i++) if (st === 'oops' || shows(v.room, i, v.s)) seen[i] = 1;
      if (press || --wait > 0) return keys;
      if (st === 'look' && go && v.s > go) { learn(); const d = next(); if (d) turn(d); wait = g.pace; go = 0; }
      if (st === 'dark') walk();
      if (st === 'ask') choose();
      return keys;
    },
  };
}
