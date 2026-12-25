// "Quiet": node --test src/js/os/test/quiet.test.mjs. The rules without a picture, the hands, the contract with the shelf, the pictures without a
// browser. Longer runs: quiet-proof.mjs (is there an impossible place?) and quiet-rounds.mjs (how long do rounds last?).
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.ImageData ??= class { constructor(d, w, h) { Object.assign(this, { data: d, width: w, height: h }); } };
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ({ putImageData() {}, clearRect() {}, drawImage() {} }) }) };
const { Quiet, STEP, FIELD, CORE, HURT, SIZE, VW, VH, touches, makeWave, beatOf, dress } = await import('../games/quiet/rules.js');
const { WAVES, order, DAY } = await import('../games/quiet/waves.js');
const { Player } = await import('../games/quiet/player.js');
const { meta, Game, cover } = await import('../games/quiet/index.js');
const { View, STRIKES, LIES } = await import('../games/quiet/view.js');
const { PLAIN, little } = await import('../games/quiet/art.js');
const { Pen } = await import('../game/pen.js');
const { round, Mouse, wayOut, copy, GRADES } = await import('./quiet-rounds.mjs');
const { prove } = await import('./quiet-proof.mjs');
const { random } = await import('../game/day.js');

const K = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, point: null, ...o });
const G = { save() {}, restore() {}, drawImage() {} };
const at = (x, y, o = {}) => ({ x: x * 2, y: y * 2, down: false, touch: false, ...o });
// a round in which nothing comes
const calm = (o = {}) => { const g = new Quiet(1); g.to = 1e9; return Object.assign(g, o); };
const types = (e) => e.map((q) => q.type);

test('the same seed and the same hands give the same round, however the time is cut', () => {
  const play = (seed, dt) => { const g = new Game({ seed }), p = new Player(g.world, 7), log = []; const input = () => p.step(), on = (e) => log.push(`${g.world.n} ${e.type} ${e.name ?? ''} ${e.n ?? ''}`); for (let t = 0; t < 60; t += dt) g.run(dt, input, on); return { log: log.join('\n'), x: g.world.x, y: g.world.y, score: g.score, n: g.world.n }; };
  const a = play(5, 1 / 60), b = play(5, 1 / 60), c = play(5, 1 / 30), d = play(6, 1 / 60);
  assert.deepEqual(a, b); assert.equal(a.score, c.score); assert.ok(a.log.startsWith(c.log.slice(0, 4000))); assert.notEqual(a.log, d.log); assert.ok(a.log.length > 2000);
});

test('a hand is answered in the same step: cross key, pointer, finger', () => {
  let g = calm(); const x = g.x; g.step(K({ left: true })); assert.ok(g.x < x - 0.5); for (let i = 0; i < 20; i++) g.step(K({ left: true })); const v = g.x; g.step(K({ left: true })); assert.ok(Math.abs(g.x - v + 1.4) < 0.01, '84 pixels a second');
  g = calm(); g.step(K()); const y = g.y; g.step(K({ point: at(80, 30) })); assert.ok(g.y < y - 2); for (let i = 0; i < 40; i++) g.step(K({ point: at(80, 30) })); assert.ok(Math.hypot(g.x - 80, g.y - 30) < 0.5, 'it is where the mouse is');
  for (let i = 0; i < 60; i++) g.step(K({ point: at(-300, 500) })); assert.deepEqual([Math.round(g.x), Math.round(g.y)], [FIELD.x0, FIELD.y1], 'beside the display: at the edge');
});

test('a finger leads by its movement, wherever it lies; put down elsewhere, nothing jumps', () => {
  const g = calm(); g.step(K()); const f = (x, y, down = true) => at(x, y, { down, touch: true }), rest = (n, p) => { for (let i = 0; i < n; i++) g.step(K({ point: p })); };
  const x = g.x, y = g.y; rest(5, f(20, 20)); assert.deepEqual([g.x, g.y], [x, y]); rest(40, f(12, 10)); assert.ok(Math.abs(g.x - (x - 10)) < 0.3 && Math.abs(g.y - (y - 12.5)) < 0.3, 'one and a quarter times as far');
  rest(1, f(12, 10, false)); rest(3, null); const u = g.x, w = g.y; rest(4, f(150, 80)); assert.ok(Math.hypot(g.x - u, g.y - w) < 0.01); rest(30, f(150, 72)); assert.ok(Math.abs(g.y - (w - 10)) < 0.3);
  const h = new Quiet(3); h.step(K({ point: f(5, 5), a: true })); h.step(K({ point: f(5, 5), a: true })); assert.deepEqual([h.x, h.y], [103, 70], 'a finger that is down from the start');
});

