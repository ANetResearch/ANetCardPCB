#!/usr/bin/env node
// The games on the page, as a visitor meets them (README.md, "Games"): run it after node build.mjs. In a browser without WebGL, so the display lies
// over the posters and the card still plays by itself; about a minute and a half for each width.
//   node test/games.mjs              with a mouse at 1280 px and with a finger at 390 px
//   node test/games.mjs --width=390  --all     one width; also the figures of what is right
import fs from 'node:fs';
import { start, WIDTHS, ok as line, end } from './browser.mjs';

// the games that are on the shelf, in their order: two, three or four
const GAMES = [...fs.readFileSync(new URL('../src/js/os/games/index.js', import.meta.url), 'utf8').matchAll(/^ {2}\{ id: '(\w+)'/gm)].map((m) => m[1]), site = await start(['--disable-3d-apis']);

for (const W of WIDTHS) {
  const touch = W < 500, ok = (yes, what, more) => line(yes, `${W} ${what}`, more), c = await site.visitor(W), p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => { window.heard = []; for (const t of ['os', 'play', 'rest']) addEventListener(`anet:${t}`, ({ detail: d }) => window.heard.push({ type: t, page: d.page, own: d.own, on: d.on, id: d.id, halted: d.halted, pose: d.pose })); });
  await p.goto(`${site.url}en/`);
  const wait = (ms) => p.waitForTimeout(ms), until = (f, a = null, ms = 15000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  const play = (o, ms) => until((w) => { const e = window.heard.filter((x) => x.type === 'play').at(-1); return e && Object.entries(w).every(([k, v]) => e[k] === v); }, o, ms);
  const page = (name, ms) => until((n) => window.heard.filter((x) => x.type === 'os').at(-1)?.page === n, name, ms);
  const box = () => p.evaluate(() => { const r = document.querySelector('.hero .slot__display').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  // the card has come to rest, near or in its place
  const stands = async () => { for (let i = 0, was = ''; i < 60; i++) { const now = (await box()).map((v) => v.toFixed(1)).join(); if (now === was) return; was = now; await wait(150); } };
  // a press at a place of the display, in its 320 x 172 px
  const tap = async (u, v) => {
    const [x, y, w, h] = await box(), q = [x + w * u / 320, y + h * v / 172];
    if (touch) { await p.touchscreen.tap(...q); return; }
    await p.mouse.move(...q); await p.mouse.down(); await wait(60); await p.mouse.up();
  };
  const key = (sel) => (touch ? p.tap(sel) : p.click(sel)), picture = () => p.evaluate(() => document.querySelector('.hero .slot__display').toDataURL());

  // ---- nobody is there, and then somebody is ------------------------------------------------------------------------------------
  ok(await until(() => window.heard.some((e) => e.type === 'os' && e.page === 'play' && e.own), null, 20000), 'the card plays by itself when nobody touches it');
  ok(!(await p.evaluate(() => document.documentElement.classList.contains('is-playing'))), 'and stays in its place meanwhile');
  await wait(1500); await tap(160, 86);
  ok(await play({ on: true, id: GAMES[1], halted: false }), 'a press takes the running game over');
  const near = await until((phone) => { const w = document.querySelector('.hero .slot__display').getBoundingClientRect().width; return phone ? w >= innerWidth - 40 : w >= 340; }, touch, 5000);
  ok(near, 'the card comes nearer', (await box()).map(Math.round).join(' '));
  ok(await p.evaluate(() => [...document.querySelectorAll('[data-steps-back]')].every((e) => e.inert)), 'the words step back');
  await key('[data-play-leave]');
  ok(await play({ on: false }) && await until(() => !document.documentElement.classList.contains('is-playing') && [...document.querySelectorAll('[data-steps-back]')].every((e) => !e.inert)), '"Leave" brings everything back');

  // ---- the shelf and its games ----------------------------------------------------------------------------------------------------
  // the middle of cartridge i while c is the chosen one (js/os/games/shelf.js: a back has 12 pixels, the open one 80, 3 between them, and with fewer than four the group moves in; two px each)
  const middle = (i, ch) => { let x = 8 + 5 * (4 - GAMES.length); for (let j = 0; j < i; j++) x += (j === ch ? 80 : 12) + 3; return 2 * x + (i === ch ? 80 : 12); };
  let at = 1;
  await wait(600); await key('[data-press="start"]');
  ok(await play({ on: true, id: 'shelf' }) && await page('shelf'), '"Play" opens the shelf'); await wait(600); await stands();
  const into = async (i) => { const was = at; at = i; await tap(middle(i, was), 70); if (touch && i !== was) { await wait(450); await tap(middle(i, i), 70); } return play({ on: true, id: GAMES[i], halted: false }); };
  for (const [i, id] of GAMES.entries()) {
    const comes = await into(i); await wait(1300);
    const one = await picture(); await tap(200, 100); await wait(350); await tap(230, 60); await wait(350); const moves = one !== await picture();
    if (id === 'run' && !await play({ halted: false }, 50)) { await wait(500); await tap(160, 60); await wait(300); }            // it can be over after a press at the wrong moment
    await key('[data-play-pause]'); const halts = await play({ id, halted: true }), still = await (async () => { await wait(400); const a = await picture(); await wait(400); return a === await picture(); })();
    await key('[data-play-pause]'); const goes = await play({ id, halted: false }, 3000); await wait(300);
    await key('[data-play-pause]'); await wait(300); await tap(40, 160); const back = await play({ on: true, id: 'shelf' }); await wait(500);
    ok(comes && moves && halts && still && goes && back, `${id}: in, played, paused, gone on, back to the shelf`, JSON.stringify({ comes, moves, halts, still, goes, back }));
  }
  if (!touch) {
    await into(1); await wait(900); await p.keyboard.down('a'); await wait(900); ok(await page('play', 50), 'A held in a game does not begin to talk'); await p.keyboard.up('a');
    await p.keyboard.press('b'); ok(await play({ on: true, id: 'shelf' }), 'B goes back to the shelf'); await p.keyboard.press('Escape'); ok(await play({ on: false }), 'Escape leaves'); await wait(700); await key('[data-press="start"]'); await play({ on: true, id: 'shelf' }); await wait(600); await stands();
  }

  // ---- the page moves on: the key is still in view, and the card already belongs to the next section ---------------------------------------
  const last = GAMES.at(-1); await into(GAMES.length - 1); await wait(1500);
  const to = (y) => p.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y), below = await p.evaluate(() => { const r = document.querySelector('[data-press="start"]').getBoundingClientRect(); return Math.round(r.top + scrollY - innerHeight * 0.14); });
  await to(below); ok(await play({ on: false }) && await until(() => window.heard.filter((e) => e.type === 'rest').at(-1)?.pose !== 'hero'), 'who scrolls on has left');
  await wait(500); await key('[data-press="start"]');
  ok(await play({ on: true, id: last, halted: true }) && await until(() => scrollY < 2), '"Play" further down: the page goes back up, and the game that was left waits', JSON.stringify(await p.evaluate(() => window.heard.slice(-3))));
  await p.keyboard.press('Escape'); await play({ on: false }); await wait(700); await to(below); await until(() => window.heard.filter((e) => e.type === 'rest').at(-1)?.pose !== 'hero'); await wait(500); await key('[data-press="start"]');
  ok(await play({ on: true, id: 'shelf' }) && await page('shelf') && await until(() => scrollY < 2), 'and without one the shelf');
  ok(!errors.length, 'no error in the console', errors.join(' | '));
  await c.close();
}
await site.close();
end();
