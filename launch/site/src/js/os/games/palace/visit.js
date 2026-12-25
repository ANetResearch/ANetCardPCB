// A visit to the palace: the rules, in fixed steps of 1/60 s, nothing but numbers. The same seed and the same keys give the same visit.
//
//   gate -> enter -> look -> dark -> found -> enter ... ; dark -> oops -> dark; after the third room and every fourth one: ask -> told;
//   the last candle: oops -> ended
//
// look: the room shows itself, each kind in its own way. The first step ends it early, and what was left of it lengthens the candle.
// dark: every right step lights its tile and plays a note. Who stands still for a second sees the tiles beside him, for as long as the
// candle lasts: then it burns three times as fast. A does the same at once, for a piece of the candle.
import { random } from '../../game/day.js';
import { BEAT, KINDS, HALL, LIBRARY, KITCHEN, GREENHOUSE, ATTIC, OBSERVATORY, around, way, free, tune, makeRoom, place, floor, round, abs, min, max, clamp } from './rooms.js';

export const STEP = 1 / 60;
export const HOP = 10, SCROLL = 34, STILL = 62;
const REST = 5, CATCH = 21, LIFT = 95, ANSWER = 660, DIR = { left: -1, right: 1, up: -8, down: 8 };
// where the plan stands in the picture: the left edge of its first column, the ground, the size of a room
export const PLAN = { x: 48, y: 68, w: 18, h: 13 };
// where a point of the display lies on the floor (the pictures are 160 x 86; the display counts double): nearest tile
export const tileAt = (x, y) => clamp(floor((x / 2 - 8) / 18), 0, 7) + 8 * clamp(floor((y / 2 - 32) / 12), 0, 3);

