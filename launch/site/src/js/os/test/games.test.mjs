// The shelf and the play mode: node --test src/js/os/test/games.test.mjs. The games are toys here (toys.mjs); play.test.mjs plays the real ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stand } from './stand.mjs';
import { Pad } from '../games/pad.js';
import { Evening } from '../game/evening.js';
import { T } from '../strings.js';

const at = (c, page) => assert.equal(c.os.state.page, page);
const shelf = async (c, ...keys) => { c.os.enter(); await c.run(300); await c.press('start'); await c.run(300); for (const k of keys) { await c.press(k); await c.run(300); } };
// on the shelf, `n` to the right, and in
const into = async (c, n = 1) => { await shelf(c, ...Array(n).fill('right')); await c.press('a'); await c.run(900); at(c, 'play'); };
const mode = (c) => c.os.arcade.mode;
const plays = (c) => c.events.filter((e) => e.type === 'play' && !e.halted).map((e) => (e.on ? e.id : '-')).join(' ');

test('START opens the shelf from every page; Enter on the keyboard confirms in a list', async () => {
  for (const way of [[], ['a'], ['a', 'a'], ['a', 'a', 'a'], ['a', 'right', 'a'], ['a', 'down', 'right', 'a']]) { const c = stand(); c.os.enter(); await c.run(300); for (const k of way) { await c.press(k); await c.run(300); } await c.press('start'); await c.run(200); at(c, 'shelf'); assert.equal(c.os.state.game, 'shelf'); }
  const c = stand(); c.os.enter(); await c.run(300); await c.press('a'); await c.run(300); await c.press('start', 80, 'keyboard'); await c.run(300); at(c, 'diary'); await c.press('start', 80, 'keyboard'); await c.run(300); at(c, 'entry'); await c.press('start', 80, 'keyboard'); await c.run(300); at(c, 'shelf');
});

test('the shelf: keys and wheel choose, the ends give way, B goes back to where it was opened from', async () => {
  const c = stand(); await shelf(c); const a = () => c.os.arcade.at;
  assert.equal(a(), 0); await c.press('right'); assert.equal(a(), 1); await c.press('down'); assert.equal(a(), 2); await c.press('left'); assert.equal(a(), 1); await c.press('up'); assert.equal(a(), 0); await c.press('left'); assert.equal(a(), 0);
  c.os.roll(1); assert.equal(a(), 1); c.os.roll(-1); c.os.roll(-1); assert.equal(a(), 0); assert.equal(c.sound.volume(), 0, 'the volume stays'); assert.equal(c.last('roller').steps, -1); c.os.roll(1, 'keyboard'); assert.equal(c.sound.volume(), 1); assert.equal(a(), 0);
  c.os.press('right', true); await c.run(1600); assert.equal(a(), 3, 'held, it goes on'); c.os.press('right', false); await c.run(300); assert.match(c.said.at(-1), /palace|Memory palace/);
  await c.press('b'); await c.run(300); at(c, 'clock'); assert.equal(c.os.state.game, ''); await c.press('start'); await c.run(300); assert.equal(a(), 3, 'it stands where it was left');
  const d = stand(); d.os.enter(); await d.run(300); await d.press('a'); await d.run(300); await d.press('down'); await d.press('a'); await d.run(300); at(d, 'shelf'); assert.equal(d.os.state.game, 'shelf'); await d.press('b'); await d.run(300); at(d, 'menu');
});

test('the code comes when it is needed: the shelf with START, the chosen game first, the others for a visitor only', async () => {
  const c = stand(); c.os.enter(); await c.run(3000); assert.ok(!c.os.arcade); assert.deepEqual(c.loaded, []); await c.press('start'); await c.run(300); assert.equal(c.loaded[0], 'small'); assert.equal(c.loaded.length, 4);
  const d = stand(); d.os.enter(); await d.run(16000); assert.ok(d.os.own); assert.ok(d.loaded.length <= 2 && d.loaded.includes('run'), d.loaded.join());
});

test('A puts it in; the first step comes after the name, or at once with a second press; the way in takes less than five seconds', async () => {
  const c = stand(); c.os.enter(); await c.run(300); const from = c.t; await c.press('start'); await c.run(200); await c.press('right'); await c.press('a'); await c.run(60); at(c, 'play'); assert.equal(mode(c), 'title'); assert.equal(c.toys.run.last.steps.length, 0);
  await c.run(150); assert.match(c.text(), /Run/); await c.run(550); assert.equal(mode(c), 'run'); assert.ok(c.toys.run.last.steps.length > 5); assert.ok(c.t - from < 1600);
  const d = stand(); await shelf(d, 'right'); await d.press('a', 40); await d.run(120); assert.equal(mode(d), 'title'); d.os.press('a', true); await d.run(20); assert.equal(mode(d), 'run'); assert.equal(d.toys.run.last.steps[0].a, true); d.os.press('a', false);
  const e = stand(); await shelf(e); await e.press('start'); await e.run(300); at(e, 'play');           // START does it, too
});

