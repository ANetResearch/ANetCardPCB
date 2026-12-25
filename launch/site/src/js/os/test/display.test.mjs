// The card model of the page (scene/display.js): who has the display, and the request with its answer. In real time, about nine seconds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stand } from './stand.mjs';

globalThis.requestAnimationFrame ??= (f) => setTimeout(() => f(performance.now()), 16);
globalThis.cancelAnimationFrame ??= clearTimeout;
document.createElement = ((make) => (tag) => (tag === 'canvas' ? make(tag) : { textContent: '' }))(document.createElement);
const { CardModel } = await import('../../scene/display.js');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

function model() {
  const c = stand(), out = { textContent: '', replaceChildren(...n) { this.textContent = n.map((x) => (typeof x === 'string' ? x : x.textContent)).join(''); } }, log = [], said = [];
  const data = { live: { request: '{agent} asks. {choice}', choice: '{choice}', kindred: '{code}' }, page: { title: 'T', meta: 'M', lines: ['one', 'two'], todo: 'x' }, asks: { agent: 'Agent', left: '4:52', risk: 'r', summary: 'Delete?', options: ['Deny', 'Allow'], sent: 'Answer sent', resultDeny: 'Denied. It stops.', resultAllow: 'Allowed. It goes ahead.' }, kindred: { title: 'Kindred', code: '7316', askSam: 'a', askLea: 'b', keys: 'k' } };
  const m = new CardModel(c.os.d, { data, still: false, emit: (type, d) => log.push({ type, ...d }), say: (t) => said.push(t), sound: { click() {}, mark() {} }, createScreen: async () => stand().os.d, $: () => out, os: c.os });
  c.os.d.screen.approval = c.os.d.screen.approval.bind(c.os.d.screen);
  return { c, m, out, log, said };
}

test('the first screen belongs to the software, every other section to the model', async () => {
  const { c, m, log } = model();
  m.show('hero', null); assert.ok(c.os.here); m.press('start', true, 'card'); await c.run(50); m.press('start', false, 'card'); await c.run(300); assert.equal(c.os.state.page, 'menu');
  m.show('gesture', 'hold'); assert.ok(!c.os.here); assert.ok(m.gestureA); assert.ok(log.some((e) => e.type === 'key' && e.source === 'gesture' && e.down));
  m.press('start', true, 'card'); m.press('start', false, 'card'); await c.run(300); assert.equal(c.os.state.page, 'clock');
  m.show('asks', null); assert.ok(!m.gestureA); m.show('hero', null); await c.run(300); assert.ok(c.os.here); assert.equal(c.os.state.page, 'clock'); m.pane.stop(); m.stopAnim();
});

test('the request: an answer, its line, and both gone when the request returns', { timeout: 20000 }, async () => {
  const { m, out, said } = model();
  m.show('asks', null); assert.equal(m.ask.focus, 0); assert.equal(m.lights, 'request');
  m.press('right', true, 'asks'); assert.equal(m.ask.focus, 1); m.press('a', true, 'card'); assert.equal(out.textContent, 'Allowed. It goes ahead.'); assert.equal(m.lights, 'off');
  m.press('left', true, 'card'); assert.equal(m.ask.focus, 1, 'answered is answered');
  await wait(6300); assert.equal(out.textContent, ''); assert.deepEqual([m.ask.focus, m.ask.sent, m.lights], [0, false, 'request']); assert.match(said.at(-1), /Agent asks\. Deny/);
  // gone on and come back: the request is fresh
  m.press('a', true, 'card'); assert.equal(out.textContent, 'Denied. It stops.'); m.show('kindred', null); m.show('asks', null); assert.equal(out.textContent, ''); assert.equal(m.ask.sent, false);
  m.press('b', true, 'card'); assert.equal(m.lights, 'off'); await wait(2600); assert.equal(m.lights, 'request'); m.show('privacy', null); m.pane.stop(); m.stopAnim();
});
