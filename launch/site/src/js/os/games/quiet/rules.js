// "Quiet": everything wants something, and the little face wants its rest. Fixed steps of 1/60 s, nothing but numbers, so that the
// same seed and the same hand give the same round. Pixels of the picture (160 x 86), x to the right, y downwards.
//
// The world runs on a beat (`b`), and it runs with a swing: everything that comes moves fastest on the beat and nearly rests between
// two of them (groove). What is quiet floats evenly. waves.js says what comes; here is how it moves, whom it touches, and what the
// face can do: move, slip by closely (it counts, and the world slows down for a moment), collect quiet things (they clear the air),
// and, when the moon is full, press A: "do not disturb".
import { random } from '../../game/day.js';
import { WAVES, order, DAY } from './waves.js';

export const STEP = 1 / 60, VW = 160, VH = 86;
export const FIELD = { x0: 7, x1: 153, y0: 7, y1: 74 };             // where the middle of the face may be
export const CORE = 2.5;                                            // half of what can be hit of it; it is drawn 13 x 11
export const NEAR = 5, HURT = 3;                                    // so many pixels past is a near miss; the third hit ends the round
const PACE = 1.4, TURN = 0.5;                                       // the cross key: pixels a step (84 a second), and how fast it gets there
const DRAW = 0.32, RUSH = 3.4, STRETCH = 1.25;                      // the pointer: part of the way in a step, at most; a finger goes further than it moves
const EARLY = 0.22;                                                 // A a little before the moon is full counts; and so it does while a hit stands still (FREEZE)
const TAP = 0.22, SAFE = 1.5, FREEZE = 5;
const SWING = 0.55, TAU = 2 * Math.PI;
export const groove = (b) => b + SWING / TAU * Math.sin(TAU * b);
const BEATS = [36, 32, 30, 28, 27];                                 // steps to a beat, day by day: 100, 112, 120, 129, 133 a minute
export const beatOf = (day) => BEATS[Math.min(day, 4)];
const SEES = 34;                                                    // pixels: two balloons so near to each other forget the face
const GROWN = 0.17;                                                 // beats: so long a window opens, and does no harm

// half of what can touch, always inside what is drawn
export const SIZE = { letter: [5, 2.5], late: [5, 2.5], bell: [3.5, 3.5], dot: [3, 3], day: [3.5, 4], talk: [5.5, 3.5], word: [3, 1.5], phone: [7, 5], box: [8, 5], big: [7, 7], mid: [4.5, 4.5], clock: [5, 6] };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const turn = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

// ---- how things move: where q is at the beat b --------------------------------------------------------------------------------------
export function place(q, b) {
  const u = groove(b) - groove(q.go);
  if (q.way === 'go') {
    // before it goes, it looks in: from further out to its first place
    const k = b < q.go ? Math.min(1, (b - q.at) / (q.go - q.at)) : 1, back = b < q.go ? 5 * (1 - k * (2 - k)) : 0, s = q.s ? q.s * Math.sin(TAU * (Math.max(0, u) / q.p + q.f)) : 0;
    const d = b < q.go ? -back : q.v * u;
    q.x = q.ox + q.dx * d - q.dy * s; q.y = q.oy + q.dy * d + q.dx * s;
  } else if (q.way === 'belt') {
    const d = b < q.go ? -5 * (1 - (b - q.at) / (q.go - q.at)) : q.v * u;
    q.x = (((q.ox + q.w * u) % q.len) + q.len) % q.len - 10; q.y = q.oy + d;
  } else if (q.way === 'hop') {
    const n = Math.max(0, u) / q.p, f = n - Math.floor(n);
    q.x = q.ox + q.v * Math.max(0, u); q.y = q.oy - q.h * 4 * f * (1 - f); q.f = f;
  } else if (q.way === 'ring') q.r = b < q.go ? q.r0 * (b - q.at) / (q.go - q.at) : q.r0 + q.v * u;
}