test('"Play" on the page: the shelf from everywhere, also out of a demonstration and with the card dark; A means the menu afterwards', async () => {
  const c = stand(); c.os.enter(); await c.run(20000); at(c, 'play'); assert.ok(c.os.own); await c.press('start', 80, 'page'); await c.run(300); at(c, 'shelf'); assert.equal(c.os.state.game, 'shelf'); await c.press('b'); await c.run(300); at(c, 'clock'); await c.press('a'); await c.run(300); at(c, 'menu');
  const d = stand(); d.os.enter(); await d.run(300); await d.press('b', 900); at(d, 'sleep'); await d.press('start', 80, 'page'); await d.run(300); at(d, 'shelf'); d.os.power(false); await d.run(500); at(d, 'off'); await d.press('start', 80, 'page'); assert.ok(d.os.on); await d.run(2200); at(d, 'shelf'); assert.equal(d.last('play').id, 'shelf');
  const e = stand(); e.os.enter(); await e.run(300); e.os.power(false); await e.run(400); await e.press('start'); await e.run(2500); at(e, 'off');           // the key of the card does nothing without current
});

test('event play: for a visitor only, with the name of what is on', async () => {
  const c = stand(); await into(c, 1); assert.equal(plays(c), 'shelf run'); await c.press('b'); await c.run(200); await c.press('select'); await c.run(200); at(c, 'clock'); assert.equal(plays(c), 'shelf run shelf -'); assert.equal(c.os.state.game, '');
  const d = stand(); d.os.enter(); await d.run(20000); at(d, 'play'); assert.equal(plays(d), ''); assert.equal(d.os.state.game, '');
});

test('A held in a game does not talk, on the shelf neither; the key of the page always talks, and the game waits', async () => {
  const c = stand(); await into(c); c.os.press('a', true); await c.run(2000); at(c, 'play'); assert.ok(c.toys.run.last.steps.filter((s) => s.a).length > 100); c.os.press('a', false); await c.run(50);
  c.os.press('a', true, 'page'); await c.run(1200); at(c, 'talk'); assert.equal(c.os.state.game, ''); c.os.press('a', false, 'page'); await c.run(4000); at(c, 'entry'); await c.press('b'); await c.run(300); at(c, 'shelf'); assert.equal(c.os.arcade.kept.game, c.toys.run.last); assert.equal(c.os.state.game, 'shelf');
  await c.press('a'); await c.run(200); assert.equal(mode(c), 'count'); await c.run(700); assert.equal(mode(c), 'run'); assert.equal(c.toys.run.made.length, 1, 'the same game goes on');
  const d = stand(); await shelf(d); d.os.press('a', true); await d.run(2000); at(d, 'play'); d.os.press('a', false);
});

test('START pauses and goes on after three beats, B leads to the shelf where the game waits, SELECT leaves', async () => {
  const c = stand(); await into(c); const g = c.toys.run.last; await c.press('start'); assert.equal(mode(c), 'pause'); const n = g.steps.length; await c.run(3000); assert.equal(g.steps.length, n); assert.match(c.text(), /Paused/); const f = c.frames; await c.run(5000); assert.ok(c.frames - f < 4, 'nothing is drawn while it stands');
  assert.equal(c.last('play').halted, true); await c.press('start'); assert.equal(mode(c), 'count'); assert.equal(c.last('play').halted, false); await c.run(300); assert.equal(g.steps.length, n); await c.run(400); assert.equal(mode(c), 'run'); await c.press('b'); await c.run(400); at(c, 'shelf'); assert.equal(c.os.arcade.kept.game, g); await c.press('select'); await c.run(300); at(c, 'clock');
  await c.press('start'); await c.run(300); await c.press('a'); await c.run(900); at(c, 'play'); assert.equal(c.os.arcade.game, g); await c.press('select'); await c.run(300); at(c, 'clock'); assert.equal(c.os.arcade.game, null); assert.ok(!c.os.escape());
  await c.press('start'); await c.run(300); await c.press('right'); await c.run(300); await c.press('a'); await c.run(900); assert.equal(c.os.arcade.id, 'quiet'); assert.equal(c.os.arcade.kept, null, 'only one game waits'); assert.ok(c.os.escape()); await c.run(200); at(c, 'clock');
});

test('the end: a press at once does not count, then the next round begins in the same moment', async () => {
  const c = stand(); await into(c); const g = c.toys.run.last; g.ends = g.t + 0.5; await c.run(520); assert.equal(mode(c), 'over'); c.os.press('a', true); await c.run(200); c.os.press('a', false); await c.run(100); assert.equal(c.toys.run.made.length, 1, 'too early'); assert.ok(g.after > 10, 'its last scene goes on');
  await c.run(900); assert.match(c.text(), new RegExp(`${g.score} m.*Best ${g.score} m.*Again.*Games`)); assert.equal(c.os.arcade.best.run, g.score); assert.equal(c.os.arcade.newBest, false, 'the first result has beaten nobody');
  c.os.press('a', true); assert.equal(c.toys.run.made.length, 2); await c.run(20); const h = c.toys.run.last; assert.equal(h.steps[0].a, true); assert.notEqual(h.seed, g.seed); assert.equal(h.best, g.score); c.os.press('a', false);
  h.ends = h.t + 0.3; await c.run(1500); assert.match(c.text(), new RegExp(`${h.score} m.*Best ${g.score} m`)); await c.press('b'); await c.run(300); at(c, 'shelf'); assert.match(c.text(), new RegExp(`Run Best ${g.score} m`)); assert.equal(c.os.arcade.kept, null);
  await c.press('a'); await c.run(900); c.toys.run.last.ends = 0; await c.run(600); await c.press('start'); assert.equal(c.toys.run.made.length, 4, 'START begins again, too');
});