test('A: with a full moon at once, a little too early too, and just after the hit; the key that began the game does not count', () => {
  let g = calm({ moon: 1 }); for (let i = 0; i < 30; i++) assert.ok(!types(g.step(K({ a: true }))).includes('hush'), 'held from the start'); g.step(K()); assert.ok(types(g.step(K({ a: true }))).includes('hush')); assert.equal(g.moon, 0);
  g = calm({ moon: 0.99 }); g.step(K()); assert.ok(types(g.step(K({ a: true }))).includes('notyet')); for (let i = 0; i < 10; i++) assert.ok(!types(g.step(K())).includes('hush')); g.moon = 1; assert.ok(types(g.step(K())).includes('hush'), 'pressed 0.17 s before it was full');
  g = calm({ moon: 0.5 }); g.step(K()); g.step(K({ a: true })); for (let i = 0; i < 20; i++) g.step(K()); g.moon = 1; assert.ok(!types(g.step(K())).includes('hush'), 'a third of a second is too early');
  for (const late of [1, 3, 4]) { g = calm({ moon: 1, badge: 2, wave: 3 }); g.step(K()); g.things.push(dress({ kind: 'letter', way: 'go', ox: g.x, oy: g.y, x: g.x, y: g.y, dx: 0, dy: 1, v: 0, at: 0, go: 0 })); assert.ok(types(g.step(K())).includes('hit')); assert.equal(g.badge, 3); for (let i = 1; i < late; i++) g.step(K()); const e = types(g.step(K({ a: true }))); assert.ok(e.includes('saved') && e.includes('hush')); assert.equal(g.badge, 2); assert.ok(!g.over); }
});

test('A with the pointer: a press of the mouse, a short tap of a finger, counted once', () => {
  let g = calm({ moon: 1 }), n = 0; const go = (o) => { n += types(g.step(K(o))).filter((t) => t === 'hush').length; };
  go({ point: at(80, 40) }); go({ point: at(80, 40, { down: true }), a: true }); g.moon = 1; go({ point: at(80, 40, { down: true }), a: true }); go({ point: at(80, 40) }); assert.equal(n, 1);
  g = calm({ moon: 1 }); n = 0; const f = (x, down) => ({ point: at(x, 40, { down, touch: true }) }); go({}); go({}); go(f(30, true)); assert.equal(n, 0, 'the touch itself is not A'); for (let i = 0; i < 6; i++) go(f(30, true)); go(f(30, false)); assert.equal(n, 1, 'let go after a tenth of a second it is');
  go({}); g.moon = 1; n = 0; go(f(30, true)); for (let i = 0; i < 6; i++) go(f(30 + i * 3, true)); go(f(48, false)); assert.equal(n, 0, 'moved: no tap'); go({}); go(f(30, true)); for (let i = 0; i < 30; i++) go(f(30, true)); go(f(30, false)); assert.equal(n, 0, 'long: no tap');
});

test('three hits end it, the first letters cannot, and a moment of grace follows each', () => {
  const g = calm({ wave: 0 }); const hit = () => { g.things.push(dress({ kind: 'letter', way: 'go', ox: g.x, oy: g.y, x: g.x, y: g.y, dx: 0, dy: 1, v: 0, at: 0, go: 0 })); let e = []; for (let i = 0; i < 8; i++) e = e.concat(types(g.step(K()))); return e; };
  g.step(K()); for (let i = 0; i < 5; i++) { assert.ok(hit().includes('shake')); assert.equal(g.badge, 1); assert.ok(g.safe > 1.3); assert.ok(!hit().includes('hit'), 'safe'); g.things.length = 0; for (let k = 0; k < 100; k++) g.step(K()); }
  g.wave = 1; assert.ok(hit().includes('shake')); assert.equal(g.badge, 2); g.things.length = 0; for (let k = 0; k < 100; k++) g.step(K()); assert.ok(hit().includes('over')); assert.ok(g.over); assert.equal(g.badge, HURT);
  const n = g.n; assert.equal(g.step(K({ a: true })).length, 0); assert.equal(g.n, n, 'nothing goes on after the end');
});

