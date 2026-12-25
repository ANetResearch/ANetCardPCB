// What the hands do, handed to a game step by step. A picture may take long and a press may be short: every press has its time, and the step
// of that time gets it. Nothing is lost: what came and went between two pictures is down for one step.
// A game gets the same object each time: { left, right, up, down, a, b, point: { x, y, down, touch } | null }, point in px of the display
// (320 x 172), not cut at its edges, null as long as no pointer leads.
const MS = 1000 / 60, KEYS = ['left', 'right', 'up', 'down', 'a'], BIT = { left: 1, right: 2, up: 4, down: 8, a: 16, press: 32 };

export class Pad {
  constructor() {
    this.held = { left: false, right: false, up: false, down: false, a: false, press: false };
    this.out = { left: false, right: false, up: false, down: false, a: false, b: false, point: null };
    this.p = { x: 160, y: 86, down: false, touch: false };
    this.near = false;                 // a pointer leads
    this.kind = 'tap'; this.q = []; this.t = 0;
  }
  // A new game: kind says what a press of the pointer means (meta.pointer), keys(k) which keys are down already
  begin(kind, keys) { this.kind = kind; for (const e of this.q) this.put(e); this.q.length = 0; for (const k of KEYS) this.held[k] = !!keys(k); }
  // nothing is down any more, and nobody leads
  rest() { this.q.length = 0; for (const k in this.held) this.held[k] = false; this.p.down = this.near = false; }

  key(key, down, at) { this.q.push({ key, down, at, x: 0, y: 0 }); if (down && key !== 'a') this.near = false; }                    // the cross key leads, until the pointer moves again
  // kind: move | down | up | out
  point(kind, x, y, touch, at) {
    if (kind === 'out') { if (!this.held.press) this.near = false; return; }
    this.p.touch = touch;
    if (kind === 'move') { this.p.x = x; this.p.y = y; if (!touch) this.near = true; } else this.q.push({ key: 'press', down: kind === 'down', at, x, y });
  }
  put(e) { this.held[e.key] = e.down; if (e.key === 'press') { this.p.x = e.x; this.p.y = e.y; if (e.down) this.near = true; } }

  // the next picture shows the time up to now, in so many steps
  frame(now, steps) { this.t = now - steps * MS; }
  step() {
    const h = this.held, o = this.out, p = this.p;
    this.t += MS;
    if (p.touch && !h.press) this.near = false;                    // the finger has gone, and the step before this one has seen it go
    for (let seen = 0; this.q.length && this.q[0].at <= this.t + 0.01;) {
      const bit = BIT[this.q[0].key];
      if (seen & bit) break;                                       // one change of a key in one step: down now, up in the next
      seen |= bit; this.put(this.q.shift());
    }
    for (let i = 0; i < 5; i++) o[KEYS[i]] = h[KEYS[i]];
    if (h.press && (this.kind === 'tap' || (this.kind === 'move' && !p.touch))) o.a = true;
    p.down = h.press; o.point = this.near ? p : null;
    return o;
  }
  // after the end nobody does anything
  none() { const o = this.out; for (let i = 0; i < 5; i++) o[KEYS[i]] = false; o.point = null; return o; }
}
