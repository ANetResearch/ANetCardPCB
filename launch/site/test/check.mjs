#!/usr/bin/env node
// The checks of the built page in a browser (README.md, "Checks").
//   node test/check.mjs                 all languages of dist/, windows from 320 to 2560 px, with the posters in place of the live card (?poster)
//   node test/check.mjs --lang=en,fr    these languages
//   node test/check.mjs --quick         the windows 390 and 1280 only; --w=768,1024 names others
//   node test/check.mjs --only=use      one part: layout (every window), use (keys, scenes, film), plain (no script, less motion, no WebGL), live
//   node test/check.mjs --live          also the live card (drawn by the processor where there is no graphics chip: slow)
//   DIST=<dir>                          another build (default dist/)          BASE=<path>    the base path of the build (default "/")
//   CHECK_DIR=<dir>                     where its pictures go (default .cache/check)
//   CHROME=<path>                       the browser (default: the newest headless shell that Playwright has installed)
// One browser, one page at a time. Exit code 1 when a check fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { ORDER } from '../src/languages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(process.env.DIST || path.join(ROOT, 'dist'));
const OUT = path.resolve(process.env.CHECK_DIR || path.join(ROOT, '.cache/check'));
const argv = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const BASE = `/${(process.env.BASE || '/').replace(/^\/|\/$/g, '')}/`.replace('//', '/');
const CHROME = process.env.CHROME || fs.globSync(path.join(process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache/ms-playwright'), 'chromium_headless_shell-*/*/chrome-headless-shell'))
  .sort((a, b) => +a.match(/shell-(\d+)/)[1] - +b.match(/shell-(\d+)/)[1]).at(-1);
if (!CHROME) { console.error('no browser found: set CHROME, or run npx playwright-core install chromium-headless-shell'); process.exit(1); }
const LANGS = (argv.lang ? String(argv.lang).split(',') : ORDER).filter((l) => fs.existsSync(path.join(DIST, l, 'index.html')));
if (!LANGS.length) { console.error('no built language: run node build.mjs first'); process.exit(1); }
// a phone upright and lying, small and large; a tablet; laptops; a desk; a very wide one
const WINDOWS = [[320, 568], [360, 640], [390, 844], [844, 390], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1300]].filter(([w]) => (argv.w ? String(argv.w).split(',').includes(String(w)) : !argv.quick || w === 390 || w === 1280));
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok }); console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${detail && !ok ? `: ${detail}` : ''}`); return !!ok; };

// ---- the site, as it lies in dist/ --------------------------------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.json': 'application/json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.txt': 'text/plain', '.xml': 'application/xml' };
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let f = u.startsWith(BASE) ? path.join(DIST, u.slice(BASE.length)) : null;
  try { if (f && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch { f = null; }
  if (!f || !f.startsWith(DIST) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  if (/[?&]drip\b/.test(q.url) && f.endsWith('.html')) { drip(r, fs.readFileSync(f)); return; }
  fs.createReadStream(f).pipe(r);
});
// ?drip: the document comes in pieces, as on a line that stops and goes on
async function drip(r, bytes) { for (let i = 0; i < bytes.length; i += 6144) { r.write(bytes.subarray(i, i + 6144)); await new Promise((ok) => setTimeout(ok, 100)); } r.end(); }
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const MIRRORS = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')).film?.mirrors ?? [];
const browser = await chromium.launch({ executablePath: CHROME, args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(lang, [width, height], { query = 'poster', js = true, still = false, noWebgl = false, touch = width < 700 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, javaScriptEnabled: js, reducedMotion: still ? 'reduce' : 'no-preference', hasTouch: touch, isMobile: touch });
  if (noWebgl) await ctx.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : get.call(this, t, ...a); }; });
  await ctx.addInitScript(() => {
    window.__cls = 0; window.__moved = []; window.__heard = [];
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; if (e.value > 0.001) window.__moved.push(`${Math.round(e.startTime)} ms ${e.sources.slice(0, 3).map((x) => `${x.node?.className?.baseVal ?? x.node?.className ?? x.node?.nodeName} ${Math.round(x.previousRect.top)} to ${Math.round(x.currentRect.top)}`).join(', ')}`); }
    }).observe({ type: 'layout-shift', buffered: true });
    for (const t of ['rest', 'step', 'play', 'entry', 'colour', 'os']) addEventListener(`anet:${t}`, (e) => window.__heard.push([t, e.detail.pose ?? e.detail.page ?? e.detail.colour ?? e.detail.id ?? '', e.detail.step ?? '', e.detail.on ?? '']));
  });
  const page = await ctx.newPage(), problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.message));
  const asked = { film: false };                                       // the film may come from its mirrors (config.json), once its key has been pressed
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(ORIGIN) && !/^(data|blob):/.test(u) && !(asked.film && MIRRORS.some((m) => u.startsWith(`${m}assets/film/`)))) problems.push(`foreign request ${u}`); });
  await page.goto(`${ORIGIN}${BASE}${lang}/${query ? `?${query}` : ''}`, { waitUntil: 'load' });
  if (js) await page.waitForTimeout(500);
  return { page, problems, asked, close: () => ctx.close() };
}
const jump = (page, sel, block = 'start') => page.evaluate(([s, b]) => {
  document.documentElement.style.scrollBehavior = 'auto';
  const e = document.querySelector(s), r = e.getBoundingClientRect(), bar = document.querySelector('[data-bar]').offsetHeight;
  scrollTo(0, scrollY + (b === 'start' ? r.top - bar : (r.top + r.bottom - innerHeight - bar) / 2));
}, [sel, block]);
// a picture to look at: it decides nothing, and on a busy machine it may take its time
const shot = (page, name, how = {}) => page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 75, timeout: 90000, ...how }).catch(() => console.log(`      no picture ${name}`));
const heard = (page, type) => page.evaluate((t) => window.__heard.filter((x) => x[0] === t), type);
const until = (page, f, arg = null, ms = 20000) => page.waitForFunction(f, arg, { timeout: ms, polling: 60 }).then(() => true, () => false);

// ---- the page as it lies there: once in every language and window ------------------------------------------------------------
async function layout(lang, size) {
  const [w, h] = size, tag = `${lang} ${w}x${h}`, { page, problems, close } = await open(lang, size);
  // all pictures, the finished places of everything that comes in
  await page.evaluate(async () => {
    for (const i of document.querySelectorAll('main img')) i.loading = 'eager';
    await Promise.all([...document.querySelectorAll('main img')].filter((i) => i.offsetWidth).map((i) => i.decode().catch(() => {})));
    for (const e of document.querySelectorAll('.is-below')) e.classList.remove('is-below');
    await new Promise((ok) => setTimeout(ok, 700));
  });
  const m = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('.vh, .trap, [hidden], noscript, dialog, .slip, .playkeys') && !unseen(e); };
    // for those who listen only (clipped to nothing), and what a narrow window leaves out on purpose
    const unseen = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).clipPath === 'inset(50%)') return true; return e.matches('.sheet__length') && getComputedStyle(e).display === 'none'; };
    const name = (e) => `${e.localName}.${[...e.classList].join('.')} "${e.textContent.trim().slice(0, 24)}"`;
    // words: their size, whether they can be seen, whether a frame cuts them off
    const small = [], lost = [], cut = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode, e = n.parentElement;
      if (!n.textContent.trim() || e.closest('script, style, template, noscript, .vh, [data-bar], dialog, .trap, .slip, .playkeys, .demo__result, [hidden], .signup__say, .signup__thanks, .key__timer, .stage') || unseen(e)) continue;
      const g = document.createRange(); g.selectNodeContents(n);
      const r = [...g.getClientRects()].filter((x) => x.width > 0 && x.height > 0);
      if (!r.length || !seen(e)) { if (!e.closest('.names, details:not([open])')) lost.push(name(e)); continue; }
      const size = parseFloat(getComputedStyle(e).fontSize);
      if (size < 15.9 && !e.closest('.slot-tag')) small.push(`${size} px ${name(e)}`);
      const box = { l: Math.min(...r.map((x) => x.left)), r: Math.max(...r.map((x) => x.right)) };
      if (e.closest('.wall') && matchMedia('(max-width: 37.49em)').matches) continue;            // the strip runs on to the right
      if (box.l < -1 || box.r > W + 1) cut.push(`${name(e)} ${Math.round(box.l)} to ${Math.round(box.r)}`);
      for (let p = e; p && p !== document.body; p = p.parentElement) if (/hidden|clip/.test(getComputedStyle(p).overflowX)) { const q = p.getBoundingClientRect(); if (box.l < q.left - 1.5 || box.r > q.right + 1.5) { cut.push(`${name(e)} in ${p.className}`); break; } }
    }
    // targets that are no links in running text
    const tiny = [...document.querySelectorAll('button, summary, .key, .chip, .wordmark, .lang__link, .foot__links a, input:not([type=radio]):not([type=hidden])')].filter(seen)
      .map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width < 43.5 || r.height < 43.5).map(([e, r]) => `${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    const heads = [...document.querySelectorAll('h1, h2, h3, h4')].map((x) => +x.tagName[1]), jumpy = heads.some((x, i) => i && x > heads[i - 1] + 1);
    // the wall: in a row all pictures are equally high and the last one ends on the margin
    const inner = document.querySelector('.album')?.getBoundingClientRect(), rows = [];
    if (!matchMedia('(max-width: 37.49em)').matches) for (const row of document.querySelectorAll('.wall__row')) {
      const pics = [...row.querySelectorAll('.snap__pic, .wall__room')].map((e) => e.getBoundingClientRect()), hs = [...row.querySelectorAll('.snap__pic'), ...(row.querySelector('.wall__room') ? document.querySelectorAll('.film__still') : [])].map((e) => e.getBoundingClientRect().height);
      if (Math.max(...hs) - Math.min(...hs) > 1.2) rows.push(`heights ${hs.map(Math.round)}`);
      if (row.children.length > 1 && Math.abs(Math.max(...pics.map((r) => r.right)) - row.getBoundingClientRect().right) > 1.2) rows.push('not flush');
    }
    const film = document.querySelector('.film'), room = document.querySelector('.wall__room');
    if (film && room && room.offsetWidth) { const a = film.querySelector('.film__still').getBoundingClientRect(), b = room.getBoundingClientRect(); if (Math.hypot(a.left - b.left, a.right - b.right) > 2) rows.push(`film ${Math.round(a.left - b.left)}, ${Math.round(a.top - b.top)} off its room`); }
    return {
      over: document.documentElement.scrollWidth - W, small, lost, cut, tiny, jumpy, h1: heads.filter((x) => x === 1).length, rows, inner: !!inner,
      noAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length, empty: [...document.querySelectorAll('main img')].filter((i) => i.offsetWidth && !i.naturalWidth).length,
      lang: document.documentElement.lang, cls: window.__cls, moved: window.__moved, height: document.documentElement.scrollHeight,
    };
  });
  check(`${tag}: nothing runs out of the window`, m.over <= 0 && !m.cut.length, `${m.over} px; ${m.cut.slice(0, 4).join(' | ')}`);
  check(`${tag}: every word can be read`, !m.lost.length && !m.small.length, [...m.lost, ...m.small].slice(0, 5).join(' | '));
  check(`${tag}: targets of 44 px`, !m.tiny.length, m.tiny.slice(0, 5).join(' | '));
  check(`${tag}: outline, language, pictures with their words`, m.h1 === 1 && !m.jumpy && m.lang.startsWith(lang) && !m.noAlt && !m.empty, JSON.stringify({ h1: m.h1, jumpy: m.jumpy, lang: m.lang, noAlt: m.noAlt, empty: m.empty }));
  check(`${tag}: the rows of the wall end flush`, m.inner && !m.rows.length, m.rows.join(' | '));
  check(`${tag}: nothing has moved by itself`, m.cls < 0.002, `${m.cls.toFixed(4)}: ${m.moved.join(' | ')}`);
  const off = await posters(page);
  check(`${tag}: the display lies on the display of each poster`, !off.length, off.join(' | '));
  check(`${tag}: no errors, no request to anybody else`, !problems.length, problems.slice(0, 3).join(' | '));
  // a picture of the whole page, to look at
  if (w === 390 || w === 1280) {                      // the whole page, in two pictures: without a graphics chip Chrome has no surface higher than 8192 px
    const height = await page.evaluate(async () => { scrollTo(0, 0); await Promise.all([...document.images].filter((i) => i.offsetWidth).map((i) => i.decode().catch(() => {}))); return document.documentElement.scrollHeight; });
    for (const i of [0, 1]) await shot(page, `${lang}-${w}-${i + 1}`, { fullPage: true, clip: { x: 0, y: i * Math.ceil(height / 2), width: w, height: Math.ceil(height / 2) - i } });
  }
  await close();
}

// Where the browser draws the picture of an area, and where the four corners of its display are: the canvas that lies on it has to be there.
async function posters(page) {
  const bad = [];
  for (const pose of ['hero', 'gesture', 'asks', 'kindred']) {
    await jump(page, `#stage-${pose}`, 'middle');
    await until(page, (p) => { const s = document.querySelector(`#stage-${p}`), n = (s.querySelector('[data-display]')?.dataset.display || '').split(';').filter(Boolean).length; return s.querySelectorAll('.slot__display').length >= n && window.__heard.some((x) => x[0] === 'rest' && x[1] === p); }, pose, 6000);
    await page.waitForTimeout(150);
    const off = await page.evaluate((p) => {
      const slot = document.querySelector(`#stage-${p}`), pic = slot.querySelector('[data-display]'), img = pic.querySelector('img'), b = img.getBoundingClientRect(), iw = +img.getAttribute('width'), ih = +img.getAttribute('height');
      const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100), k = Math.min(b.width / iw, b.height / ih), L = b.left + (b.width - iw * k) * px, T = b.top + (b.height - ih * k) * py;
      const quads = pic.dataset.display.split(';').filter(Boolean).map((q) => q.trim().split(/\s+/).map(Number)), canvas = [...slot.querySelectorAll('.slot__display')].filter((e) => getComputedStyle(e).visibility !== 'hidden');
      if (canvas.length < quads.length) return `${canvas.length} of ${quads.length} displays`;
      const far = canvas.map((e, i) => { const r = e.getBoundingClientRect(), xs = [0, 2, 4, 6].map((j) => L + quads[i][j] * iw * k), ys = [1, 3, 5, 7].map((j) => T + quads[i][j] * ih * k); return Math.max(Math.abs(r.left - Math.min(...xs)), Math.abs(r.right - Math.max(...xs)), Math.abs(r.top - Math.min(...ys)), Math.abs(r.bottom - Math.max(...ys))); });
      return Math.max(...far) > 1.5 ? `${far.map((v) => v.toFixed(1))} px off` : '';
    }, pose);
    if (off) bad.push(`${pose} ${off}`);
  }
  return bad;
}

// ---- the page in use ---------------------------------------------------------------------------------------------------------
// without WebGL, so the scenes play on the display over the posters (?poster would let everything stand as it ends)
async function use(lang, size) {
  const tag = `${lang} ${size[0]} in use`, { page, problems, asked, close } = await open(lang, size, { query: '', noWebgl: true });
  await until(page, () => window.__heard.some((x) => x[0] === 'rest'));
  // Hold A: the key is down, the room is quiet; let go: a line is written, on a slip under the card
  const a = await page.locator('[data-hold-a]').boundingBox();
  await page.mouse.move(a.x + 30, a.y + a.height / 2); await page.mouse.down();
  const quiet = await until(page, () => document.documentElement.classList.contains('is-hushed'));
  const h0 = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.waitForTimeout(700); await page.mouse.up();
  const slip = await until(page, () => { const s = document.querySelector('[data-slip]'); return !s.hidden && s.querySelector('[data-slip-text]').textContent.length > 4 && !document.documentElement.classList.contains('is-hushed'); });
  const h1 = await page.evaluate(() => document.documentElement.scrollHeight);
  check(`${tag}: hold A and talk, let go, and a line is written`, quiet && slip && h0 === h1, JSON.stringify({ quiet, slip, h0, h1 }));
  await page.locator('[data-slip-clear]').click();
  check(`${tag}: "Clear" takes the line away`, await until(page, () => document.querySelector('[data-slip]').hidden, null, 3000));
  // Play: START goes down, the words step back; on a phone the whole window becomes the card (deck.mjs). Escape leads back
  const s = await page.locator('[data-press="start"]').boundingBox();
  await page.mouse.move(s.x + 20, s.y + s.height / 2); await page.mouse.down(); await page.waitForTimeout(90); await page.mouse.up();
  const plays = await until(page, () => document.documentElement.matches('.is-playing, .is-held')), away = await until(page, () => document.documentElement.matches('.is-held') || [...document.querySelectorAll('[data-steps-back]')].every((e) => e.inert && getComputedStyle(e).opacity === '0'), null, 15000);
  await page.waitForTimeout(500); await shot(page, `${lang}-${size[0]}-play`);
  for (let i = 0; i < 4 && await page.evaluate(() => document.documentElement.matches('.is-playing, .is-held')); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
  const back = await until(page, () => !document.documentElement.matches('.is-playing, .is-held') && !document.querySelector('dialog[open]') && [...document.querySelectorAll('[data-steps-back]')].every((e) => !e.inert && getComputedStyle(e).opacity === '1'), null, 5000);
  check(`${tag}: "Play" opens the games, Escape leads back`, plays && away && back, JSON.stringify({ plays, away, back }));
  // the gesture: its three words, one after the other; a press on one plays from there
  await jump(page, '.gesture__scene');
  const steps = await until(page, () => ['hold', 'talk', 'letgo'].every((x) => window.__heard.some((e) => e[0] === 'step' && e[1] === 'gesture' && e[2] === x)), null, 60000);
  await until(page, () => window.__heard.some((e) => e[0] === 'step' && e[1] === 'gesture' && e[3] === false), null, 30000);
  const told = JSON.stringify((await page.evaluate(() => window.__heard)).slice(-12));
  await page.evaluate(() => { window.__heard.length = 0; }); await page.locator('[data-beat="letgo"]').click();
  check(`${tag}: hold, talk, let go; a press on a word plays from there`, steps && await until(page, () => { const e = window.__heard.find((x) => x[0] === 'step'); return e && e[2] === 'letgo'; }, null, 8000), `steps ${steps}, heard ${told}`);
  // the request: the cross key chooses, A answers
  await jump(page, '#asks');
  await until(page, () => window.__heard.some((x) => x[0] === 'rest' && x[1] === 'asks'));
  await page.waitForTimeout(3000);
  await page.locator('[data-card-key="right"]').click();
  const right = await until(page, () => document.querySelector('[data-card-key="right"]').getAttribute('aria-pressed') === 'true', null, 4000);
  await page.locator('[data-asks-demo] [data-card-key="a"]').click();
  check(`${tag}: the request is answered with the keys`, right && await until(page, () => document.querySelector('[data-asks-result]').textContent.length > 4, null, 6000), `choice ${right}`);
  // the booklet: its key, a press on the page, the keyboard
  await jump(page, '#manual');
  const no = () => page.waitForFunction(() => document.querySelector('.book__leaf').hidden, null, { timeout: 6000 }).then(() => page.waitForTimeout(80)).then(() => page.evaluate(() => `${document.querySelector('[data-book-no]').textContent}: ${[...document.querySelectorAll('.page')].filter((x) => getComputedStyle(x).visibility === 'visible').map((x) => x.dataset.page).join()}`)), leaves = [await no()];
  await page.locator('[data-book-turn="1"]').click(); leaves.push(await no());
  const sheet = await page.locator('[data-book-pages]').boundingBox(); await page.mouse.click(sheet.x + sheet.width * 0.8, sheet.y + sheet.height * 0.5); leaves.push(await no());
  await page.focus('[data-book-pages]'); await page.keyboard.press('ArrowLeft'); leaves.push(await no()); await page.keyboard.press('End'); leaves.push(await no()); await page.keyboard.press('Home'); leaves.push(await no());
  const want = size[0] >= 768 ? '1 / 8: 1|2–3 / 8: 2,3|4–5 / 8: 4,5|2–3 / 8: 2,3|8 / 8: 8|1 / 8: 1' : '1 / 8: 1|2 / 8: 2|3 / 8: 3|2 / 8: 2|8 / 8: 8|1 / 8: 1';
  check(`${tag}: the booklet is turned by key, by hand and by keyboard`, leaves.join('|') === want, leaves.join('|'));
  // nine looks, one choice, by keyboard: the small card, the page, both forms
  await jump(page, '#looks');
  await page.focus('#colour-cream'); await page.keyboard.press(' '); await page.keyboard.press('ArrowRight');
  await until(page, () => document.querySelector('.chip.is-shown input')?.value === 'obsidian', null, 5000);
  const hue = await page.evaluate(() => ({ root: document.documentElement.dataset.colour, shown: document.querySelector('.chip.is-shown input')?.value, forms: [...document.forms].filter((f) => /signup/.test(f.id)).map((f) => new FormData(f).get('colour')) }));
  check(`${tag}: a look goes with its small card and both forms`, hue.root === 'obsidian' && hue.shown === 'obsidian' && hue.forms.length === 2 && hue.forms.includes('obsidian'), JSON.stringify(hue));
  // the films, each in a room of its own; nothing of them is fetched before
  for (const name of await page.evaluate(() => [...document.querySelectorAll('[data-film-play]')].map((x) => x.dataset.filmPlay))) {
    const early = await page.evaluate(() => performance.getEntriesByType('resource').some((e) => /\/film\/(?!nine-looks|real-button-loop|first-)[^/]*\.mp4/.test(e.name))), key = `[data-film-play="${name}"]`;
    await jump(page, key, 'middle'); await page.waitForTimeout(300);
    asked.film = true;
    await page.locator(key).click();
    const opened = await until(page, (n) => document.querySelector(`[data-cinema="${n}"]`).open, name, 3000);
    await page.waitForTimeout(500); await shot(page, `${lang}-${size[0]}-film-${name}`);
    await page.keyboard.press('Escape');
    const shut = await until(page, (n) => !document.querySelector(`[data-cinema="${n}"]`).open && document.activeElement.matches(`[data-film-play="${n}"]`), name, 3000);
    check(`${tag}: the film "${name}" opens when asked for, and closes`, (!early || name !== 'feel') && opened && shut, JSON.stringify({ early, opened, shut }));
  }
  // a question opens
  await jump(page, '#questions');
  const q = page.locator('.qa summary').nth(1); await q.click();
  check(`${tag}: a question opens`, await page.evaluate(() => document.querySelectorAll('.qa')[1].open));
  check(`${tag}: no errors`, !problems.length, problems.slice(0, 3).join(' | '));
  await close();
}

// ---- without scripts, with reduced motion, without WebGL -------------------------------------------------------------------------
async function plain(lang, size) {
  const tag = `${lang} ${size[0]}`;
  {
    const { page, close } = await open(lang, size, { js: false, query: '' });
    const m = await page.evaluate(() => ({ field: document.querySelector('#top input[type=email]')?.offsetHeight > 30, form: document.querySelector('#top form')?.action, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, below: document.querySelectorAll('.is-below').length, dead: [...document.querySelectorAll('main button')].filter((b) => b.offsetWidth && getComputedStyle(b).visibility !== 'hidden' && b.type !== 'submit').map((b) => b.className) }));
    check(`${tag}: complete without scripts`, m.field && m.form && m.over <= 0 && !m.below, JSON.stringify(m));
    await close();
  }
  for (const size2 of [[390, 844], [768, 1024], [1280, 720]]) {
    const { page, close } = await open(lang, size2, { query: 'poster&drip', touch: false });
    const [cls, moved] = await page.evaluate(() => [window.__cls, window.__moved]);
    check(`${lang} ${size2[0]}: nothing moves when the document comes in pieces`, cls < 0.002, `${cls.toFixed(4)}: ${moved.join(' | ')}`);
    await close();
  }
  for (const [what, how] of [['reduced motion', { still: true }], ['no WebGL', { noWebgl: true, query: '' }]]) {
    const { page, problems, close } = await open(lang, size, how);
    if (what === 'no WebGL') await until(page, () => document.documentElement.dataset.mode === 'poster', null, 15000);
    await jump(page, '#kindred'); await until(page, () => window.__heard.some((x) => x[0] === 'rest' && x[1] === 'kindred'));
    await page.waitForTimeout(400);
    const m = await page.evaluate(() => ({ mode: document.documentElement.dataset.mode, below: [...document.querySelectorAll('#kindred .is-below')].length, moves: document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).length, steps: window.__heard.filter((x) => x[0] === 'step').length }));
    if (what === 'reduced motion') check(`${tag}: ${what}: everything stands as it ends`, !m.below && !m.moves && !problems.length, JSON.stringify({ ...m, problems }));
    else check(`${tag}: ${what}: the posters stay, the display lies on them`, m.mode === 'poster' && !problems.length, JSON.stringify({ ...m, problems }));
    await close();
  }
}

// ---- the live card -----------------------------------------------------------------------------------------------------------------
async function live(lang, size) {
  const tag = `${lang} ${size[0]} live`, { page, problems, close } = await open(lang, size, { query: 'debug' });
  if (check(`${tag}: the card comes to life`, await until(page, () => document.documentElement.dataset.scene === 'live', null, 180000))) {
    for (const pose of ['gesture', 'asks', 'kindred', 'hero']) {
      await jump(page, `#stage-${pose}`, 'middle');
      check(`${tag}: it stands in "${pose}"`, await until(page, (p) => document.querySelector('[data-live]')?.dataset.stage === p, pose, 120000));
      await shot(page, `${lang}-${size[0]}-live-${pose}`);
    }
  }
  check(`${tag}: no errors`, !problems.length, problems.slice(0, 3).join(' | '));
  await close();
}

const part = (name) => (argv.only ? String(argv.only).split(',').includes(name) : name !== 'live' || argv.live);
for (const lang of LANGS) {
  if (part('layout')) for (const size of WINDOWS) await layout(lang, size);
  if (part('use')) for (const size of [[390, 844], [1280, 720]]) await use(lang, size);
  if (part('plain')) await plain(lang, [1280, 720]);
  if (part('live') && lang === LANGS[0]) await live(lang, [1024, 640]);
}
await browser.close(); server.close();
const bad = results.filter((r) => !r.ok).length;
console.log(`${results.length - bad} of ${results.length} checks passed; pictures in ${path.relative(process.cwd(), OUT) || OUT}`);
process.exit(bad ? 1 : 0);
