// The memory palace without a browser: node --test src/js/os/test/palace.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { random } from '../game/day.js';
import { visit, HOP, STILL, tileAt } from '../games/palace/visit.js';
import { view } from '../games/palace/view.js';
import { player } from '../games/palace/player.js';
import { makeRoom, way, reach, free, around, measure, KITCHEN, OBSERVATORY } from '../games/palace/rooms.js';
import { Game, meta, cover } from '../games/palace/index.js';
import { rounds, at, GRADES } from './palace-rounds.mjs';

const NAME = { 1: 'right', '-1': 'left', 8: 'down', '-8': 'up' }, SOUNDS = 'flame door step lamp-on lamp-off think tick note take cat count thunder dip splash clang puff jump land over best'.split(' ');
// a canvas that counts what is asked of it
const made = { canvas: 0, image: 0, drawn: 0 };
globalThis.ImageData ??= class { constructor(data, width, height) { made.image++; Object.assign(this, { data, width, height }); } };
const paper = (width, height) => { const c = { width, height }, g = { canvas: c, save() {}, restore() {}, putImageData(i) { assert.equal(i.width, c.width); assert.equal(i.height, c.height); }, drawImage(...a) { made.drawn++; assert.equal(g.imageSmoothingEnabled, false); assert.ok(a.slice(1).every(Number.isFinite)); } }; c.getContext = () => g; return c; };
globalThis.document ??= { createElement: () => { made.canvas++; return paper(0, 0); } };
// somebody who knows every floor: keys for the next step
function sure(v) {
  let hold = 0, dir = '';
  return () => {
    const q = {}, me = v.me; if (hold > 0) { if (hold-- > 2) q[dir] = true; return q; }
    const go = (d) => { dir = NAME[d]; hold = 5; };
    if (v.state === 'dark' && !me.hop && me.land > 6 && v.s > 12) { const w = way(v.room.map, me.i, v.thing); if (w.length > 1) go(w[1] - me.i); }
    if (v.state === 'ask' && v.s > 50) {
      const to = v.rooms.findIndex((z) => z.kind === v.asked); if (v.at === to) { q.a = v.s % 8 < 4; return q; }
      const [x, y] = v.rooms[v.at].cell, [a, b] = v.rooms[to].cell; go(a !== x && (v.s % 32 < 16 || b === y) ? Math.sign(a - x) : b > y ? -8 : 8);
    }
    return q;
  };
}
const until = (v, state, keys = () => ({}), most = 4000) => { for (let i = 0; i < most && v.state !== state; i++) v.step(keys()); assert.equal(v.state, state); };

test('what the shelf calls', () => {
  assert.deepEqual([meta.id, meta.title, meta.pointer], ['palace', 'Memory palace', 'walk']);
  for (const k of ['begin', 'ask', 'over']) assert.equal(typeof meta.say[k], 'string');
  const g = new Game({ seed: 5, best: 3 }), lamps = g.lamps, hands = g.auto(), seen = new Set(), c = paper(640, 344), was = { ...made }; let over = 0;
  for (let i = 0; i < 60 * 900 && !g.over; i++) {
    g.run(1 / 60, () => hands.step(), (e) => { if (e.type === 'over') over++; else seen.add(`${e.type} ${e.name}`); assert.ok(e.type === 'over' || Number.isInteger(e.n)); });
    assert.equal(g.lamps, lamps); assert.equal(lamps.length, 6); assert.ok(lamps.every((l) => l >= 0 && l <= 1));
    if (i % 10 === 0) g.draw(c.getContext('2d'), 640, 344);
  }
  assert.ok(g.over); assert.equal(over, 1); assert.ok(Number.isInteger(g.score) && g.score > 2);
  for (const s of seen) assert.ok(s === 'say ask' || SOUNDS.includes(s.replace('sound ', '')), s);
  // after the end the last scene lives on, also without hands; not more than one canvas and one picture were ever made
  const score = g.score; for (let i = 0; i < 200; i++) { g.run(1 / 60, () => ({ left: false, right: false, up: false, down: false, a: false, b: false, point: null }), () => {}); g.draw(c.getContext('2d'), 320, 172); }
  assert.equal(g.score, score); assert.ok(g.over); assert.deepEqual([made.canvas - was.canvas, made.image - was.image], [1, 1]);
  const label = paper(72, 48); for (let t = 0; t < 12; t += 0.07) cover(label.getContext('2d'), t); assert.equal(made.image - was.image, 2);
  // time that was lost is not caught up for more than 0.16 s
  const h = new Game({ seed: 1 }); h.run(5, () => null); assert.ok(h.visit.t <= 10);
});