test('every press has its step, also when a picture takes long', async () => {
  let slow = false, seed = 5; const r = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
  const c = stand({ each: () => (slow ? 60 + r() * 90 : 1000 / 60) }); await into(c); const g = c.toys.run.last; g.ends = 1e9; slow = true;
  const n = g.steps.length; let pressed = 0;
  for (let i = 0; i < 200; i++) { c.os.press('a', true); pressed++; await c.run(8 + r() * 60); c.os.press('a', false); await c.run(30 + r() * 150); }
  await c.run(300); let ups = 0, was = false; for (const s of g.steps.slice(n)) { if (s.a && !was) ups++; was = s.a; } assert.equal(ups, pressed); assert.ok(g.steps.every((s) => s.b === false));
});

test('sixty pictures a second: one step for each, however unevenly the clock ticks; thirty: two; a hundred and twenty: nothing twice', async () => {
  let seed = 9; const r = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
  const c = stand({ each: () => 1000 / 60 + (r() - 0.5) * 3 }); await into(c); const g = c.toys.run.last; const per = [], run = g.run.bind(g); g.run = (...a) => { const n = g.steps.length; run(...a); per.push(g.steps.length - n); }; await c.run(5000); assert.ok(per.length > 280 && per.every((n) => n === 1), [...new Set(per)].join());
  const d = stand({ each: 1000 / 30 }); await into(d); const h = d.toys.run.last, q = [], go = h.run.bind(h); h.run = (...a) => { const n = h.steps.length; go(...a); q.push(h.steps.length - n); }; await d.run(5000); assert.ok(q.length > 140 && q.every((n) => n === 2), [...new Set(q)].join());
  // a hundred and twenty: as many steps as before, and no picture is drawn twice
  const f = stand({ each: 1000 / 120 }); await into(f); const i = f.toys.run.last, n = i.steps.length, m = i.drawn; await f.run(5000); assert.ok(Math.abs(i.steps.length - n - 300) < 3, String(i.steps.length - n)); assert.ok(Math.abs(i.drawn - m - (i.steps.length - n)) < 3, `${i.drawn - m} pictures for ${i.steps.length - n} steps`);
});

test('the pointer: a press is A where the game says so, places are not cut, a mouse that leaves leads no more', async () => {
  const see = async (n, touch) => { const c = stand(); await into(c, n); const g = Object.values(c.toys)[n].last; g.ends = 1e9; c.os.point('move', -40, 200, touch); await c.run(40); const m = g.steps.at(-1); c.os.point('down', 400, -20, touch); await c.run(40); const d = g.steps.at(-1); c.os.point('up', 400, -20, touch); await c.run(60); const u = g.steps.at(-1); c.os.point('out', 0, 0, touch); await c.run(40); return { c, m, d, u, o: g.steps.at(-1) }; };
  let s = await see(1, false); assert.deepEqual([s.m.a, s.d.a, s.u.a], [false, true, false]); assert.deepEqual(s.m.point, { x: -40, y: 200, down: false, touch: false }); assert.deepEqual(s.d.point, { x: 400, y: -20, down: true, touch: false }); assert.equal(s.u.point.down, false); assert.equal(s.o.point, null);
  assert.deepEqual(s.c.events.filter((e) => e.type === 'key' && e.source === 'pointer').map((e) => e.down), [true, false], 'the key of the card goes down with it');
  s = await see(1, true); assert.deepEqual([s.m.point, s.d.a, s.u.point], [null, true, null]);
  s = await see(2, false); assert.equal(s.d.a, true); s = await see(2, true); assert.equal(s.d.a, false); assert.equal(s.d.point.down, true); assert.equal(s.d.point.touch, true);
  s = await see(3, false); assert.equal(s.d.a, false); assert.equal(s.d.point.down, true); assert.equal(s.c.events.filter((e) => e.type === 'key' && e.source === 'pointer').length, 0);
});

test('the cross key leads until the mouse moves again', async () => {
  const c = stand(); await into(c, 2); const g = c.toys.quiet.last; g.ends = 1e9; c.os.point('move', 100, 80); await c.run(40); assert.ok(g.steps.at(-1).point); await c.press('left'); assert.equal(g.steps.at(-1).point, null); c.os.point('move', 101, 80); await c.run(40); assert.ok(g.steps.at(-1).point);
});

