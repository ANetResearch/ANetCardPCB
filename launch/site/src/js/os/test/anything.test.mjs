// Everything at any time: keys, pointer, wheel, switch, sections, tabs, a page that moves, slow and fast screens, ears that hear or not. After each
// step the software of the card must be in a state that makes sense, and when nobody touches it any more, it must come back to its clock.
// node --test src/js/os/test/anything.test.mjs; more of it: ROUNDS=2000 node --test …
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stand } from './stand.mjs';

const PAGES = ['boot', 'clock', 'menu', 'diary', 'entry', 'friends', 'color', 'shelf', 'play', 'talk', 'asking', 'writing', 'ready', 'nothing', 'thanks', 'off', 'sleep'], KEYS = ['a', 'b', 'start', 'select', 'left', 'right', 'up', 'down'];
const ROUNDS = +(process.env.ROUNDS ?? 24), FROM = +(process.env.FROM ?? 1);

async function round(seed) {
  let s = seed; const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, one = (a) => a[Math.floor(r() * a.length)];
  const c = stand({ still: r() < 0.15, hear: one(['talks', 'none', 'denied', 'broken', 'lost']), lost: r() < 0.1 ? 1 : 0, each: one([1000 / 60, 1000 / 120, 1000 / 30, 1000 / 12, () => 8 + r() * 70]) }), { os } = c, log = [], held = {};
  for (const t of Object.values(c.toys)) if (r() < 0.1) t.lost = 1;
  let here = true, hidden = false, holds = false;
  const press = (k, down, from) => { log.push(`${down ? 'down' : 'up'} ${k} ${from}`); held[k] = down ? from : null; os.press(k, down, from); };
  const acts = [
    [42, async () => { const k = one(r() < 0.5 ? ['a', 'start', 'right'] : KEYS); if (held[k]) press(k, false, held[k]); else { press(k, true, one(['card', 'card', 'keyboard', 'page'])); if (r() < 0.75) { await c.run(one([10, 40, 90, 200, 500, 1200])); press(k, false, held[k]); } } }],
    [20, () => { const k = one(['move', 'down', 'up', 'out']), x = Math.round(r() * 460 - 70), y = Math.round(r() * 260 - 40), t = r() < 0.4; log.push(`${k} ${x} ${y}`); os.glass(t); os.point(k, x, y, t); }],
    [6, () => { log.push('wheel'); os.roll(one([-1, 1]), one(['card', 'keyboard'])); }], [2, () => { log.push('switch'); os.power(!os.on); }], [5, () => { log.push(here ? 'leave' : 'enter'); if (here) os.leave(); else os.enter(); here = !here; }],
    [4, () => { holds = !holds; log.push(`hold ${holds}`); os.hold(holds); }], [4, () => { c.hidden = hidden = !hidden; log.push(`hidden ${hidden}`); os.seen(); }], [3, () => { log.push('escape'); os.escape(); }], [2, () => os.touched(r(), r())], [2, () => { const n = one([0, 20, 60]); log.push(`limit ${n}`); os.limit(n); }],
    [1, () => { log.push('language'); os.strings = { live: {}, os: {}, hero: { demo: [{ title: 'Z', line: 'Neige.' }] } }; }], [1, () => { log.push('thanks'); os.thanks(); }],
  ], all = acts.reduce((n, a) => n + a[0], 0);
  const check = () => {
    const st = os.state, last = c.last('play'); assert.ok(PAGES.includes(st.page)); assert.equal(!!st.game, !!last?.on, 'event play'); if (st.game) { assert.equal(last.id, st.game); assert.ok(here !== !!os.calls && !st.own); }
    if (!st.own) assert.ok(!Object.values(os.keys).some((k) => k?.source === 'self'), 'the thumb of the card has let go'); if (st.page === 'play') assert.ok(os.arcade.game && os.arcade.mode); assert.ok(!os.inBeat); for (const x of os.lamps) assert.ok(x >= 0 && x <= 1);
  };
  try {
    os.enter(); await c.run(300);
    for (let i = 0; i < 50; i++) { let n = r() * all; await acts.find((a) => (n -= a[0]) < 0)[1](); const ms = one([0, 5, 16, 50, 120, 300, 700, 1500, 4000, 9000, 30000]); log.push(`${ms} ms`); await c.run(ms); check(); }
    if (holds) os.hold(false); if (hidden) { c.hidden = false; os.seen(); } for (const k in held) if (held[k]) press(k, false, held[k]); os.point('up'); if (!here) { os.enter(); here = true; } await c.run(300); if (!os.on) os.power(true); await c.run(3000); check();
    os.moved(); await c.run(os.slow || os.still ? 190000 : 100000); check(); assert.equal(os.state.game, ''); assert.ok(os.state.own || ['clock', 'entry', 'sleep'].includes(os.state.page), os.state.page);
    const down = {}; for (const e of c.events) if (e.type === 'key') { if (e.key !== 'a') assert.notEqual(e.down, !!down[e.key], `${e.key} twice`); down[e.key] = e.down; } if (!os.own) assert.ok(!Object.values(down).some(Boolean), 'no key of the card stays down');
    os.limit(60); await c.press('select'); await c.run(300); for (let i = 0; i < 2 && os.state.page !== 'shelf'; i++) { await c.press('start', 80, 'page'); await c.run(3000); } assert.equal(os.state.page, 'shelf');            // twice: the line may fail the first time
  } catch (e) { e.message = `seed ${seed}: ${e.message}\n  ${log.slice(-30).join(', ')}`; throw e; }
}

test(`${ROUNDS} visitors who do everything at any time`, { timeout: 0 }, async () => { for (let i = 0; i < ROUNDS; i++) await round(FROM + i); });
