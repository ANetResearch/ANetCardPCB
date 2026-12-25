// The smiley's walk through the day: fixed steps of 1/60 s, nothing but numbers, so that the same day and the same keys give the
// same walk. x: the middle of the smiley, h: its feet above the ground (negative in a gap). keys: { left, right, a }.
//
// A jump begins with two steps in the knees, leaves the ground with JUMP and rises while A is held; let go early, it is a small one.
// GRACE: a jump still counts just after the edge (the coyote's moment); EARLY: and just before the landing.
export const STEP = 1 / 60;
export const BODY = { half: 6, tall: 20, foot: 3, reach: 8 };
const PACE = 46, SPEED_UP = 330, SLOW = 480, IN_AIR = 250;
const JUMP = 127, RISE = 330, FALL = 480, CUT = 50, FALL_MAX = 190;
const KNEES = 2, GRACE = 0.09, EARLY = 0.12;
const WET = 0.86, SHAKE_FREE = 0.46, STARTLE = 66, UNDER = 0.42, SIT = 3.2;       // wet: a small hop for the fright, then it shakes itself

export class Walk {
  constructor(day) {
    this.day = day;
    Object.assign(this, { t: 0, x: 40, h: 0, vx: 0, vh: 0, face: 1, ground: true, knees: 0, rising: false, grace: 0, early: 0, wasA: false,
      mode: 'walk', modeT: 0, stride: 0, still: 0, land: 1, fell: 0, wet: null, steps: 0, splashes: 0, over: false, place: 0 });
    this.found = [];
    this.out = [];                       // what has happened in this step: step jump land take splash dip hop place home over
  }
  say(type, o = {}) { this.out.push({ type, x: this.x, h: this.h, ...o }); }
  get progress() { return Math.min(1, Math.max(0, (this.x - 40) / (this.day.home - 40))); }

  gapAt(x) { for (const g of this.day.gaps) if (x > g.x + 1 && x < g.x + g.w - 1) return g; return null; }
  puddleAt(x) { for (const q of this.day.puddles) if (x > q.x - 1 && x < q.x + q.w + 1) return q; return null; }
  // what is under the feet between two heights (feet at `from`, one step later at `to`); -99: nothing
  floor(x, from, to) {
    let best = -99;
    const a = x + BODY.foot + 1, b = x - BODY.foot - 1, top = from + 0.01;
    for (const q of this.day.boxes) if (a > q.x && b < q.x + q.w && top >= q.h && to <= q.h && q.h > best) best = q.h;
    for (const q of this.day.boards) if (a > q.x && b < q.x + q.w && top >= q.h && to <= q.h && q.h > best) best = q.h;
    if (best < 0 && from >= -0.01 && to <= 0 && !this.gapAt(x)) best = 0;
    return best;
  }