test('the pointer on the shelf: it chooses, a press puts it in; beside the card it leaves; at the clock and in the menu a tap is A', async () => {
  const c = stand(); await shelf(c); const x = (i) => { const p = c.os.arcade.shelf.places[i]; return p.x * 2 + p.w; };
  c.os.point('move', x(2), 80); await c.run(300); assert.equal(c.os.arcade.at, 2); await c.point(x(0), 80); await c.run(300); assert.equal(c.os.arcade.at, 0); at(c, 'shelf'); await c.point(x(0), 80); await c.run(300); at(c, 'play'); await c.run(600);
  c.os.arcade.pause(); await c.run(200); await c.point(30, 160); await c.run(300); at(c, 'shelf'); await c.point(290, 160); await c.run(300); at(c, 'play'); await c.press('b'); await c.run(300); await c.point(900, 80); await c.run(300); at(c, 'clock');
  assert.equal(c.os.glass(), 'tap'); await c.point(160, 80); await c.run(300); at(c, 'menu'); await c.point(60, 130); await c.run(300); at(c, 'shelf'); assert.equal(c.os.glass(), 'now'); assert.equal(c.os.glass(true), 'now'); assert.equal(c.os.state.game, 'shelf');
});

test('taking over: the press counts in that step, whoever pressed what', async () => {
  for (const by of ['key', 'pointer', 'cross']) {
    const c = stand(); c.os.enter(); await c.run(17000); at(c, 'play'); assert.ok(c.os.own); const g = c.toys.run.last, n = g.steps.length; assert.ok(n > 60); assert.equal(c.os.glass(), 'now'); assert.equal(c.os.glass(true), 'tap');
    if (by === 'key') c.os.press('a', true); else if (by === 'cross') c.os.press('left', true); else c.os.point('down', 100, 90); await c.run(17);
    assert.ok(!c.os.own); const s = g.steps[n]; assert.equal(s.right, false, 'the thumb of the card is gone'); assert.equal(by === 'cross' ? s.left : s.a, true); assert.equal(c.os.state.game, 'run'); await c.run(300); assert.match(c.text(), /Your turn\./);
    c.os.press('a', false); c.os.press('left', false); c.os.point('up', 100, 90); g.ends = g.t; await c.run(1200); assert.ok(!/Best/.test(c.text()), 'what the card has reached is not the best of the visitor'); assert.equal(c.os.arcade.best.run, undefined);
  }
  const d = stand(); d.os.enter(); await d.run(17000); await d.press('start'); await d.run(300); at(d, 'shelf'); assert.equal(d.os.state.game, 'shelf');           // START shows what there is
  const e = stand(); e.os.enter(); await e.run(17000); await e.press('a', 100, 'page'); await e.run(300); at(e, 'play'); assert.ok(e.os.own, 'a tap on the key of the page does not stop the card'); e.os.press('a', true, 'page'); await e.run(1200); at(e, 'talk'); e.os.press('a', false, 'page');
  const f = stand(); f.os.enter(); for (let i = 0; i < 9000 && f.os.state.page !== 'shelf'; i++) await f.run(20); assert.ok(f.os.own); f.os.press('a', true); await f.run(1300); at(f, 'talk'); f.os.press('a', false);           // the card only looks at its shelf: held, A talks
});

test('hidden tab and another section: the game stands still, and goes on only with a key', async () => {
  const c = stand(); await into(c); const g = c.toys.run.last; c.hidden = true; c.os.seen(); assert.equal(mode(c), 'pause'); const n = g.steps.length; await c.run(60000); c.hidden = false; c.os.seen(); await c.run(3000); assert.equal(g.steps.length, n); at(c, 'play'); assert.equal(c.os.state.game, 'run'); await c.press('a'); await c.run(800); assert.ok(g.steps.length > n);
  c.os.press('right', true); c.os.leave(); assert.ok(!c.os.pressed('right')); assert.equal(c.os.state.game, ''); assert.equal(plays(c).split(' ').at(-1), '-'); const m = g.steps.length, f = c.frames; await c.run(30000); assert.equal(c.frames, f); c.os.enter(); await c.run(1000); at(c, 'play'); assert.equal(mode(c), 'pause'); assert.equal(g.steps.length, m); assert.equal(c.os.state.game, '', 'the card stays where it is'); await c.press('a'); assert.equal(c.os.state.game, 'run'); await c.run(800); assert.ok(g.steps.length > m);
});

test('nobody at the keys any more: the game pauses, then the card goes back to its place and plays by itself', async () => {
  const c = stand(); await into(c); const g = c.toys.run.last; g.ends = 1e9; await c.run(23000); assert.equal(mode(c), 'run'); await c.run(2000); assert.equal(mode(c), 'pause'); assert.equal(c.os.state.game, 'run'); await c.run(44000); assert.equal(c.os.state.game, 'run'); await c.run(2000); at(c, 'clock'); assert.equal(c.os.state.game, ''); await c.run(9000); assert.ok(c.os.own); await c.run(60000);
  assert.equal(c.os.arcade.kept.game, g, 'the game of the visitor still waits'); c.os.press('start', true); c.os.press('start', false); await c.run(300); at(c, 'shelf');
  const d = stand(); await into(d, 2); d.toys.quiet.last.ends = 1e9; for (let i = 0; i < 80; i++) { d.os.point('move', i, 80); await d.run(1000); } assert.equal(mode(d), 'run', 'a mouse that moves is somebody');
});

