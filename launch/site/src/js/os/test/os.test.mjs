// The rules of the software: node --test src/js/os/test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stand } from './stand.mjs';

const at = (c, page) => assert.equal(c.os.state.page, page);
async function menu(c, ...keys) { c.os.enter(); await c.run(300); await c.press('start'); await c.run(300); for (const k of keys) { await c.press(k); await c.run(200); } }

test('clock, menu and back', async () => {
  const c = stand(); c.os.enter(); await c.run(300); at(c, 'clock');
  await c.press('a'); await c.run(300); at(c, 'menu');
  await c.press('b'); await c.run(300); at(c, 'clock');
  for (const k of ['up', 'down', 'left', 'right', 'start', 'a']) { await c.press(k); await c.run(200); at(c, 'menu'); await c.press('select'); await c.run(200); at(c, 'clock'); }
  await c.press('b'); await c.run(500); at(c, 'clock');
});

test('the four tiles open their pages, B leads back to the tile', async () => {
  for (const [keys, page] of [[[], 'diary'], [['right'], 'friends'], [['down'], 'play'], [['down', 'right'], 'color']]) {
    const c = stand(); await menu(c, ...keys, 'a'); await c.run(300); at(c, page);
    if (page === 'play') { await c.press('b'); assert.ok(c.os.play.paused); }
    await c.press('b'); await c.run(300); at(c, 'menu'); assert.equal(c.os.menu.at, ['diary', 'friends', 'play', 'color'].indexOf(page));
  }
});

test('diary: a page opens, left and right turn the pages, B goes back to the list', async () => {
  const c = stand(); await menu(c, 'a'); await c.press('down'); await c.press('a'); await c.run(300); at(c, 'entry');
  assert.equal(c.os.pageOpen.entry.title, 'B'); await c.press('right'); await c.run(300); assert.equal(c.os.pageOpen.entry.title, 'C');
  await c.press('b'); await c.run(300); at(c, 'diary'); assert.equal(c.os.diary.at, 2);
});

test('colour: the card changes at once', async () => {
  const c = stand(); await menu(c, 'right', 'down', 'a'); await c.press('right'); assert.equal(c.colour(), 'two-tone');
  await c.press('right'); await c.press('right'); await c.press('right'); assert.equal(c.colour(), 'smoke');
  c.os.press('left', true, 'card'); await c.run(1700); c.os.press('left', false, 'card'); assert.equal(c.colour(), 'cream');
});

test('friends: choose, send, an answer comes', async () => {
  const c = stand(); await menu(c, 'right', 'a'); await c.run(1200); await c.press('right'); await c.press('a'); await c.run(4000);
  assert.equal(c.os.chat.step, 'done'); assert.ok(c.said.some((x) => /Halves\. The big one/.test(x))); await c.press('a'); await c.run(300); at(c, 'menu');
});

test('voice: the first time the browser asks; the words are written, wait in the diary and can be heard', async () => {
  const c = stand(); c.os.enter(); await c.run(300);
  c.os.press('a', true, 'page'); await c.run(300); at(c, 'clock'); await c.run(400); at(c, 'asking'); await c.run(700); at(c, 'talk');
  await c.run(3000); c.os.press('a', false, 'page'); await c.run(200); at(c, 'writing'); await c.run(2500); at(c, 'entry');
  const e = c.last('entry'); assert.equal(e.text, 'Fixed the porch light.'); assert.ok(e.own); assert.match(e.title, /^Today, 21:0/); assert.equal(typeof e.play, 'function');
  assert.equal(c.os.entries.length, 5); assert.equal(c.os.entries[0].own, true);
  await c.press('a'); assert.ok(c.os.playing); assert.ok(c.sound.isOn()); await c.press('a'); assert.ok(!c.os.playing);
  c.os.forget(); await c.run(300); assert.equal(c.os.entries.length, 4); assert.ok(c.last('entry-clear')); at(c, 'clock');
});

