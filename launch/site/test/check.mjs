#!/usr/bin/env node
// Quality checks of the built page with Playwright (brief, section 8).
//   node test/check.mjs                 all languages in dist/, widths 320 390 768 1280 1920, plus still, no WebGL, no JS
//   node test/check.mjs --lang=en       one language
//   node test/check.mjs --quick         widths 390 and 1280 only
//   CHROME=<path>                       browser binary (default: the newest headless shell that Playwright has installed)
//   BASE=/ANetCardPCB/card/             the base path the site was built with (default "/")
//   --no-scene                          skip the checks of the live card (Kindred, open view, colours, match, touch, slow start)
//   --posters                           no live card at all (?poster): layout, texts, forms, keys on the still pictures; minutes
//   CHECK_DIR=<dir>                     screenshots and the second build go there: one process per language, side by side
// Screenshots go to .cache/check/. One browser, one page at a time. Exit code 1 when a check fails.
// The live card runs on SwiftShader here (no GPU): frame times and long tasks measured here say nothing about phones.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.resolve(process.env.CHECK_DIR || path.join(ROOT, '.cache/check'));
const argv = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
let BASE = process.env.BASE || '/';
if (!BASE.endsWith('/')) BASE += '/';
const CHROME = process.env.CHROME
  || fs.globSync(path.join(process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache/ms-playwright'), 'chromium_headless_shell-*/*/chrome-headless-shell')).sort((a, b) => +a.match(/shell-(\d+)/)[1] - +b.match(/shell-(\d+)/)[1]).at(-1);
if (!CHROME) { console.error('no browser found: set CHROME, or run npx playwright-core install chromium-headless-shell'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
// Without a service, but with an address, the page offers a ready-made mail instead of the form (README, "Form"). The form
// itself is then checked on a second build that has a service.
const BY_MAIL = !cfg.form.endpoint && /^[^\s[\]@]+@[^\s@]+$/.test(cfg.company.email || '');
const LANGS = (argv.lang ? String(argv.lang).split(',') : cfg.site.languages).filter((l) => fs.existsSync(path.join(DIST, l, 'index.html')));
const WIDTHS = argv.widths ? String(argv.widths).split(',').map(Number) : argv.quick ? [390, 1280] : [320, 390, 768, 1280, 1920];
const HEIGHT = { 320: 640, 390: 844, 768: 1024, 1280: 800, 1920: 1080 };
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); return ok; };

// ---- static server for dist/ under BASE -----------------------------------------------------------------
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.vtt': 'text/vtt' };
// A stand-in for the list service: it asks once for "retry", then accepts (server/core.mjs, MIN_FILL_MS).
const posts = [];
const server = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url === '/list-service') {
    let body = ''; q.on('data', (d) => { body += d; });
    return q.on('end', () => {
      const f = Object.fromEntries(new URLSearchParams(body)); posts.push(f);
      const again = posts.length === 1;
      r.writeHead(again ? 400 : 200, { 'content-type': 'application/json' });
      r.end(JSON.stringify(again ? { ok: false, state: 'invalid', field: 'retry' } : { ok: true, state: 'check-mail' }));
    });
  }
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (!u.startsWith(BASE)) { r.writeHead(404); return r.end(); }
  let f = path.join(DIST, u.slice(BASE.length));
  if (!f.startsWith(DIST)) { r.writeHead(403); return r.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch { /* missing */ }
  if (!fs.existsSync(f)) { r.writeHead(404, { 'content-type': types['.html'] }); return fs.createReadStream(path.join(DIST, '404.html')).pipe(r); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.on('listening', ok));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const url = (p) => ORIGIN + BASE + p;

if (!LANGS.length) { console.error('dist/ has no built language: run node build.mjs first'); process.exit(1); }
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

// What we measure in the page, the same at every width.
async function measure(page) {
  return page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('.vh, [hidden], noscript'); };
    // smallest text: every element with its own text, except the pixel slot tags (12 px pixel face, brief section 3) and the
    // label on generated pictures, which has a step of its own (13 px)
    let small = { size: 99, text: '' };
    const labels = [...document.querySelectorAll('.ai-label')].map((el) => parseFloat(getComputedStyle(el).fontSize));
    for (const el of document.querySelectorAll('body *')) {
      if (!vis(el) || el.closest('.slot-tag, .ai-label, .vh, svg, canvas')) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < small.size) small = { size: fs, text: el.textContent.trim().slice(0, 40), cls: el.className };
    }
    // targets: controls that are not inline links in running text
    const sel = 'button:not([hidden]), .key, .langs__link, .sound, .cross__arm, .panel, .film__play, .chosen__change, .foot__links a, .foot__langs a, .field__input, .wordmark';
    const tiny = [];
    for (const el of document.querySelectorAll(sel)) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) tiny.push(`${(typeof el.className === 'string' && el.className) || el.tagName + ' ' + el.textContent.trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const chk = document.querySelector('.check');
    if (chk && vis(chk)) { const r = chk.getBoundingClientRect(); if (r.height < 43.5) tiny.push(`check ${Math.round(r.width)}x${Math.round(r.height)}`); }
    // characters per line of running text (paragraphs of three lines or more); the lists in two columns and the large text of
    // the beats may be narrower
    const cpl = [], cplList = [];
    for (const el of document.querySelectorAll('.text, .claim__text, .qa__a p, .check__label, .fine, .prose p, .beat__text, .facts li')) {
      if (!vis(el)) continue;
      const rg = document.createRange(); rg.selectNodeContents(el);
      const ys = [...rg.getClientRects()].filter((r) => r.width > 2).map((r) => r.bottom).sort((a, b) => a - b);
      const lines = ys.filter((y, i) => !i || y - ys[i - 1] > 6).length;
      if (lines >= 3) (el.matches('.facts li, .beat__text') ? cplList : cpl).push(Math.round(el.textContent.trim().length / lines));
    }
    // Text that is in the page but nowhere to be seen. Meant to be so: short and long forms in the bar, the opening's key and its
    // notes (they come with the scripts, the first hold, a missing WebGL), the demonstration's keys and its hints for finger or
    // keyboard, the mark and the name of the chosen colour, the numbers of the parts (steps on phones, not for screen readers).
    const alternates = '.vh, [data-bar], [data-try], [data-diary-note], .hero__note, .demo, .panel__chosen, .chosen__name, .part__n, .film, script, style, template, noscript';
    const lost = [], texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const n = texts.currentNode; if (!n.textContent.trim() || n.parentElement.closest(alternates)) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      if (![...rg.getClientRects()].some((r) => r.width > 0 && r.height > 0)) lost.push(n.textContent.trim().slice(0, 40));
    }
    const heads = [...document.querySelectorAll('h1, h2, h3, h4')].map((h) => +h.tagName[1]);
    let skip = null;
    heads.reduce((a, b) => { if (b > a + 1 && !skip) skip = `h${a} -> h${b}`; return b; }, 1);
    const imgs = [...document.querySelectorAll('img')];
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      small, tiny, cpl, cplList, lost, label: labels.length ? Math.min(...labels) : 13,
      h1: document.querySelectorAll('h1').length, skip,
      noAlt: imgs.filter((i) => !i.hasAttribute('alt')).length,
      lang: document.documentElement.lang,
      hreflang: [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((l) => l.hreflang),
      mode: document.documentElement.dataset.mode, why: document.documentElement.dataset.why || '',
      canvas: !!document.querySelector('#stage canvas'),
      cls: document.documentElement.className,
    };
  });
}

async function open(lang, width, { js = true, still = false, noWebgl = false, shot = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: HEIGHT[width] || 900 }, deviceScaleFactor: 1, javaScriptEnabled: js, reducedMotion: still ? 'reduce' : 'no-preference' });
  if (noWebgl) await ctx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : orig.call(this, t, ...a); };
  });
  await ctx.addInitScript(() => {
    window.__cls = 0; window.__lcp = null;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { const e = l.getEntries().at(-1); window.__lcp = { t: e.startTime, el: e.element ? e.element.tagName + '.' + (e.element.className || '') + (e.element.closest('.slot') ? ' (stage)' : '') : '' }; }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  const page = await ctx.newPage();
  const problems = [];
  const foreign = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`));
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url()); });
  await page.goto(url(`${lang}/`) + (js ? (argv.posters && !noWebgl ? '?poster' : '?debug') : ''), { waitUntil: 'networkidle' });
  if (js) await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  if (js) await page.waitForFunction(() => window.__lcp, null, { timeout: 10000 }).catch(() => {});      // a busy machine reports it late
  const m = await measure(page);
  const perf = js ? await page.evaluate(() => ({ cls: window.__cls, lcp: window.__lcp })) : null;
  const tag = `${lang}-${width}${js ? '' : '-nojs'}${still ? '-still' : ''}${noWebgl ? '-nowebgl' : ''}`;
  if (shot) await page.screenshot({ path: path.join(OUT, `${tag}.png`) });
  return { ctx, page, m, perf, problems, foreign, tag };
}