test('five thousand rooms: a safe way to the thing and to the door from everywhere one can stand, and a candle that is long enough', () => {
  let shortest = 1e9; const counts = Array(7).fill(0);
  for (let i = 0; i < 5000; i++) {
    const type = i % 7, n = i < 700 ? [0, 1, 2][type] ?? 3 + type : 3 + (i * 7) % 46, side = n < 3 ? 0 : (i >> 3) & 1, q = makeRoom(random(i * 7919 + 1), { type: n < 3 ? n : type, n, side, row: 1 + (i & 1), kind: 'key' }), from = reach(q.map, q.s), what = JSON.stringify(q);
    counts[q.type]++;
    assert.equal(q.map.length, 32); for (const k of ['s', 't', 'e']) { assert.ok(free(q.map[q[k]]), `${k} ${what}`); assert.ok(from[q[k]] >= 0, what); assert.notEqual(q.map[q[k] + 8], '#', `something stands before ${k} ${what}`); }
    assert.equal(q.s & 7, side ? 7 : 0); assert.equal(q.e & 7, side ? 0 : 7); assert.notEqual(q.s, q.t);
    // what cannot be seen while the room shows itself is safe: behind the head at the door, behind what stands. In the observatory all beside the way is sky, and
    // no way begins behind the head
    if (q.type === OBSERVATORY) assert.notEqual(q.path[1], q.s - 8, what); else assert.notEqual(q.map[q.s - 8], 'o', what);
    for (let z = 8; z < 32; z++) if (q.map[z] === '#') assert.notEqual(q.map[z - 8], 'o', `hidden behind ${z} ${what}`);
    // whoever stands somewhere came from s over safe ground, and safe ground leads back the same way
    const back = reach(q.map, q.t); for (let z = 0; z < 32; z++) if (from[z] >= 0) assert.ok(back[z] >= 0, what);
    for (const z of q.path) assert.ok(free(q.map[z])); assert.deepEqual([q.path[0], q.path.at(-1)], [q.s, q.t]);
    let len = q.path.length - 1;
    if (q.type === KITCHEN) { assert.ok(q.first >= 0 && free(q.map[q.first]) && from[q.first] >= 0, what); assert.deepEqual([q.catWay[0], q.catWay.at(-1)], [q.first, q.t]); len = Math.max(len, reach(q.map, q.s)[q.first] + q.catWay.length - 1); }
    // the promise of the candle: half a second to begin with, a slow walk (21 steps for a tile), and twice one stands still for a second and
    // looks round for half a second, while it burns three times as fast; also for the shorter candle after a wrong step
    const need = 30 + len * 21 + 2 * (STILL + 3 * 30); shortest = Math.min(shortest, q.wax * 0.9 - need);
    assert.ok(q.light > 60 && q.light < 420, `${q.light} ${what}`);
    if (q.type !== OBSERVATORY) assert.ok(q.map.filter((s) => s === 'o').length <= 17, what);
  }
  assert.ok(shortest >= 0, `the shortest candle lacks ${shortest} steps`); assert.ok(counts.every((n) => n > 500));
  for (let n = 0; n < 60; n++) { const m = measure(n, 0); assert.ok(m.steps <= 13 && m.bad <= 17 && m.e >= measure(n % 7, 0).e - 1e-9); }
});

test('who knows the floors never loses a candle: forty visits of twenty rooms', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const v = visit(seed), keys = sure(v); let i = 0; for (; i < 60 * 400 && v.rooms.length < 21; i++) { v.step(keys()); assert.equal(v.lights, 3, `seed ${seed} room ${v.rooms.length} ${v.how}`); }
    assert.equal(v.rooms.length, 21, `seed ${seed} stands still in ${v.state}`); assert.ok(v.score >= 20 + 4);
  }
});

