// "Run": node --test src/js/os/test/run.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Course, FIGURES, KINDS, YEAR, STEP, HALF, arc, pace, steps, level } from '../games/run/course.js';
import { Run, move, body, SCORE } from '../games/run/run.js';
import { Player } from '../games/run/player.js';
import { hundred } from './run-proof.mjs';
import { round, many, FOOLS } from './run-rounds.mjs';

const quiet = () => ['........', '........', '........', '........'];
const FIRST = { street: 0, park: 1, harbour: 3, roofs: 5, snow: 8 };
// a course in which hundred k lies in a place and is made of the figures one names
const made = (place, k, bars, seed = 1) => { const c = new Course(seed, { from: (FIRST[place] - k + 100) % 10, bars: (i) => (i === k ? bars : quiet()) }); while (c.k <= k + 1) c.write(); assert.equal(c.place(k), place); return c; };

test('the same seed gives the same course and the same round, another seed another one', () => {
  const play = (seed) => { const r = new Run(new Course(seed)), p = new Player(r, seed, 'practised'), log = []; while (!r.over && r.t < 60) { const k = p.step(); r.step(k.a, k.down); log.push(r.x, r.h, r.lamps); } return JSON.stringify([r.score, log]); };
  assert.equal(play(41), play(41)); assert.notEqual(play(41), play(42));
});

test('it becomes quicker and harder, never slower or easier, and stops at a measure that people can follow', () => {
  for (let k = 1; k < 60; k++) { assert.ok(pace(k) >= pace(k - 1)); assert.ok(steps(k) <= steps(k - 1)); assert.ok(level(k) >= level(k - 1)); }
  assert.ok(pace(99) <= 2.75 && steps(99) >= 24 && level(99) <= 5);
  // what comes into the picture is seen at least 0.65 s before it is there
  assert.ok((160 - 38 - HALF) / pace(99) * STEP > 0.65);
});

test('a longer press jumps higher and farther; a jump lasts about one beat at every tempo', () => {
  for (const B of [30, 28, 26, 24]) {
    const top = (h) => Math.max(...arc(B, h)), time = (h) => arc(B, h).findIndex((y, i) => i > 3 && y <= 0);
    for (let h = 5; h < 14; h++) { assert.ok(top(h) >= top(h - 1)); assert.ok(time(h) >= time(h - 1)); }
    assert.ok(top(14) > top(4) * 1.7, 'the length of the press is worth something'); assert.ok(time(4) < B * 0.82 && time(6) < B * 0.95 && time(14) > B * 1.15 && time(14) < B * 1.25);
    assert.ok(top(4) > 15 && top(20) < 40);
  }
});

test('every figure can be passed in every place, slow and fast, with room for a human press', () => {
  FIGURES.forEach((list, l) => { for (let i = 0; i < list.length; i += 3) for (const place of Object.keys(FIRST)) for (const k of l < 2 ? [1, 6] : l < 4 ? [6, 14] : [14, 24]) {
    const three = [0, 1, 2].map((j) => list[(i + j) % list.length]), W = hundred(made(place, k, [...three, '........']), k, 7);
    assert.ok(W >= 7, `${three.join(' ')} in the ${place}, hundred ${k}: ${W} steps`);
  } });
});

test('no course has an impossible place', () => {
  for (let s = 1; s <= 5; s++) { const c = new Course(s * 6151, { from: [0, 1, 3, 5, 8][s % 5], skip: s % 2 }); for (let k = 0; k < 20; k++) { while (c.k <= k + 1) c.write(); if (c.place(k) !== 'flight') { const W = hundred(c, k, 6); assert.ok(W >= 6, `seed ${s * 6151}, hundred ${k}: ${W}`); } } }
});

test('who makes no mistake does not fall: a hand on time, an eye that needs a quarter of a second and sees no more than the picture', () => {
  for (const like of [4, 5.5, 7]) for (let s = 1; s <= 5; s++) {
    const r = new Run(new Course(s * 7919, { from: [0, 1, 3, 5, 8][s % 5], skip: s % 2 })), p = new Player(r, s, { react: 15, spread: 0, off: 0, like, long: 0, slip: 0, greed: 0, deep: 9, feel: 1 });
    while (!r.over && r.score < 2500) { const k = p.step(); r.friend = null; r.lamps = 0; r.step(k.a, k.down); }                // no friend helps it
    assert.ok(!r.over, `seed ${s * 7919}, presses for ${like} steps: ${r.score} ${r.cause?.kind ?? r.cause}`);
  }
});

test('the first ten seconds: nothing for two seconds, then one easy thing at a time', () => {
  for (let s = 1; s <= 40; s++) {
    const c = new Course(s, { from: [0, 1, 3, 5, 8][s % 5], guide: true }), at = [...c.items.filter((q) => q.n < c.starts[1]).map((q) => q.n), ...c.floors.slice(1).filter((f) => f.x0 < c.xs[c.starts[1]]).map((f) => c.xs.findIndex((x) => x >= f.x0))].sort((a, b) => a - b);
    assert.equal(at.length, 3); assert.ok(at[0] > 120); for (let i = 1; i < 3; i++) assert.ok(at[i] - at[i - 1] > 85);
    for (const q of c.items) if (q.n < c.starts[1]) assert.ok(q.kind === 'puddle' || KINDS[q.kind].top, q.kind);
    assert.equal(c.cues.length, 3);
  }
});