test('nobody there: one game now, another then, never the same twice in a row, softly, and nothing is said', { timeout: 60000 }, async () => {
  const c = stand(); c.os.enter(); await c.run(6500); assert.ok(!c.os.own); await c.run(1500); assert.ok(c.os.own); const ids = []; let was = null;
  for (let i = 0; i < 6000 && ids.length < 16; i++) { await c.run(200); if (i % 100 === 0) c.os.moved(); const g = c.os.arcade?.game ?? null; if (g && g !== was) ids.push(c.os.arcade.id); was = g ?? was; }
  assert.equal(ids[0], 'run'); assert.equal(ids.length, 16); for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1]); for (let i = 0; i + 4 <= 16; i += 4) assert.equal(new Set(ids.slice(i, i + 4)).size, 4, ids.join());
  assert.ok(c.events.some((e) => e.type === 'os' && e.page === 'clock' && e.own)); assert.equal(c.said.length, 0); assert.ok(c.sound.log.length > 20 && c.sound.log.every((x) => x[1] === 'mark' || x[2] <= 0.4)); assert.ok(c.events.filter((e) => e.type === 'key').every((e) => e.source === 'self')); assert.equal(plays(c), '');
});

test('a round that does not end by itself is left after three quarters of a minute', async () => {
  const c = stand(); for (const t of Object.values(c.toys)) { const G = t.Game; t.Game = class extends G { constructor(o) { super(o); this.ends = 1e9; } }; } c.os.enter(); await c.run(15000); at(c, 'play'); await c.run(36000); at(c, 'play'); await c.run(7000); at(c, 'clock');
});

test('the code does not arrive: back at the clock, no play by itself for a while; the next press asks again', async () => {
  const c = stand({ lost: 1 }); c.os.enter(); await c.run(300); await c.press('start'); await c.run(300); at(c, 'clock'); await c.press('start'); await c.run(300); at(c, 'shelf'); assert.ok(c.os.arcade);
  const d = stand({ lost: 1 }); d.os.enter(); await d.run(16000); at(d, 'clock'); assert.ok(!d.os.own); await d.run(40000); assert.ok(!d.os.own); await d.run(30000); d.os.touched(); await d.run(16000); at(d, 'play'); assert.ok(d.os.own);
  const e = stand(); e.toys.run.lost = 3;                       // asked for with the others, when it is chosen, and with A
   await shelf(e, 'right'); await e.press('a'); await e.run(600); at(e, 'shelf'); assert.equal(mode(e), ''); await e.press('a'); await e.run(600); at(e, 'play');
  const f = stand(); f.toys.run.lost = 2; f.os.enter(); await f.run(16000); assert.ok(!f.os.own); at(f, 'clock');
});

test('the switch in a game: dark, and the game is gone; the best of the visit stays', async () => {
  const c = stand(); await into(c); c.toys.run.last.ends = c.toys.run.last.t; await c.run(900); const n = c.os.arcade.best.run; assert.ok(n > 0); await c.press('a'); await c.run(300); c.os.power(false); await c.run(500); at(c, 'off'); assert.equal(c.os.state.game, ''); assert.equal(c.os.glass(), ''); const f = c.frames; await c.run(5000); assert.ok(c.frames - f < 3);
  c.os.power(true); await c.run(3000); at(c, 'clock'); await c.press('start'); await c.run(300); assert.equal(c.os.arcade.kept, null); assert.equal(c.os.arcade.best.run, n);
});

test('the wheel in a game is the volume, and muting does not take the game over', async () => {
  const c = stand(); await into(c); c.os.roll(1); assert.equal(c.sound.volume(), 1); assert.equal(mode(c), 'run'); const d = stand(); d.os.enter(); await d.run(17000); await d.press('roller'); assert.ok(d.os.own); d.os.roll(1); assert.ok(d.os.own);
});

test('less motion: it does not play by itself; everything can be played', async () => {
  const c = stand({ still: true }); c.os.enter(); await c.run(30000); at(c, 'clock'); await c.press('start'); await c.run(200); const f = c.painted; await c.run(3000); assert.ok(c.painted - f < 3, 'the labels stand still'); await c.press('right'); await c.press('a'); await c.run(800); at(c, 'play'); assert.ok(c.toys.run.last.steps.length > 10); await c.press('start'); await c.run(100); assert.equal(mode(c), 'pause'); await c.press('a'); await c.run(900); assert.equal(mode(c), 'run');
});

test('the page moves: time, drawing and the game stand still, and go on where they were', async () => {
  const c = stand(); await into(c); const g = c.toys.run.last, t = c.os.now; c.os.hold(true); const n = g.steps.length, f = c.frames; await c.run(4000); assert.equal(g.steps.length, n); assert.equal(c.frames, f); assert.equal(c.os.now, t); c.os.press('a', true); await c.run(30); c.os.press('a', false); await c.run(30);
  c.os.hold(false); await c.run(100); assert.ok(g.steps.length > n && g.steps.length < n + 9, `${g.steps.length - n} steps`); assert.equal(g.steps.slice(n).filter((s) => s.a).length, 1, 'a press meanwhile is not lost'); assert.ok(Math.abs(c.os.now - t - 100) < 1);
  const d = stand(); d.os.enter(); await d.run(300); await d.press('start'); await d.run(300); d.os.hold(true); await d.run(60000); d.os.hold(false); await d.run(300); assert.equal(d.os.state.game, 'shelf', 'waiting while the page moves is not leaving');
});