test('the first three rooms: whoever only presses on the thing comes to it', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const v = visit(seed); for (let i = 0; i < 60 * 90 && v.rooms.length < 4; i++) { const t = v.room ? v.thing : 0; v.step({ point: v.state === 'ask' ? { x: 180, y: 120, down: i % 40 > 30 } : { x: 34 + (t & 7) * 36, y: 76 + (t >> 3) * 24, down: v.state === 'dark' && i % 40 > 30 } }); }
    assert.equal(v.rooms.length, 4, `seed ${seed}`); assert.equal(v.lights, 3);
  }
});

test('in every kitchen the cat and the thing can be seen before the light goes out', () => {
  let n = 0; for (let seed = 1; seed <= 60; seed++) { const v = visit(seed), keys = sure(v); let was = 0; for (let i = 0; i < 60 * 300 && v.rooms.length < 24; i++) { v.step(keys()); if (v.state === 'look' && v.cat && was !== v.rooms.length) { was = v.rooms.length; n++; for (const z of [v.cat.i, v.thing]) { assert.ok(free(v.room.map[z])); assert.notEqual(v.room.map[z + 8], '#', `seed ${seed} room ${was}`); assert.notEqual(z, v.room.s - 8); } } } }
  assert.ok(n > 150, `${n}`);
});

test('nobody can stay for ever: without a key, with one held, with a key pressed at random', () => {
  for (let seed = 1; seed <= 12; seed++) for (const kind of ['nothing', 'left', 'a', 'any']) {
    const v = visit(seed), r = random(seed); let i = 0, q = {};
    for (; i < 60 * 600 && !v.over; i++) { if (kind === 'any' && i % 9 === 0) q = { [['left', 'right', 'up', 'down', 'a'][Math.floor(r() * 5)]]: true }; v.step(kind === 'nothing' ? null : kind === 'any' ? q : { [kind]: true }); }
    assert.ok(v.over, `${kind} ${seed}`); if (kind === 'nothing') assert.ok(i < 60 * 60, `${i / 60} s`);
  }
});

test('the same seed and the same keys give the same visit, another seed another one', () => {
  const run = (seed) => { const v = visit(seed), p = player(v, 9), h = createHash('sha1'); for (let i = 0; i < 6000; i++) { h.update(JSON.stringify(v.step(p.step()))); h.update(`${v.state} ${v.me.i} ${v.wax} ${v.lights}`); } return h.digest('hex'); };
  assert.equal(run(4), run(4)); assert.notEqual(run(4), run(5));
});

test('a key is answered in its own step; two are kept in mind; what is pressed in the air counts on landing', () => {
  const v = visit(3); until(v, 'dark'); const s = v.me.i; for (let i = 0; i < 20; i++) v.step({});
  v.step({ right: true }); assert.equal(v.me.hop, 1); assert.equal(v.me.i, s + 1);
  v.step({}); v.step({ right: true }); v.step({}); v.step({ right: true }); for (let i = 0; i < HOP * 3 + 2; i++) v.step({}); assert.equal(v.me.i, s + 3);
  // a key held goes on by itself, but never faster than one can follow
  for (let i = 0; i < 24; i++) v.step({}); const from = v.t; v.step({ left: true }); while (v.me.i !== s + 1 || v.me.hop) v.step({ left: true }); assert.ok(v.t - from >= 24 && v.t - from < 60, `${v.t - from}`);
});

