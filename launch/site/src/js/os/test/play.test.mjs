// The games themselves, those that are on the shelf (../games/index.js): node --test src/js/os/test/play.test.mjs. First each of them alone, held against what the shelf asks of a game
// (README, "Games"), then all of them through the software of the card, as a visitor plays them and as the card plays them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { stand } from './stand.mjs';
import { GAMES } from '../games/index.js';

const STEP = 1 / 60, KEYS = ['left', 'right', 'up', 'down', 'a'], none = () => ({ left: false, right: false, up: false, down: false, a: false, b: false, point: null });
const code = Object.fromEntries(await Promise.all(GAMES.map(async (g) => [g.id, await g.load()])));
const all = (what, fn, o = {}) => { for (const { id } of GAMES) test(`${id}: ${what}`, o, () => fn(code[id], id)); };
// a round of so many seconds at most; hand(i): the input of step i
function round(G, seed, hand, most = 45, best = 0) {
  const g = new G.Game({ seed, best }), events = [], out = none(); let n = 0;
  const who = hand ?? ((w) => () => w.step())(g.auto()), ask = () => who(n++, g) ?? out, on = (e) => events.push(`${n} ${e.type} ${e.name ?? ''} ${e.n ?? ''}`);
  while (!g.over && n < most * 60) g.run(STEP + 1e-7, ask, on);
  return { g, n, events, score: g.score, on, ask };
}

all('what it says about itself', (G, id) => {
  const m = G.meta; assert.equal(m.id, id); assert.ok(['tap', 'move', 'walk'].includes(m.pointer)); assert.ok(m.say.begin && m.say.over);
  for (const [k, s] of Object.entries(m.say)) { assert.ok(s.length < 220, `${k}: ${s.length}`); assert.doesNotMatch(s, /!|console|handheld|\p{Extended_Pictographic}/iu); assert.match(s, /\.$/); }
});

test('no chance, no clock, no page: the seed and the steps are all a game knows', () => {
  for (const { id } of GAMES) {
    const dir = new URL(id === 'small' ? '../game/' : `../games/${id}/`, import.meta.url);
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
      const s = readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*$/gm, '');
      assert.doesNotMatch(s, /Math\.random|Date\b|performance\.|setTimeout|setInterval|requestAnimationFrame|localStorage|sessionStorage|fetch\(|addEventListener|window\.|navigator\./, `${id}/${f}`);
      if (id !== 'small') { assert.doesNotMatch(s, /document\./, `${id}/${f}`); assert.doesNotMatch(s, /from '\.\.\/\.\.\/game\/index\.js'|from '\.\.\/(index|arcade|shelf|cards|pad)\.js'/, `${id}/${f}`); }
    }
  }
});

all('the same seed is the same round, another seed another one', (G) => {
  const a = round(G, 77, null, 25), b = round(G, 77, null, 25), c = round(G, 78, null, 25); assert.ok(a.events.length > 5); assert.deepEqual(a.events, b.events); assert.equal(a.score, b.score); assert.notDeepEqual(a.events, c.events);
});

all('one step for each picture, at most 0.16 s are caught up, and it asks for the hands before each step', (G) => {
  const g = new G.Game({ seed: 5 }), i = none(); let n = 0; const ask = () => { n++; return i; }, on = () => {};
  for (let k = 0; k < 30; k++) { const was = n; g.run(STEP + 1e-7, ask, on); assert.equal(n, was + 1); }
  n = 0; g.run(3, ask, on); assert.ok(n >= 8 && n <= 10, String(n)); n = 0; g.run(0.004, ask, on); assert.ok(n <= 1);
});

all('the player of the game: keys or a place, soon something to see, no more than a hand can do', (G) => {
  for (let seed = 1; seed < 6; seed++) {
    let was = none(), presses = 0, first = 0; const g = new G.Game({ seed }), who = g.auto(), steps = [];
    for (let k = 0; k < 30 * 60 && !g.over; k++) g.run(STEP + 1e-7, () => { const w = who.step(); for (const q of KEYS) { assert.equal(typeof !!w[q], 'boolean'); if (w[q] && !was[q]) { presses++; first ||= k + 1; } was[q] = !!w[q]; } if (w.point) { assert.ok(Number.isFinite(w.point.x + w.point.y)); first ||= k + 1; } steps.push(k); return w; }, () => {});
    assert.ok(first && first < 9 * 60, `seed ${seed}: first press at step ${first}`); assert.ok(presses / (steps.length / 60) < 6, `seed ${seed}: ${presses} presses in ${steps.length} steps`);
  }
});

