#!/usr/bin/env node
// The live card in the hands (src/js/deck; README.md, "On a phone"). Tried with fingers, several at a time, in the windows of phones and tablets: run it
// after node build.mjs. Without WebGL (the picture of the card), and once with the live card, which comes while the card is in the hands already (slow).
//   node test/deck.mjs      --size=390x664,844x340  these windows for the way of the hands      --only=plan,first,hands,live      --all  the figures, too
import fs from 'node:fs';
import { start, argv, ok, end } from './browser.mjs';
import { LANGUAGES } from '../src/languages.mjs';
import { layout, part, mm, PARTS } from '../src/js/deck/layout.js';

// the games on the shelf, in their order
const GAMES = [...fs.readFileSync(new URL('../src/js/os/games/index.js', import.meta.url), 'utf8').matchAll(/^ {2}\{ id: '(\w+)'/gm)].map((m) => m[1]);

const want = (n) => !argv.only || String(argv.only).split(',').includes(n), site = await start(argv.only === 'live' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-3d-apis']), errors = [];
const visitor = async (w, h, lang = 'en', more = {}) => {
  const c = await site.visitor(390, { viewport: { width: w, height: h }, ...more }), p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  if (!more.whole) await p.addInitScript(() => Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false }));       // an iPhone; the whole screen is tried by itself
  await p.addInitScript(() => { window.heard = []; navigator.vibrate = (v) => { (window.felt ??= []).push(v); return true; }; for (const t of ['os', 'play', 'key', 'roller', 'switch', 'deck', 'entry', 'rumble']) addEventListener(`anet:${t}`, ({ detail: d }) => window.heard.push({ type: t, ...Object.fromEntries(Object.entries(d).filter(([, v]) => typeof v !== 'function' && typeof v !== 'object')) })); });
  await p.goto(`${site.url}${lang}/`); await p.waitForFunction(() => document.querySelector('[data-sound]') && !document.querySelector('[data-sound]').hidden && document.querySelector('.hero .slot__display')?.style.visibility === '');
  const cdp = await c.newCDPSession(p), fingers = new Map(), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] });
  const hand = {
    down: (id, [x, y]) => { fingers.set(id, { x, y, id }); return send('touchStart'); },
    // on its way it passes the places between
    async move(id, [x, y], steps = 8) { const f = fingers.get(id), a = { ...f }; for (let i = 1; i <= steps; i++) { fingers.set(id, { id, x: a.x + (x - a.x) * i / steps, y: a.y + (y - a.y) * i / steps }); await send('touchMove'); } },
    // one finger of several is lifted: the others go on (touchEnd would lift them all)
    up: (id) => { fingers.delete(id); return send(fingers.size ? 'touchMove' : 'touchEnd'); },
    async tap(at, ms = 60) { await hand.down(9, at); await p.waitForTimeout(ms); await hand.up(9); },
  };
  const until = (f, a = null, ms = 8000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  return { p, c, hand, until, wait: (ms) => p.waitForTimeout(ms), heard: (type) => p.evaluate((t) => window.heard.filter((e) => e.type === t), type), clear: () => p.evaluate(() => { window.heard = []; }),
    middle: (sel, u = 0.5, v = 0.5) => p.evaluate(([s, a, b]) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width * a, r.y + r.height * b]; }, [sel, u, v]),
    page: (name, ms) => until((n) => window.heard.filter((e) => e.type === 'os').at(-1)?.page === n, name, ms), open: () => p.evaluate(() => document.documentElement.classList.contains('is-held')) };
};