test('the words for the ear follow the language of the page', async () => {
  const c = stand(); await shelf(c); assert.match(c.said.at(-1), /^Games\. /); c.os.strings = { live: { osChosen: '{name}, {n} sur {count}.' }, os: { games: ['Petites choses', 'Cours', 'Calme', 'Palais'], say: { run: { begin: 'Tu cours.' } } }, hero: { demo: [{ title: 'Z', line: 'Neige.' }] } }; await c.press('right'); assert.equal(c.said.at(-1), 'Cours, 2 sur 4.'); await c.press('a'); await c.run(400); assert.equal(c.said.at(-1), 'Tu cours.'); assert.equal(c.os.examples.length, 1);
});

test('the pad: one change of a key in a step, nothing lost, nothing down after a rest', () => {
  const p = new Pad(); p.begin('tap', () => false); p.key('a', true, 100); p.key('a', false, 101); p.key('a', true, 102); p.key('left', true, 102); p.frame(133.4, 2); assert.equal(p.step().a, true); assert.equal(p.step().a, false); p.frame(166.7, 2); const s = p.step(); assert.equal(s.a, true); assert.equal(s.left, true); p.rest(); assert.equal(p.step().a, false);
  p.point('down', 5, 6, true, 170); p.point('up', 7, 8, true, 171); p.frame(216, 3); let q = p.step(); assert.deepEqual({ ...q.point }, { x: 5, y: 6, down: true, touch: true }); q = p.step(); assert.deepEqual({ ...q.point }, { x: 7, y: 8, down: false, touch: true }); assert.equal(p.step().point, null);
});

test('the evening of "Small things": every find is counted once, what was missed stays dim, and nothing missed has a line of its own', () => {
  const day = (n, m) => Array.from({ length: m }, (_, i) => ({ kind: ['loaf', 'cup', 'leaf'][i % 3], taken: i < n })), s = { wrap: (_, w, t) => [t], text: (_, x, y, t) => { s.line = t; } };
  for (const [n, m, line] of [[0, 19, 'A quiet day. That counts, too.'], [1, 19, 'One small thing today.'], [16, 19, 'Sixteen small things today.'], [21, 21, 'All twenty-one small things of the day.'], [2, 2, 'All two small things of the day.']]) {
    const e = new Evening(day(n, m)), g = document.createElement('canvas').getContext('2d'), heard = [], keys = []; let done = false, t = 0;
    for (; t < 9000 && !done; t += 16) done = e.draw(g, s, t, { T: T.games, foot: (w, a) => keys.push(w), sound: (_, k) => heard.push(k) });
    assert.ok(done && t < 6000); assert.equal(s.line, line); assert.deepEqual(heard, Array.from({ length: n }, (_, i) => i + 1)); assert.equal(keys[0], 'Tomorrow');
  }
});

test('a mistake in a game: the card is a clock again, and everything works as before', async () => {
  const error = console.error, seen = []; console.error = (e) => seen.push(e.message);
  try {
    for (const what of ['run', 'draw', 'cover']) for (const own of [false, true]) {
      const c = stand(), T = c.toys, G = T.run.Game; let bad = true;
      if (what === 'cover') { const f = T.run.cover; T.run.cover = (...a) => { if (bad && T.run.covers > 5) throw new Error('cover'); f(...a); }; } else T.run.Game = class extends G { [what](...a) { if (bad && this.t > 1) throw new Error(what); return super[what](...a); } };
      if (own) { c.os.enter(); await c.run(14000); } else { await shelf(c, 'right'); if (what !== 'cover') await c.press('a'); await c.run(2500); }
      assert.equal(seen.pop(), what); assert.equal(seen.length, 0, 'told once'); if (own) await c.run(600); assert.equal(c.os.state.game, ''); at(c, 'clock');
      bad = false; if (own) await c.press('select'); await c.run(300); await c.press('start'); await c.run(300); at(c, 'shelf'); await c.press('a'); await c.run(1200); at(c, 'play'); assert.ok(c.os.arcade.game.steps.length > 5);
    }
  } finally { console.error = error; }
});

test('the shelf is opened: four knocks, one after the other, the label after its cartridge has landed; not when one comes back from a game; keys count at once', async () => {
  const c = stand(), knocks = () => c.sound.log.filter((x) => x[1] === 'count').length; c.os.enter(); await c.run(300); c.os.press('start', true); await c.run(1); await c.run(120); assert.equal(knocks(), 0); assert.equal(c.toys.small.covers ?? 0, 0); await c.run(500); assert.equal(knocks(), 4); assert.ok(c.toys.small.covers > 0); c.os.press('start', false);
  await c.press('a'); await c.run(900); await c.press('b'); await c.run(500); at(c, 'shelf'); assert.equal(knocks(), 4); assert.ok(c.os.arcade.v.fall.every((f) => f === 0));
  await c.press('b'); await c.run(300); await c.press('start', 20); await c.press('right', 20); await c.press('a', 20); await c.run(300); at(c, 'play'); assert.equal(c.os.arcade.id, 'run');
  const d = stand({ still: true }); await shelf(d); assert.ok(d.os.arcade.v.fall.every((f) => f === 0)); assert.equal(d.sound.log.filter((x) => x[1] === 'count').length, 0);
});