all('the lamps are six numbers from 0 to 1, the sounds have names, the score only grows', (G) => {
  let was = 0; const g = new G.Game({ seed: 11 }), who = g.auto(), names = new Set();
  for (let k = 0; k < 45 * 60 && !g.over; k++) {
    g.run(STEP + 1e-7, () => who.step(), (e) => { assert.ok(['sound', 'say', 'light', 'over'].includes(e.type), e.type); if (e.type === 'sound') { names.add(e.name); assert.match(e.name, /^[a-z-]+$/); assert.ok(e.n === undefined || Number.isFinite(e.n)); } if (e.type === 'say') assert.ok(G.meta.say[e.name], e.name); });
    assert.equal(g.lamps.length, 6); for (let i = 0; i < 6; i++) assert.ok(g.lamps[i] >= -1e-6 && g.lamps[i] <= 1.35, `lamp ${i}: ${g.lamps[i]}`);
    assert.ok(Number.isInteger(g.score) && g.score >= was, `${was} ${g.score}`); was = g.score;
  }
  assert.ok(names.size > 2);
});

all('the end: told once, the score stays, the last scene goes on and is drawn', (G, id) => {
  if (id === 'small') return;                                     // a day ends at home: walk.test.mjs
  const cv = document.createElement('canvas'), pen = cv.getContext('2d'), r = round(G, 21, () => null, 240), n = r.score;
  assert.ok(r.g.over, 'nobody can stand still for ever'); assert.equal(r.events.filter((e) => /^\d+ over/.test(e)).length, 1);
  for (let k = 0; k < 900; k++) { r.g.run(STEP + 1e-7, r.ask, r.on); if (k % 30 === 0) r.g.draw(pen, 320, 172); }
  assert.equal(r.score, n); assert.equal(r.g.score, n); assert.equal(r.events.filter((e) => /^\d+ over/.test(e)).length, 1); assert.ok(r.events.filter((e) => / sound (over|best) /.test(e)).length <= 1);
});

all('wild hands: every key at any time, pointers far beyond the display', (G) => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let seed = 1; seed < 5; seed++) {
    const i = none(), p = { x: 0, y: 0, down: false, touch: seed % 2 === 0 }, cv = document.createElement('canvas'), pen = cv.getContext('2d');
    const q = round(G, seed, (k, g) => { if (k % 5 === 0) { for (const key of KEYS) i[key] = r() < 0.4; p.x = r() * 1200 - 400; p.y = r() * 900 - 300; p.down = r() < 0.5; i.point = r() < 0.6 ? p : null; } if (k % 40 === 0) g.draw(pen, 320, 172); return i; }, 60, 500);
    assert.ok(Number.isInteger(q.score));
  }
});

all('its label: 72 x 48, for as long as somebody looks at it', (G) => {
  const cv = document.createElement('canvas'); cv.width = 72; cv.height = 48; const g = cv.getContext('2d'); for (let t = 0; t < 40; t += 0.1) G.cover(g, t); G.cover(g, 1);
});

// ---- through the software ------------------------------------------------------------------------------------------------------------
const steady = (c, id) => { assert.equal(c.os.state.page, 'play'); assert.equal(c.os.arcade.id, id); };
async function begin(c, n) { c.os.enter(); await c.run(300); await c.press('start'); await c.run(300); for (let i = 0; i < n; i++) { await c.press('right'); await c.run(260); } await c.press('a'); await c.run(900); steady(c, GAMES[n].id); }

test('a visitor plays each of them with the keys of the card, to the end or for a minute, once more, and leaves', { timeout: 240000 }, async () => {
  for (let n = 0; n < GAMES.length; n++) {
    const c = stand({ games: 'real', each: 1000 / 30 }); await begin(c, n); const id = GAMES[n].id, hands = {};
    // a player of the game itself at the keys of the card; what it points at becomes a pointer
    const play = async (ms) => { const g = c.os.arcade.game, who = g.auto(), end = c.t + ms; let p = false; while (c.t < end && !g.over && c.os.arcade.mode === 'run') { const w = who.step(); for (const k of KEYS) if (!!w[k] !== !!hands[k]) { hands[k] = !!w[k]; c.os.press(k, hands[k]); } if (w.point) { if (w.point.down !== p) c.os.point((p = !!w.point.down) ? 'down' : 'up', w.point.x, w.point.y, false); else c.os.point('move', w.point.x, w.point.y, false); } await c.run(1000 / 60); } for (const k of KEYS) if (hands[k]) { hands[k] = false; c.os.press(k, false); } if (p) c.os.point('up', 0, 0, false); c.os.point('out'); };
    await play(20000); steady(c, id);
    if (c.os.arcade.mode === 'run') { await c.press('start'); assert.equal(c.os.arcade.mode, 'pause'); await c.run(500); await c.press('a'); await c.run(800); assert.equal(c.os.arcade.mode, 'run'); await play(20000); }
    for (let i = 0; i < 400 && c.os.arcade.mode !== 'over' && id !== 'small'; i++) { await c.run(500); c.os.stir(); }
    if (c.os.arcade.mode === 'over') { const best = c.os.arcade.best[id], g = c.os.arcade.game; assert.equal(best, g.score); await c.run(2500); assert.match(c.text(), /Again|Tomorrow/, id); await c.press('a'); await c.run(300); assert.notEqual(c.os.arcade.game, g); assert.equal(c.os.arcade.mode, 'run'); }
    await c.press('b'); await c.run(400); assert.equal(c.os.state.page, 'shelf'); assert.ok(c.os.arcade.kept); assert.ok(c.os.escape()); await c.run(300); assert.equal(c.os.state.page, 'clock');
  }
});