test('what can be hit is smaller than what is drawn; a near miss counts, once, and the world slows down for a moment', () => {
  assert.equal(CORE, 2.5); for (const k of ['letter', 'bell', 'day']) assert.ok(SIZE[k][0] <= 5.5 && SIZE[k][1] <= 5);
  const pass = (dx) => { const g = calm({ wave: 1, x: 80, y: 40 }); g.step(K()); g.things.push(dress({ kind: 'letter', way: 'go', ox: 80 + dx, oy: 10, x: 80 + dx, y: 10, dx: 0, dy: 1, v: 20, at: 0, go: g.b })); let near = 0, hit = 0, slow = 1; for (let i = 0; i < 160; i++) for (const e of (slow = Math.min(slow, g.rate), g.step(K()))) { near += e.type === 'near'; hit += e.type === 'hit'; } return { near, hit, slow, score: g.score }; };
  assert.equal(pass(6).hit, 1); const n = pass(9); assert.deepEqual([n.near, n.hit], [1, 0]); assert.ok(n.slow < 0.6); assert.ok(n.score >= 2); assert.deepEqual([pass(14).near, pass(14).hit], [0, 0]);
});

test('quiet things clear the air, and nothing new comes for two beats; a cup takes a hit away; the star fills the moon', () => {
  const take = (kind, o = {}) => { const g = calm({ wave: 2, badge: 2, ...o }); g.step(K()); for (let i = 0; i < 6; i++) g.things.push(dress({ kind: 'bell', way: 'go', ox: 10 + i * 9, oy: 20, x: 10 + i * 9, y: 20, dx: 0, dy: 1, v: 1, at: 0, go: g.b })); g.list.push(dress({ kind: 'bell', way: 'go', ox: 20, oy: 0, dx: 0, dy: 1, v: 1, at: g.b + 1, go: g.b + 2 }), dress({ kind: 'bell', way: 'go', ox: 20, oy: 0, dx: 0, dy: 1, v: 1, at: g.b + 3, go: g.b + 4 })); g.quiet.push(dress({ quiet: true, kind, ox: g.x, oy: g.y, dx: 0, dy: 1, v: 0, s: 0, at: 0, go: g.b })); const e = types(g.step(K())); assert.ok(e.includes('take') && e.includes('clear')); assert.equal(g.score, 11); let come = 0; for (let i = 0; i < 160; i++) come += types(g.step(K())).filter((t) => t === 'come').length; assert.equal(come, 1); return g; };
  assert.equal(take('cup').badge, 1); assert.equal(take('leaf').badge, 2); assert.equal(take('cat').cat, 1); assert.equal(take('star').moon, 1);
});

test('balloons: two that meet talk to each other; a window closed at its corner asks once whether one is sure', () => {
  let g = calm({ wave: 4, x: 80, y: 20 }); g.step(K()); for (const s of [-1, 1]) g.things.push(Object.assign(dress({ kind: 'talk', way: 'chase', ox: 80 + s * 30, oy: 60, v: 18, stay: 9, at: 0, go: g.b }), { x: 80 + s * 30, y: 60, vx: 0, vy: 0 })); let e = []; for (let i = 0; i < 200 && !e.includes('friends'); i++) e = e.concat(types(g.step(K()))); assert.ok(e.includes('friends')); assert.equal(g.things.length, 0); assert.equal(g.score, 10);
  g = calm({ wave: 2, x: 104, y: 23 }); g.step(K()); g.enter(dress({ kind: 'window', way: 'window', x: 80, y: 40, w: 46, h: 30, stay: 5, at: g.b, go: g.b })); g.things[0].ox = g.things[0].x = 80; g.things[0].y = 40; e = types(g.step(K())); assert.ok(e.includes('closed')); assert.equal(g.score, 3); let q = g.things.find((o) => !o.dead); assert.ok(q.asks && !q.open); g.step(K());
  for (let i = 0; i < 200 && g.things.length; i++) { q = g.things[0]; g.x = q.x + q.w / 2 + 2; g.y = q.y - q.h / 2 - 2; g.step(K()); } assert.equal(g.things.length, 0); assert.equal(g.score, 8, 'and that was that');
});