// A screenshot while the stage runs: the software renderer is slow, so the stage is paused for the picture.
async function still(page, file) {
  await page.evaluate(() => { if (window.__anetStage) window.__anetStage.paused = true; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, file), timeout: 180000 }).catch((e) => console.log(`screenshot ${file}: ${e.message.split('\n')[0]}`));
  await page.evaluate(() => { const s = window.__anetStage; if (s) { s.paused = false; s.wake(); } });
}
const toSection = (page, name, off = 0) => page.evaluate(([n, o]) => { const el = document.querySelector(`[data-section="${n}"]`); scrollTo(0, el.getBoundingClientRect().top + scrollY + o * innerHeight); }, [name, off]);
const idle = (page, ms = 200000) => page.waitForFunction(() => { const s = window.__anetStage; return s && s.raf === 0 && !s.api.model.anim; }, null, { timeout: ms, polling: 400 }).then(() => true).catch(() => false);

// The outline of the live card on the window as it was drawn last (px), and what stands around it.
const cardBox = (page) => page.evaluate(() => {
  const s = window.__anetStage, st = s.studio, xs = [], ys = [];
  for (const x of [-0.0446, 0.0446]) for (const y of [-0.0288, 0.0288]) for (const z of [-0.0055, 0.0055]) { const p = st.project(st.card, { x, y, z }); xs.push(p.x); ys.push(p.y + s.barH); }
  const r = (v) => Math.round(v);
  return { left: r(Math.min(...xs)), right: r(Math.max(...xs)), top: r(Math.min(...ys)), bottom: r(Math.max(...ys)), share: +((Math.max(...xs) - Math.min(...xs)) / innerWidth).toFixed(3), bar: r(s.barH), w: innerWidth, h: innerHeight };
});

// The page in use with the posters in place of the live card (?poster), so quick: the opening while A is held, the beats of
// the gesture, the panels by keyboard, the picture beside the form, the film.
async function pageChecks(lang, w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT[w] }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(url(`${lang}/`) + '?poster', { waitUntil: 'networkidle' });
  const tag = `${lang}-${w}-poster`;
  // the opening: the words step back while A is held, and come back with the line in the place of the lead
  const look = () => page.evaluate(() => {
    const o = (s) => { const e = document.querySelector(`#top ${s}`), c = getComputedStyle(e); return c.visibility === 'hidden' ? 0 : +c.opacity; };
    const line = document.querySelector('#top .entry__line');
    const own = JSON.parse(document.querySelector('#anet-data').textContent).hero.demo[0].line;      // in the language of the page
    const quiet = [getComputedStyle(document.querySelector('#top'), '::after').opacity, getComputedStyle(document.querySelector('[data-bar]'), '::before').opacity].map(Number);
    const plain = (x) => x.replace(/[\u00a0\u202f]/g, ' ');
    return { quiet, own: line ? plain(line.textContent) === plain(own) : null, h1: o('.h1'), say: o('.hero__say'), price: o('.hero__price'), key: o('[data-hold-a]'), lead: o('.lead'), line: line ? line.textContent.length * (getComputedStyle(line).visibility === 'visible') : 0, cls: [...document.querySelector('#top').classList].filter((c) => c.startsWith('is-')).join(' ') };
  });
  const key = page.locator('[data-hold-a]');
  await key.scrollIntoViewIfNeeded();
  const box = await key.boundingBox();
  const h0 = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.mouse.move(box.x + 30, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(900);
  const held = await look();
  await page.screenshot({ path: path.join(OUT, `${tag}-held.png`) });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('#top').classList.contains('is-written') && !document.querySelector('#top').classList.contains('is-held'), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1100);                    // the words come back when the card has left their place
  const after = await look();
  await page.screenshot({ path: path.join(OUT, `${tag}-written.png`) });
  check(`${tag} hold A: the words step back, the key stays`, held.cls.includes('is-held') && held.h1 === 0 && held.say === 0 && held.price === 0 && held.key === 1, JSON.stringify(held));
  check(`${tag} hold A: the room and the bar go quiet, and the light comes back`, held.quiet.every((v) => v === 1) && after.quiet.every((v) => v === 0), `held ${held.quiet}, after ${after.quiet}`);
  check(`${tag} let go: the headline is back, the line stands where the lead was`, after.h1 === 1 && after.price === 1 && after.lead === 0 && after.line > 10, JSON.stringify(after));
  check(`${tag} the written line is in the language of the page`, after.own === true, String(after.own));
  const h1 = await page.evaluate(() => document.documentElement.scrollHeight);
  check(`${tag} the written line moves nothing below`, Math.abs(h1 - h0) <= 1, `${h1 - h0}px`);
  // the beats: the one that the card shows has full ink
  const beats = [];
  for (const step of ['hold', 'talk', 'letgo']) {
    await page.evaluate((s) => { const r = document.querySelector(`.beat[data-stage-step="${s}"]`).getBoundingClientRect(); scrollTo(0, scrollY + (r.top + r.bottom) / 2 - innerHeight * 0.55); }, step);
    await page.waitForTimeout(650);
    beats.push(await page.evaluate((s) => { const on = [...document.querySelectorAll('.beat.is-active')].map((e) => e.dataset.stageStep).join(); const c = (e) => getComputedStyle(e).color; const all = [...document.querySelectorAll('.beat .word')]; return { s, on, sec: document.querySelector('.gesture').dataset.step, full: all.filter((e) => c(e) === c(document.querySelector('.gesture'))).length }; }, step));
  }
  check(`${tag} the beat in view has full ink, the others are quiet`, beats.every((b) => b.on === b.s && b.sec === b.s && b.full === 1), JSON.stringify(beats));
  // four colours: radio buttons under four pictures, by keyboard; the picture beside the form and the name in it follow
  await page.focus('#colour-cream');
  await page.keyboard.press(' ');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  const pan = await page.evaluate(() => {
    const p = document.querySelector('#colour-two-tone').closest('.panel');
    const shown = (sel, k) => [...document.querySelectorAll(sel)].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.dataset[k] ?? e.closest('.panel').className.match(/panel--(\S+)/)[1]).join();
    return { checked: document.querySelector('[data-colour-input]:checked')?.value, ring: getComputedStyle(p, '::after').borderTopColor, word: shown('.panel__chosen', 'x'), still: shown('.list__still', 'still'), name: shown('.chosen__name', 'chosen'), form: new FormData(document.getElementById('signup')).get('colour') };
  });
  check(`${tag} the panels answer the arrow keys, with a visible focus ring`, pan.checked === 'two-tone' && !/, 0\)$|transparent/.test(pan.ring) && pan.word === 'two-tone', JSON.stringify(pan));
  check(`${tag} the picture and the name beside the form follow the choice`, pan.still === 'two-tone' && pan.name === 'two-tone' && pan.form === 'two-tone', JSON.stringify(pan));
  // the film: a native player, no video fetched before the reader presses play; without its files no player
  const film = await page.evaluate(() => {
    const v = document.querySelector('[data-film-video]');
    return v ? { controls: v.controls, inline: v.playsInline, preload: v.preload, auto: v.autoplay, track: !!v.querySelector('track[kind=captions][srclang]'), src: v.querySelectorAll('source').length, state: v.readyState, net: performance.getEntriesByType('resource').filter((e) => /\.mp4/.test(e.name)).length } : null;
  });
  check(`${tag} film: ${film ? 'native player, fetched on play only' : 'no files, no player'}`, !film || (film.controls && film.inline && film.preload === 'none' && !film.auto && film.track && film.src === 2 && film.state === 0 && film.net === 0), JSON.stringify(film));
  check(`${tag} no errors`, !problems.length, problems.slice(0, 2).join(' | '));
  await ctx.close();
}