// ---- the plan: in every window the whole card is seen, in its own proportions, and every key means itself ------------------------------------------------------
if (want('plan')) {
  const bad = []; let n = 0, least = 99;
  for (let w = 300; w < 1500; w += 23) for (let h = 250; h < 1400; h += 29) {
    const L = layout(w, h), say = (t) => bad.push(`${w}x${h} ${t}`), d = L.display, [a, b] = [L.at(-45.6, 28.8), L.at(45.6, -28.8)]; n++;
    if (Math.min(a[0], b[0]) < 0 || Math.min(a[1], b[1]) < 0 || Math.max(a[0], b[0]) > w || Math.max(a[1], b[1]) > h) say('the card is cut');
    if (L.spin !== (h > w ? 90 : 0) || Math.abs(Math.max(d.w, d.h) / Math.min(d.w, d.h) - 320 / 172) > 0.01) say('the display is out of shape');
    if (L.leave.x < 12 || L.leave.y < 12 || L.leave.x > w - 12 || L.leave.y > h - 12) say('no way out');
    least = Math.min(least, 2 * L.k * PARTS.a.r);
  }
  for (const [k, q] of Object.entries(PARTS)) for (const [u, v] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) { const is = part(q.x + (k === 'power' || k === 'wheel' ? 0 : u * q.r), q.y + v * q.r); if (is !== k) bad.push(`${k} means ${is}`); }
  if (mm([160, 86]).map((x) => Math.round(x * 10)).join() !== '56,53' || part(...mm([160, 86])) !== 'lit') bad.push('the display');
  ok(!bad.length, `${n} windows: the whole card, in its proportions`, `${bad.length}: ${bad.slice(0, 6).join(', ')}`); ok(least > 22, 'and keys that a thumb finds', least.toFixed(1));
}

// ---- the first screen of a phone: the card, the two keys that belong to it, and the way to the list, without scrolling -----------------------------------
if (want('first')) for (const [w, h] of [[390, 664], [360, 640], [375, 600], [412, 780], [430, 932]]) for (const lang of Object.keys(LANGUAGES)) {
  const v = await visitor(w, h, lang), out = await v.p.evaluate(() => ['.hero [data-hold-a]', '.hero [data-press="start"]', '.hero [data-submit]'].filter((s) => { const r = document.querySelector(s).getBoundingClientRect(); return !(r.width > 40 && r.top > 0 && r.left >= -8 && r.right <= innerWidth && r.bottom <= innerHeight); }));
  const over = await v.p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r('.hero [data-hold-a]'), b = r('.hero [data-press="start"]'); return a.right > b.left ? Math.round(a.right - b.left) : 0; });
  const next = await v.p.evaluate(() => Math.round(document.querySelector('.hero').getBoundingClientRect().bottom - innerHeight)); ok(next >= 0, `${w}x${h} ${lang}: the next section waits below the window`, next);
  ok(!out.length && !over, `${w}x${h} ${lang}: both keys and the way to the list stand in the first screen`, [...out, over].join(' '));
  await v.c.close();
}