test('a section with a game that is left shows the whole pause card on the poster', async () => {
  const c = stand(); await shelf(c); await c.press('a'); await c.run(1500); at(c, 'play'); assert.equal(c.os.arcade.mode, 'run'); const n = c.painted; c.os.leave(); assert.equal(c.painted, n + 1); assert.equal(c.os.arcade.mode, 'pause'); assert.ok(c.os.now - c.os.arcade.since >= 160);
  await c.run(4000); c.os.enter(); assert.equal(c.painted, n + 2); assert.equal(c.shows, 'play'); await c.press('a'); await c.run(1200); assert.equal(c.os.arcade.mode, 'run');
});

test('the signs follow the hand that was used last; the keys of the page say nothing about it', async () => {
  const c = stand({ coarse: true }); await c.run(1); c.os.enter(); await c.run(300); assert.equal(c.os.by, 'touch'); await c.press('start', 60, 'page'); await c.run(700); at(c, 'shelf'); assert.equal(c.os.arcade.down('touch'), true);
  c.os.point('down', 60, 70, true); c.os.point('up', 60, 70, true); await c.run(1500); at(c, 'play'); await c.press('start', 40, 'bar'); await c.run(300); assert.equal(c.os.arcade.mode, 'pause'); assert.equal(c.os.arcade.down('touch'), true);
  await c.press('a', 40, 'card'); assert.equal(c.os.by, 'keys'); c.os.point('move', 100, 60, false); assert.equal(c.os.by, 'mouse'); await c.press('left', 40, 'keyboard'); assert.equal(c.os.by, 'keys');
  const d = stand(); assert.equal(d.os.by, 'keys'); d.os.enter(); await d.run(300); d.os.point('down', 160, 80, true); d.os.point('up', 160, 80, true); await d.run(100); at(d, 'menu'); assert.equal(d.os.by, 'touch');
});

test('"Play" on the page while the card is at another section: play is sent at once, and when the first screen comes the shelf is there', async () => {
  const c = stand(); c.os.enter(); await c.run(300); c.os.leave(); await c.run(2000); await c.press('start', 80, 'page'); assert.equal(plays(c), 'shelf'); assert.equal(c.os.state.game, 'shelf'); await c.run(900); c.os.enter(); assert.equal(c.os.page, 'shelf'); await c.run(600); at(c, 'shelf'); assert.equal(plays(c), 'shelf'); await c.press('a'); await c.run(900); at(c, 'play'); c.os.escape(); assert.equal(plays(c), 'shelf small -');
  const d = stand(); d.os.enter(); await d.run(300); d.os.leave(); await d.press('start', 80, 'page'); await d.run(5100); assert.equal(plays(d), 'shelf -'); d.os.enter(); await d.run(300); at(d, 'clock');                       // the page did not come
  const e = stand(); e.os.enter(); await e.run(300); e.os.leave(); await e.press('start', 80, 'page'); assert.equal(e.os.escape(), true); assert.equal(plays(e), 'shelf -'); assert.equal(e.os.escape(), false); e.os.enter(); await e.run(300); at(e, 'clock');
  const f = stand(); f.os.enter(); await f.run(300); await f.press('b', 900); f.os.leave(); await f.press('start', 80, 'page'); f.os.enter(); await f.run(400); at(f, 'shelf'); f.os.leave(); await f.press('start', 80, 'card'); await f.press('b', 80, 'page'); assert.equal(f.os.state.game, ''); assert.equal(f.os.calls, false);
  const h = stand(); await into(h); const left = h.os.arcade.game; h.os.leave(); await h.run(3000); await h.press('start', 80, 'page'); h.os.enter(); await h.run(300); at(h, 'play'); assert.equal(h.os.arcade.game, left); assert.equal(mode(h), 'pause'); assert.equal(h.last('play').id, 'run'); await h.press('a'); await h.run(800); assert.equal(mode(h), 'run');       // it waits
  const i = stand(); i.os.enter(); await i.run(300); i.os.press('a', true, 'page'); await i.run(1500); i.os.leave(); await i.press('start', 80, 'page'); assert.equal(i.os.state.game, ''); assert.equal(i.os.page, 'talk'); i.os.press('a', false, 'page');         // who talks is not interrupted
  const g = stand(); g.os.enter(); await g.run(300); g.os.power(false); await g.run(400); g.os.leave(); await g.press('start', 80, 'page'); g.os.enter(); await g.run(2400); at(g, 'shelf'); assert.equal(g.os.on, true);
});

test('"Play" on the page while the card looks at its shelf by itself: the shelf stays, for the visitor; START on the card puts the cartridge in', async () => {
  const own = async () => { const c = stand(); c.os.enter(); while (!(c.os.own && c.os.page === 'shelf')) await c.run(50); return c; };
  const c = await own(); await c.press('start', 80, 'page'); await c.run(1500); at(c, 'shelf'); assert.equal(c.os.state.game, 'shelf'); assert.equal(c.os.own, false); await c.press('a'); await c.run(900); at(c, 'play');
  const e = await own(); while (!e.os.arcade?.pushAt && e.os.page === 'shelf') await e.run(10); at(e, 'shelf'); await e.press('start', 80, 'page'); await e.run(1500); at(e, 'shelf'); assert.equal(e.os.state.game, 'shelf');               // the cartridge was on its way
  const d = await own(); await d.press('start', 80, 'card'); await d.run(900); at(d, 'play'); assert.equal(d.os.own, false);
});