test('voice: once allowed, it listens from the first moment, and a tap leaves nothing behind', async () => {
  const c = stand(); c.os.enter(); await c.run(300);
  c.os.press('a', true, 'card'); await c.run(2000); c.os.press('a', false, 'card'); await c.run(3000); at(c, 'entry');
  await c.press('select'); await c.run(300); c.ears.log.length = 0;
  const t0 = c.t; c.os.press('a', true, 'card'); await c.run(1000); at(c, 'talk'); assert.ok(c.os.talking.at - t0 < 40, 'recording from the press on');
  c.os.press('b', true, 'card'); c.os.press('b', false, 'card'); await c.run(300); at(c, 'clock'); assert.ok(c.ears.log.includes('cancel')); c.os.press('a', false, 'card'); await c.run(300); at(c, 'clock');
  c.ears.log.length = 0; await c.press('a', 120); await c.run(300); at(c, 'menu'); assert.deepEqual(c.ears.log, []);
  c.ears.state = 'idle'; await c.press('select'); await c.run(300); await c.press('a', 100); await c.run(300); assert.deepEqual(c.ears.log, [], 'a tap does not take the microphone');
  await c.press('select'); await c.run(300); await c.press('a', 250); await c.run(300); assert.deepEqual(c.ears.log, ['open', 'close'], 'a long tap gives it back');
});

test('voice: permission given while nobody holds A any more', async () => {
  const c = stand({ ask: 2000 }); c.os.enter(); await c.run(300); c.os.press('a', true, 'page'); await c.run(800); c.os.press('a', false, 'page'); at(c, 'asking'); await c.run(2000); at(c, 'ready');
  c.os.press('a', true, 'page'); await c.run(900); at(c, 'talk'); c.os.press('a', false, 'page'); await c.run(3000); at(c, 'entry');
});

test('voice: denied, missing or not arrived: an example is written, and the next press asks again', async () => {
  for (const hear of ['denied', 'none', 'lost']) {
    const c = stand({ hear }); c.os.enter(); await c.run(300); c.os.press('a', true, 'card'); await c.run(2500); at(c, 'talk'); assert.ok(c.os.talking.example);
    c.os.press('a', false, 'card'); await c.run(4000); at(c, 'entry'); assert.equal(c.last('entry').own, false); assert.equal(c.os.entries.length, 4);
  }
  const c = stand({ hear: 'denied' }); c.os.enter(); for (let i = 0; i < 2; i++) { c.os.press('a', true, 'card'); await c.run(1500); c.os.press('a', false, 'card'); await c.run(3000); } assert.ok(c.ears.log.filter((x) => x === 'open').length >= 2);
});

test('voice: the model cannot be loaded: an example is written', async () => {
  const c = stand({ hear: 'broken' }); c.os.enter(); await c.run(300); c.os.press('a', true, 'card'); await c.run(2500); c.os.press('a', false, 'card'); await c.run(4500); at(c, 'entry'); assert.equal(c.last('entry').own, false);
});

test('voice: nothing understood', async () => {
  const c = stand({ text: '' }); c.os.enter(); await c.run(300); c.os.press('a', true, 'card'); await c.run(2500); c.os.press('a', false, 'card'); await c.run(1500); at(c, 'nothing'); assert.ok(!c.last('entry'));
});

test('voice: thirty seconds at most', async () => {
  const c = stand(); c.os.enter(); await c.run(300); c.os.press('a', true, 'card'); await c.run(29000); at(c, 'talk'); await c.run(2500); assert.notEqual(c.os.state.page, 'talk'); await c.run(3000); at(c, 'entry'); c.os.press('a', false, 'card'); await c.run(300); at(c, 'entry');
});

test('voice: the reader scrolls on while talking or while it is written: the words are kept, the microphone is given back', async () => {
  for (const when of ['talk', 'writing']) {
    const c = stand(); c.os.enter(); await c.run(300); c.os.press('a', true, 'page'); await c.run(2500);
    if (when === 'writing') { c.os.press('a', false, 'page'); await c.run(100); }
    c.os.leave(); const n = c.painted; await c.run(400); if (when === 'talk') c.os.press('a', false, 'page');
    await c.run(2500); assert.equal(c.last('entry').text, 'Fixed the porch light.'); assert.equal(c.painted, n, 'the display belongs to the other section'); assert.equal(c.ears.log.at(-1), 'close');
    const f = c.frames; await c.run(5000); assert.equal(c.frames, f, 'nothing runs any more'); c.os.enter(); await c.run(300); at(c, 'clock'); assert.equal(c.os.entries.length, 5);
  }
});