  step(keys) {
    this.out = [];
    if (this.over) return this.out;
    this.t += STEP; this.modeT += STEP; this.land += STEP;
    // the day is over: it sits on its chair for a while
    if (this.mode === 'sit') { this.vx = this.vh = 0; if (this.modeT > SIT) { this.over = true; this.say('over'); } return this.out; }
    const a = !!keys.a, pressed = a && !this.wasA;
    this.wasA = a;
    this.early = pressed ? EARLY : Math.max(0, this.early - STEP);
    const free = this.mode === 'walk' || (this.mode === 'wet' && this.modeT > SHAKE_FREE);
    let dir = free ? (keys.right ? 1 : 0) - (keys.left ? 1 : 0) : 0;
    if (this.mode === 'home') dir = this.x < this.day.home - 11 ? 1 : 0;
    if (this.mode === 'wet' && (this.modeT > WET || dir || (free && this.early))) this.mode = 'walk';

    // under: the water of a gap keeps it for a moment, then it hops out at the far side
    if (this.mode === 'under') {
      this.vx = this.vh = 0;
      if (this.modeT > UNDER) { const g = this.gap; this.mode = 'hop'; this.modeT = 0; this.x = g.x + g.w - 5; this.h = -9; this.vh = 128; this.vx = 30; this.face = 1; this.ground = false; this.say('hop'); }
      return this.out;
    }
    if (this.mode === 'hop') dir = 1;

    // along the ground
    const want = dir * PACE * (this.mode === 'home' ? 0.8 : 1), rate = (this.ground ? (dir ? SPEED_UP : SLOW) : IN_AIR * (dir ? 1 : 0.4)) * STEP;
    if (this.mode !== 'wet') this.vx += Math.max(-rate, Math.min(rate, want - this.vx)); else this.vx *= 0.8;
    if (dir) this.face = dir;
    let nx = this.x + this.vx * STEP;
    nx = Math.max(12, Math.min(this.day.length - 12, nx));
    // crates stand in the way, unless the feet are nearly over them
    for (const b of this.day.boxes) {
      if (this.h >= b.h - 0.01) continue;
      const near = nx + BODY.half > b.x && nx - BODY.half < b.x + b.w;
      if (!near) continue;
      if (this.h > b.h - 4 && !this.ground && this.vh <= 40) { this.h = b.h; this.vh = 0; continue; }          // the toes catch the edge
      const left = this.x < b.x + b.w / 2;
      nx = left ? Math.min(nx, b.x - BODY.half) : Math.max(nx, b.x + b.w + BODY.half);
      if ((left && this.vx > 0) || (!left && this.vx < 0)) this.vx = 0;
    }
    if (this.gap && this.h < -0.5) { const g = this.gap; if (this.mode !== 'hop') nx = Math.max(g.x + 5, Math.min(g.x + g.w - 5, nx)); }
    const moved = nx - this.x;
    this.x = nx;

    // up and down
    if (this.ground) {
      this.grace = GRACE;
      if (this.floor(this.x, this.h, this.h) < -1) this.ground = false;
    } else this.grace = Math.max(0, this.grace - STEP);
    if (this.mode === 'home' && this.ground && this.h === 0 && this.x >= this.day.home - 12 && !this.knees && this.modeT > 0.2) this.knees = KNEES;
    if (free && this.early && this.grace && !this.knees && this.mode === 'walk') { this.knees = KNEES; this.early = 0; }
    if (this.knees && --this.knees === 0) {
      this.vh = this.mode === 'home' ? 92 : JUMP; this.ground = false; this.grace = 0; this.rising = this.mode !== 'home';
      this.say('jump');
    }
    if (!this.ground) {
      if (this.rising && (!a || this.vh <= 0)) { if (!a && this.vh > CUT) this.vh = CUT; this.rising = false; }
      this.vh = Math.max(-FALL_MAX, this.vh - (this.vh > 0 ? RISE : FALL) * STEP);
      const to = this.h + this.vh * STEP;
      const chair = this.mode === 'home' && this.vh <= 0 && this.h >= 9 && to <= 9;
      const top = this.vh > 0 ? -99 : chair ? 9 : this.floor(this.x, this.h, to);
      if (top > -1) {
        this.fell = -this.vh; this.h = top; this.vh = 0; this.ground = true; this.land = 0;
        this.say('land', { speed: this.fell });
        if (this.mode === 'hop') { this.mode = 'wet'; this.modeT = 0; }
        if (this.mode === 'home') { this.mode = 'sit'; this.modeT = 0; this.x = this.day.home; this.vx = 0; this.face = 1; this.say('home'); }
      } else this.h = to;
      const g = this.h < 0 && this.gapAt(this.x);
      if (g && this.mode === 'walk') this.gap = g;
      if (this.gap && this.h < -13 && this.mode === 'walk') { this.mode = 'under'; this.modeT = 0; this.splashes++; this.say('dip'); }
    }
    if (this.mode === 'sit') return this.out;

    // puddles
    const p = this.ground && this.h === 0 ? this.puddleAt(this.x) : null;
    if (p && this.wet !== p && this.mode === 'walk') { this.wet = p; this.mode = 'wet'; this.modeT = 0; this.splashes++; this.knees = this.early = 0; this.vh = STARTLE; this.ground = this.rising = false; this.say('splash', { p }); }
    if (!p && this.ground) this.wet = null;

    // the feet: a step for every 7 px
    if (this.ground && Math.abs(this.vx) > 6 && this.mode !== 'wet') {
      const n = Math.floor(this.stride / 7);
      this.stride += Math.abs(moved);
      if (Math.floor(this.stride / 7) !== n) { this.steps++; this.say('step'); }
      this.still = 0;
    } else if (this.ground) { this.still += STEP; if (Math.abs(this.vx) < 6) this.stride = 0; }

    // small things
    for (const q of this.day.things) {
      if (q.taken || Math.abs(q.x - this.x) >= BODY.reach + 5) continue;
      if (Math.abs(q.h - this.h - 12) < 15) { q.taken = true; q.at = this.t; this.found.push(q); this.say('take', { q }); }
    }
    // from place to place
    const places = this.day.places;
    if (this.x >= places[this.place].to && this.place < places.length - 1) this.say('place', { name: places[++this.place].name });
    if (this.mode === 'walk' && this.ground && this.h === 0 && this.x > this.day.home - 40) { this.mode = 'home'; this.modeT = 0; this.wasA = true; }
    return this.out;
  }

  // a copy that can be walked ahead without touching this one: only what lies near, the sounds and finds of its own
  ahead(near = null) {
    const w = Object.create(Walk.prototype);
    Object.assign(w, this);
    w.found = []; w.out = [];
    w.day = near ?? this.near();
    w.day.things.forEach((q) => { q.taken = false; });
    return w;
  }
  near(back = 60, on = 150) {
    const d = this.day, x0 = this.x - back, x1 = this.x + on, f = (q) => q.x < x1 && q.x + (q.w || 0) > x0;
    return { ...d, boxes: d.boxes.filter(f), boards: d.boards.filter(f), puddles: d.puddles.filter(f), gaps: d.gaps.filter(f), things: d.things.filter((q) => !q.taken && f(q)).map((q) => ({ ...q })) };
  }
}