test('everything comes on a half beat, the notes too, and never more than five in a second', () => {
  for (const name of Object.keys(WAVES)) for (const day of [0, 1, 3]) for (const k of [0, 0.45, 0.9, 1.6]) { const { list, length } = makeWave(name, 9, 3, k, day); assert.ok(length > 4 && length < 24, name); for (const q of list) assert.ok(q.at < length, `${name} ${q.at} of ${length}`); for (const q of list) for (const v of [q.at, q.go]) assert.ok(Math.abs(v * 2 - Math.round(v * 2)) < 1e-9, `${name} ${q.kind} ${v}`); }
  for (const seed of [2, 3]) { const g = new Game({ seed }), p = new Player(g.world, 4, GRADES.good), pings = []; for (let i = 0; i < 60 * 100 && !g.over; i++) g.run(1 / 60, () => p.step(), (e) => { if (e.name === 'ping') { pings.push(g.world.t); assert.ok(e.n >= 0 && e.n <= 9 && Number.isInteger(e.n)); } }); assert.ok(pings.length > 40); for (let i = 5; i < pings.length; i++) assert.ok(pings[i] - pings[i - 5] > 0.98, `${pings[i - 5]} ${pings[i]}`); }
});

test('a day: seven waves, then the night; the next one begins with the alarm clocks and has what the first left out', () => {
  const r = random(4), seen = new Set(); for (let i = 0; i < 40; i++) { const d = order(r); assert.equal(d.length, DAY); assert.equal(new Set(d).size, DAY); assert.equal(d[0], 'post'); assert.equal(d[2], 'windows'); assert.equal(d[4], 'talk'); seen.add(d.join()); const e = order(r, d); assert.equal(new Set(e).size, DAY); assert.equal(e[0], 'alarm'); for (const n of Object.keys(WAVES)) if (n !== 'late') assert.ok(d.includes(n) || e.includes(n), n); } assert.equal(seen.size, 8);
  const g = new Quiet(8), names = [], days = []; for (let i = 0; i < 60 * 300 && g.day < 2; i++) { g.badge = 0; g.safe = 0.05; for (const e of g.step(K())) if (e.type === 'wave' || e.type === 'night') { names.push(e.name); if (e.type === 'night') days.push(g.t); } }
  assert.equal(names[7], 'late'); assert.equal(names[8], 'alarm'); assert.equal(names[15], 'late'); assert.ok(days[0] > 60 && days[0] < 95, `the first night after ${days[0]} s`); assert.equal(beatOf(0), 36); assert.equal(beatOf(9), 27);
});

test('nobody can stand still: from every place the round is over in less than three quarters of a minute', () => {
  let most = 0; for (const seed of [1, 2, 3]) for (let x = FIELD.x0; x <= FIELD.x1; x += 14.6) for (let y = FIELD.y0; y <= FIELD.y1; y += 13.4) { const g = new Quiet(seed), k = K(); g.x = x; g.y = y; while (!g.over && g.t < 60) g.step(k); most = Math.max(most, g.t); }
  assert.ok(most < 45, `${most}`);
});

test('no impossible place (a sample; the whole: quiet-proof.mjs)', () => {
  for (const [name, day, k, no] of [['post', 0, 0, 0], ['bells', 1, 1, 21], ['belts', 1, 1, 22], ['phone', 0, 0.4, 3], ['windows', 2, 1.2, 34], ['days', 2, 1.4, 37], ['all', 0, 0.8, 7], ['hops', 1, 1.2, 24]]) for (const seed of [1, 2]) { const p = prove(makeWave(name, seed, no, k, day).list, day, random(seed), new Map()); assert.equal(p.traps, 0, `${name} ${JSON.stringify(p.worst)}`); assert.ok(p.tight > 3000); }
});