test('nobody gets anywhere without looking: no press, A held, hammering, a throw of dice', () => {
  for (const f of ['never', 'always', 'hammer', 'dice']) { const m = many(FOOLS[f], 40); assert.ok(m.p(0.5) < 200, `${f}: ${m.p(0.5)}`); assert.ok(m.p(1) < 900, `${f}: best ${m.p(1)}`); }
  const m = many(FOOLS.metronome, 40); assert.ok(m.p(0.5) < 500, `a press on every beat: ${m.p(0.5)}`);
});

test('three people: the first time half a minute, with practice much longer, and nobody for ever', () => {
  const a = many('first', 24), b = many('practised', 15), c = many('good', 7);
  assert.ok(a.q(0.5) > 18 && a.q(0.5) < 75, 'first ' + a.q(0.5)); assert.ok(a.early <= 5, 'before ten seconds: ' + a.early);
  assert.ok(b.q(0.5) > a.q(0.5) * 1.3 && b.q(0.5) < 170, 'practised ' + b.q(0.5)); assert.ok(c.q(0.5) > b.q(0.5), 'good ' + c.q(0.5)); assert.ok(c.q(1) < 900);
});

test('hands: a press just after the edge and just before the landing counts, a held key does not, down falls quickly', () => {
  const gap = () => { const c = made('harbour', 1, ['_.......', '........', '........', '........']); const f = c.floors.find((q) => q.place === 'harbour' && q.x1 < 1e8); return { c, edge: c.xs.findIndex((x) => x > f.x1 + 3) }; };
  const jump = (late) => { const { c, edge } = gap(), b = body(); for (let n = edge - 60; n < edge + 60; n++) if (move(c, b, n, n >= edge + late && n < edge + late + 12) === 'fall') return false; return true; };
  assert.ok(jump(-2)); assert.ok(jump(3), 'three steps after the edge'); assert.ok(!jump(9), 'nine steps after it'); 
  // in the air: a press up to eight steps before the feet are down
  const c = new Course(1, { bars: quiet }), again = (early) => { const b = body(); b.was = false; let n = 100, jumps = 0; const T = arc(30, 5).findIndex((y, i) => i > 3 && y <= 0); for (; n < 180; n++) { const a = n < 105 || (n >= 100 + T - early && n < 100 + T - early + 3); move(c, b, n, a); if (b.jumped) jumps++; } return jumps; };
  assert.equal(again(6), 2); assert.equal(again(14), 1);
  const r = new Run(new Course(1)); for (let i = 0; i < 60; i++) assert.ok(!r.step(true, false).some((e) => e.type === 'jump'), 'A was held when it began');
  const fall = (d) => { const b = body(); let n = 100; move(c, b, n++, false); do move(c, b, n, n < 112, d && n > 116); while (!b.ground && ++n < 200); return n; };
  assert.ok(fall(true) < fall(false) - 8);
});

test('five small things bring a friend, the friend takes one\'s place once, and the next mistake is the end', () => {
  const r = new Run(new Course(3)); let n = 0; const all = [];
  const wall = () => { r.c.items.unshift({ kind: 'crate', x: r.x - 2, n: r.n, w: 16, base: 0, by: 0, hit: KINDS.crate.hit, top: 0, id: 999 + n++ }); r.b.i0 = 0; };
  const step = (k = 1) => { while (k--) for (const e of r.step(false, false)) all.push(e.type); };
  step(30); r.c.items.length = 0; for (let i = 0; i < 5; i++) r.c.things.unshift({ x: r.x + 3 + i, h: 12, kind: 'cup', taken: false, id: i }); step(6);
  assert.deepEqual([r.friend, r.lamps, r.taken], [true, 0, 5]); wall(); step(1); assert.ok(!r.over); assert.equal(r.friend, false); assert.ok(all.includes('saved'));
  r.c.items.length = 0; r.c.things.length = 0; while (r.safe) { r.c.items.length = 0; step(); } wall(); step(1); assert.ok(r.over); assert.equal(all.filter((t) => t === 'hit').length, 1);
  const s = r.score, x = r.x; step(200); assert.equal(r.score, s); assert.equal(r.x, x);
});

test('a hundred points are four bars; the places follow each other as in a year, and the paper plane lets nobody fall', () => {
  const r = new Run(new Course(5)), seen = [], hundreds = [];
  while (r.score < 1090) { r.safe = 9; const beat = r.beat; for (const e of r.step(false, false)) if (e.type === 'hundred') hundreds.push([e.n, r.score]); if (!seen.length || seen.at(-1) !== r.place) seen.push(r.place); assert.ok(r.beat - beat < 0.05); assert.ok(!r.over); }
  assert.deepEqual(hundreds, [...hundreds.keys()].map((i) => [i + 1, (i + 1) * 100])); assert.equal(SCORE * 16, 100);
  assert.deepEqual(seen, [...YEAR.filter((p, i) => p !== YEAR[i - 1]), 'street']);
});