// A slow line: the key is there from the first paint, the script comes 2 s later. A hold that has begun before it counts.
async function earlyCheck(lang) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.route(/\/main-[^/]*\.js$/, async (r) => { await new Promise((ok) => setTimeout(ok, 2000)); await r.continue(); });
  await page.goto(url(`${lang}/`) + '?poster', { waitUntil: 'commit' });
  const key = page.locator('[data-hold-a]');
  await key.waitFor();
  await page.waitForTimeout(500);
  const b = await key.boundingBox();
  await page.mouse.move(b.x + 30, b.y + b.height / 2);
  await page.mouse.down();
  const before = await page.evaluate(() => !!document.querySelector('.hero.is-held'));
  const held = await page.waitForSelector('.hero.is-held', { timeout: 30000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(600);
  await page.mouse.up();
  const written = await page.waitForSelector('.hero.is-written:not(.is-held)', { timeout: 15000 }).then(() => true).catch(() => false);
  check(`${lang} A held before the script has arrived counts`, !before && held && written, `before ${before}, held ${held}, written ${written}`);
  await ctx.close();
}

// Windows between tablet and desk, and low ones (laptops, phones held sideways, 200 per cent): in the opening the headline, the card, the price and the key keep clear of
// each other, and the card comes nearer while A is held; in the request the words between the keys keep clear of both.
// The card in its 4:3 frame: opening x 0.129 to 0.834 and y 0.18 to 0.86, held 0.92 wide (POSES in stage.js). In windows of 8:5 and
// wider the four colours stand in one view under the bar, with name and line beside the card, inside the panel.
async function windowsCheck(lang) {
  const bad = [], apart = [];
  for (const [w, h] of [[640, 400], [667, 375], [844, 390], [1024, 768], [1180, 700], [1280, 640], [1280, 720], [1366, 657], [1536, 730], [1920, 950]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(url(`${lang}/`) + '?poster', { waitUntil: 'networkidle' });
    const rest = await page.evaluate(() => {
      const text = (e) => { const g = document.createRange(); g.selectNodeContents(e); const r = [...g.getClientRects()].filter((c) => c.width); return { r: Math.max(...r.map((c) => c.right)), t: Math.min(...r.map((c) => c.top)), b: Math.max(...r.map((c) => c.bottom)) }; };
      const f = document.querySelector('#stage-hero .slot__frame').getBoundingClientRect(), bar = document.querySelector('[data-bar]').getBoundingClientRect().bottom;
      const card = { l: f.left + f.width * 0.129, w: f.width * 0.705, t: f.top + f.height * 0.18, b: f.top + f.height * 0.86 };
      const h1 = text(document.querySelector('#hero-title')), price = text(document.querySelector('.hero__price')), key = document.querySelector('[data-hold-a] .key__well').getBoundingClientRect();
      return { card, all: [['headline under the bar', h1.t - bar], ['card under the bar', card.t - bar], ['headline to card', card.l - h1.r], ['card to price', price.t - card.b], ['price in the window', innerHeight - price.b], ['key in the window', innerHeight - key.bottom]] };
    });
    for (const [what, v] of rest.all) if (v < 2) bad.push(`${w}x${h} ${what} ${v.toFixed(0)}`);
    const k = await page.locator('[data-hold-a]').boundingBox();
    await page.mouse.move(k.x + 30, k.y + k.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    const held = await page.evaluate(() => {
      const g = document.createRange(); g.selectNodeContents(document.querySelector('[data-hold-label]'));
      const label = Math.max(...[...g.getClientRects()].map((r) => r.right)), key = document.querySelector('[data-hold-a] .key__well').getBoundingClientRect(), a = document.querySelector('[data-stage-hold]').getBoundingClientRect();
      const cw = 0.92 * Math.min(a.width, a.height * 4 / 3), ch = cw * 0.665, cy = a.top + a.height / 2;
      return { w: cw, beside: a.left + a.width / 2 - cw / 2 - label, above: key.top - cy - ch / 2, top: cy - ch / 2 - document.querySelector('[data-bar]').getBoundingClientRect().bottom, foot: innerHeight - cy - ch / 2 };
    });
    await page.mouse.up();
    if (held.w < rest.card.w * 1.1 || Math.max(held.beside, held.above) < 8 || held.top < 0 || held.foot < 0) bad.push(`${w}x${h} held card ${(held.w / rest.card.w).toFixed(2)} of its size, beside the words ${held.beside.toFixed(0)}, above the key ${held.above.toFixed(0)}`);
    if (w < 1024) { await ctx.close(); continue; }              // below, one column: the words stand under the keys and the cards
    await page.evaluate(() => { const e = document.querySelector('#asks'); scrollTo(0, e.getBoundingClientRect().top + scrollY); });
    const gap = await page.waitForFunction(() => {
      const say = [...document.querySelectorAll('.demo__hint > *')].find((e) => getComputedStyle(e).display !== 'none'); const g = document.createRange(); g.selectNodeContents(say); const r = [...g.getClientRects()].filter((c) => c.width);
      if (!r.length) return false;
      const c = document.querySelector('.demo .cross').getBoundingClientRect(), p = getComputedStyle(document.querySelector('.demo .cross'), '::after');
      const ring = c.left + parseFloat(p.left) + parseFloat(p.marginLeft) + parseFloat(p.width), b = document.querySelector('.demo__b .key__well').getBoundingClientRect();
      return { left: Math.min(...r.map((x) => x.left)) - ring, right: b.left - Math.max(...r.map((x) => x.right)) };
    }, null, { timeout: 15000 }).then((x) => x.jsonValue()).catch(() => ({ left: -1, right: -1 }));
    if (Math.min(gap.left, gap.right) < 8) bad.push(`${w}x${h} words between the keys: ${gap.left.toFixed(0)} and ${gap.right.toFixed(0)} px clear`);
    if (w / h >= 1.6) {
      const four = await page.evaluate(() => {
        const all = document.querySelector('.panels').getBoundingClientRect(), room = innerHeight - document.querySelector('[data-bar]').getBoundingClientRect().height;
        const words = [...document.querySelectorAll('.panel')].map((p) => {
          const b = p.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(p.querySelector('.panel__text'));
          const r = [...g.getClientRects()].filter((c) => c.width > 1), pic = p.querySelector('.panel__pic').getBoundingClientRect();
          return { side: Math.min(...r.map((c) => c.left)) - pic.left - pic.width * 0.847, right: b.right - Math.max(...r.map((c) => c.right)), foot: b.bottom - Math.max(...r.map((c) => c.bottom)) };
        });
        return { over: all.height - room, low: room < 550, side: Math.min(...words.map((x) => x.side)), right: Math.min(...words.map((x) => x.right)), foot: Math.min(...words.map((x) => x.foot)) };
      });
      if ((four.over > 1 && !four.low) || four.side < 4 || four.right < 4 || four.foot < 2) apart.push(`${w}x${h} ${JSON.stringify(four)}`);
    }
    await ctx.close();
  }
  check(`${lang} laptop and low windows: nothing lies on the card, the held card is nearer`, !bad.length, bad.slice(0, 6).join(' | '));
  check(`${lang} wide windows: four colours in one view, the names beside the cards`, !apart.length, apart.slice(0, 4).join(' | '));
}

// Phones as they are, with the bars of the browser, upright and sideways: the A key stands on the first screen, and it stays where it is when the line
// is written.
async function phonesCheck(lang) {
  const bad = [];
  for (const [w, h] of [[360, 616], [375, 667], [390, 664], [390, 844], [412, 732], [430, 739], [667, 375], [844, 390]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.goto(url(`${lang}/`) + '?poster', { waitUntil: 'networkidle' });
    const at = () => page.evaluate(() => document.querySelector('[data-hold-a] .key__well').getBoundingClientRect().toJSON());
    const k = await at();
    if (k.bottom > h) bad.push(`${w}x${h} the key ends ${(k.bottom - h).toFixed(0)} px below the window`);
    await page.mouse.move(k.x + 30, k.y + 30);
    await page.mouse.down();
    await page.waitForTimeout(500);
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector('#top').classList.contains('is-written') && !document.querySelector('#top').classList.contains('is-held'), null, { timeout: 15000 }).catch(() => bad.push(`${w}x${h} no line`));
    const k1 = await at();
    if (Math.abs(k1.top - k.top) > 1) bad.push(`${w}x${h} the key moved by ${(k1.top - k.top).toFixed(0)} px`);
    await ctx.close();
  }
  check(`${lang} phones with the browser's bars: the A key is on the first screen and stays there`, !bad.length, bad.slice(0, 6).join(' | '));
}

// Posters: the frame of the pose stands in the middle of its area, where the live card will be, and the drawn display lies on the
// display of the picture, also after the window has changed its size (a turned phone).
async function posterChecks(lang) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(url(`${lang}/`) + '?poster', { waitUntil: 'networkidle' });
  const bad = []; let seen = 0;
  for (const [w, h] of [[1280, 800], [390, 844], [844, 390], [820, 1180], [1280, 800]]) {
    await page.setViewportSize({ width: 200, height: 200 });
    await page.setViewportSize({ width: w, height: h });
    for (const pose of ['hero', 'gesture', 'asks', 'kindred', 'privacy', 'inside']) {
      await page.evaluate((s) => document.querySelector(`#stage-${s}`)?.scrollIntoView({ block: 'center' }), pose);
      await page.waitForFunction((s) => {          // the picture is there, and each of its displays is drawn
        const pic = document.querySelector(`#stage-${s} .slot__poster`); if (!pic) return true;
        const img = pic.querySelector('img'), quads = (pic.dataset.display || '').split(';').filter(Boolean).length;
        return img.complete && img.naturalWidth && [...pic.parentElement.querySelectorAll('.slot__display')].filter((e) => getComputedStyle(e).visibility === 'visible').length >= quads;
      }, pose, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(100);
      const off = await page.evaluate((s) => {
        const pic = document.querySelector(`#stage-${s} .slot__poster`); if (!pic) return null;
        const img = pic.querySelector('img'), b = img.getBoundingClientRect(), a = pic.parentElement.getBoundingClientRect(), iw = +img.getAttribute('width'), ih = +img.getAttribute('height');
        const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100), k = Math.min(b.width / iw, b.height / ih);
        const L = b.left + (b.width - iw * k) * px, T = b.top + (b.height - ih * k) * py;                      // where the browser draws the picture
        const f = (pic.dataset.frame || '0 0 1 1').split(' ').map(Number);
        const mid = Math.max(Math.abs(L + (f[0] + f[2]) / 2 * iw * k - (a.left + a.right) / 2), Math.abs(T + (f[1] + f[3]) / 2 * ih * k - (a.top + a.bottom) / 2));
        const quads = (pic.dataset.display || '').split(';').filter(Boolean).map((q) => q.trim().split(/\s+/).map(Number));
        const over = [...pic.parentElement.querySelectorAll('.slot__display')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e, i) => {
          const r = e.getBoundingClientRect(), xs = [0, 2, 4, 6].map((j) => L + quads[i][j] * iw * k), ys = [1, 3, 5, 7].map((j) => T + quads[i][j] * ih * k);
          return Math.max(Math.abs(r.left - Math.min(...xs)), Math.abs(r.right - Math.max(...xs)), Math.abs(r.top - Math.min(...ys)), Math.abs(r.bottom - Math.max(...ys)));
        });
        return { mid, over, quads: quads.length };
      }, pose);
      if (!off) continue;
      seen += off.over.length;
      if (off.mid > 1.5 || off.over.length < off.quads || off.over.some((v) => v > 1.5)) bad.push(`${w}x${h} ${pose}: frame ${off.mid.toFixed(1)} px off the middle, display ${off.over.map((v) => v.toFixed(1)).join(', ') || 'not drawn'} px off`);
    }
  }
  check(`${lang} posters stand where the live card will be, the display lies on them after resizing`, !bad.length && seen > 0, bad.slice(0, 5).join(' | ') || `${seen} displays measured`);
  await ctx.close();
}

// The form with a connected service that takes the first message for a machine's and asks for it again.
let served = null;      // the folder of the build with a service
async function formChecks(lang) {
  if (!served) {
    served = DIST;
    if (BY_MAIL) {
      served = path.join(OUT, 'form');
      execFileSync(process.execPath, [path.join(ROOT, 'build.mjs'), '--draft'], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, BASE, OUT_DIR: served, FORM_ENDPOINT: 'https://list.example.org/join' } });
    }
  }
  const html = fs.readFileSync(path.join(served, lang, 'index.html'), 'utf8')
    .replace(/"endpoint":"[^"]*"/, `"endpoint":"${ORIGIN}/list-service"`).replace(/(<button[^>]*?) disabled(?:="[^"]*")?([^>]*data-submit)/, '$1$2');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, bypassCSP: true });
  const page = await ctx.newPage();
  await page.route((u) => u.pathname === `${BASE}${lang}/`, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  posts.length = 0;
  await page.goto(url(`${lang}/`) + '?poster', { waitUntil: 'domcontentloaded' });
  const ready = await page.waitForFunction(() => document.getElementById('signup').noValidate, null, { timeout: 90000 }).then(() => true).catch(() => false);
  if (!check(`${lang} form: the script takes it over`, ready)) { await ctx.close(); return; }      // otherwise the browser would send it by itself
  if (BY_MAIL) {      // the fields and their messages, which the published page does not show yet
    const miss = await page.evaluate(() => { document.getElementById('signup').requestSubmit(); return [...document.querySelectorAll('#signup [aria-invalid="true"]')].length; });
    check(`${lang} form: names what is missing`, miss === 2 && !posts.length, `${miss} fields marked, ${posts.length} messages`);
  }
  await page.evaluate(() => { document.getElementById('email').value = 'name@example.com'; document.getElementById('consent').checked = true; document.getElementById('signup').requestSubmit(); });
  await page.waitForFunction(() => document.getElementById('signup').classList.contains('is-sent'), null, { timeout: 60000 }).catch(() => {});
  const st = await page.evaluate(() => ({ sent: document.getElementById('signup').classList.contains('is-sent'), text: document.querySelector('[data-form-status]').textContent }));
  const t = posts.map((f) => +f.elapsed);
  check(`${lang} form: waits a second, sends again when the service asks for it`, posts.length === 2 && t[0] >= 1000 && t[1] > t[0] && st.sent && st.text.includes('name@example.com'), `${posts.length} messages, elapsed ${t.join(' and ')} ms, "${st.text.slice(0, 60)}"`);
  check(`${lang} form: sends the version of the consent text`, posts.every((f) => f.consent_version === cfg.form.consentVersion && f.language === lang), JSON.stringify(posts[0] || {}));
  await ctx.close();
}