// ---- the way of the hands ------------------------------------------------------------------------------------------------------------------------------------
if (want('hands')) for (const size of String(argv.size ?? '390x664,844x340').split(',')) {
  const [w, h] = size.split('x').map(Number), v = await visitor(w, h), { p, hand, until, wait, middle } = v, say = (yes, what, more) => ok(yes, `${size} ${what}`, more);
  // the small card is played where it stands: its keys answer, and it keeps its place and its size
  const own = (k) => middle('.hero [data-stage="hero"]', 0.14 + (PARTS[k].x + 44.6) / 89.2 * 0.72, 0.17 + (28.8 - PARTS[k].y) / 57.6 * 0.63), box = () => p.evaluate(() => { const r = document.querySelector('.hero .slot__display').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => v.toFixed(1)).join(); });
  await p.evaluate(() => document.querySelector('.hero [data-stage="hero"]').scrollIntoView({ block: 'nearest', behavior: 'instant' })); const was = await box();
  await hand.tap(await own('a')); const menu = await v.page('menu'); await wait(300); await hand.tap(await own('start')); const shelf = await v.page('shelf'); await wait(700); await hand.tap(await own('a'));
  const small = await until(() => window.heard.filter((e) => e.type === 'play').at(-1)?.id === 'small'); await wait(900);
  say(menu && shelf && small && !(await v.open()) && was === await box(), 'the small card is played where it stands, and keeps its size', JSON.stringify({ menu, shelf, small, was, is: await box() }));
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.evaluate(() => document.querySelector('.hero [data-press="start"]').scrollIntoView({ block: 'nearest', behavior: 'instant' })); await wait(500); await hand.tap(await middle('.hero [data-press="start"]'));
  say(await until(() => document.documentElement.classList.contains('is-held')) && await until(() => { const e = window.heard.filter((x) => x.type === 'play').at(-1); return e.id === 'small' && !e.halted; }), '"Play" takes it into the hands, and the game goes on');
  await wait(300); const rest = await p.evaluate(() => [...document.querySelectorAll('.bar, .foot, main > :not(.hero), .hero__words, .hero__near')].filter((e) => getComputedStyle(e).visibility !== 'hidden').map((e) => e.className)); say(!rest.length, 'and nothing else of the page is seen', rest.join());
  await wait(900);
  // places on the card, in mm from its middle
  const on = (x, y) => p.evaluate(() => [document.documentElement.clientWidth, innerHeight]).then(([a, b]) => layout(a, b).at(x, y)), at = (k) => on(PARTS[k].x, PARTS[k].y);
  const arm = (k) => on(PARTS.cross.x + ({ left: -8, right: 8 }[k] ?? 0), PARTS.cross.y + ({ up: 8, down: -8 }[k] ?? 0)), CV = '.hero .slot__display', glass = (u, q) => on(...mm([320 * u, 172 * q]));
  const lit = () => p.evaluate((s) => { const c = document.querySelector(s), r = c.getBoundingClientRect(), g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < g.length; i += 4001 * 4) if (g[i] + g[i + 1] + g[i + 2] > 90) n++; return { x: r.x, y: r.y, w: r.width, h: r.height, n }; }, CV);
  const stands = async () => { const l = await lit(), d = layout(...await p.evaluate(() => [document.documentElement.clientWidth, innerHeight])).display; return { ok: l.n > 0 && ['x', 'y', 'w', 'h'].every((k) => Math.abs(l[k] - d[k]) < 1.5), l, d }; };
  const l = await stands(); say(l.ok, 'the card fills the window, level for who turns the phone', JSON.stringify(l));
  // every key, one after the other
  const keys = async (f) => { await v.clear(); await f(); await wait(80); return (await v.heard('key')).map((e) => `${e.down ? '+' : '-'}${e.key}`).join(' '); };
  const all = []; for (const k of ['up', 'left', 'right', 'down']) all.push(await keys(async () => hand.tap(await arm(k)))); for (const k of ['b', 'start', 'select', 'a']) all.push(await keys(async () => hand.tap(await at(k))));
  say(all.join(' ') === ['up', 'left', 'right', 'down', 'b', 'start', 'select', 'a'].map((k) => `+${k} -${k}`).join(' '), 'every key answers', all.join(' | '));
  // several at a time, and a thumb that rolls
  const two = await keys(async () => { await hand.down(1, await arm('right')); await hand.down(2, await at('a')); await wait(60); await hand.up(1); await hand.up(2); });
  say(two === '+right +a -right -a', 'two thumbs, two keys', two); say(await p.evaluate(() => (window.felt ?? []).length > 8), 'and they are felt');
  const rolls = await keys(async () => { await hand.down(1, await arm('left')); await hand.move(1, await arm('right')); await wait(30); await hand.up(1); });
  say(rolls === '+left -left +right -right', 'the thumb rolls across the cross', rolls);
  const ab = await keys(async () => { await hand.down(1, await at('b')); await hand.move(1, await at('a')); await hand.up(1); });
  say(ab === '+b -b +a -a', 'and from B to A', ab);
  const wide = await keys(async () => { await hand.tap(await on(-40.5, -12)); await hand.tap(await on(25, -25)); });
  say(wide === '+left -left +b -b', 'beside the keys is near enough', wide);
  // the shelf, a game with both hands, pause, back
  await hand.tap(await at('select')); await wait(250); await hand.tap(await at('start')); say(await v.page('shelf'), 'START opens the shelf'); await wait(700);
  await hand.tap(await at('a')); say(await until(() => window.heard.filter((e) => e.type === 'play').at(-1)?.id === 'small'), 'A begins the first game'); await wait(1300);
  const shot = () => p.evaluate((s) => document.querySelector(s).toDataURL(), CV), before = await shot(), last = (o) => until((q) => { const e = window.heard.filter((x) => x.type === 'play').at(-1); return Object.entries(q).every(([k, x]) => e?.[k] === x); }, o);
  await hand.down(1, await arm('right')); await wait(300); await hand.tap(await at('a'), 120); await wait(300); await hand.up(1); say(before !== await shot(), 'it is played with the keys');
  await hand.tap(await at('start')); say(await last({ halted: true }), 'START halts it');
  await hand.tap(await at('b')); say(await v.page('shelf'), 'B goes back to the shelf'); await wait(400);
  // the others: the next one with the cross, in with A, halted, and out again; the last one with a finger on the display
  for (const id of GAMES.slice(1)) {
    if (id === GAMES.at(-1)) { const x = 8 + 5 * (4 - GAMES.length) + (GAMES.length - 2) * 15 + 83; await hand.tap(await glass((2 * x + 12) / 320, 0.4)); await wait(500); } else { await hand.tap(await arm('right')); await wait(350); await hand.tap(await at('a')); }
    let comes = await last({ id, on: true }); if (!comes) { await hand.tap(await at('a')); comes = await last({ id, on: true }); }
    await wait(1300); const one = await shot(); await hand.tap(await at('a')); await wait(500); const moves = one !== await shot();
    await hand.tap(await at('start')); const halts = await last({ id, halted: true }); await hand.tap(await at('b')); const back = await last({ id: 'shelf', on: true }); await wait(450);
    say(comes && moves && halts && back, `${id}: in, played, halted, back`, JSON.stringify({ comes, moves, halts, back }));
  }
  await hand.tap(await at('select')); say(await v.page('clock') && await v.open(), 'SELECT leads to the clock, and the card stays in the hands');
  // the wheel and the switch
  await v.clear(); await hand.down(1, await at('wheel')); await hand.move(1, await on(45, -9)); await hand.up(1);
  const turned = (await v.heard('roller')).reduce((s, e) => s + e.steps, 0); await v.clear(); await hand.tap(await at('wheel')); await wait(60); const muted = (await v.heard('roller')).at(-1)?.muted; await hand.tap(await at('wheel')); await wait(60);
  say(turned < -2 && muted === true && (await v.heard('roller')).at(-1)?.muted === false, 'the wheel turns down, mutes and speaks again', `${turned} ${muted}`);
  await v.clear(); await hand.tap(await at('power')); const off = await until(() => window.heard.some((e) => e.type === 'switch' && e.on === false)); await wait(500);
  await hand.down(1, await on(-45, 5)); await hand.move(1, await on(-45, -2)); await hand.up(1); say(off && await until(() => window.heard.some((e) => e.type === 'switch' && e.on)) && await v.page('clock') && (await v.heard('rumble')).length > 0, 'the switch: pressed it is off, pushed down it is on again, and the motor answers');
  // it stays with the visitor, and talks
  await v.clear(); await wait(8600); say(!(await v.heard('os')).some((e) => e.own), 'in the hands it does not play by itself');
  await hand.down(1, await at('a')); const talks = await v.page('talk', 6000); await wait(1200); await hand.up(1); say(talks && await v.page('entry') && await until(() => window.heard.some((e) => e.type === 'entry'), null, 15000), 'A held talks, let go it writes');
  // the phone is turned: the card lies level again
  await p.setViewportSize({ width: h, height: w }); await wait(900); const t = await stands(); say(t.ok, 'turned, the card fills the window again', JSON.stringify(t)); await p.setViewportSize({ width: w, height: h }); await wait(900); say((await stands()).ok, 'and back');
  // the way out: the corner, Escape or the way back of the phone
  await hand.tap(await middle('.deck__leave')); const gone = await until(() => !document.documentElement.classList.contains('is-held')); await wait(700);
  const home = await p.evaluate(() => { const c = document.querySelector('.hero .slot__display'), g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < g.length; i += 997 * 4) if (g[i] + g[i + 1] + g[i + 2] > 90) n++; return { n, w: c.width, live: !document.querySelector('[inert]'), scroll: scrollY }; });
  say(gone && home.n > 0 && home.live && home.scroll === 0, 'the corner leads back, and the small card goes on', JSON.stringify(home)); say(!(await p.evaluate(() => document.documentElement.className.includes('is-'))), 'and the page is as before');
  await hand.tap(await middle('.hero [data-press="start"]')); say(await until(() => document.documentElement.classList.contains('is-held')) && await v.page('shelf'), 'the key of the page opens it with the shelf'); await wait(700);
  { const k = (await v.heard('key')).filter((e) => e.key === 'start').at(-1); say(k?.down === false && !(await p.evaluate(() => document.querySelector('.hero [data-press="start"]').classList.contains('is-down'))), 'and START has come up again'); }
  await hand.tap(await middle('.deck__leave')); await until(() => !document.documentElement.classList.contains('is-held')); await wait(300);
  await p.focus('.hero [data-press="start"]'); await p.keyboard.press('Enter'); await until(() => document.documentElement.classList.contains('is-held')); await v.page('shelf'); await wait(700);
  await p.keyboard.press('ArrowLeft'); await wait(300); await p.keyboard.press('a'); say(await until((ids) => ids.includes(window.heard.filter((e) => e.type === 'play').at(-1)?.id), GAMES), 'a keyboard does the same'); await wait(300);
  await p.keyboard.press('Escape'); say(await until(() => !document.documentElement.classList.contains('is-held')) && await until(() => window.heard.filter((e) => e.type === 'play').at(-1)?.on === false), 'Escape leaves');
  say(await until(() => document.activeElement?.matches('[data-press="start"]')), 'and the focus is where it was', await p.evaluate(() => document.activeElement?.className)); await wait(300);
  const where = p.url(); await hand.tap(await middle('.hero [data-press="start"]')); await until(() => document.documentElement.classList.contains('is-held')); await wait(700); await p.evaluate(() => history.back());
  say(await until(() => !document.documentElement.classList.contains('is-held')) && p.url() === where, 'the way back of the browser puts the card down, and the page stays');
  await v.c.close();
}