// does the core of the face at (x, y), grown by `more`, touch q?
export function touches(q, x, y, more = 0) {
  if (q.way === 'ring') {
    if (q.r <= q.r0) return false;
    const dx = x - q.x, dy = y - q.y, d = Math.sqrt(dx * dx + dy * dy), [g, h] = q.holes;
    if (Math.abs(d - q.r) > CORE + 0.8 + more) return false;
    const a = Math.atan2(Math.min(0, dy), dx);                                      // below its middle is the roof, no sound
    return Math.abs(turn(a - g[0])) * d >= g[1] * d - 2 - more && Math.abs(turn(a - h[0])) * d >= h[1] * d - 2 - more;
  }
  if (q.way === 'window' && !q.open) return false;
  const e = CORE + more;
  return Math.abs(x - q.x) < q.hx + e && Math.abs(y - q.y) < q.hy + e;
}
const outside = (q) => q.x < -16 || q.x > VW + 16 || q.y > VH + 9 || q.y < -14;

export class Quiet {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.r = random(this.seed ^ 0x51e7);
    Object.assign(this, {
      n: 0, t: 0, b: 0, day: 0, wave: -1, plan: order(this.r), from: 0, to: 1, k: 0, name: '',
      x: 103, y: 70, vx: 0, vy: 0, tx: 103, ty: 70, hand: '',                       // it lies in its chair on the roof
      score: 0, badge: 0, safe: 0, freeze: 0, slow: 0, row: 0, rowT: 0, moon: 0.7, hush: 0, hushB: -1, still: -1, cat: 0, calms: 0,
      wasA: true, wasDown: true, hover: true, finger: false, px: 0, py: 0, kx: 0, ky: 0, downAt: -9, far: 0, early: 0, over: false, asked: false, rate: 1,       // whoever still presses the key that began the game has not pressed A
    });
    this.things = []; this.list = []; this.quiet = []; this.gone = new Set();
    this.out = [];
  }
  say(type, o) { this.out.push({ type, x: this.x, y: this.y, ...o }); }
  get beat() { return beatOf(this.day); }
  get night() { return this.name === 'late'; }
  // the light: 0 first light, 1 night
  get light() { return this.night ? 1 : clamp((this.wave + clamp((this.b - this.from) / Math.max(1, this.to - this.from), 0, 1)) / DAY, 0, 1) * 0.93; }

  // ---- what comes ----------------------------------------------------------------------------------------------------------------------
  next() {
    this.wave++;
    if (this.wave > DAY) { this.wave = 0; this.day++; this.plan = order(this.r, this.plan); this.say('dawn'); }
    this.from = Math.ceil(Math.max(this.b - 0.02, this.still));
    this.name = this.wave === DAY ? 'late' : this.plan[this.wave];
    this.k = this.wave === DAY ? Math.min(1, this.day * 0.5) : this.day === 0 ? this.wave / (DAY - 1) * 0.9 : Math.min(this.day < 3 ? 1.6 : 1.9, 0.4 + this.day * 0.3 + this.wave / (DAY - 1) * 0.6);
    const { list, length } = makeWave(this.name, this.seed, this.day * 16 + this.wave, this.k, this.day);
    for (const q of list) { q.at += this.from; q.go += this.from; }
    this.list = list; this.to = this.from + length;
    this.say(this.night ? 'night' : 'wave', { name: this.name });
  }
  enter(q) {
    if (this.gone.has(q.by)) return;                                                // the one that sends it is asleep
    if (q.quiet) { this.quiet.push(q); this.say('quiet', { q }); return; }
    if (q.aim === 'x' || q.aim === 'xy') q.ox = this.x;
    if (q.aim === 'y' || q.aim === 'xy') q.oy = this.y;
    // The first window of a round opens at the left of the face or below it, its cross sixteen pixels away: sooner or later somebody touches it.
    if (q.way === 'window' && !this.asked) { this.asked = true; const l = q.ox > q.w + 18; q.ox += (l ? -15 : 14) - q.w / 2; q.oy += q.h / 2 + (l ? 0 : 6); }
    if (q.way === 'window') { q.ox = clamp(q.ox, q.w / 2 + 2, VW - q.w / 2 - 2); q.oy = clamp(q.oy, q.h / 2 + 5, 80 - q.h / 2); q.hx = q.w / 2 - 2; q.hy = q.h / 2 - 2; q.open = false; }
    q.x = q.ox; q.y = q.oy;
    if (q.way === 'chase') { q.vx = q.vy = 0; }
    place(q, this.b);
    this.things.push(q);
    this.say('come', { q });
  }

  // ---- the hand --------------------------------------------------------------------------------------------------------------------------
  // Moves the face, and says whether "do not disturb" is asked for. A mouse: the face goes where it points. A finger would hide the face,
  // so the face follows its movement, wherever the finger lies; a short tap is A. The cross key: eight ways.
  lead(keys) {
    const p = keys.point && isFinite(keys.point.x + keys.point.y) ? keys.point : null, dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    let ask = !!keys.a && !this.wasA;
    this.wasA = !!keys.a;
    if (p) {
      const x = p.x / 2, y = p.y / 2, down = !!p.down, pressed = down && !this.wasDown, touch = p.touch ?? (this.finger || (down && !this.hover)), was = this.hover || this.wasDown;
      if (touch) {
        if (pressed || !was || this.n === 1) { this.downAt = pressed ? this.t : -9; this.far = 0; this.tx = this.x; this.ty = this.y; ask = false; }
        else {
          const u = x - this.px, v = y - this.py;
          if (u || v) { this.far += Math.abs(u) + Math.abs(v); this.hand = 'finger'; this.tx = clamp(this.tx + u * STRETCH, FIELD.x0, FIELD.x1); this.ty = clamp(this.ty + v * STRETCH, FIELD.y0, FIELD.y1); }
          if (!down && this.wasDown) ask = ask || this.tapped();
        }
      } else {
        if (pressed) ask = true;                                                      // whether or not it has come as a key, too: it is one
        // a mouse that merely lies there does not take the lead from the cross key: a press or four pixels of the display do
        if (pressed || this.hand !== 'keys' || Math.hypot(x - this.kx, y - this.ky) > 2) { this.hand = 'mouse'; this.tx = clamp(x, FIELD.x0, FIELD.x1); this.ty = clamp(y, FIELD.y0, FIELD.y1); }
      }
      this.px = x; this.py = y; this.wasDown = down; this.finger = touch && down; this.hover = !touch;
    } else {
      if (this.finger && this.wasDown) ask = ask || this.tapped();                    // the finger has gone
      this.wasDown = this.hover = this.finger = false;
      if (this.hand !== 'keys') this.hand = '';
    }
    if (dx || dy) { this.hand = 'keys'; this.kx = this.px; this.ky = this.py; }
    if (this.hand === 'mouse' || this.hand === 'finger') {
      let vx = (this.tx - this.x) * DRAW, vy = (this.ty - this.y) * DRAW; const v = Math.hypot(vx, vy);
      if (v > RUSH) { vx *= RUSH / v; vy *= RUSH / v; }
      this.vx = vx; this.vy = vy;
    } else {
      const f = dx && dy ? PACE * Math.SQRT1_2 : PACE;
      this.vx += (dx * f - this.vx) * TURN; this.vy += (dy * f - this.vy) * TURN;
      if (Math.abs(this.vx) + Math.abs(this.vy) < 0.02) this.vx = this.vy = 0;
    }
    return ask;
  }
  tapped() { return this.t - this.downAt < TAP && this.far < 4; }

  // ---- a step -------------------------------------------------------------------------------------------------------------------------------
  step(keys) {
    const out = this.out; out.length = 0;
    if (this.over) return out;
    this.n++; this.t += STEP;
    const ask = this.lead(keys);
    this.early = ask ? EARLY : Math.max(0, this.early - STEP);
    if (this.freeze > 0) {
      // a moment stands still; whoever presses A now has been in time
      this.freeze--;
      if (this.early && this.moon >= 1) { this.badge = this.wasBadge; this.freeze = 0; this.say('saved'); this.disturbNot(); } else if (!this.freeze) this.hit();
      return out;
    }
    this.x = clamp(this.x + this.vx, FIELD.x0, FIELD.x1); this.y = clamp(this.y + this.vy, FIELD.y0, FIELD.y1);
    this.slow = Math.max(0, this.slow - STEP); this.safe = Math.max(0, this.safe - STEP);
    if (this.row && (this.rowT -= STEP) <= 0) this.row = 0;
    const was = this.b;
    this.rate = (this.slow > 0 ? 0.45 + 0.55 * Math.max(0, 1 - this.slow / 0.12) : 1) * (this.safe > SAFE - 0.6 ? 0.55 : 1);
    this.b += this.rate / this.beat;
    if (Math.floor(this.b) !== Math.floor(was)) this.say('beat', { n: Math.floor(this.b) & 3 });
    if (this.early && this.moon >= 1) this.disturbNot(); else if (ask) this.say('notyet');

    if (this.b >= this.to && !this.things.some((q) => !q.dead)) this.next();
    else if (this.wave < 0 && this.b >= this.to) this.next();
    while (this.list.length && this.list[0].at <= this.b) this.enter(this.list.shift());
    this.move();
    this.meet();
    return out;
  }

  move() {
    const b = this.b, moved = (groove(b) - groove(b - this.rate / this.beat));
    for (let i = 0; i < this.things.length; i++) {
      const q = this.things[i];
      if (!q.off && b >= q.go) { q.off = true; this.say('go', { q }); }
      if (q.way === 'chase') this.chase(q, moved);
      else if (q.way === 'window') { const was = q.open; q.open = b >= q.go && b < q.go + q.stay; if (q.open && !was) this.say('open', { q }); if (b >= q.go + q.stay) { q.dead = true; this.count(1); this.say('shut', { q }); } } else if (q.way === 'still') { if (b > q.go + q.stay) { q.dead = true; this.say('leave', { q }); } } else {
        place(q, b);
        if (q.way === 'hop') this.hop(q, b);
        if (q.way === 'ring' ? q.r > 190 : b > q.go + 1 && outside(q)) { q.dead = true; this.count(1); }
      }
    }
    for (let i = 0; i < this.quiet.length; i++) {                                   // quiet things float evenly
      const q = this.quiet[i], u = b - q.go;
      q.x = q.ox + q.dx * q.v * u + q.s * Math.sin(u * 0.8 + q.f); q.y = q.oy + q.dy * q.v * u + 2 * Math.sin(u * 1.1);
      if (u > 2 && outside(q)) q.dead = true;
    }
    this.sweep();
  }
  sweep() { alive(this.things); alive(this.quiet); }

  // a balloon goes after the face; two of them talk to each other; whoever finds nobody says it aloud
  chase(q, moved) {
    const b = this.b; if (q.dead) return;
    if (b < q.go) { const k = (b - q.at) / (q.go - q.at); q.x = q.ox + (q.ox < 80 ? 1 : -1) * 9 * k; q.y = q.oy; return; }
    if (b < q.go + q.stay) {
      let to = this; q.met = false;
      for (const o of this.things) {
        if (o === q || o.kind !== 'talk' || o.dead || b < o.go) continue;
        const u = Math.abs(o.x - q.x), v = Math.abs(o.y - q.y);
        if (u < 13 && v < 11) { o.dead = q.dead = true; this.count(10); this.moon = Math.min(1, this.moon + 0.2); this.say('friends', { q, o }); this.tellFull(); return; }
        if (u < SEES && v < SEES) { to = o; q.met = true; }                           // they have seen each other, and the face is forgotten
      }
      const dx = to.x - q.x, dy = to.y - q.y, d = Math.hypot(dx, dy) || 1, f = Math.min(1, moved * 3);
      q.vx += (dx / d * q.v - q.vx) * f; q.vy += (dy / d * q.v - q.vy) * f;
      q.x += q.vx * moved; q.y = clamp(q.y + q.vy * moved, 8, 78);
      return;
    }
    if (b >= q.go + q.stay + 1) {
      q.dead = true;
      for (let i = 0; i < 6; i++) { const a = (i + 0.5) * TAU / 6; this.born({ kind: 'word', way: 'go', ox: q.x + Math.cos(a) * 5, oy: q.y + Math.sin(a) * 4, dx: Math.cos(a), dy: Math.sin(a), v: 22 }); }
      this.say('words', { q });
    }
  }
  // the large number: every landing is a beat; then it falls apart
  hop(q, b) {
    const n = Math.floor(Math.max(0, groove(b) - groove(q.go)) / q.p + 1e-6);
    if (n !== q.hops) { if (q.hops >= 0 && n > 0) this.say('land', { q }); q.hops = n; }
    if (n < q.split) return;
    q.dead = true; this.count(1); this.say('split', { q });
    if (q.kind === 'big') for (const s of [-1, 0, 1]) this.born({ kind: 'mid', way: 'hop', ox: q.x, oy: 75, v: s * 17 + Math.sign(q.v) * 4, h: 34, p: 2, n: 3, split: 1 });
    else for (const s of [-1, 0, 1]) { const a = -Math.PI / 2 + s * 0.62; this.born({ kind: 'dot', way: 'go', ox: q.x, oy: 74, dx: Math.cos(a), dy: Math.sin(a), v: 24, n: 1 }); }
  }
  born(o) { const q = dress({ at: this.b, go: this.b, ...o }); q.x = q.ox; q.y = q.oy; this.things.push(q); return q; }

  // ---- whom it touches ------------------------------------------------------------------------------------------------------------------------
  meet() {
    const { x, y } = this;
    for (let i = 0; i < this.quiet.length; i++) { const q = this.quiet[i]; if (Math.abs(q.x - x) < 11 && Math.abs(q.y - y) < 10) { q.dead = true; this.take(q); return; } }
    for (let i = 0; i < this.things.length; i++) {
      const q = this.things[i];
      if (q.dead || this.b < q.go - 0.02) continue;
      if (q.way === 'window') {
        if (!q.open) continue;
        // its corner: closed by hand
        if (Math.abs(x - (q.x + q.w / 2 - 1)) < 8 && Math.abs(y - (q.y - q.h / 2 + 1)) < 8 && !(Math.abs(x - q.x) < q.hx && Math.abs(y - q.y) < q.hy)) { q.dead = true; this.closed(q); continue; }
        if (this.b < q.go + GROWN) continue;
      }
      const near = touches(q, x, y, NEAR);
      if (!near) {
        if (q.near && !q.counted) { q.counted = true; if (q.way !== 'window' && q.way !== 'still') this.passed(q); }
        q.near = false; continue;
      }
      if (this.safe > 0) continue;
      if (this.cat && q.way !== 'ring' && q.way !== 'window' && touches(q, x, y, 3.5)) { this.cat--; q.dead = true; if (q.way === 'still') this.gone.add(q.by); this.count(1); this.say('paw', { q }); continue; }
      // the first letters teach: they cannot end the round
      if (touches(q, x, y)) { this.by = q; this.wasBadge = this.badge; this.badge = this.wave + this.day > 0 ? this.badge + 1 : 1; this.freeze = FREEZE; this.say('hit', { q, n: this.badge }); return; }
      q.near = true;
    }
  }
  count(n) { this.score += n; }
  // a window closed by hand. The first time it asks whether one is sure, in a small one
  closed(q) {
    this.count(q.asks ? 5 : 3); this.moon = Math.min(1, this.moon + 0.08); this.say('closed', { q }); this.tellFull();
    if (!q.asks) this.born({ kind: 'window', way: 'window', asks: true, look: 3, ox: q.x, oy: q.y, w: 26, h: 21, hx: 11, hy: 8.5, open: false, go: Math.ceil(this.b * 2) / 2 + 1.5, stay: 3 });
  }
  passed(q) {
    this.row++; this.rowT = 1.6; this.slow = 0.2;
    this.count(Math.min(5, this.row)); this.moon = Math.min(1, this.moon + 0.035); this.tellFull();
    this.say('near', { q, n: this.row });
  }
  tellFull() { if (this.moon >= 1 && !this.full) { this.full = true; this.say('full'); } }
  take(q) {
    this.count(5); this.calms++; this.moon = Math.min(1, this.moon + (q.kind === 'star' ? 1 : 0.3));
    const healed = q.kind === 'cup' && this.badge > 0;
    if (healed) this.badge--;
    if (q.kind === 'cat') this.cat = 1;
    this.say('take', { q, n: this.calms - 1, healed });
    this.clear(q.kind, 2);
    this.tellFull();
  }
  // everything that is in the air falls asleep, and for some beats nothing new comes
  clear(how, beats) {
    let n = 0;
    for (const q of this.things) { if (q.dead) continue; q.dead = true; n++; if (q.by) this.gone.add(q.by); }
    this.count(n); this.still = this.b + beats;
    // What would have come meanwhile stays away, and with a telephone or a large letter all that it sends. The others move up by whole beats: the
    // next one comes when the silence ends, not when its old time has come. A quiet thing is never lost.
    const left = this.list.filter((q) => { if (q.by && q.at < this.still) this.gone.add(q.by); return q.quiet || (q.at >= this.still && !this.gone.has(q.by)); });
    const next = left.find((q) => !q.quiet), d = Math.max(0, Math.floor((next ? next.at : this.to) - this.still));
    for (const q of left) { const at = q.quiet ? Math.max(q.at - d, this.still) : q.at - d; q.go += at - q.at; q.at = at; }
    this.list = left.sort((a, b) => a.at - b.at); this.to -= d;
    this.say('clear', { how, n, things: this.things.slice() });
  }
  disturbNot() { this.early = 0; this.moon = 0; this.full = false; this.hushB = this.b; this.safe = Math.max(this.safe, 0.3); this.say('hush'); this.clear('hush', 4); }
  hit() {
    const q = this.by;
    q.dead = true; if (q.by && q.way === 'still') this.gone.add(q.by);
    if (this.badge >= HURT) { this.over = true; this.vx = this.vy = 0; this.say('over', { q }); return; }
    this.safe = SAFE; this.row = 0;
    const near = this.things.filter((o) => !o.dead && o.way !== 'ring' && Math.hypot(o.x - this.x, o.y - this.y) < 30);
    for (const o of near) { o.dead = true; if (o.by && o.way === 'still') this.gone.add(o.by); }
    this.say('shake', { q, near });
  }
}