export function visit(seed, best = 0) {
  const r = random(seed ^ 0x3c6ef35f), any = (n) => floor(r() * n), out = [], queue = [], was = {};
  const known = new Uint8Array(32), bloom = new Uint8Array(32), stamp = new Int32Array(32), rooms = [], lamps = [0, 0, 0, 0, 0, 0];
  const me = { i: 0, from: 0, hop: 0, land: 99, face: 1, dir: 1, still: 0, bump: 0 };
  const v = { seed, rooms, known, bloom, stamp, me, lamps, step, route, state: 'gate', t: 0, s: 0, lights: 3, score: 0, over: false, get thing() { const c = v.cat; return !c || (c.at >= 0 && !c.has) ? room.t : c.has ? c.i : room.first; } };
  let room, cat, exit, held = 0, heldFor = 0, press, tap, lead, touch, saw, steps = 0, notes = 0;
  const sound = (name, n = 0) => out.push({ type: 'sound', name, n }), to = (state) => { v.state = state; v.s = 0; };
  const fresh = () => { queue.length = held = 0; v.goal = -1; press = tap = lead = false; }, some = () => press || tap || queue.length > 0;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const k = any(i + 1); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  const kinds = ['key', ...shuffle(KINDS.slice(1)), ...shuffle([...KINDS]), ...shuffle([...KINDS])], types = [0, 1, 2, ...shuffle([3, 4, 5]), 6];
  while (types.length < 49) types.push(...shuffle([0, 1, 2, 3, 4, 5]), 6);
  open();

  function step(k) {
    out.length = 0; v.t++; v.s++;
    read(k ?? {});
    if (v.t < 2 && k && k.a) v.s = 22;                                             // the next try: the key that began it is still down
    STATES[v.state]();
    shine();
    return out;
  }

  // ---- keys and pointer: what is new in this step ------------------------------------------------------------------------------------
  function read(k) {
    for (const n in DIR) {
      if (k[n] && !was[n]) { queue[min(queue.length, 1)] = held = DIR[n]; heldFor = 0; v.goal = -1; }
      if (!k[n] && was[n] && held === DIR[n]) { held = 0; for (const m in DIR) if (k[m]) { held = DIR[m]; heldFor = 0; } }
      was[n] = !!k[n];
    }
    if (held) heldFor++;
    press = !!k.a && !was.a; was.a = !!k.a;
    const p = v.point = k.point || null, down = !!(p && p.down), h = p ? tileAt(p.x, p.y) : -1;
    tap = down && !touch; touch = down;
    if (tap || !down) lead = tap;
    if (h !== v.hover) { v.hover = h; v.trace = null; }
  }

  // ---- from room to room ---------------------------------------------------------------------------------------------------------------
  // the next room; it is made when the door opens
  function open() {
    const n = rooms.length;
    let type = types[n % 49], side = room ? room.side : 0, echo = null, move;
    // later the way leads back into a room one knows, and its lamp only flickers
    if (n > 8 && (n % 7 === 2 || n % 7 === 5)) { const c = rooms.filter((q) => !q.echo && q.side !== side && q.n < n - 3 && q.type !== ATTIC && q.type !== KITCHEN); if (c.length) { echo = c[any(c.length)]; type = echo.type; } }
    let cell = room ? place(r, rooms, type, room) : [1 + any(2), 0];
    if (room) { const up = cell ? cell[1] - room.cell[1] : 0; move = !cell ? (r() < 0.5 ? 'u' : 'd') : n < 2 ? 'h' : up < 0 ? 'd' : up || echo ? 'u' : 'h'; }
    if (move && move !== 'h') side ^= 1;
    const row = move === 'h' ? room.e >> 3 : 1 + any(2), q = v.next = echo ? { ...echo, n, echo: true, light: 22, wax: round(echo.wax * 1.15) } : makeRoom(r, { type, n, side, row, kind: kinds[n % 42] });
    if (n === 1) cell = [room.cell[0] + 1, 0];
    q.twice = !cell; q.cell = cell ?? rooms[any(n)].cell; q.known = false; v.move = move;
  }
  function enter() {
    v.old = v.state === 'told' || v.state === 'gate' ? null : room; to('enter');
    const q = room = v.room = v.next, d = q.side ? -1 : 1; rooms.push(q);
    known.fill(0); bloom.fill(0); stamp.fill(-9999);
    Object.assign(me, { i: q.s, from: q.s, face: d, dir: d, bump: 0, land: 0 });
    // the cat sleeps beside the thing, where she can be seen
    cat = v.cat = q.first < 0 ? null : { i: around(q.first).find((i) => free(q.map[i]) && q.map[i + 8] !== '#' && i !== q.s && i !== q.t && i !== q.catWay[1]) ?? q.first, at: -1, eyes: 0, hop: 0, from: 0, has: false };
    v.wax = v.full = q.wax; notes = 0; exit = null; v.how = ''; fresh();
  }

  // ---- the walk ------------------------------------------------------------------------------------------------------------------------
  function dark() {
    v.since++;
    if (room.type === ATTIC && v.since % (4 * BEAT) === 8) sound('thunder', (v.since >> 7) & 1);
    // A, or a press on it: the candle is lifted. Paid once, and never with the last of it
    if (press || (tap && v.hover === me.i)) { if (v.wax <= LIFT) me.land = 0; else if (me.still < STILL) { v.wax -= LIFT; me.still = STILL - 1; } v.goal = -1; }
    const b = me.still > STILL ? 3 : 1; v.wax -= b;
    if (v.wax > 0 && v.wax < 3 * BEAT && v.wax % BEAT < b) sound('tick', floor(v.wax / BEAT));
    if (v.wax <= 0) { if (me.hop) v.wax = 1; else { lose('wax'); return; } }
    if (cat) prowl();
    walk(true);
    if (v.state === 'dark' && !me.hop && me.i === v.thing) take();
  }
  // the cat gets up, takes the thing and carries it off
  function prowl() {
    const c = cat, s = v.s, go = (i) => { c.from = c.i; c.i = i; c.hop = 1; }; if (c.hop && ++c.hop > 14) c.hop = 0;
    if (c.at < 0) {
      if (v.how) { c.at = 0; c.i = room.t; c.eyes = 1; return; }                    // after a fall she sits where she has put it
      if (s === 24) { c.eyes = 1; sound('cat'); }
      if (s === 48 && c.i !== room.first) go(room.first);
      if (s === 70) { c.at = 1; c.has = true; c.since = 0; }
    } else if (c.has) {
      if (++c.since % 24 === 1 && c.at < room.catWay.length) go(room.catWay[c.at++]);
      if (c.at >= room.catWay.length && !c.hop) { c.has = false; c.at = 0; }
    }
  }
  function walk(dark) {
    if (me.bump) me.bump--;
    if (me.hop) { if (++me.hop > HOP) { me.hop = me.land = 0; landed(dark); } return; }
    me.land++;
    if (lead) { const g = v.hover; if (g !== v.goal && g !== me.i && (tap || me.land > 2)) { v.goal = g; queue.length = 0; } }
    const d = want(dark);
    if (d) { me.still = 0; v.trace = null; hop(d, dark); } else if (++me.still === STILL && dark) reveal(around(me.i));
  }
  function want(dark) {
    if (queue.length) return queue.shift();
    if (held && heldFor > CATCH && me.land >= REST) return held;
    if (v.goal >= 0) {
      if (v.goal === me.i) { v.goal = -1; return 0; }
      if (me.land < 3) return 0;
      const p = route(v.goal, dark); if (p) return p[1] - me.i;
      v.goal = -1;
    }
    if (dark || v.s < 37 || me.land < 2) return 0;
    // found: it goes to the door by itself
    let k = exit.indexOf(me.i); if (k < 0) { exit = way(room.map, me.i, room.e); return 0; }
    return ++k < exit.length ? exit[k] - me.i : room.side ? -1 : 1;
  }
  // the way a press leads: what one knows is walked round, all the rest is taken for floor; first along the longer side
  function route(to, dark) {
    const dx = (to & 7) - (me.i & 7), dy = (to >> 3) - (me.i >> 3);
    return way(room.map, me.i, to, (s, i) => free(s) || (dark && (!known[i] || i === to)), me.hop || (me.land < 40 && me.still < 40 && v.goal === to) ? me.dir : abs(dx) >= abs(dy) ? Math.sign(dx) : 8 * Math.sign(dy));
  }
  function hop(d, dark) {
    const to = me.i + d, inside = around(me.i).includes(to), s = room.map[to];
    if (d * d < 2) me.face = d;
    me.dir = d;
    if (!dark && me.i === room.e && d === (room.side ? -1 : 1)) { leave(); return; }
    // nobody steps into a hole one knows
    if (!inside || s === '#' || (s === 'o' && (!dark || known[to]))) { me.bump = 8; me.land = 0; v.goal = -1; if (inside) known[to] = 1; sound('land'); return; }
    me.from = me.i; me.i = to; me.hop = 1; steps++;
    if (!dark) sound('step', steps);
  }
  function landed(dark) {
    const i = me.i, first = stamp[i] < 0;
    if (dark) {
      known[i] = 1; if (room.map[i] === 'o') { lose('fall'); return; }
      if (first || i === v.thing) sound('note', tune(room.type, notes++)); else sound('step', steps);
      if (room.flowers.includes(i) && !bloom[i]) { bloom[i] = 1; for (let z = 0; z < 32; z++) if (abs((z & 7) - (i & 7)) < 2 && abs((z >> 3) - (i >> 3)) < 2) known[z] = 1; }
    }
    stamp[i] = v.t;
  }
  function reveal(list) { for (const i of list) known[i] = 1; }

  // a wrong step, or the candle has burnt down
  function lose(how) {
    v.how = how; v.lights--; me.still = 0;
    sound(how === 'wax' ? 'puff' : room.type === KITCHEN ? 'clang' : room.type === GREENHOUSE ? 'splash' : 'dip');
    fresh(); to('oops');
  }
  // found: the light comes back, the door opens
  function take() {
    sound('take', v.score++); room.known = true; if (cat) cat.has = false;
    exit = way(room.map, me.i, room.e); fresh(); to('found'); open();
  }
  function leave() {
    const n = rooms.length; if (n % 4 !== 3) { enter(); return; }
    // "where was the key?"
    const late = rooms.slice(n < 8 ? 0 : n - 9, n - 1).filter((q) => !q.echo && !q.asked && !q.twice), q = late.length ? late[any(late.length)] : rooms[0];
    q.asked = true; v.asked = q.kind; v.at = n - 1; v.right = false; fresh(); to('ask');
  }
  // the room under a point of the plan (160 x 86), a little beside it counts too
  function cellAt(x, y) { let at = -1, low = 14; rooms.forEach((q, i) => { const d = max(abs(x - PLAN.x - (q.cell[0] + 0.5) * PLAN.w), abs(y - PLAN.y + (q.cell[1] + 0.5) * PLAN.h) * 1.2); if (!q.twice && d < low) { low = d; at = i; } }); return at; }
  function answer() {
    v.right = v.at >= 0 && rooms[v.at].kind === v.asked; v.won = v.right && v.lights < 3;
    if (v.won) v.lights++;
    if (v.right) { sound('flame', 1); sound('take', v.score++); } else sound('lamp-off');
    to('told');
  }

  const STATES = {
    gate() {
      if (v.s === 8) sound('flame'); if (v.s === 33) sound('door');
      if (v.s > 46 || (v.s > 4 && some())) enter();
    },
    enter() {
      if (v.s === 8 || v.s === 20) sound('step', v.s >> 2);
      if (v.s >= SCROLL) { fresh(); known[room.s] = 1; stamp[room.s] = v.t; v.old = null; to('look'); }
    },
    // the room shows itself
    look() {
      const q = room, s = v.s, left = q.light - s, T = q.type; v.since = s;
      if (s === 1) sound(T === ATTIC ? 'thunder' : 'lamp-on', 1);
      if (s === 10) sound('think');
      if (T !== ATTIC && !q.echo && left > 0 && left <= 3 * BEAT && left % BEAT === 0) sound('tick', left / BEAT);
      if (q.pace && s % q.pace === 1 && s / q.pace < q.path.length) sound('note', tune(T, floor(s / q.pace)));
      // a press is answered with a nod; one on the thing itself is kept until it may go
      me.land = press || tap ? 0 : me.land + 1; if (tap && v.hover === v.thing) v.goal = v.hover;
      const early = s > (q.n ? 26 : 60) && (queue.length > 0 || tap || v.goal >= 0);
      if (left > 0 && !early) return;
      if (early) v.full = v.wax += round(left * 0.5);
      v.cut = early || T === HALL || q.echo; sound('lamp-off'); to('dark'); me.still = 0; dark();
    },
    dark,
    // a wrong step: a candle goes out, the room is seen once more, and one stands where one was sure
    oops() {
      const s = v.s, fell = v.how === 'fall', ready = s > (fell ? 64 : 48);
      if (s === 26 && fell) sound('puff');
      if (v.lights <= 0) { if (s > 58) { v.over = true; to('ended'); sound(v.score > best ? 'best' : 'over'); out.push({ type: 'over' }); } return; }
      if (s === 36) sound('lamp-on');
      if (s === 50 && fell) { [me.i, me.from] = [me.from, me.i]; sound('jump'); }
      if (s === 62 && fell) sound('land', 1);
      if (s < 92 && !(ready && (queue.length || tap))) { if (!ready) fresh(); return; }
      me.hop = me.still = 0; me.land = 99; v.wax = v.full = round(room.wax * 0.9); v.cut = true; sound('lamp-off'); to('dark');
    },
    found() {
      if (v.s === 18) sound('door');
      if (v.s > 19) { if (press) v.s = max(v.s, 37); walk(false); }
    },
    ask() {
      if (v.s === 24) { sound('think', 1); out.push({ type: 'say', name: 'ask', n: 0 }); }
      if (v.s < 24) { fresh(); return; }
      const p = v.point, move = (k) => { if (k >= 0 && k !== v.at) { v.at = k; sound('count', k); } };
      if (p && (tap || v.hover !== saw)) { const k = cellAt(p.x / 2, p.y / 2); move(k); saw = v.hover; if (tap && k >= 0) { answer(); return; } }
      if (queue.length) {
        const d = queue.shift(), [cx, cy] = rooms[v.at].cell, h = d * d < 2; let at = -1, low = 99;
        rooms.forEach((q, i) => { const x = q.cell[0] - cx, y = cy - q.cell[1], on = h ? x * d : y * d / 8, f = on + abs(h ? y : x) * 1.7; if (!q.twice && on > 0 && f < low) { low = f; at = i; } });
        move(at);
      }
      if (v.s > ANSWER) v.at = -1; if (press || v.at < 0) answer();
    },
    told() { if (v.s > (v.right ? 74 : 86) || (v.s > 30 && some())) enter(); },
    ended() {},
  };

  // ---- the lights of the card: the three candles in the middle, all five when something is found -----------------------------------------------------------------
  function shine() {
    const st = v.state, lit = st === 'look' ? 1 : 0.55, g = st === 'found' || (st === 'told' && v.right) ? v.s : 99;
    for (let i = 0; i < 6; i++) {
      let l = v.over || !i || i > v.lights ? 0 : lit * (i < v.lights ? 0.3 : st === 'dark' ? 0.12 + 0.5 * v.wax / v.full : 0.55);
      if (g < 40 && i < 5) l = max(l, 1 - abs(g / 5 - 1 - abs(i - 2)) * 0.45);
      lamps[i] = l;
    }
  }
  return v;
}