test('people: a first round lasts about a minute, a practised one about three, and before every hit there was a way out', { timeout: 120000 }, () => {
  const half = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  for (const Hand of [Player, Mouse]) { const all = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => round(s, GRADES.first, { Hand, max: 300, ways: true })), t = half(all.map((r) => r.sec)); assert.ok(t > 30 && t < 130, `${t}`); for (const r of all) for (const h of r.hits) { assert.ok(h.way30 !== 0, JSON.stringify(h)); assert.ok(h.way60 !== 0, JSON.stringify(h)); } }
  const t = half([1, 2, 3, 4, 5].map((s) => round(s, GRADES.practised, { max: 400 }).sec)); assert.ok(t > 80, `${t}`);
});

test('the contract with the shelf: meta, lamps, score, keys of the player, over', () => {
  assert.equal(meta.id, 'quiet'); assert.equal(meta.title, 'Quiet'); assert.equal(meta.pointer, 'move'); assert.ok(meta.say.begin && meta.say.over.includes('{n}'));
  const g = new Game({ seed: 3, best: 0 }), lamps = g.lamps, p = g.auto(), sounds = new Set(), ends = []; g.draw(G, 320, 172); assert.equal(g.score, 0); assert.equal(g.over, false);
  assert.equal(g.auto(), p, 'one player for one game');
  const names = new Set('jump land step take near hit over best door lamp-on lamp-off place count slot page splash dip home touch ping pulse ring window words full hush wind cat alarm'.split(' '));
  for (let i = 0; i < 60 * 240 && !g.over; i++) {
    if (g.world.t > 60) g.world.badge = Math.max(g.world.badge, 2);
    g.run(1 / 60, () => { const k = p.step(); assert.equal(k.point, null); assert.equal(k.b, false); assert.ok(!(k.left && k.right) && !(k.up && k.down)); return k; }, (e) => { if (e.type === 'sound') { assert.ok(names.has(e.name), e.name); sounds.add(e.name); } else if (e.type === 'over') ends.push(g.world.t); else assert.ok(e.type === 'say' && meta.say[e.name]); });
    assert.equal(g.lamps, lamps); assert.equal(lamps.length, 6); for (const v of lamps) assert.ok(v >= 0 && v <= 1); assert.ok(Number.isInteger(g.score)); if (i % 20 === 0) g.draw(G, 320, 172);
  }
  assert.ok(g.over); assert.equal(ends.length, 1); assert.ok(sounds.size >= 8, [...sounds].join());
  const last = []; for (let i = 0; i < 700; i++) { g.run(1 / 60, () => K(), (e) => last.push(e.name ?? e.type)); if (i % 10 === 0) g.draw(G, 320, 172); } assert.deepEqual(last, ['best', 'cat', 'cat'], 'the cat strikes the number off and lies down');
  const h = new Game({ seed: 3, best: 1e6 }); h.world.wave = 1; h.world.badge = 3; h.world.by = {}; h.world.hit(); h.world.over = true; const e = []; for (let i = 0; i < 40; i++) h.run(1 / 60, () => K(), (q) => e.push(q.name)); assert.deepEqual(e, ['over']);
  const n = new Game({ seed: 4, best: 9 }); n.run(1 / 60, () => K({ a: true }), () => {}); assert.equal(n.over, false); assert.equal(n.world.moon, 0.7, 'the first cup fills it');
});

test('the demonstration: in 45 seconds it is hardly ever hit, and it shows what A does', () => {
  let hits = 0, shown = 0; for (let seed = 1; seed <= 24; seed++) { const g = new Game({ seed: seed * 7919 }), p = g.auto(); let a = 0; for (let i = 0; i < 60 * 45 && !g.over; i++) g.run(1 / 60, () => p.step(), (e) => { if (e.name === 'hit') hits++; if (e.name === 'hush') a = 1; }); assert.equal(g.over, false); shown += a; }
  assert.ok(hits <= 16, `${hits} hits in 24 demonstrations`); assert.ok(shown >= 20, `${shown} of 24 with a night`);
});

// the last hit, on the third wave, at the place (x, y)
const ended = (seed, x, y) => { const g = new Game({ seed }), w = g.world; for (let i = 0; i < 90; i++) g.run(1 / 60, () => K(), () => {}); Object.assign(w, { wave: 3, badge: 2, x, y, safe: 0 }); w.things.length = 0; w.things.push(dress({ kind: 'letter', way: 'go', ox: x, oy: y, x, y, dx: 0, dy: 1, v: 0, at: 0, go: 0 })); while (!w.over) g.run(1 / 60, () => K(), () => {}); return g; };
const colour = (c) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const count = (g, c, x0, y0, x1, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) n += g.view.pen.data[y * VW + x] === colour(c); return n; };