test('one finger is enough for each of them: from the shelf into the game, in the game, and back', { timeout: 240000 }, async () => {
  for (let n = 0; n < GAMES.length; n++) {
    const c = stand({ games: 'real', each: 1000 / 30 }); c.os.enter(); await c.run(300); await c.press('start', 80, 'page'); await c.run(500); const q = () => c.os.arcade.shelf.places[n];
    if (n) { await c.point(q().x * 2 + q().w, 80, 80, true); await c.run(500); assert.equal(c.os.arcade.at, n); } await c.point(q().x * 2 + q().w, 80, 80, true); await c.run(1200); steady(c, GAMES[n].id);
    let s = 3 + n; const r = () => (s = (s * 48271) % 2147483647) / 2147483647, id = GAMES[n].id, from = c.t;
    while (c.t - from < 30000 && c.os.arcade.mode === 'run') {
      if (id === 'small') { c.os.point('down', 260, 90, true); await c.run(500 + r() * 900); c.os.point('up', 260, 90, true); await c.run(60 + r() * 120); }
      else if (id === 'run') { await c.point(100 + r() * 100, 90, 60 + r() * 160, true); await c.run(200 + r() * 700); }
      else if (id === 'quiet') { let x = 160, y = 200; c.os.point('down', x, y, true); for (let k = 0; k < 20; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 30; c.os.point('move', x, y, true); await c.run(80); } c.os.point('up', x, y, true); await c.run(60); }
      else { await c.point(20 + r() * 280, 50 + r() * 110, 70, true); await c.run(300 + r() * 500); }
    }
    assert.ok(c.os.arcade.game.score > 0 || id === 'palace', `${id}: ${c.os.arcade.game.score}`); steady(c, id);
    if (c.os.arcade.mode === 'over') { await c.run(2500); await c.point(60, 164, 80, true); } else { await c.press('start', 80, 'bar'); assert.equal(c.os.arcade.mode, 'pause'); await c.run(300); await c.point(60, 164, 80, true); }
    await c.run(500); assert.equal(c.os.state.page, 'shelf'); assert.ok(c.os.escape());
  }
});

test('nobody there: the card plays all of them, whispers, says nothing; a press takes each of them over in the same moment', { timeout: 240000 }, async () => {
  const c = stand({ games: 'real', each: 1000 / 15 }), seen = {}; c.os.enter(); let was = null;
  for (let i = 0; i < 2600 && Object.keys(seen).length < GAMES.length; i++) { await c.run(200); if (i % 100 === 0) c.os.moved(); const a = c.os.arcade; if (a?.game && a.game !== was) { was = a.game; seen[a.id] = (seen[a.id] ?? 0) + 1; } }
  assert.deepEqual(Object.keys(seen).sort(), GAMES.map((g) => g.id).sort()); assert.equal(c.said.length, 0); assert.ok(c.sound.log.every((x) => x[1] === 'mark' || x[2] <= 0.4)); assert.ok(!c.events.some((e) => e.type === 'play'));
  for (const { id } of GAMES) {
    const d = stand({ games: 'real', each: 1000 / 30 }); d.os.enter(); await d.run(300); let k = 0; while (!(d.os.own && d.os.arcade?.id === id && d.os.arcade.mode === 'run') && k++ < 3000) { await d.run(200); if (k % 80 === 0) d.os.moved(); }
    const g = d.os.arcade.game; assert.equal(d.os.arcade.id, id); d.os.press('a', true); assert.ok(!d.os.own); await d.run(20); assert.equal(d.os.arcade.game, g); assert.equal(d.os.state.game, id); assert.equal(d.last('play').on, true); await d.run(100); d.os.press('a', false); await d.run(400); assert.match(d.text(), /Your turn/); assert.ok(d.os.escape());
  }
});