test('voice: the key of the page works when the card has gone to the next section', async () => {
  const c = stand(); c.os.enter(); await c.run(300); c.os.leave(); await c.run(300);
  c.os.press('a', true, 'page'); await c.run(2500); c.os.press('a', false, 'page'); await c.run(2500); assert.equal(c.last('entry')?.text, 'Fixed the porch light.');
  const n = c.events.length; c.os.press('a', true, 'page'); await c.run(100); c.os.press('a', false, 'page'); await c.run(3000); assert.ok(!c.events.slice(n).some((e) => e.type === 'entry')); at(c, 'clock');
});

test('switch: off is dark and still, A held talks all the same, then it is dark again', async () => {
  const c = stand(); c.os.enter(); await c.run(300); c.os.power(false); await c.run(600); at(c, 'off'); assert.equal(c.os.floating, false); assert.deepEqual(c.last('switch').on, false);
  const f = c.frames; await c.run(20000); assert.equal(c.frames, f, 'nothing is drawn in the dark'); assert.deepEqual(c.os.leds().map(Boolean), Array(6).fill(false));
  for (const k of ['start', 'a', 'b', 'left']) await c.press(k); at(c, 'off');
  c.os.press('a', true, 'card'); await c.run(2000); at(c, 'talk'); c.os.press('a', false, 'card'); await c.run(3000); at(c, 'entry'); assert.equal(c.os.state.on, false);
  await c.run(12000); at(c, 'off'); c.os.power(true); await c.run(200); at(c, 'boot'); await c.run(2000); at(c, 'clock'); assert.ok(c.os.floating);
  c.os.power(false); await c.run(500); c.os.press('a', true, 'card'); await c.run(2000); c.os.press('a', false, 'card'); await c.run(3000); await c.press('b'); await c.run(500); at(c, 'off');
});

test('B held darkens the display, any key wakes it', async () => {
  const c = stand(); c.os.enter(); await c.run(300); c.os.press('b', true, 'card'); await c.run(700); at(c, 'clock'); await c.run(300); at(c, 'sleep'); c.os.press('b', false, 'card'); await c.run(300); at(c, 'sleep');
  await c.press('left'); await c.run(300); at(c, 'clock');
});

test('roller: ten steps, mute and back; the switch in the bar is the same state', async () => {
  const c = stand(); c.os.enter(); c.os.roll(1); assert.deepEqual([c.last('roller').volume, c.sound.isOn()], [1, true]); for (let i = 0; i < 14; i++) c.os.roll(1); assert.equal(c.last('roller').volume, 10);
  c.os.press('roller', true, 'card'); c.os.press('roller', false, 'card'); assert.ok(c.last('roller').muted); c.os.press('roller', true, 'card'); c.os.press('roller', false, 'card'); assert.deepEqual([c.last('roller').muted, c.last('roller').volume], [false, 10]);
  c.sound.setOn(false); assert.ok(c.last('roller').muted); c.os.roll(-3); assert.deepEqual([c.last('roller').volume, c.last('roller').muted], [7, false]);
});

test('nobody there: after seven seconds it plays by itself, a whole round, and begins another', { timeout: 60000 }, async () => {
  const c = stand(); c.os.enter(); await c.run(6500); assert.equal(c.os.own, false); await c.run(1500); assert.equal(c.os.own, true); assert.ok(c.os.floating);
  await c.run(4500); at(c, 'play'); await c.run(85000); assert.ok(c.events.some((e) => e.type === 'os' && e.page === 'end'));
  assert.ok(c.events.filter((e) => e.type === 'os' && e.page === 'play').length >= 1); await c.run(20000);
  const keys = c.events.filter((e) => e.type === 'key'); assert.ok(keys.length > 30 && keys.every((e) => e.source === 'self')); assert.equal(c.said.length, 0, 'nothing is said about it');
  await c.run(80000); assert.ok(c.events.filter((e) => e.type === 'os' && e.page === 'play').length >= 2);
});