test('pictures: every pixel is painted, the first stands before any step; at the end the red number grows, the cat strikes it off, and all grows pale', () => {
  const g = new Game({ seed: 2 }), full = () => g.view.pen.data.every((v) => v >>> 24 === 255); g.draw(G, 320, 172); assert.ok(full()); const p = g.auto(), first = g.view.pen.data.slice(); assert.equal(first.length, VW * VH);
  for (let i = 0; i < 60 * 40 && !g.over; i++) { g.run(1 / 60, () => p.step(), () => {}); if (i % 7 === 0) { g.draw(G, 320, 172); assert.ok(full()); } }
  const h = ended(5, 120, 30), red = [], paper = []; for (let i = 1; i <= 60 * 5; i++) { h.run(1 / 60, () => K(), () => {}); if (i % 30 === 0) { h.draw(G, 320, 172); red.push(count(h, PLAIN[3], 55, 54, 110, 68)); paper.push(count(h, PLAIN[1], 50, 60, 100, 86)); } }
  const at = (t) => Math.round(t * 2) - 1; assert.ok(red[at(1.5)] > 90 && red[at(1.5)] > red[at(0.5)], `the number ${red}`); assert.equal(red[at(LIES + 0.5)], 0, 'struck off'); assert.ok(paper[at(2)] > 150 && paper[at(LIES + 0.5)] < 30, `the heap ${paper}`);
});

test('the end keeps clear of what the shelf writes over it: the points, the line below them, the two words', () => {
  const wide = [[47, 12, 117, 40], [47, 44, 112, 54], [9, 73, 53, 86], [110, 73, 153, 86]];
  for (const [seed, x, y] of [[6, 103, 70], [7, 20, 12], [8, 140, 60]]) {
    const g = ended(seed, x, y), dirt = () => { g.draw(G, 320, 172); const a = g.view.pen.data, b = g.view.day.pen.data; let n = 0; for (const [x0, y0, x1, y1] of wide) for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) n += a[v * VW + u] !== b[v * VW + u]; return n; }, heard = [];
    for (let i = 1; i <= 60 * 9; i++) { g.run(1 / 60, () => K(), (e) => heard.push([i, e.name, e.n])); if (i > 72 && i % 3 === 0) assert.equal(dirt(), 0, `seed ${seed}, ${i / 60} s`); }
    assert.deepEqual(heard, [[21, 'over', 0], [Math.round(STRIKES * 60), 'cat', 1], [LIES * 60, 'cat', 0]]);
  }
});

test('nothing hits that does not touch: at every place that hits, the picture of the thing lies on the picture of the face', () => {
  const w = new Quiet(1), v = new View(w), A = new Pen(VW, VH), B = new Pen(VW, VH); v.draw();
  const look = (o, name) => {
    const y0 = o.kind === 'phone' ? 74 : o.way === 'ring' ? 71 : 40, q = dress({ ox: 80, oy: y0, x: 80, y: y0, at: -9, stay: 99, go: -8, ...o }); w.things.length = 0; B.clear(); v.thing(B, q, PLAIN); let hits = 0;
    for (let y = FIELD.y0; y <= FIELD.y1; y++) for (let x = FIELD.x0; x <= FIELD.x1; x++) { if (!touches(q, x, y)) continue; hits++; A.clear(); little(A, x, y, 13, 11, 0, 0, 'open', 'smile', 0); let on = 0; for (let j = Math.max(0, y - 8); j < Math.min(VH, y + 9); j++) for (let i = Math.max(0, x - 8); i < Math.min(VW, x + 9); i++) if (A.data[j * VW + i] && B.data[j * VW + i]) on++; assert.ok(on > 0, `${name} at ${x}, ${y}`); }
    assert.ok(hits > 50, `${name} ${hits}`);
  };
  w.b = 0.25; for (const kind of ['letter', 'late', 'bell', 'day', 'dot', 'big', 'mid', 'clock', 'talk', 'word', 'phone', 'box']) { const way = { big: 'hop', mid: 'hop', clock: 'hop', talk: 'chase', phone: 'still', box: 'still' }[kind] ?? 'go'; for (const f of [0, 0.5]) look({ kind, way, n: { big: 9, mid: 3 }[kind] ?? 1, f }, kind); }
  for (const seed of [1, 2, 3, 4]) for (const x of makeWave('phone', seed, 3, 0.4, seed & 1).list.filter((q) => q.way === 'ring').slice(0, 3)) for (const r of [14, 30, 61.5]) look({ ...x, x: x.ox, y: x.oy, r, at: -9, go: -8 }, `ring ${seed} ${r}`);
  // a window does no harm before it is as large as its place
  const g = calm({ wave: 3, x: 80, y: 40 }); g.asked = true; g.step(K()); g.enter(dress({ kind: 'window', way: 'window', x: 80, y: 40, w: 46, h: 30, stay: 5, at: g.b, go: g.b + 1 })); let open = -1, hit = -1; for (let i = 0; i < 120 && hit < 0; i++) for (const e of g.step(K())) { if (e.type === 'open') open = g.b; if (e.type === 'hit') hit = g.b; } assert.ok(open >= 0 && hit - open >= 1 / 6, `${open} ${hit}`);
});

