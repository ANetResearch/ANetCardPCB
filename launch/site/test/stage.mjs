#!/usr/bin/env node
// The live card of the built page (README.md, "Stage areas and the scene"): is it one card, at one place, in every frame, and is its exchange with the
// posters unseen?
//   node test/stage.mjs                 with a chip that costs nothing: the draw calls are left out, everything else runs as it does for a reader.
//                                       Every frame is looked at while somebody scrolls, turns back, jumps, changes the window, plays and leaves,
//                                       and while the browser takes the context away                                              3 to 4 minutes
//   node test/stage.mjs --cut           with real pictures: the last one with the poster against the first one with the live card, for each area
//                                       (without a graphics chip 3 minutes a window)
//   --w=1280,390                        the windows (default both)          --lang=en          the page          --still    with less motion
//   DIST, BASE, CHECK_DIR, CHROME       as for test/check.mjs
// The build needs no switch: ?debug in the address shows the stage as window.__anetStage. Exit code 1 when a check fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIST = path.resolve(process.env.DIST || path.join(ROOT, 'dist')), OUT = path.resolve(process.env.CHECK_DIR || path.join(ROOT, '.cache/check'));
const argv = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const BASE = `/${(process.env.BASE || '/').replace(/^\/|\/$/g, '')}/`.replace('//', '/'), LANG = String(argv.lang || 'en'), HEIGHTS = { 390: 844, 768: 1024, 1280: 800, 1440: 900, 1920: 1080 };
const CHROME = process.env.CHROME || fs.globSync(path.join(process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache/ms-playwright'), 'chromium_headless_shell-*/*/chrome-headless-shell'))
  .sort((a, b) => +a.match(/shell-(\d+)/)[1] - +b.match(/shell-(\d+)/)[1]).at(-1);
if (!CHROME) { console.error('no browser found: set CHROME, or run npx playwright-core install chromium-headless-shell'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${detail === '' ? '' : `: ${detail}`}`); };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let f = u.startsWith(BASE) ? path.join(DIST, u.slice(BASE.length)) : null;
  try { if (f && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch { f = null; }
  if (!f || !f.startsWith(DIST) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({ executablePath: CHROME, args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// a chip that costs nothing, and an ordinary name for it; the second card is asked for by the test
const CHEAP = () => {
  const G = WebGL2RenderingContext.prototype, get = G.getParameter;
  G.getParameter = function (x) { const v = get.call(this, x); return typeof v === 'string' && /swiftshader|llvmpipe/i.test(v) ? 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)' : v; };
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) G[k] = function () {};
};
async function open(w, { cheap = true, still = !!argv.still, ratio = w < 700 ? 2 : 1 } = {}) {
  const touch = w < 700, ctx = await browser.newContext({ viewport: { width: w, height: HEIGHTS[w] ?? 800 }, deviceScaleFactor: ratio, reducedMotion: still ? 'reduce' : 'no-preference', hasTouch: touch, isMobile: touch });
  await ctx.addInitScript(() => { window.__anetCalm = true; }); if (cheap) await ctx.addInitScript(CHEAP);
  const page = await ctx.newPage(), problems = []; page.setDefaultTimeout(cheap ? 60000 : 600000);
  page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}${BASE}${LANG}/?debug`, { waitUntil: 'load' });
  await live(page, 'hero');
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.__anetStage.second(); }); await page.waitForFunction(() => window.__anetStage.kin, null, { polling: 200 });
  const y = { hero: 0 }; for (const q of ['gesture', 'asks', 'kindred']) y[q] = await page.evaluate((q) => { const r = document.querySelector(`[data-stage="${q}"]`).getBoundingClientRect(); return Math.max(0, r.top + scrollY - (innerHeight + document.querySelector('[data-bar]').offsetHeight - r.height) / 2); }, q);
  return { page, problems, y, touch, close: () => ctx.close() };
}
const live = (page, pose) => page.waitForFunction((q) => document.querySelector(`[data-stage="${q}"]`)?.hasAttribute('data-live'), pose, { polling: 50 });
const go = (page, y) => page.evaluate((y) => scrollTo(0, y), y);

// looked at in every frame: one live area, the canvas in it, its poster hidden and the others seen, the canvas at its place, no picture while the page moves
const WATCH = () => {
  const s = () => window.__anetStage, bad = window.__bad = []; let drawn = s().pictures, moved = false, rested = false;
  addEventListener('anet:rest', () => { rested = true; });              // it may come to rest and go on between two frames
  const say = (t) => { if (bad.length < 6) bad.push(`${Math.round(performance.now())} ms ${t} (card in ${s().at?.pose}, y ${Math.round(scrollY)})`); };
  const look = () => {
    const st = s(), host = document.getElementById('stage'), l = [...document.querySelectorAll('[data-live]')];
    if (!st.failed) {
      if (l.length !== 1 || l[0] !== st.at.slot || host.parentNode !== st.at.slot) say(`live areas: ${l.map((e) => e.dataset.stage)}`);
      for (const a of st.list) if ((getComputedStyle(a.slot.querySelector(a.slot.hasAttribute('data-kept') ? '.slot__kept' : '.slot__poster')).visibility === 'hidden') !== (a === st.at || document.documentElement.classList.contains('is-held'))) say(`the poster of ${a.pose} is ${a === st.at ? 'seen' : 'hidden'}`);
      const c = st.canvas.getBoundingClientRect(), r = st.at.slot.getBoundingClientRect(), d = Math.max(Math.abs(c.left - r.left - parseFloat(st.at.css.left) / 100 * r.width), Math.abs(c.top - r.top - parseFloat(st.at.css.top) / 100 * r.height));
      if (d > 0.6) say(`the canvas is ${d.toFixed(1)} px beside its place`);
      if (st.areas.moving && moved && !rested && st.pictures !== drawn) say(`${st.pictures - drawn} pictures while the page moves`);
      moved = st.areas.moving; drawn = st.pictures; rested = false;
    } else if (l.length || document.querySelector('.slot .stage__canvas')) say('the card has gone, its canvas has not');           // the next stage makes itself ready outside of the areas
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const seen = (page) => page.evaluate(() => window.__bad.splice(0).join('; '));
const pictures = async (page, ms) => { const n = () => page.evaluate(() => window.__anetStage.pictures), a = await n(); await wait(ms); return Math.round(((await n()) - a) / ms * 10000) / 10; };
// where the display of the live card is in the window, px
const glass = (page) => page.evaluate(() => { const s = window.__anetStage, n = s.studio.card.pane, c = s.canvas.getBoundingClientRect(), k = c.width / s.cw, q = (x, y) => { const v = s.studio.project(s.studio.card, { x, y, z: n.z }); return [c.left + v.x * k, c.top + v.y * k]; }, a = q(n.x0, n.y1), b = q(n.x1, n.y0); return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; });

async function frames(w) {
  const { page, problems, y, touch, close } = await open(w), still = !!argv.still, at = `${w} px`, press = (sel) => (touch ? page.tap(sel) : page.click(sel));
  await page.evaluate(WATCH);
  const floats = await pictures(page, 3000); check(`${at}: afloat, pictures a second`, still ? floats <= 1 : floats > 4 && floats <= 31, floats);            // afloat about 20, and 30 once it plays by itself
  check(`${at}: programs`, await page.evaluate(() => window.__anetStage.studio.renderer.info.programs.length) <= 42);
  for (const pose of ['gesture', 'asks', 'kindred']) {
    await go(page, y[pose]); await live(page, pose);
    await page.waitForFunction((q) => { const m = window.__anetStage.api.model; return m.pose === q && m.t === Infinity; }, pose, { polling: 100 });
    await wait(900); const rest = await pictures(page, 1500); check(`${at}: ${pose}: the scene ends, then nothing is drawn`, rest === 0, rest || '');
  }
  check(`${at}: down the page, in every frame one card at its place`, !(await seen(page)), await seen(page));
  // back again while the card is on its way to the pose of its poster, and while it is about to go
  for (const [from, to] of [['hero', y.gesture * 0.72], ['gesture', y.gesture * 0.3]]) for (const ms of [170, 260, 340, 450, 600]) { await go(page, y[from]); await live(page, from); await wait(700); await go(page, to); await wait(ms); await go(page, y[from]); await wait(700); }
  let b = await seen(page); check(`${at}: turning back half-way`, !b, b);
  for (let i = 0; i < 40; i++) { await go(page, Math.random() * y.kindred * 1.1); await wait(20 + Math.random() * 400); }
  for (const q of ['kindred', 'hero', 'asks', 'gesture', 'kindred', 'hero']) { await go(page, y[q]); await live(page, q); }
  b = await seen(page); check(`${at}: forty places at random, then from area to area`, !b, b);
  if (!touch) { await page.mouse.move(w / 2, 400); for (let i = 0; i < 90; i++) { await page.mouse.wheel(0, 120); await wait(16); } for (let i = 0; i < 90; i++) { await page.mouse.wheel(0, -160); await wait(16); } await live(page, 'hero'); b = await seen(page); check(`${at}: the wheel, down and up`, !b, b); }
  // another window while the card lives
  for (let i = 0; i < 8; i++) { await page.setViewportSize({ width: w - 40 * (i % 3), height: (HEIGHTS[w] ?? 800) - 30 * (i % 2) }); await wait(70); } await page.setViewportSize({ width: w, height: HEIGHTS[w] ?? 800 }); await wait(700);
  b = await seen(page); check(`${at}: eight sizes of the window in half a second`, !b, b);
  // a tab that nobody sees
  const hide = (on) => page.evaluate((on) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); document.dispatchEvent(new Event('visibilitychange')); }, on);
  await hide(true); await wait(200); const dark = await pictures(page, 1500); await hide(false); check(`${at}: a hidden tab draws nothing`, dark === 0, dark || '');
  if (w < 1024) {
    // somebody plays: on a phone the card is taken into the hands (js/deck; deck.mjs), turned by a quarter, and lies as js/deck/layout.js says
    const before = await glass(page); await press('[data-press="start"]'); await page.waitForFunction(() => window.__anetStage.play.goal === 1 && window.__anetStage.play.x === 1, null, { polling: 50 }); await wait(200);
    const want = await page.evaluate(() => window.__anetStage.play.rect), is = await glass(page), far = Math.max(Math.abs(want.x + want.w - is[0]), Math.abs(want.y - is[1]), Math.abs(want.w + is[2]), Math.abs(want.h - is[3])); check(`${at}: in the hands, turned, the display is at its place`, want.spin === 90 && far < 0.5, `${far.toFixed(2)} px`);
    const mid = await page.evaluate((r) => window.__anetStage.toDisplay(r.x + r.w / 2, r.y + r.h / 2), want); check(`${at}: the pointer hits the pixel under it`, Math.hypot(mid[0] - 160, mid[1] - 86) < 0.5, mid.map((v) => v.toFixed(1)).join(', '));
    await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__anetStage.play.x === 0 && !document.documentElement.classList.contains('is-held'), null, { polling: 50 }); await wait(500);
    const after = await glass(page); check(`${at}: put down: it is back`, Math.max(...after.map((v, i) => Math.abs(v - before[i]))) < 12);
    b = await seen(page); check(`${at}: playing and leaving, in every frame one card at its place`, !b, b);
  } else {
  // somebody plays: the display is where play.js wants it, a place on it is that place of the game, and everything is as before at the end
  const before = await glass(page); await press('[data-press="start"]'); await page.waitForFunction(() => window.__anetStage.play.goal === 1 && window.__anetStage.play.x === 1, null, { polling: 50 }); await wait(200);
  const want = Object.values(await page.evaluate(() => window.__anetStage.play.rect)), is = await glass(page), far = Math.max(...want.map((v, i) => Math.abs(v - is[i]))); check(`${at}: somebody plays, the display is at its place`, far < 0.5, `${far.toFixed(2)} px`);
  const mid = await page.evaluate(([x, y, w, h]) => window.__anetStage.toDisplay(x + w / 2, y + h / 2), want); check(`${at}: the pointer hits the pixel under it`, Math.hypot(mid[0] - 160, mid[1] - 86) < 0.5, mid.map((v) => v.toFixed(1)).join(', '));
  check(`${at}: the words cannot be reached meanwhile`, await page.evaluate(() => [...document.querySelectorAll('[data-steps-back]')].every((e) => e.inert)));
  await press('[data-play-leave]'); await page.waitForFunction(() => window.__anetStage.play.x === 0, null, { polling: 50 }); await wait(500);
  const after = await glass(page); check(`${at}: at the end it is back`, Math.max(...after.map((v, i) => Math.abs(v - before[i]))) < 12 && !(await page.evaluate(() => document.documentElement.classList.contains('is-playing') || [...document.querySelectorAll('[data-steps-back]')].some((e) => e.inert))));
  b = await seen(page); check(`${at}: playing and leaving, in every frame one card at its place`, !b, b);
  }
  // another look: its print comes with it, of two quick choices the last one counts, and Cream takes the print off again. Meanwhile the other areas
  // have a picture of the card in this look in the place of their posters
  const choose = (l) => page.evaluate((x) => document.querySelector(`[data-colour-input][value="${x}"]`).click(), l), looks = [];
  for (const l of ['sand', 'indigo lilac-grey', 'cream']) {
    for (const x of l.split(' ')) await choose(x);
    await page.waitForFunction(() => { const c = window.__anetStage.studio.card; return !c.changing && c.art.shown === c.art.want; }, null, { polling: 50 });
    looks.push(await page.evaluate(() => { const c = window.__anetStage.studio.card, u = c.mats.front[0].userData.u; return `${c.colour} ${c.art.shown} ${u.uArtOn.value}`; }));
  }
  check(`${at}: a look comes with its print`, looks.join(', ') === 'sand sand 1, lilac lilac 1, cream null 0', looks.join(', '));
  await wait(400); b = await seen(page); check(`${at}: and in every frame there is one card at its place`, !b, b);
  // the browser takes the context away: the poster is there at once, and the card comes back
  await page.evaluate(() => window.__anetStage.gl.getExtension('WEBGL_lose_context').loseContext()); await page.waitForFunction(() => document.documentElement.dataset.scene === 'failed', null, { polling: 20 });
  check(`${at}: a lost context leaves the poster`, await page.evaluate(() => !document.querySelector('.stage__canvas') && getComputedStyle(document.querySelector('[data-stage="hero"] .slot__poster')).visibility === 'visible'));
  await live(page, 'hero'); await wait(600); b = await seen(page); check(`${at}: and the card comes back`, !b, b);
  const own = problems.filter((t) => !/context/i.test(t)); check(`${at}: console empty`, !own.length, own.slice(0, 3).join(' | '));
  await close();
}

// The exchange itself, in real pictures: how many pixels change by more than 8 of 255 in and round the area, and by how much the card seems to move
async function cut(w) {
  const { default: sharp } = await import('sharp'), { page, y, close } = await open(w, { cheap: false }), h = HEIGHTS[w] ?? 800;
  await page.evaluate(() => { const s = window.__anetStage; s.update = () => false; if (s.fine < 1.5 && devicePixelRatio < 1.5) { s.fine = 1.5; s.layout(); } });             // only the pictures of the exchange itself, as fine as on a chip
  for (const pose of ['gesture', 'asks', 'kindred', 'hero']) {
    await page.evaluate((y) => { window.__keep = setInterval(() => dispatchEvent(new Event('scroll')), 30); scrollTo(0, y); }, y[pose]); await wait(900);
    const file = (n) => path.join(OUT, `cut-${w}-${pose}-${n}.png`); await page.screenshot({ path: file('poster') });
    await page.evaluate(() => clearInterval(window.__keep)); await live(page, pose); await page.evaluate(() => { const g = window.__anetStage.gl; g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); }); await page.screenshot({ path: file('card') });
    const r = await page.evaluate((q) => { const r = document.querySelector(`[data-stage="${q}"]`).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, pose), m = await sharp(file('card')).metadata(), k = m.width / w;
    const left = Math.max(0, Math.round((r[0] - 0.2 * r[2]) * k)), top = Math.max(0, Math.round((r[1] - 0.05 * r[3]) * k)), width = Math.min(m.width, Math.round((r[0] + 1.1 * r[2]) * k)) - left, height = Math.min(m.height, Math.round((r[1] + 1.15 * r[3]) * k)) - top;
    const [P, L] = await Promise.all(['poster', 'card'].map((n) => sharp(file(n)).removeAlpha().extract({ left, top, width, height }).raw().toBuffer())), gray = (B, i) => (B[i] + B[i + 1] + B[i + 2]) / 3;
    let n = 0, xx = 0, xy = 0, yy = 0, xt = 0, yt = 0;
    for (let v = 1; v < height - 1; v++) for (let u = 1; u < width - 1; u++) {
      const i = (v * width + u) * 3; if (Math.max(Math.abs(P[i] - L[i]), Math.abs(P[i + 1] - L[i + 1]), Math.abs(P[i + 2] - L[i + 2])) > 8) n++;
      const t = gray(L, i) - gray(P, i); if (Math.abs(t) > 40) continue;                       // least squares over the slopes: the shift that explains most of the difference
      const gx = (gray(P, i + 3) - gray(P, i - 3)) / 2, gy = (gray(P, i + 3 * width) - gray(P, i - 3 * width)) / 2; xx += gx * gx; xy += gx * gy; yy += gy * gy; xt += gx * t; yt += gy * t;
    }
    const det = xx * yy - xy * xy, dx = (xy * yt - yy * xt) / det / k, dy = (xy * xt - xx * yt) / det / k, same = 100 - 100 * n / (width * height);
    check(`${w} px: ${pose}: poster and live card`, same >= 95 && Math.hypot(dx, dy) < 0.15, `${same.toFixed(1)} % within 8 of 255, moved by ${dx.toFixed(2)}, ${dy.toFixed(2)} px`);
  }
  console.log(`      pictures in ${OUT}`); await close();
}

for (const w of String(argv.w || '1280,390').split(',').map(Number)) await (argv.cut ? cut(w) : frames(w)).catch((e) => check(`${w} px: runs to its end`, false, e.message.split('\n')[0]));
await browser.close(); server.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