test('while a room shows itself every press is answered with a nod, and an early one on the thing is kept', () => {
  const v = visit(3); until(v, 'look'); for (let i = 0; i < 14; i++) v.step({}); assert.ok(v.me.land > 5); v.step({ a: true }); assert.equal(v.me.land, 0); assert.equal(v.state, 'look');
  for (let i = 0; i < 10; i++) v.step({}); const t = v.thing, on = { x: 34 + (t & 7) * 36, y: 76 + (t >> 3) * 24, down: true }; v.step({ point: on }); assert.equal(v.me.land, 0); assert.equal(v.goal, t);
  while (v.state === 'look') v.step({}); assert.ok(v.s < 5 && v.t < 160, 'it goes when a second has passed'); until(v, 'found'); assert.equal(v.lights, 3);
  // a press anywhere else in the first second is no order: the lamp stays on for its time
  const u = visit(3); until(u, 'look'); while (u.s < 30) u.step({}); u.step({ point: { x: 180, y: 160, down: true } }); u.step({}); assert.equal(u.goal, -1); while (u.s < 70) u.step({}); assert.equal(u.state, 'look');
});

test('the pointer knows no more than the visitor: the way a press leads does not change with what is still dark', () => {
  const r = random(11);
  for (let i = 0; i < 400; i++) {
    const v = visit(1 + i % 40); until(v, 'dark'); const map = v.room.map.slice(), to = Math.floor(r() * 32); for (let z = 0; z < 32; z++) v.known[z] = z === v.me.i || r() < 0.3 ? 1 : 0;
    const a = v.route(to, true); for (let z = 0; z < 32; z++) if (!v.known[z] && z !== to) v.room.map[z] = '.o#'[Math.floor(r() * 3)];
    assert.deepEqual(v.route(to, true), a); if (a) for (const z of a.slice(1, -1)) assert.ok(!v.known[z] || free(map[z]));
  }
  assert.equal(tileAt(-50, -50), 0); assert.equal(tileAt(999, 999), 31); assert.equal(tileAt(34, 76), 0); assert.equal(tileAt(34 + 36 * 7, 76 + 24 * 3), 31);
});

test('a wrong step costs one candle and shows the room again, the same one is not taken twice; standing still shows the tiles beside one', () => {
  const v = visit(2); until(v, 'dark'); while (v.me.still < STILL) v.step({}); for (const z of around(v.me.i)) assert.ok(v.known[z]);
  const keys = sure(v); until(v, 'found', keys); while (v.rooms.length < 5) v.step(keys()); until(v, 'dark', keys);
  const hole = () => around(v.me.i).find((z) => v.room.map[z] === 'o'); while (hole() === undefined || v.me.hop) v.step(keys());
  const safe = v.me.i, d = hole() - safe; for (let i = 0; i < 12; i++) v.step({}); v.step({ [NAME[d]]: true }); until(v, 'oops'); assert.equal(v.lights, 2); until(v, 'dark'); assert.equal(v.me.i, safe); assert.ok(v.known[safe + d]); assert.equal(v.over, false);
  // nobody steps into a hole one knows: it shakes its head, and no candle is lost
  for (let i = 0; i < 12; i++) v.step({}); v.step({ [NAME[d]]: true }); assert.equal(v.me.i, safe); assert.ok(v.me.bump > 0); for (let i = 0; i < 30; i++) v.step({}); assert.deepEqual([v.state, v.lights], ['dark', 2]);
});

test('A lifts the candle: paid once, never with the last of it; a press on the smiley does the same', () => {
  for (const how of [() => ({ a: true }), (v) => ({ point: { x: 34 + (v.me.i & 7) * 36, y: 76 + (v.me.i >> 3) * 24, down: true } })]) {
    const v = visit(3); until(v, 'dark'); for (let i = 0; i < 20; i++) v.step({}); const w = v.wax; v.step(how(v)); assert.ok(v.wax < w - 90 && v.wax > w - 100); v.step({}); v.step({}); for (const z of around(v.me.i)) assert.ok(v.known[z]);
    const u = v.wax; v.step(how(v)); assert.ok(v.wax > u - 5, 'not paid twice');
    const x = visit(3); until(x, 'dark'); for (let i = 0; i < 20; i++) x.step({}); x.wax = 60; x.step(how(x)); assert.equal(x.state, 'dark'); assert.ok(x.wax > 50); assert.equal(x.lights, 3);
  }
});