test('nothing comes without the one that sends it, whatever was asleep meanwhile; and what sleeps leaves no long gap', () => {
  let sent = 0, gaps = []; const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const name of ['phone', 'all']) for (let seed = 1; seed <= 60; seed++) {
    const g = new Quiet(seed), r = random(seed); g.wave = 4; g.plan[5] = name; g.to = 0; g.b = 0; let clear = 6 * r(), how = seed % 3, since = -1;
    // before, at or after its beginning: a quiet thing is taken, A is pressed, or the cat strikes the one that sends
    if (seed % 2) { g.still = 2 + 2 * r(); }
    for (let i = 0; i < 60 * 14 && g.wave <= 5; i++) {
      g.x = 80; g.y = 8; g.safe = 1; for (const e of g.step(K())) { if (e.type === 'come' && e.q.by && e.q.way !== 'still') { sent++; assert.ok(g.things.some((q) => q.way === 'still' && q.by === e.q.by), `${name} ${seed}: ${e.q.kind || e.q.way} at ${g.b}`); } if (e.type === 'come' && since >= 0) { gaps.push(g.b - since); since = -1; } }
      if (g.wave === 5 && clear > 0 && g.b - g.from > clear) { clear = -1; const q = g.things.find((o) => o.way === 'still'); if (how === 0) g.clear('leaf', 2); else if (how === 1) { g.moon = 1; g.disturbNot(); } else if (q) { g.cat = 1; g.safe = 0; g.x = q.x; g.y = q.y - 3; g.move(); g.meet(); g.x = 80; g.y = 8; } since = how < 2 && g.list.some((o) => !o.quiet) ? g.still : -1; }
    }
  }
  assert.ok(sent > 200, `${sent}`); assert.ok(gaps.length > 20 && Math.max(...gaps) < 1.6, `${Math.max(...gaps)} beats after the silence`); assert.ok(near({ x: 0, y: 3 }, { x: 4, y: 0 }) === 5);
});

test('the first window of a round opens beside the face, its cross within reach; the others open over it', () => {
  for (const [x, y] of [[80, 40], [30, 30], [130, 60], [60, 20], [100, 66]]) { const g = calm({ wave: 1, x, y }); g.step(K()); const far = []; for (let i = 0; i < 2; i++) { g.things.length = 0; g.enter(dress({ kind: 'window', way: 'window', aim: 'xy', w: 46, h: 30, stay: 3.5, at: g.b, go: g.b + 2.5 })); const q = g.things[0]; far.push(Math.hypot(q.x + q.w / 2 - 1 - g.x, q.y - q.h / 2 + 1 - g.y)); if (!i) assert.ok(!(Math.abs(g.x - q.x) < q.hx + CORE && Math.abs(g.y - q.y) < q.hy + CORE), 'and not over it'); } assert.ok(far[0] > 9 && far[0] < 24, `${x}, ${y}: ${far[0]}`); }
});