test('any press takes over; the visitor goes on where the card was playing', async () => {
  const c = stand(); c.os.enter(); await c.run(20000); at(c, 'play'); const x = c.os.play.game.walk.x; assert.ok(x > 80);
  c.os.press('left', true, 'card'); await c.run(50); assert.equal(c.os.own, false); assert.equal(c.os.note.text, 'Your turn.'); assert.ok(!c.os.keys.right, 'the thumb of the card is gone'); await c.run(600); assert.ok(c.os.play.game.walk.x < x + 10); c.os.press('left', false, 'card');
  await c.run(3000); assert.ok(!c.os.own); await c.run(8000); assert.ok(c.os.own, 'left alone, the card goes on'); at(c, 'play');
});

test('in the game A jumps; A at the take-over, held, talks; the key of the page always talks', async () => {
  const c = stand(); c.os.enter(); await c.run(20000); c.os.press('a', true, 'card'); await c.run(1500); at(c, 'talk'); c.os.press('a', false, 'card'); await c.run(3000); at(c, 'entry'); await c.press('b'); await c.run(300); at(c, 'play'); assert.ok(c.os.play.paused);
  await c.press('a'); assert.ok(!c.os.play.paused); await c.run(100); c.os.press('a', true, 'card'); await c.run(900); at(c, 'play'); c.os.press('a', false, 'card');
  c.os.press('a', true, 'page'); await c.run(900); at(c, 'talk'); c.os.press('a', false, 'page'); await c.run(3000); at(c, 'entry');
  const d = stand(); d.os.enter(); await d.run(20000); assert.ok(d.os.own); await d.press('a', 100, 'page'); await d.run(300); at(d, 'play'); assert.ok(d.os.own, 'a tap on the key of the page does not stop the card');
});

test('the code of the game does not arrive: back in the menu, no play by itself for a while; the next time it is there', async () => {
  const c = stand({ lost: 2 }); await menu(c, 'down', 'a'); await c.run(400); at(c, 'menu');
  await c.press('a'); await c.run(300); at(c, 'play'); assert.ok(c.os.play.game);
  const d = stand({ lost: 3 }); d.os.enter(); await d.run(16000); at(d, 'menu'); assert.ok(!d.os.own); await d.run(40000); assert.ok(!d.os.own); await d.run(30000); d.os.touched(); await d.run(20000); at(d, 'play'); assert.ok(d.os.own);
});

test('START pauses, SELECT leaves', async () => {
  const c = stand(); await menu(c, 'down', 'a'); await c.run(300); await c.press('start'); assert.ok(c.os.play.paused); await c.press('start'); assert.ok(!c.os.play.paused); await c.press('select'); await c.run(200); at(c, 'clock'); assert.ok(!c.os.play.game);
});

test('rest after three minutes; the first movement ends it', async () => {
  const c = stand(); c.os.enter(); await c.run(184000); assert.equal(c.os.floating, false); at(c, 'clock'); await c.run(1000);
  const f = c.painted; await c.run(59000); assert.ok(c.painted - f <= 2, 'only the minute changes'); c.os.touched(); assert.ok(c.os.floating); await c.run(8000); assert.ok(c.os.own);
});

test('the clock goes on: at every full minute, and at once when the reader comes back to the tab', async () => {
  const c = stand({ still: true }); c.os.enter(); await c.run(300); assert.match(c.text(), /21:04/);
  await c.run(60000); assert.match(c.text(), /21:05/); const n = c.painted;
  c.hidden = true; await c.run(10 * 60000); assert.equal(c.painted, n); c.hidden = false; c.os.seen(); await c.run(40); assert.match(c.text(), /21:15/);
  c.os.leave(); await c.run(5 * 60000); c.os.enter(); await c.run(40); assert.match(c.text(), /21:20/);
});

test('voice: another tab comes to the front while A is held: nothing listens any more, and the words are there afterwards', async () => {
  const c = stand(); c.os.enter(); await c.run(300); c.os.press('a', true, 'page'); await c.run(3000); at(c, 'talk');
  c.hidden = true; c.os.seen(); assert.ok(!c.os.pressed('a')); assert.ok(!c.os.talking); await c.run(5000); assert.ok(c.ears.log.includes('stop')); assert.equal(c.last('key').down, false);
  c.hidden = false; c.os.seen(); await c.run(300); at(c, 'entry'); assert.equal(c.last('entry').text, 'Fixed the porch light.'); c.os.press('a', false, 'page'); await c.run(300); at(c, 'entry');
});