// The live card through the page: Kindred, the open view, the colours, idle, the poster against the first frame.
async function sceneChecks(lang) {
  for (const w of lang === LANGS[0] ? [1280, 390] : [1280]) {
    if (!WIDTHS.includes(w) && !argv.quick) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT[w] }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
    await page.goto(url(`${lang}/`) + '?debug', { waitUntil: 'networkidle' });
    const tag = `${lang}-${w}`;
    const live = await page.waitForFunction(() => document.documentElement.dataset.scene === 'live', null, { timeout: 60000 }).then(() => true).catch(() => false);
    if (!check(`${tag} scene: live`, live)) { await ctx.close(); continue; }
    await idle(page);
    // idle: nothing moves, nothing is drawn
    const n0 = await page.evaluate(() => { const s = window.__anetStage; s.__n = 0; const u = s.update.bind(s); s.update = (...a) => { s.__n++; return u(...a); }; return s.__n; });
    await page.waitForTimeout(2000);
    const n1 = await page.evaluate(() => window.__anetStage.__n);
    check(`${tag} scene: idle draws nothing`, n1 - n0 === 0, `${n1 - n0} updates in 2 s`);
    // the opening: a big card; while A is held it comes nearer and stays complete
    const c0 = await cardBox(page), want = w >= 1024 ? 0.52 : 0.9;
    check(`${tag} scene: the card takes ${want * 100} % of the window or more`, c0.share >= want && c0.left >= 0 && c0.right <= c0.w, JSON.stringify(c0));
    {
      const key = page.locator('[data-hold-a]');
      await key.scrollIntoViewIfNeeded();
      const b = await key.boundingBox();
      await page.mouse.move(b.x + 30, b.y + b.height / 2);
      await page.mouse.down();
      await page.waitForFunction(() => window.__anetStage.hold?.x > 0.985, null, { timeout: 120000, polling: 300 }).catch(() => {});
      const c1 = await cardBox(page);
      await still(page, `${tag}-scene-held.png`);
      await page.mouse.up();
      check(`${tag} scene: held, the card comes nearer and stays complete`, c1.right - c1.left > c0.right - c0.left && c1.left >= 0 && c1.right <= c1.w && c1.top >= c1.bar && c1.bottom <= c1.h, JSON.stringify(c1));
      await page.waitForFunction(() => window.__anetStage.hold?.x < 0.015 && !document.querySelector('#top').classList.contains('is-held'), null, { timeout: 120000, polling: 300 }).catch(() => {});
    }
    // Kindred: the cards touch, the lights run over, 7316 on both, both A, one face
    await toSection(page, 'kindred', 0.04);
    const kin = await page.waitForFunction(() => { const m = window.__anetStage.api.model; return m.kin.phase === 'one' && m.kin.t >= 1; }, null, { timeout: 600000, polling: 500 }).then(() => true).catch(() => false);
    const ks = await page.evaluate(() => { const s = window.__anetStage, m = s.api.model; return { phase: m.kin.phase, d1: m.d.page, d2: m.d2?.page, card2: s.studio.holder2.visible, touch: s.two.touchT >= 0, a1: s.two.fired.has('a1'), a2: s.two.fired.has('a2') }; });
    check(`${tag} scene: Kindred plays to one face`, kin && ks.d1 === 'kindredLeft' && ks.d2 === 'kindredRight' && ks.card2 && ks.touch && ks.a1 && ks.a2, JSON.stringify(ks));
    await idle(page);
    await still(page, `${tag}-scene-kindred.png`);
    // the open view, labels point to the parts: on wide screens the card is open when the area fills the window, on phones it
    // opens with the steps of the parts list
    await toSection(page, 'inside', 0);
    if (w < 1024) await page.evaluate(() => { const el = document.querySelector('[data-section="inside"] [data-stage-step="board"]'); scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.55 + el.offsetHeight / 2); });
    await page.waitForFunction(() => window.__anetStage.studio.card.openAmount > 0.6, null, { timeout: 300000, polling: 400 }).catch(() => {});
    await idle(page);
    const op = await page.evaluate(() => { const s = window.__anetStage; return { open: +s.studio.card.openAmount.toFixed(2), labels: document.querySelectorAll('.stage__label.is-shown').length, on: document.querySelector('.stage__labels')?.classList.contains('is-on'), current: document.querySelector('.stage__label.is-current')?.textContent }; });
    check(`${tag} scene: the card opens, labels point to the parts`, op.open > 0.6 && op.on && op.labels >= 1, JSON.stringify(op));
    await still(page, `${tag}-scene-inside.png`);
    // colours: four photographs; the choice changes the live card of the other sections and goes with the form
    await toSection(page, 'colours', 0.02);
    // Lilac gray: Smoke's translucent shell is drawn in Kindred already, and it takes minutes on the software renderer
    await page.locator('label[for="colour-lilac-grey"]').click();
    await toSection(page, 'asks', 0.02);
    await page.waitForFunction(() => window.__anetStage.studio.card.palette.name === 'lilac', null, { timeout: 60000, polling: 400 }).catch(() => {});
    await idle(page);
    const co = await page.evaluate(() => ({ card: window.__anetStage.studio.card.palette.name, form: new FormData(document.getElementById('signup')).get('colour'), shown: [...document.querySelectorAll('.chosen__name')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.dataset.chosen).join() }));
    check(`${tag} scene: colour changes the card and goes with the form`, co.card === 'lilac' && co.form === 'lilac-grey' && co.shown === 'lilac-grey', JSON.stringify(co));
    await still(page, `${tag}-scene-colour.png`);
    // the request: the cross key of the 3D card follows the page
    await toSection(page, 'asks', 0.02);
    await idle(page);
    await page.locator('#stage-asks').focus();
    await page.keyboard.down('ArrowRight');
    // the software renderer can take a second per frame: wait for the key, not for a time
    await page.waitForFunction(() => window.__anetStage.studio.card.keys.right > 0.5, null, { timeout: 30000, polling: 200 }).catch(() => {});
    const cross = await page.evaluate(() => window.__anetStage.studio.card.keys.right);
    await page.keyboard.up('ArrowRight');
    check(`${tag} scene: the 3D cross key follows the arrow keys`, cross > 0.5, cross.toFixed(2));
    check(`${tag} scene: no errors`, !problems.length, problems.slice(0, 3).join(' | '));
    await ctx.close();
  }
  // the poster and the first live frame are the same picture (the change is not seen)
  {
    const fixTime = () => { const D = Date; globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(2026, 11, 24, 21, 4, 0); } static now() { return D.now(); } }; };
    const grab = async (js) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: js, deviceScaleFactor: 1 });
      await ctx.addInitScript(fixTime);
      const page = await ctx.newPage();
      await page.goto(url(`${lang}/`) + '?debug', { waitUntil: 'networkidle' });
      if (js) { await page.waitForFunction(() => document.documentElement.dataset.scene === 'live', null, { timeout: 60000 }).catch(() => {}); await idle(page); await page.waitForTimeout(700); } else await page.waitForTimeout(400);
      const r = await page.evaluate(() => { const b = document.querySelector('#stage-hero').getBoundingClientRect(); const x = Math.max(0, Math.round(b.left)), y = Math.max(0, Math.round(b.top)); return { x, y, w: Math.round(Math.min(b.right, innerWidth)) - x, h: Math.round(Math.min(b.bottom, innerHeight)) - y }; });
      // the area above the slot note: the note is there only without JavaScript
      const shot = await page.screenshot({ clip: { x: r.x, y: r.y, width: r.w, height: Math.round(r.h * 0.85) } });
      const px = await page.evaluate(async (b64) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        return Array.from(g.getImageData(0, 0, c.width, c.height).data);
      }, shot.toString('base64'));
      await ctx.close();
      return px;
    };
    const a = await grab(false), b = await grab(true);
    let sum = 0, big = 0, n = 0;
    for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); sum += d; n++; if (d > 24) big++; }
    check(`${lang}-1280 poster and first live frame match`, sum / n < 4 && big / n < 0.03, `mean ${(sum / n).toFixed(2)} levels, ${(100 * big / n).toFixed(2)} % of pixels differ by more than 24`);
  }
  if (lang !== LANGS[0]) return;
  // touch: hold A with a finger
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(url(`${lang}/`) + '?debug', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.documentElement.dataset.scene === 'live', null, { timeout: 60000 }).catch(() => {});
    const key = page.locator('[data-hold-a]');
    await key.scrollIntoViewIfNeeded();
    const b = await key.boundingBox();
    const cdp = await ctx.newCDPSession(page);
    const pt = [{ x: b.x + 30, y: b.y + b.height / 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt });
    await page.waitForTimeout(400);
    const down = await page.evaluate(() => document.querySelector('[data-hold-a]').classList.contains('is-down'));
    await page.waitForTimeout(600);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForFunction(() => document.querySelectorAll('[data-diary] .entry').length > 0 && !document.querySelector('[data-diary] .is-typing'), null, { timeout: 20000 }).catch(() => {});
    const n = await page.evaluate(() => document.querySelectorAll('[data-diary] .entry').length);
    check(`${lang}-390-touch hold A with a finger writes a line`, down && n === 1, `down ${down}, entries ${n}`);
    await ctx.close();
  }
  // slow start: a 4G network (150 ms, 1.6 Mbit/s); the poster is the largest element, A works before the live card
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(() => { window.__lcp = null; new PerformanceObserver((l) => { const e = l.getEntries().at(-1); window.__lcp = { t: e.startTime, el: e.element ? e.element.tagName + '.' + (e.element.className || '') : '' }; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 });
    await page.goto(url(`${lang}/`) + '?debug', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!document.querySelector('[data-try]:not([hidden])'), null, { timeout: 30000 }).catch(() => {});
    const early = await page.evaluate(() => document.documentElement.dataset.scene || 'poster');
    const key = page.locator('[data-hold-a]');
    await key.scrollIntoViewIfNeeded();
    const b = await key.boundingBox();
    await page.mouse.move(b.x + 30, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up();
    await page.waitForFunction(() => document.querySelectorAll('[data-diary] .entry').length > 0, null, { timeout: 20000 }).catch(() => {});
    const n = await page.evaluate(() => document.querySelectorAll('[data-diary] .entry').length);
    await page.waitForFunction(() => document.documentElement.dataset.scene === 'live', null, { timeout: 90000 }).catch(() => {});
    const lcp = await page.evaluate(() => window.__lcp);
    const t = await page.evaluate(() => performance.now());
    check(`${lang}-390-4g poster first, A works before the live card`, n === 1 && lcp && /slot__img/.test(lcp.el), `scene at A: ${early}; LCP ${lcp ? Math.round(lcp.t) + ' ms ' + lcp.el : 'none'} (network throttled, CPU not); live after ${Math.round(t)} ms`);
    await ctx.close();
  }
}

for (const lang of LANGS) {
  for (const w of WIDTHS) {
    const { ctx, page, m, perf, problems, foreign, tag } = await open(lang, w);
    check(`${tag} no errors`, !problems.length, problems.slice(0, 3).join(' | '));
    check(`${tag} no text is lost at this width`, !m.lost.length, m.lost.slice(0, 6).join(' | '));
    check(`${tag} no third-party requests`, !foreign.length, foreign.slice(0, 3).join(' '));
    check(`${tag} no horizontal overflow`, m.overflow <= 0, `${m.overflow}px`);
    check(`${tag} text >= 16 px, picture label >= 13 px`, m.small.size >= 16 && m.label >= 13, `${m.small.size}px "${m.small.text}" ${m.small.cls || ''}, label ${m.label}px`);
    check(`${tag} targets >= 44 px`, !m.tiny.length, m.tiny.slice(0, 4).join(', '));
    if (w >= 1280) check(`${tag} 40..75 characters a line, 26..75 in narrow columns`, m.cpl.every((c) => c >= 40 && c <= 75) && m.cplList.every((c) => c >= 26 && c <= 75), `min ${Math.min(...m.cpl)} max ${Math.max(...m.cpl)} median ${m.cpl.sort((a, b) => a - b)[m.cpl.length >> 1]}; narrow columns min ${Math.min(...m.cplList)}`);
    check(`${tag} one h1, no skipped heading level`, m.h1 === 1 && !m.skip, `h1 ${m.h1} ${m.skip || ''}`);
    check(`${tag} every img has alt`, m.noAlt === 0, `${m.noAlt}`);
    check(`${tag} lang and hreflang`, m.lang.startsWith(lang) && ['en', 'fr', 'es', 'x-default'].every((h) => m.hreflang.includes(h)), `${m.lang} ${m.hreflang.join(',')}`);
    check(`${tag} CLS < 0.02`, perf.cls < 0.02, perf.cls.toFixed(4));
    check(`${tag} LCP element`, !!perf.lcp, perf.lcp ? `${perf.lcp.el} at ${Math.round(perf.lcp.t)} ms (unthrottled)` : 'none');
    if (!argv.posters && (w === 1280 || w === 390)) {
      // the live card: drawn in the hero's area, its poster faded under it
      const live = await page.waitForFunction(() => document.documentElement.dataset.scene === 'live', null, { timeout: 60000 }).then(() => true).catch(() => false);
      const lv = await page.evaluate(() => ({ canvas: !!document.querySelector('#stage canvas'), slot: document.querySelector('#stage-hero')?.hasAttribute('data-live'), label: document.querySelector('#stage')?.getAttribute('aria-label') || '' }));
      check(`${tag} live card drawn, poster under it`, live && lv.canvas && lv.slot && lv.label.length > 0, JSON.stringify(lv));
      // hold A: the key goes down, the card listens, a line is written beside the card
      const key = page.locator('[data-hold-a]');
      await key.scrollIntoViewIfNeeded();
      const box = await key.boundingBox();
      await page.mouse.move(box.x + 30, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(250);
      const down = await page.evaluate(() => document.querySelector('[data-hold-a]').classList.contains('is-down'));
      await page.waitForTimeout(700);
      const held3d = await page.evaluate(() => { const s = window.__anetStage; return s ? { a: s.studio.card.keys.a, leds: s.studio.card.leds.slice(0, 5).reduce((x, y) => x + y, 0), page: s.api.display.page } : null; });
      check(`${tag} hold A: the 3D key is down, the lights answer, the talk page runs`, held3d && held3d.a > 0.9 && held3d.leds > 0.5 && held3d.page === 'talk', JSON.stringify(held3d));
      await page.mouse.up();
      await page.waitForFunction(() => document.querySelectorAll('[data-diary] .entry').length > 0 && !document.querySelector('[data-diary] .is-typing'), null, { timeout: 8000 }).catch(() => {});
      await page.waitForFunction(() => document.querySelector('[data-display-live]').textContent.length > 0, null, { timeout: 4000 }).catch(() => {});
      const after = await page.evaluate(() => ({ n: document.querySelectorAll('[data-diary] .entry').length, live: document.querySelector('[data-display-live]').textContent }));
      check(`${tag} hold A writes a line`, down && after.n === 1 && after.live.length > 0, `down ${down}, entries ${after.n}, live "${after.live.slice(0, 50)}"`);
      // keyboard: Space on the focused key
      await key.focus();
      await page.keyboard.down(' ');
      await page.waitForTimeout(600);
      await page.keyboard.up(' ');
      await page.waitForFunction(() => document.querySelectorAll('[data-diary] .entry').length > 1, null, { timeout: 8000 }).catch(() => {});
      check(`${tag} Space holds A`, await page.evaluate(() => document.querySelectorAll('[data-diary] .entry').length === 2));
      // the request: the card takes the arrow keys only while it has focus; Deny is chosen at the start
      const card = page.locator('#stage-asks');
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await card.focus();
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(150);
      const choice = await page.evaluate(() => document.querySelector('[data-display-live]').textContent);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const res = await page.evaluate(() => document.querySelector('[data-asks-result]').textContent);
      check(`${tag} request: arrows choose, A confirms`, choice.length > 0 && res.length > 0, `"${choice.slice(0, 40)}" / "${res.slice(0, 40)}"`);
      // no service: a ready-made mail to the company with the chosen colour; without an address the form says it is closed
      if (BY_MAIL) {
        const mail = () => page.evaluate(() => { const u = new URL(document.querySelector('#signup [data-mail]').href); return { to: u.pathname, subject: u.searchParams.get('subject'), body: u.searchParams.get('body') }; });
        const colour = await page.evaluate(() => { const i = document.querySelector('[data-colour-input][value="smoke"]'); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); return JSON.parse(document.getElementById('anet-data').textContent).colours.smoke; });
        const m2 = await mail();
        const text = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/copy', `${lang}.json`), 'utf8')).form;
        check(`${tag} list by mail: address, subject, colour and words of the consent`, m2.to === cfg.company.email && m2.subject === text.byMail.subject && m2.body.includes(colour) && m2.body.includes(text.consent) && !/[{}]/.test(m2.body), JSON.stringify(m2).slice(0, 160));
        const seen = await page.evaluate((a) => document.querySelector('.form__address').innerText.includes(a) && !document.querySelector('#signup input:not([name=colour])'), cfg.company.email);
        check(`${tag} list by mail: the address can be read, no field that saves nothing`, seen);
      } else if (!cfg.form.endpoint) {
        await page.locator('#signup [data-submit]').scrollIntoViewIfNeeded();
        const said = await page.evaluate(() => document.querySelector('[data-form-status]').textContent);
        await page.locator('#signup [data-submit]').click();
        const errs = await page.evaluate(() => [...document.querySelectorAll('#signup [aria-invalid="true"]')].length);
        await page.fill('#email', 'name@example.com');
        await page.check('#consent');
        await page.locator('#signup [data-submit]').click();
        const st = await page.waitForFunction(() => document.querySelector('[data-form-status]').textContent, null, { timeout: 15000 }).then((x) => x.jsonValue()).catch(() => '');      // set in the next frame
        check(`${tag} form checks and says it is not connected`, errs === 2 && said.length > 0 && st.startsWith(said) && st.length > said.length, `errors ${errs}, status "${said}" then "${st}"`);
      }
      const sound = await page.evaluate(() => document.querySelector('[data-sound]')?.getAttribute('aria-pressed'));
      check(`${tag} sound off by default`, sound === 'false', sound);
    }
    await ctx.close();
  }
  for (const w of WIDTHS.filter((v) => v === 390 || v === 1280)) await pageChecks(lang, w);
  if (lang === LANGS[0]) { await earlyCheck(lang); await posterChecks(lang); }
  await windowsCheck(lang); await phonesCheck(lang);
  await formChecks(lang);
  if (!argv['no-scene'] && !argv.posters) await sceneChecks(lang);
  // reduced motion: still pictures, no canvas
  {
    const { ctx, m, problems, tag } = await open(lang, 390, { still: true });
    check(`${tag} reduced motion: posters, no canvas`, m.mode === 'poster' && !m.canvas && !problems.length, `mode ${m.mode}, canvas ${m.canvas} ${problems[0] || ''}`);
    await ctx.close();
  }
  // no WebGL: posters, a note, no errors
  {
    const { ctx, page, problems, tag } = await open(lang, 1280, { noWebgl: true });
    // the renderer's own context is the test (no probe context at load): wait until the scene has given up
    await page.waitForFunction(() => document.documentElement.dataset.why === 'no-webgl', null, { timeout: 60000, polling: 300 }).catch(() => {});
    const m = await page.evaluate(() => ({ why: document.documentElement.dataset.why, canvas: !!document.querySelector('#stage canvas') }));
    const note = await page.evaluate(() => !document.querySelector('[data-no-webgl]').hidden);
    check(`${tag} no WebGL: posters and a note`, m.why === 'no-webgl' && !m.canvas && note && !problems.length, `why ${m.why}, note ${note} ${problems[0] || ''}`);
    await ctx.close();
  }
  // the bar at every phone and tablet width: nothing runs out of the window, the call keeps a visible word and a name
  {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 800 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(url(`${lang}/`), { waitUntil: 'networkidle' });
    const bad = [];
    for (const w of [320, 340, 360, 375, 390, 400, 414, 416, 428, 430, 450, 470, 480, 520, 600, 700, 767, 768, 800, 900, 1023]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.waitForTimeout(60);
      const r = await page.evaluate(() => {
        const bar = document.querySelector('[data-bar]');
        const over = [...bar.querySelectorAll(':not(.nb)')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 0.5; }).map((e) => e.className || e.tagName);
        const cta = bar.querySelector('.bar__cta');
        const word = [...cta.querySelectorAll('.key__label > span')].some((s) => { const b = s.getBoundingClientRect(); return b.width > 4 && getComputedStyle(s).display !== 'none' && !s.closest('.vh'); });
        const lab = cta.querySelector('.bar__cta-long');
        return { sw: document.documentElement.scrollWidth, iw: innerWidth, over, word, name: (lab?.textContent || '').trim().length > 0 && getComputedStyle(lab).display !== 'none', wrap: bar.querySelector('.bar__in').getBoundingClientRect().height };
      });
      if (r.sw > r.iw || r.over.length || !r.word || !r.name) bad.push(`${w}: scroll ${r.sw}/${r.iw} ${r.over.slice(0, 2).join(',')} word ${r.word} name ${r.name}`);
    }
    check(`${lang} bar fits 320..1023 px, its call has a word and a name`, !bad.length, bad.slice(0, 4).join(' | '));
    await ctx.close();
  }
  // no JavaScript: text, pictures and the form are plain HTML
  for (const w of [320, 1280]) {
    const { ctx, page, m, tag } = await open(lang, w, { js: false });
    const s = await page.evaluate(() => ({
      nojs: document.documentElement.classList.contains('no-js'),
      example: document.querySelectorAll('[data-diary] .entry').length,
      holdHidden: (() => { const t = document.querySelector('[data-try]'); return !!t && getComputedStyle(t).display === 'none'; })(),
      form: (() => { const f = document.getElementById('signup'); const m = f && f.querySelector('[data-mail]'); return f && (m ? f.method === 'dialog' && m.href.startsWith('mailto:') : f.method === 'post' && (f.getAttribute('action') || f.querySelector('[data-submit]').disabled)); })(),
      colourInForm: [...document.querySelectorAll('input[name=colour]')].every((i) => i.form && i.form.id === 'signup'),
      posters: [...document.querySelectorAll('.slot__poster img')].every((i) => i.getAttribute('src')),
    }));
    check(`${tag} no JS: no text is lost`, !m.lost.length, m.lost.slice(0, 6).join(' | '));
    check(`${tag} no JS: complete page`, s.nojs && s.example === 1 && s.holdHidden && s.form && s.colourInForm && s.posters && m.overflow <= 0, JSON.stringify(s));
    await ctx.close();
  }
  // small pages
  for (const p of [`${lang}/privacy/`, `${lang}/list/check-mail/`, `${lang}/list/closed/`]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const r = await page.goto(url(p));
    check(`${p} exists`, r.status() === 200, String(r.status()));
    await ctx.close();
  }
  // the company: name and address in the foot and on the privacy page; a line ends after a comma of the address, never inside a part
  const { name, address } = cfg.company;
  const parts = /^\[/.test(address) ? [] : address.split(', ');
  const wrong = [];
  for (const w of [320, 390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(url(`${lang}/privacy/`));
    wrong.push(...(await page.evaluate(([name, parts, w]) => {
      const flat = (t) => t.replace(/\u00A0/g, ' ');
      const out = [];
      for (const [where, el] of [['foot', document.querySelector('.foot address')], ['notice', [...document.querySelectorAll('.prose p')].find((p) => flat(p.textContent).includes(name))]]) {
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), at = [];
        for (let n; (n = walk.nextNode());) for (let i = 0; i < n.length; i++) at.push([n, i]);
        const text = flat(at.map(([n, i]) => n.data[i]).join(''));
        if (!text.includes(name) || /[[\]{}]/.test(text)) out.push(`${where}@${w} "${text.slice(0, 60)}"`);
        for (const p of parts) {
          const s = text.indexOf(p);
          if (s < 0) { out.push(`${where}@${w} without "${p}"`); continue; }
          const tops = at.slice(s, s + p.length).map(([n, i]) => { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); return Math.round(r.getBoundingClientRect().bottom); });
          if (Math.max(...tops) - Math.min(...tops) > 8) out.push(`${where}@${w} breaks inside "${p}"`);
        }
      }
      return out;
    }, [name, parts, w])));
    await ctx.close();
  }
  check(`${lang} the company: name and address in the foot and in the notice, each part in one piece`, !wrong.length, wrong.slice(0, 4).join(' | '));
}
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const r = await page.goto(url('no-such-page/'));
  check('404 page', r.status() === 404 && (await page.title()).length > 0, `${r.status()}`);
  const sm = await page.goto(url('sitemap.xml'));
  const xml = await sm.text();
  check('sitemap lists every language', LANGS.every((l) => xml.includes(`/${l}/`)), '');
  // the share picture: an absolute address without a double slash, under the base path, of a file that exists
  for (const l of LANGS) {
    const og = (fs.readFileSync(path.join(DIST, l, 'index.html'), 'utf8').match(/property="og:image" content="([^"]*)"/) || [])[1] || '';
    const root = cfg.site.origin.replace(/\/$/, '') + BASE;
    check(`${l} share picture`, og.startsWith(root) && !/[^:]\/\//.test(og) && fs.existsSync(path.join(DIST, og.slice(root.length))), og);
  }
  // every picture with a generated scene carries the record of generated content in its file; renderings of the product carry none
  const pics = ['img', 'film'].flatMap((d) => { const at = path.join(DIST, 'assets', d); return fs.existsSync(at) ? fs.readdirSync(at).filter((f) => /\.(avif|webp|jpg)$/.test(f)).map((f) => [f, fs.readFileSync(path.join(at, f)).includes('compositeWithTrainedAlgorithmicMedia')]) : []; });
  const scene = (f) => /^(life-|film-cover|cover-|hands-|palm-)/.test(f), off = pics.filter(([f, r]) => scene(f) !== r).map(([f]) => f);
  check('generated scenes carry the record of generated content', pics.some(([f]) => scene(f)) && !off.length, `${pics.filter(([f]) => scene(f)).length} pictures${off.length ? `, wrong: ${off.slice(0, 4).join(', ')}` : ''}`);
  const lic = await page.goto(url('licenses.txt'));
  const text = await lic.text();
  check('licenses.txt names every third-party part', lic.status() === 200 && ['three.js', 'meshoptimizer', 'Lucide', 'Inter', 'Fusion Pixel'].every((n) => text.includes(n)), String(lic.status()));
  await ctx.close();
}
// this folder is public: no file names a folder of the machine it was made on (/opt/anet-card is the folder on the host, server/deploy)
{
  const local = new RegExp(['home', 'tmp', 'data/projs', 'opt', 'Users'].map((d) => `/${d}/[\\w.-]`).join('|')), bad = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.cache'].includes(e.name)) continue;
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (/\.(m?js|json|md|css|html|py|sh|toml|example|sql|txt|svg|yaml|yml)$/.test(e.name)) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (local.test(l.replaceAll('/opt/anet-card', ''))) bad.push(`${path.relative(ROOT, f)}:${i + 1}`); });
    }
  };
  walk(ROOT);
  check('no local paths in this folder', !bad.length, `${bad.length}: ${bad.slice(0, 6).join(', ')}`);
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
for (const r of results) if (!r.ok || argv.verbose) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.detail ? '  ' + r.detail : ''}`);
const lcp = results.filter((r) => r.name.endsWith('LCP element')).map((r) => `${r.name.split(' ')[0]}: ${r.detail}`);
if (argv.verbose) console.log(lcp.join('\n'));
console.log(`${results.length - failed.length} of ${results.length} checks passed; screenshots in ${path.relative(process.cwd(), OUT) || OUT}`);
process.exit(failed.length ? 1 : 0);
