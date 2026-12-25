// The display's canvas (screen.js) when files do not come: a gap on the display, and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import './stand.mjs';

const { createScreen } = await import('../../screen.js');
// a browser in which each file can come, fail or keep one waiting: way(name) is 'ok', 'bad' or a promise
function browser(way) {
  const come = async (name) => { const w = await way(name); if (w === 'bad') throw new Error(`no ${name}`); };
  globalThis.fetch = async (url) => { const w = await way(url); return { ok: w !== 'bad', status: w === 'bad' ? 404 : 200, text: async () => '<svg width="24" height="24" stroke="currentColor"/>' }; };
  globalThis.Image = class { set src(v) { this.url = v; this.width = this.height = 24; come(v.startsWith('data:') ? 'inline' : v).then(() => this.onload(), () => this.onerror()); } };
  document.fonts = { load: async (f) => { await come('fonts'); return [f]; } };
}
const draws = (d) => { d.paint((g, s) => { s.clear(); s.icon('mic', 10, 10, 20); s.picture('boot', 0, 0, 320, 172); s.picture('smiley', 22, 48, 76, 77); s.text('ui', 10, 10, 'Words'); }, 'x'); d.draw('lock', { time: '21:04', face: 'smiley' }); };
console.info = () => {};

test('everything there', async () => {
  browser(() => 'ok'); const d = await createScreen(); draws(d);
  assert.match(d.screen.icons.mic.url, /^data:image/); assert.equal(d.screen.icons.boot.url, 'boot.webp');
});

for (const [what, bad] of [['one icon', /mic/], ['the first picture', /boot/], ['the smiley', /smiley/], ['the fonts', /fonts/], ['everything', /./]]) {
  test(`missing: ${what}`, async () => { browser((n) => (bad.test(n) ? 'bad' : 'ok')); const d = await createScreen(); draws(d); assert.ok(d.canvas.width); });
}

test('a slow line: nobody waits longer than three seconds, and what comes later is drawn then', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let go; const later = new Promise((ok) => { go = () => ok('ok'); });
  browser((n) => (/fonts|mic/.test(n) ? later : 'ok'));
  const turns = async () => { for (let i = 0; i < 40; i++) await null; };
  let d = null, again = 0; createScreen().then((x) => { d = x; });
  await turns(); t.mock.timers.tick(2900); await turns(); assert.equal(d, null);
  t.mock.timers.tick(200); await turns(); assert.ok(d); draws(d); d.late(() => again++);
  go(); await turns(); assert.ok(again > 0); assert.match(d.screen.icons.mic.url, /^data:image/);
});