test('a game that was left and found again waits 45 seconds, like every pause; then the card is a clock and the game is in its cartridge', async () => {
  for (const still of [false, true]) {
    const c = stand({ still }); await into(c); const g = c.os.arcade.game; c.os.leave(); await c.run(5000); c.os.enter(); await c.run(44000); at(c, 'play'); assert.equal(mode(c), 'pause'); assert.equal(c.os.own, false); await c.run(1500); at(c, 'clock'); assert.equal(c.os.own, false);
    await c.press('start'); await c.run(700); at(c, 'shelf'); assert.equal(c.os.arcade.at, 1); await c.press('a'); await c.run(300); at(c, 'play'); assert.equal(c.os.arcade.game, g); assert.equal(mode(c), 'count');
  }
});

test('the code of the games did not arrive: a minute later the card tries it once more by itself', async () => {
  const c = stand({ lost: 1 }); c.os.enter(); await c.run(300); await c.press('start'); await c.run(500); at(c, 'clock'); await c.press('a'); await c.run(300); at(c, 'menu'); await c.run(45000); at(c, 'menu'); assert.equal(c.os.own, false); await c.run(25000); assert.equal(c.os.own, true);
});

test('a demonstration lasts 45 seconds at most, also of a game in which no key is held', async () => {
  for (const holds of [true, false]) {
    const c = stand(); if (!holds) for (const t of Object.values(c.toys)) t.Game.prototype.auto = () => ({ step: () => ({ left: false, right: false, up: false, down: false, a: false, b: false, point: null }) });
    c.os.enter(); while (c.os.page !== 'play') await c.run(50); const from = c.t; c.os.arcade.game.ends = 1e9; const script = c.os.script; await c.run(44000); at(c, 'play'); assert.equal(c.os.script, script, 'it is not begun anew'); await c.run(2000); at(c, 'clock'); assert.ok(c.t - from < 46600); assert.equal(c.os.own, true);
  }
});

test('what the page reads while somebody plays (scene/play.js): the kind of pointer of the game at hand, and nothing on the shelf', async () => {
  const c = stand(); await shelf(c); assert.equal(c.os.arcade.G?.meta.pointer, undefined); await c.press('a'); await c.run(900); at(c, 'play'); assert.equal(c.os.arcade.G.meta.pointer, 'move'); await c.press('b'); await c.run(300); assert.equal(c.os.arcade.G?.meta.pointer, undefined);
});

test('a shelf with fewer games: no gap, each keeps its light, its shell and its spoken name; the card plays each of them, never the same twice in a row', async () => {
  for (const only of [['small', 'palace'], ['small', 'quiet', 'palace'], ['small', 'run', 'palace'], ['small', 'run'], ['small', 'run', 'quiet', 'palace']]) {
    const c = stand({ only }); c.os.strings = { os: { games: ['Un', 'Deux', 'Trois', 'Quatre'] } }; await shelf(c); const a = c.os.arcade, q = a.shelf.places, n = only.length; assert.deepEqual(a.ids, only);
    // side by side, and as much room at the left as the smiley and the sign leave at the right
    for (let i = 1; i < n; i++) assert.equal(q[i].x - q[i - 1].x - q[i - 1].w, 3); assert.equal(q[0].x, 8 + 5 * (4 - n)); const face = 146 - 8 * (4 - n), gap = face - 9 - q[n - 1].x - q[n - 1].w; assert.ok(gap >= 3 && gap <= 9, `${n}: ${gap} px between the last one and the smiley`);
    for (let i = 1; i < n; i++) { await c.press('right'); await c.run(600); } assert.equal(a.at, n - 1); assert.equal(a.v.day, only.at(-1) === 'palace' ? 1 : only.at(-1) === 'quiet' ? 0.86 : 0.42); await c.press('right'); await c.run(300); assert.equal(a.at, n - 1);
    await c.press('a'); await c.run(900); at(c, 'play'); assert.equal(a.id, only.at(-1)); assert.equal(a.aloud(n - 1), ['Un', 'Deux', 'Trois', 'Quatre'][['small', 'run', 'quiet', 'palace'].indexOf(only.at(-1))]); c.os.escape();
    const d = stand({ only }), seen = []; d.os.enter(); for (let i = 0; i < 260 * n; i++) { await d.run(500); const id = d.os.page === 'play' && d.os.arcade.mode === 'title' ? d.os.arcade.game : null; if (id && seen.at(-1)?.game !== id) seen.push({ game: id, id: d.os.arcade.id }); }
    const ids = seen.map((x) => x.id); assert.equal(ids[0], only[1]); assert.equal(new Set(ids.slice(0, n)).size, n, ids.join(' ')); for (let i = 1; i < ids.length; i++) assert.notEqual(ids[i], ids[i - 1]);
  }
});