// ---- a phone that gives the whole screen ------------------------------------------------------------------------------------------------------------------------
if (want('whole')) {
  const v = await visitor(390, 664, 'zh', { whole: true }); await v.hand.tap(await v.middle('.hero [data-press="start"]'));
  const all = await v.until(() => document.fullscreenElement === document.documentElement); await v.wait(1500); await v.p.evaluate(() => document.exitFullscreen());
  ok(all && await v.until(() => !document.documentElement.classList.contains('is-held')) && await v.until(() => !document.querySelector('[inert]')), 'the whole screen is taken, and who leaves it puts the card down'); await v.c.close();
}

// ---- somebody is quicker than the live card: it comes while the picture of the card is in the hands, and there is one display, never two ----------------------------
if (argv.only === 'live') {
  const v = await visitor(390, 664, 'en', { deviceScaleFactor: 1 }); v.p.setDefaultTimeout(100000);
  await v.hand.tap(await v.middle('.hero [data-press="start"]')); const early = await v.p.evaluate(() => !document.querySelector('.hero .slot').hasAttribute('data-live')) && await v.open();
  const came = await v.until(() => document.querySelector('.hero .slot').hasAttribute('data-live'), null, 90000); await v.wait(2500);
  const one = () => v.p.evaluate(() => getComputedStyle(document.querySelector('.hero .slot__display')).visibility === 'hidden' && getComputedStyle(document.querySelector('.hero .slot__poster')).visibility === 'hidden' && document.querySelectorAll('.stage__canvas').length === 1);
  ok(early && came && await one(), 'the live card takes the place of its picture in the hands'); if (argv.out) await v.p.screenshot({ path: `${argv.out}/live-held.png` });
  await v.p.keyboard.press('Escape'); await v.wait(6000); ok(!(await v.open()) && await one(), 'and one card with one display is there afterwards'); if (argv.out) await v.p.screenshot({ path: `${argv.out}/live-after.png` });
  await v.c.close();
}
ok(!errors.length, 'no error on the way', errors.slice(0, 3).join(' / '));
await site.close(); end();