test('"where was the key?": right gives a thing and a candle back, wrong costs nothing', () => {
  for (const right of [true, false]) {
    const v = visit(6), keys = sure(v); until(v, 'ask', keys); assert.equal(v.rooms.length, 3); v.lights = 2; const n = v.score, to = v.rooms.findIndex((q) => q.kind === v.asked); assert.ok(to >= 0);
    for (let i = 0; i < 40; i++) v.step({}); v.at = right ? to : (to + 1) % 3; v.step({ a: true }); assert.equal(v.state, 'told'); assert.deepEqual([v.right, v.score, v.lights], [right, n + (right ? 1 : 0), right ? 3 : 2]); until(v, 'enter');
  }
});

test('every picture of six visits can be drawn, step by step; the first one stands still well', () => {
  const states = new Set();
  for (const [seed, grade, steps] of [[1, 'first', 4000], [2, 'practised', 4000], [3, 'good', 9000], [8, 'first', 60000], [15, 'practised', 3000], [21, 'good', 3000]]) {
    const v = visit(seed), w = view(v), p = player(v, seed, GRADES[grade]), r = random(seed); w.draw(); const lit = new Set(w.pen.data).size; assert.ok(lit > 20, 'the first picture is not empty');
    let after = 0;
    for (let i = 0; i < steps && after < 300; i++) { const k = p.step(); if (seed === 2) k.point = { x: r() * 700 - 200, y: r() * 400 - 100, down: false }; w.update(v.step(k)); if (steps < 9000 || i % 7 === 0 || v.s < 3) w.draw(); states.add(`${v.state}${v.state === 'look' ? v.room.type : ''}`); if (v.over) after++; assert.ok(Math.abs(w.shakeX) <= 1 && Math.abs(w.shakeY) <= 1); }
  }
  for (const s of ['gate', 'enter', 'dark', 'oops', 'found', 'ask', 'told', 'ended', ...[0, 1, 2, 3, 4, 5, 6].map((n) => `look${n}`)]) assert.ok(states.has(s), s);
});

test('three grades: a first visit lasts one to four minutes, practice shows, every round ends', () => {
  const [a, b, c] = ['first', 'practised', 'good'].map((g) => rounds(40, g)), half = (o) => at(o.seconds, 0.5);
  assert.equal(a.unfinished + b.unfinished + c.unfinished, 0); assert.ok(half(a) > 60 && half(a) < 240, `${half(a)}`); assert.ok(at(a.seconds, 0.1) > 40);
  assert.ok(at(a.score, 0.5) < at(b.score, 0.5) && at(b.score, 0.5) < at(c.score, 0.5)); assert.ok(a.wave[0][1] / a.wave[0][0] < 0.2, 'the first room is easy');
});

test('pure code: no clock, no chance of its own, nothing of the page, no emoji', () => {
  for (const f of readdirSync(new URL('../games/palace/', import.meta.url))) {
    const s = readFileSync(new URL(`../games/palace/${f}`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(s, /Math\.random|Date\b|performance\.|setTimeout|requestAnimationFrame|\bwindow\b|\bdocument\b|fetch\(/, f); assert.doesNotMatch(s, /\p{Extended_Pictographic}/u, f);
  }
});

test('at most 22 KB, as the build of the site cuts it: what all games share lies in a chunk of its own', async (t) => {
  const esbuild = await import('esbuild').catch(() => null); if (!esbuild) return t.skip('esbuild is not installed here');
  const os = fileURLToPath(new URL('../', import.meta.url)), shared = readdirSync(`${os}game`).filter((f) => f.endsWith('.js')).map((f, i) => `export * as m${i} from './game/${f}';`).join('\n');
  const r = await esbuild.build({ entryPoints: [`${os}games/palace/index.js`], stdin: { contents: shared, resolveDir: os }, bundle: true, splitting: true, minify: true, format: 'esm', target: ['es2022'], write: false, outdir: 'x', legalComments: 'none', logLevel: 'silent' });
  const own = r.outputFiles.find((f) => f.text.includes('Memory palace: look')), size = gzipSync(own.contents, { level: 9 }).length;
  t.diagnostic(`${size} bytes`); assert.ok(size <= 22 * 1024, `${size} bytes`);
});
