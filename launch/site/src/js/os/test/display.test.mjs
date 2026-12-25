// The model of the card on the page (scene/display.js): who has the display, a scene from its beginning to its end, and the request with its
// answer. In real time, about fifteen seconds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stand } from './stand.mjs';

globalThis.requestAnimationFrame ??= (f) => setTimeout(() => f(performance.now()), 16);
globalThis.cancelAnimationFrame ??= clearTimeout;
document.createElement = ((make) => (tag) => (tag === 'canvas' ? make(tag) : { textContent: '' }))(document.createElement);
const { CardModel, GESTURE } = await import('../../scene/display.js');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

function model() {
  const c = stand(), out = { textContent: '', replaceChildren(...n) { this.textContent = n.map((x) => (typeof x === 'string' ? x : x.textContent)).join(''); } }, log = [], said = [], heard = [];
  const data = { live: { request: '{agent} asks. {choice}', choice: '{choice}', kindred: '{code}', displayTalk: 'Talking', later: 'Later' }, page: { title: 'T', meta: 'Mar 12 \u00b7 1:48', lines: ['one', 'two'], todo: 'x' }, asks: { agent: 'Agent', left: '4:52', risk: 'r', summary: 'Delete?', options: ['Deny', 'Allow'], sent: 'Answer sent', resultDeny: 'Denied. It stops.', resultAllow: 'Allowed. It goes ahead.', resultLater: 'It asks again.' }, kindred: { title: 'Kindred', code: '7316', askSam: 'a', askLea: 'b', keys: 'k' } };
  const m = new CardModel(c.os.d, { data, still: false, emit: (type, d) => log.push({ type, ...d }), say: (t) => said.push(t), sound: { click() {}, mark() {}, play: (n) => heard.push(n) }, createScreen: async () => stand().os.d, $: () => out, os: c.os });
  c.os.d.screen.approval = c.os.d.screen.approval.bind(c.os.d.screen);
  // as run.js does it when another area has come to rest
  const go = (pose) => { if (m.pose === 'hero') c.os.leave(); else if (m.pose) m.settle(); if (pose === 'hero') { m.give(); c.os.enter(); } else m.begin(pose); };
  return { c, m, out, log, said, heard, go };
}

test('the first screen belongs to the software, every other area to its scene', async () => {
  const { c, m, log, go } = model();
  go('hero'); assert.ok(c.os.here); m.press('start', true, 'card'); await c.run(50); m.press('start', false, 'card'); await c.run(300); assert.equal(c.os.state.page, 'shelf');
  go('gesture'); assert.ok(!c.os.here); assert.equal(c.os.state.page, 'clock'); m.play('gesture'); await wait(80); assert.ok(m.a); assert.ok(log.some((e) => e.type === 'key' && e.key === 'a' && e.source === 'self' && e.down));
  m.press('start', true, 'card'); m.press('start', false, 'card'); await c.run(300); assert.equal(c.os.state.page, 'clock'); assert.equal(m.pose, 'gesture');
  go('asks'); assert.ok(!m.a, 'the key of the scene has come up'); go('hero'); await c.run(300); assert.ok(c.os.here); assert.equal(c.os.state.page, 'clock');
});

test('a scene plays from its beginning to its end, stands while the page moves, and is not played twice by itself', { timeout: 30000 }, async () => {
  const { m, log, heard, go } = model(), steps = () => log.filter((e) => e.type === 'step').map((e) => e.step + (e.on ? '' : '.')).join(' ');
  go('gesture'); m.play('gesture', { from: GESTURE.letgo - 300 }); await wait(150); m.hold(true); const t = m.t; await wait(400); assert.equal(m.t, t, 'the clock stands'); assert.equal(m.settle(), false); assert.equal(m.t, -1, 'hardly seen: it begins again');
  m.hold(false); m.play('gesture', { from: GESTURE.letgo - 100 }); await wait(3200); assert.equal(m.t, Infinity); assert.ok(steps().endsWith('letgo page.')); assert.deepEqual(heard.slice(-1), ['talk-end']); assert.ok(!m.a); assert.equal(m.settle(), true); m.stop(); m.pane.stop();
});

test('the request: an answer, its line, and both gone when the request returns', { timeout: 20000 }, async () => {
  const { m, out, said, go } = model();
  go('asks'); m.end('asks'); assert.equal(m.ask.focus, 0); assert.equal(m.lights, 'request');
  m.press('right', true, 'asks'); assert.equal(m.ask.focus, 1); m.press('a', true, 'card'); assert.equal(out.textContent, 'Allowed. It goes ahead.'); assert.equal(m.lights, 'off');
  m.press('left', true, 'card'); assert.equal(m.ask.focus, 1, 'answered is answered');
  await wait(6300); assert.equal(out.textContent, ''); assert.deepEqual([m.ask.focus, m.ask.sent, m.lights], [0, false, 'request']); assert.match(said.at(-1), /Agent asks\. Deny/);
  // gone on and come back: the request is fresh
  m.press('a', true, 'card'); assert.equal(out.textContent, 'Denied. It stops.'); go('kindred'); go('asks'); assert.equal(out.textContent, ''); assert.equal(m.ask.sent, false);
  m.press('b', true, 'card'); assert.equal(m.lights, 'off'); assert.equal(out.textContent, 'It asks again.'); await wait(2700); assert.equal(m.lights, 'request'); go('hero'); m.stop(); m.pane.stop();
});