// ---- the contract with the shelf -------------------------------------------------------------------------------------------------------
class Ctx { constructor(c) { this.c = c; this.imageSmoothingEnabled = true; this.n = 0; } save() {} restore() {} putImageData(d, x, y) { this.c.kept = d.data.slice(); assert.deepEqual([x, y], [0, 0]); } drawImage(c, x, y, w, h) { assert.equal(this.imageSmoothingEnabled, false); for (const v of [x, y, w, h]) assert.ok(Number.isInteger(v)); assert.equal(w % c.width, 0); assert.equal(h % c.height, 0); this.n++; this.last = c; } }
class Canvas { constructor(w = 0, h = 0) { this.width = w; this.height = h; } getContext() { return (this.ctx ??= new Ctx(this)); } }
globalThis.document ??= { createElement: () => { made.canvases = (made.canvases ?? 0) + 1; return new Canvas(); } };
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } };
const { Game, cover, meta } = await import('../games/run/index.js');
const NAMES = new Set('jump land step take near hit over place splash dip hundred friend bell wind cat pulse'.split(' '));

test('the contract: steps, input, events, lamps, picture', () => {
  assert.deepEqual([meta.id, meta.title, meta.pointer], ['run', 'Run', 'tap']);
  const play = (ticks) => {
    const game = new Game({ seed: 9, best: 0 }), hand = game.auto(), lamps = game.lamps, log = [], g = new Canvas(320, 172).getContext('2d'); let asked = 0, ends = 0;
    for (let i = 0; i < ticks.n; i++) {
      game.run(ticks.dt, () => { asked++; const k = hand.step(); for (const n of ['left', 'right', 'up', 'down', 'a']) assert.equal(typeof k[n], 'boolean'); return k; }, (e) => { if (e.type === 'over') ends++; else { assert.equal(e.type, 'sound'); assert.ok(NAMES.has(e.name), e.name); assert.ok(Number.isInteger(e.n)); log.push(e.name + e.n); } });
      assert.equal(game.lamps, lamps); assert.equal(lamps.length, 6); for (const v of lamps) assert.ok(v >= 0 && v <= 1, String(lamps));
      if (i % 97 === 0) game.draw(g, 320, 172);
    }
    return { score: game.score, over: game.over, asked, ends, log: log.join(' '), n: g.n };
  };
  const a = play({ n: 60 * 40, dt: 1 / 60 + 1e-7 }), b = play({ n: 60 * 20, dt: 1 / 30 + 1e-7 });
  assert.equal(a.asked, 2400); assert.equal(a.score, b.score); assert.equal(a.log, b.log); assert.ok(a.score > 100); assert.ok(a.n > 20); assert.equal(a.ends, a.over ? 1 : 0); assert.equal(typeof a.over, 'boolean');
  // a picture that took a second: no more than 0.16 s are caught up
  const game = new Game({ seed: 1 }); let n = 0; game.run(1, () => { n++; return { a: false }; }, () => {}); assert.ok(n >= 9 && n <= 10);
});

test('after the end: over once, the same score, a scene that goes on, and the lamps go out', () => {
  const game = new Game({ seed: 4, best: 500 }), heard = []; let n = 0;
  while (!game.over && n++ < 2000) game.run(STEP + 1e-7, () => ({ a: false }), (e) => heard.push(e.name ?? e.type));
  const s = game.score; assert.ok(game.over); assert.equal(heard.filter((t) => t === 'over').length, 1);
  for (let i = 0; i < 400; i++) { game.run(STEP + 1e-7, () => ({ a: i % 20 < 5 }), (e) => heard.push(e.name ?? e.type)); if (i % 40 === 0) game.draw(new Canvas(320, 172).getContext('2d'), 320, 172); }
  assert.equal(game.score, s); assert.equal(heard.filter((t) => t === 'over').length, 2, 'the event, and one sound a little later'); assert.ok(Math.max(...game.lamps) < 0.3);
});

test('a round begins in a place that the visitor has reached before', () => {
  const at = (best) => new Set(Array.from({ length: 30 }, (_, seed) => new Game({ seed, best }).w.place));
  assert.deepEqual(at(0), new Set(['street'])); assert.deepEqual(at(150), new Set(['street', 'park'])); assert.deepEqual(at(820), new Set(['street', 'park', 'harbour', 'roofs', 'snow']));
});

test('the label: 72 x 48, moves, and goes back to its beginning', () => {
  const c = new Canvas(72, 48), g = c.getContext('2d'), look = (t) => { cover(g, t); return Buffer.from(g.last.kept).toString('base64'); };
  const a = look(0), b = look(1.3); assert.notEqual(a, b); assert.equal(look(1.3), b); assert.equal(look(0), a); for (let t = 0; t < 30; t += 0.7) look(t);
});