test('two balloons that see each other forget the face; the moon tells when they have filled it', () => {
  const g = calm({ wave: 4, x: 80, y: 74, moon: 0.9 }); g.step(K()); for (const s of [-1, 1]) g.things.push(Object.assign(dress({ kind: 'talk', way: 'chase', ox: 80 + s * 15, oy: 20, v: 18, stay: 9, at: 0, go: g.b }), { x: 80 + s * 15, y: 20, vx: 0, vy: 0 })); let e = []; for (let i = 0; i < 90; i++) { e = e.concat(types(g.step(K()))); for (const q of g.things) assert.ok(q.y < 24, 'they do not come down'); } assert.ok(e.includes('friends') && e.includes('full')); assert.equal(g.moon, 1);
});

test('what is no number does no harm; a mouse that only lies there does not take the lead from the cross key', () => {
  const g = calm(); g.step(K()); for (const p of [{ x: NaN, y: 3 }, { x: 3, y: NaN }, { x: Infinity, y: 0 }, {}]) { g.step(K({ point: { down: false, touch: false, ...p } })); assert.ok(isFinite(g.x + g.y)); }
  const h = new Game({ seed: 3 }); for (const dt of [NaN, -1, -Infinity, undefined]) h.run(dt, () => K(), () => {}); assert.equal(h.world.n, 0); h.run(1 / 60, () => K(), () => {}); assert.equal(h.world.n, 1);
  const m = calm(); m.step(K({ point: at(40, 40) })); for (let i = 0; i < 30; i++) m.step(K({ right: true, point: at(40, 40) })); for (let i = 0; i < 10; i++) m.step(K({ point: at(41, 40) })); assert.equal(m.hand, 'keys', 'two pixels of the display are a table that shakes'); m.step(K({ point: at(44, 40) })); assert.equal(m.hand, 'mouse');
});

test('do not disturb: what was in the air becomes stars, and they draw what was collected last', () => {
  const seen = new Set(); for (const kind of ['cup', 'leaf', 'cat', 'star']) { const w = new Quiet(4), v = new View(w); w.to = 1e9; w.step(K()); w.x = 20; w.y = 74; for (let i = 0; i < 9; i++) w.things.push(dress({ kind: 'bell', way: 'go', ox: 20 + 14 * i, oy: 20, x: 20 + 14 * i, y: 20, dx: 0, dy: 1, v: 0, at: 0, go: 0 })); v.has = kind; w.moon = v.moon = 1; for (let i = 0; i < 90; i++) v.update(STEP, w.step(K({ a: i === 2 }))); assert.equal(w.moon, 0); v.draw(); let n = 0, key = ''; const d = v.pen.data; for (let y = 1; y < 62; y++) for (let x = 25; x < 140; x++) { let all = true; for (let k = 0; k < 9 && all; k++) all = d[(y - 1 + (k / 3 | 0)) * VW + x - 1 + k % 3] === 0xffffffff; if (all) { n++; key += `${x},${y} `; } } assert.ok(n >= 6 && n <= 11, `${kind} ${n} stars`); seen.add(key); } assert.equal(seen.size, 4);
});

test('the label: 72 x 48, painted all over, with a small greeting, always the same at the same time', () => {
  const p = cover({ drawImage() {} }, 0), a = p.data.slice(); assert.equal(p.w, 72); assert.equal(p.h, 48); assert.ok(a.every((v) => v >>> 24 === 255)); const b = cover({ drawImage() {} }, 0.6).data.slice(); assert.notDeepEqual(a, b); cover({ drawImage() {} }, 7.3); assert.deepEqual(cover({ drawImage() {} }, 0.6).data, b); let seen = 0; for (let t = 0; t < 20; t += 0.05) { cover({ drawImage() {} }, t); seen++; } assert.equal(seen, 400);
});

test('a copy of a round goes on without the first one', () => { const g = new Quiet(9), p = new Player(g, 3); for (let i = 0; i < 1500; i++) g.step(p.step()); const c = copy(g), x = g.x, n = g.n; for (let i = 0; i < 50; i++) c.step(K({ left: true })); assert.equal(g.x, x); assert.equal(g.n, n); assert.ok(wayOut(g, 40, random(3)) > 0); assert.ok(!touches(dress({ kind: 'letter', way: 'go', ox: 0, oy: 0, x: 0, y: 0 }), 80, 40)); });