const alive = (a) => { let n = 0; for (let i = 0; i < a.length; i++) if (!a[i].dead) a[n++] = a[i]; a.length = n; };
// A thing with everything it needs. All of them have the same fields in the same order, and every number begins as a fraction (SHAPE): then the
// engine changes it in place. A field that began as a whole number would get a new number with every step, and somebody has to sweep them up.
const BLANK = {
  kind: '', way: '', aim: '', at: 0, go: 0, stay: 0, x: 0, y: 0, ox: 0, oy: 0, dx: 0, dy: 0, vx: 0, vy: 0, v: 0, w: 0, h: 0, s: 0, f: 0, p: 2, hx: 0, hy: 0, len: 0, r: 0, r0: 0, holes: null, n: 0, by: 0, look: 0, split: 0, hops: -1,
  dead: false, near: false, counted: false, off: false, open: false, asks: false, tray: false, mute: false, quiet: false, met: false,
}, ZERO = [0, 0];
const SHAPE = Object.fromEntries(Object.entries(BLANK).map(([k, v]) => [k, typeof v === 'number' ? v + 0.5 : v]));
export function dress(o) {
  const s = SIZE[o.kind] ?? ZERO, q = { ...SHAPE, ...BLANK, ...o };
  q.hx = o.hx ?? s[0]; q.hy = o.hy ?? s[1]; q.ox = o.ox ?? q.x; q.oy = o.oy ?? q.y; q.x = o.x ?? q.ox; q.y = o.y ?? q.oy;
  return q;
}
export function makeWave(name, seed, no, k, day = 0) {
  const r = random((seed ^ Math.imul(no + 1, 0x9e3779b1)) >>> 0), list = [];
  let by = no * 100;
  const w = { r, k, day, side: r() < 0.5 ? 1 : -1, group: () => ++by, add: (at, o) => { const { go0 = 1, ...q } = o; list.push(dress({ ...q, at, go: at + go0 })); } };
  const length = WAVES[name](w);
  // one quiet thing in the thick of it; at night it is a star. On later days only every second wave has one, then every fourth
  const kind = name === 'late' ? 'star' : ['cup', 'leaf', 'cat'][(no + day) % 3], from = r() < 0.5 ? -1 : 1, x = 80 + from * (30 + r() * 26);
  const at = Math.round(length * 0.42);
  if (!day || kind === 'star' || (day < 3 ? no % 2 : no % 4 === 1)) list.push(dress({ quiet: true, kind, at, go: at, ox: x, oy: -6, dx: 0, dy: 1, v: 8.5, s: 9 }));
  list.sort((a, b) => a.at - b.at);
  return { list, length };
}