test('hidden tab and other sections: nothing runs', async () => {
  const c = stand(); c.os.enter(); await c.run(20000); c.os.leave(); await c.run(100); const f = c.frames; await c.run(30000); assert.equal(c.frames, f); assert.ok(!Object.values(c.os.keys).some(Boolean)); assert.equal(c.os.floating, false);
  c.os.enter(); await c.run(300); at(c, 'clock'); c.hidden = true; await c.run(1000); const g = c.painted; await c.run(30000); assert.equal(c.painted, g);
});

test('less motion: no float, no playing by itself, everything can be pressed', async () => {
  const c = stand({ still: true }); c.os.enter(); await c.run(30000); at(c, 'clock'); assert.equal(c.os.own, false); assert.equal(c.os.floating, false); await c.press('start'); at(c, 'menu'); await c.press('right'); await c.press('a'); await c.run(200); await c.press('a'); await c.run(3000); assert.equal(c.os.chat.step, 'done');
  c.os.press('a', true, 'page'); await c.run(2000); c.os.press('a', false, 'page'); await c.run(1000); at(c, 'entry'); assert.ok(c.last('entry'));
});

test('thank you: also when the first screen is not in view, or the card is off', async () => {
  const c = stand(); c.os.enter(); await c.run(300); c.os.thanks(); at(c, 'thanks'); assert.ok(c.sound.calls.includes('mark')); await c.run(500); assert.ok(c.os.leds().some((v) => v > 0.2)); await c.run(8000); at(c, 'clock');
  c.os.leave(); c.os.thanks(); await c.run(3000); c.os.enter(); await c.run(300); at(c, 'thanks'); await c.run(8000); at(c, 'clock');
  c.os.power(false); await c.run(400); c.os.thanks(); await c.run(300); at(c, 'thanks'); await c.run(8000); at(c, 'off');
});

test('first change within 50 ms of every press', async () => {
  const c = stand(); c.os.enter(); await c.run(1000);
  for (const k of ['start', 'right', 'left', 'left', 'down', 'up', 'up', 'a', 'down', 'b', 'b', 'b']) { const n = c.painted, l = JSON.stringify(c.os.leds()); c.os.press(k, true, 'card'); await c.run(34); assert.ok(c.painted > n || JSON.stringify(c.os.leds()) !== l, k); c.os.press(k, false, 'card'); await c.run(400); }
});

test('an hour of a small child: every key in any order, on every page', { timeout: 120000 }, async () => {
  let seed = 7; const r = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
  const c = stand({ load: 4000 }); c.os.enter();
  const keys = ['up', 'down', 'left', 'right', 'a', 'b', 'select', 'start', 'roller'], down = new Set(), pages = new Set();
  for (let i = 0; i < 6000; i++) {
    const k = keys[Math.floor(r() * keys.length)], x = r();
    if (x < 0.02) c.os.power(!c.os.on); else if (x < 0.03) c.os.thanks(); else if (x < 0.05) { if (c.os.here) c.os.leave(); else c.os.enter(); } else if (x < 0.1) c.os.roll(r() < 0.5 ? 1 : -1); else if (x < 0.11) c.os.forget();
    else if (down.has(k)) { c.os.press(k, false, 'card'); down.delete(k); } else { c.os.press(k, true, r() < 0.1 ? 'page' : 'card'); down.add(k); }
    await c.run(r() < 0.03 ? 9000 : r() * r() * 1200); pages.add(c.os.state.page);
  }
  for (const k of down) c.os.press(k, false, 'card');
  if (!c.os.here) c.os.enter(); c.os.power(true); await c.run(5000);
  for (const p of ['clock', 'menu', 'diary', 'entry', 'friends', 'color', 'play', 'talk', 'asking', 'writing', 'thanks', 'off', 'sleep', 'boot']) assert.ok(pages.has(p), `never seen: ${p}`);
  await c.press('select'); await c.run(400); if (c.os.state.page !== 'clock') { await c.press('select'); await c.run(400); } at(c, 'clock'); assert.ok(!Object.values(c.os.keys).some(Boolean));
});
