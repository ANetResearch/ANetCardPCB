#!/usr/bin/env node
// The card in the hands (src/js/deck; README.md, "On a phone"): the whole window is the card. Tried with fingers, several at a time, in the windows of
// phones and tablets: run it after node build.mjs. In a browser without WebGL; about a minute.
//   node test/deck.mjs              --size=390x664,844x340  these windows for the way of the hands      --only=plan,first,hands,places     --all  the figures, too
import fs from 'node:fs';
import { start, argv, ok, end } from './browser.mjs';
import { LANGUAGES } from '../src/languages.mjs';
import { layout, part } from '../src/js/deck/layout.js';

// the games on the shelf, in their order
const GAMES = [...fs.readFileSync(new URL('../src/js/os/games/index.js', import.meta.url), 'utf8').matchAll(/^ {2}\{ id: '(\w+)'/gm)].map((m) => m[1]);

const want = (n) => !argv.only || String(argv.only).split(',').includes(n), site = await start(['--disable-3d-apis']), errors = [];
const visitor = async (w, h, lang = 'en', more = {}) => {
  const c = await site.visitor(390, { viewport: { width: w, height: h }, ...more }), p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => { window.heard = []; for (const t of ['os', 'play', 'key', 'roller', 'switch', 'deck', 'entry']) addEventListener(`anet:${t}`, ({ detail: d }) => window.heard.push({ type: t, ...Object.fromEntries(Object.entries(d).filter(([, v]) => typeof v !== 'function' && typeof v !== 'object')) })); });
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
    page: (name, ms) => until((n) => window.heard.filter((e) => e.type === 'os').at(-1)?.page === n, name, ms), open: () => p.evaluate(() => !!document.querySelector('dialog.deck[open]')) };
};

// ---- the plan: in every window in which the card is taken into the hands, the parts are there, large enough, and clear of each other -----------------------
if (want('plan')) {
  const bad = []; let n = 0, least = { ab: 999, cross: 999, ss: 999, lit: 9 };
  for (let w = 320; w < 1500; w += 23) for (let h = 250; h < 1400; h += 29) {
    if (w >= 1024 && h > 576) continue;
    const L = layout(w, h, { top: 0, right: 0, bottom: h % 2 ? 34 : 0, left: 0 }), round = Object.entries({ cross: L.cross, a: L.a, b: L.b, select: L.select, start: L.start }), say = (t) => bad.push(`${w}x${h} ${t}`); n++;
    const f = L.frame, gap = (q) => Math.hypot(Math.max(f.x - q.x, 0, q.x - f.x - f.w), Math.max(f.y - q.y, 0, q.y - f.y - f.h)) - q.r;
    if (f.x < 0 || f.y < 0 || f.x + f.w > w || f.y + f.h > h) say('display out');
    for (const [k, q] of round) { if (q.x - q.r < 0 || q.y - q.r < 0 || q.x + q.r > w || q.y + q.r > h) say(`${k} out`); if (gap(q) < 2) say(`${k} on the display`); for (const [u, v] of [[0, 0], [0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) { const is = part(L, q.x + u * q.r, q.y + v * q.r); if (is !== ({ a: 'ab', b: 'ab' }[k] ?? k)) say(`${k} means ${is}`); } }
    for (const [k, q, u] of [['power', L.power, 6], ['wheel', L.wheel, -6]]) for (const v of [-0.45, 0, 0.45]) { const is = part(L, q.x + u, q.y + v * q.h); if (is !== k) say(`${k} means ${is}`); }
    round.forEach(([k, q], i) => { for (const [m, o] of round.slice(i + 1)) if (Math.hypot(q.x - o.x, q.y - o.y) < q.r + o.r + 2) say(`${k} on ${m}`); });
    for (const q of [...L.lamps, L.status]) if (gap({ ...q, r: q.s / 2 }) < 0) say('light on the display');
    least = { ab: Math.min(least.ab, 2 * L.a.r), cross: Math.min(least.cross, 2 * L.cross.r), ss: Math.min(least.ss, 2 * L.start.r), lit: Math.min(least.lit, L.lit.w / Math.min(w, h * 1.86)) };
  }
  ok(!bad.length, `${n} windows: every part in its place`, `${bad.length}: ${bad.slice(0, 6).join(', ')}`);
  ok(least.ab >= 38 && least.cross >= 84 && least.ss >= 20, 'and large enough for a thumb', JSON.stringify(Object.fromEntries(Object.entries(least).map(([k, v]) => [k, +v.toFixed(2)]))));
}

// ---- the first screen of a phone: the card, the two keys that belong to it, and the way to the list, without scrolling -----------------------------------
if (want('first')) for (const [w, h] of [[390, 664], [360, 640], [375, 600], [412, 780]]) for (const lang of Object.keys(LANGUAGES)) {
  const v = await visitor(w, h, lang), out = await v.p.evaluate(() => ['.hero [data-hold-a]', '.hero [data-press="start"]', '.hero [data-submit]'].filter((s) => { const r = document.querySelector(s).getBoundingClientRect(); return !(r.width > 40 && r.top > 0 && r.left >= -8 && r.right <= innerWidth && r.bottom <= innerHeight); }));
  const over = await v.p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r('.hero [data-hold-a]'), b = r('.hero [data-press="start"]'); return a.right > b.left ? Math.round(a.right - b.left) : 0; });
  ok(!out.length && !over, `${w}x${h} ${lang}: both keys and the way to the list stand in the first screen`, [...out, over].join(' '));
  await v.c.close();
}

// ---- the way of the hands ------------------------------------------------------------------------------------------------------------------------------------
if (want('hands')) for (const size of String(argv.size ?? '390x664,844x340').split(',')) {
  const [w, h] = size.split('x').map(Number), v = await visitor(w, h), { p, hand, until, wait, middle } = v, say = (yes, what, more) => ok(yes, `${size} ${what}`, more);
  await hand.tap(await middle('.hero [data-stage="hero"]', 0.55, 0.45));
  say(await until(() => document.querySelector('dialog.deck[open]')) && await v.page('menu'), 'a tap on the small card takes it into the hands, awake, with its menu');
  await wait(900);
  const at = (k, u, q) => middle(`.deck [data-part="${k}"]`, u, q), arm = (k) => at('cross', { left: 0.12, right: 0.88 }[k] ?? 0.5, { up: 0.12, down: 0.88 }[k] ?? 0.5);
  const lit = () => p.evaluate(() => { const c = document.querySelector('.deck canvas'), r = c.getBoundingClientRect(), g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < g.length; i += 4001 * 4) if (g[i] + g[i + 1] + g[i + 2] > 90) n++; return { w: r.width, h: r.height, x: c.width, y: c.height, n }; });
  const l = await lit(); say(l.w > (w < h ? w * 0.86 : w * 0.5) && Math.abs(l.w / l.h - 320 / 172) < 0.02 && l.x >= l.w * 1.9 && l.n > 0, 'the display is large, sharp, and shows something', JSON.stringify(l));
  // every key, one after the other
  const keys = async (f) => { await v.clear(); await f(); await wait(80); return (await v.heard('key')).map((e) => `${e.down ? '+' : '-'}${e.key}`).join(' '); };
  const all = []; for (const k of ['up', 'left', 'right', 'down']) all.push(await keys(async () => hand.tap(await arm(k)))); for (const k of ['b', 'start', 'select', 'a']) all.push(await keys(async () => hand.tap(await at(k))));
  say(all.join(' ') === ['up', 'left', 'right', 'down', 'b', 'start', 'select', 'a'].map((k) => `+${k} -${k}`).join(' '), 'every key answers', all.join(' | '));
  // several at a time, and a thumb that rolls
  const two = await keys(async () => { await hand.down(1, await arm('right')); await hand.down(2, await at('a')); await wait(60); await hand.up(1); await hand.up(2); });
  say(two === '+right +a -right -a', 'two thumbs, two keys', two);
  const rolls = await keys(async () => { await hand.down(1, await arm('left')); await hand.move(1, await arm('right')); await wait(30); await hand.up(1); });
  say(rolls === '+left -left +right -right', 'the thumb rolls across the cross', rolls);
  const ab = await keys(async () => { await hand.down(1, await at('b')); await hand.move(1, await at('a')); await hand.up(1); });
  say(ab === '+b -b +a -a', 'and from B to A', ab);
  const [cx, cy] = await at('cross'), [bx, by] = await at('b'), wide = await keys(async () => { await hand.tap([Math.max(12, cx - (w < h ? 86 : 70)), cy + 20]); await hand.tap([bx - 6, by + 50]); });
  say(wide === '+left -left +b -b', 'beside the keys is near enough', wide);
  // the shelf, a game with both hands, pause, back
  await hand.tap(await at('select')); await wait(250); await hand.tap(await at('start')); say(await v.page('shelf'), 'START opens the shelf'); await wait(700);
  await hand.tap(await at('a')); say(await until(() => window.heard.filter((e) => e.type === 'play').at(-1)?.id === 'small'), 'A begins the first game'); await wait(1300);
  const shot = () => p.evaluate(() => document.querySelector('.deck canvas').toDataURL()), before = await shot(), last = (o) => until((q) => { const e = window.heard.filter((x) => x.type === 'play').at(-1); return Object.entries(q).every(([k, x]) => e?.[k] === x); }, o);
  await hand.down(1, await arm('right')); await wait(300); await hand.tap(await at('a'), 120); await wait(300); await hand.up(1); say(before !== await shot(), 'it is played with the keys');
  await hand.tap(await at('start')); say(await last({ halted: true }), 'START halts it');
  await hand.tap(await at('b')); say(await v.page('shelf'), 'B goes back to the shelf'); await wait(400);
  // the others: the next one with the cross, in with A, halted, and out again; the last one with a finger on the display
  for (const id of GAMES.slice(1)) {
    if (id === GAMES.at(-1)) { const x = 8 + 5 * (4 - GAMES.length) + (GAMES.length - 2) * 15 + 83; await hand.tap(await middle('.deck canvas', (2 * x + 12) / 320, 0.4)); await wait(500); } else { await hand.tap(await arm('right')); await wait(350); await hand.tap(await at('a')); }
    let comes = await last({ id, on: true }); if (!comes) { await hand.tap(await at('a')); comes = await last({ id, on: true }); }
    await wait(1300); const one = await shot(); await hand.tap(await at('a')); await wait(500); const moves = one !== await shot();
    await hand.tap(await at('start')); const halts = await last({ id, halted: true }); await hand.tap(await at('b')); const back = await last({ id: 'shelf', on: true }); await wait(450);
    say(comes && moves && halts && back, `${id}: in, played, halted, back`, JSON.stringify({ comes, moves, halts, back }));
  }
  await hand.tap(await at('select')); say(await v.page('clock') && await v.open(), 'SELECT leads to the clock, and the card stays in the hands');
  // the wheel and the switch
  await v.clear(); await hand.down(1, await at('wheel')); const [x, y] = await at('wheel'); await hand.move(1, [x - 4, y + 48]); await hand.up(1);
  const turned = (await v.heard('roller')).reduce((s, e) => s + e.steps, 0); await v.clear(); await hand.tap([x - 6, y]); await wait(60); const muted = (await v.heard('roller')).at(-1)?.muted; await hand.tap([x - 6, y]); await wait(60);
  say(turned < -2 && muted === true && (await v.heard('roller')).at(-1)?.muted === false, 'the wheel turns down, mutes and speaks again', `${turned} ${muted}`);
  await v.clear(); await hand.tap(await at('power')); const off = await until(() => window.heard.some((e) => e.type === 'switch' && e.on === false)); await wait(500); const [sx, sy] = await at('power');
  await hand.down(1, [sx + 4, sy - 6]); await hand.move(1, [sx + 4, sy + 24]); await hand.up(1); say(off && await until(() => window.heard.some((e) => e.type === 'switch' && e.on)) && await v.page('clock'), 'the switch: pressed it is off, pushed down it is on again');
  // it stays with the visitor, and talks
  await v.clear(); await wait(8600); say(!(await v.heard('os')).some((e) => e.own), 'in the hands it does not play by itself');
  await hand.down(1, await at('a')); const talks = await v.page('talk', 6000); await wait(1200); await hand.up(1); say(talks && await v.page('entry') && await until(() => window.heard.some((e) => e.type === 'entry'), null, 15000), 'A held talks, let go it writes');
  // the phone is turned
  await p.setViewportSize({ width: h, height: w }); await wait(500);
  const places = await p.evaluate(() => [...document.querySelectorAll('.deck [data-part], .deck canvas')].map((e) => [e.dataset.part ?? 'display', e.getBoundingClientRect()]).filter(([, r]) => r.left < -8 || r.top < -1 || r.right > innerWidth + 8 || r.bottom > innerHeight + 1 || r.width < 8).map(([n]) => n));
  say(!places.length && (await lit()).n > 0, 'turned, everything has its place', places.join()); await p.setViewportSize({ width: w, height: h }); await wait(400);
  // the way out: the corner, Escape or the way back of the phone
  await hand.tap([16, 16]); const gone = await until(() => !document.querySelector('dialog.deck[open]') && !document.documentElement.classList.contains('is-deck'));
  const home = await p.evaluate(() => { const c = document.querySelector('.hero .slot__display'), g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < g.length; i += 997 * 4) if (g[i] + g[i + 1] + g[i + 2] > 90) n++; return { n, w: c.width, live: document.querySelector('[data-display-live]').closest('dialog') === null, scroll: scrollY }; });
  say(gone && home.n > 0 && home.live && home.scroll === 0, 'the corner leads back, and the small card goes on', JSON.stringify(home));
  await hand.tap(await middle('.hero [data-press="start"]')); say(await until(() => document.querySelector('dialog.deck[open]')) && await v.page('shelf'), 'the key of the page opens it with the shelf'); await wait(700);
  await hand.tap([16, 16]); await until(() => !document.querySelector('dialog.deck[open]')); await wait(300);
  await p.focus('.hero [data-press="start"]'); await p.keyboard.press('Enter'); await until(() => document.querySelector('dialog.deck[open]')); await v.page('shelf'); await wait(700);
  await p.keyboard.press('ArrowLeft'); await wait(300); await p.keyboard.press('a'); say(await until((ids) => ids.includes(window.heard.filter((e) => e.type === 'play').at(-1)?.id), GAMES), 'a keyboard does the same'); await wait(300);
  await p.keyboard.press('Escape'); say(await until(() => !document.querySelector('dialog.deck[open]')) && await until(() => window.heard.filter((e) => e.type === 'play').at(-1)?.on === false), 'Escape leaves');
  say(await until(() => document.activeElement?.matches('[data-press="start"]')), 'and the focus is where it was', await p.evaluate(() => document.activeElement?.className)); await wait(300);
  const where = p.url(); await hand.tap(await middle('.hero [data-press="start"]')); await until(() => document.querySelector('dialog.deck[open]')); await wait(700); await p.evaluate(() => history.back());
  say(await until(() => !document.querySelector('dialog.deck[open]')) && p.url() === where, 'the way back of the browser puts the card down, and the page stays');
  await v.c.close();
}

// ---- without movement, and in every window ---------------------------------------------------------------------------------------------------------------------
if (want('places')) for (const [w, h] of [[320, 454], [360, 560], [430, 932], [768, 1024], [568, 270], [932, 430], [900, 700]]) {
  const v = await visitor(w, h, 'en', { reducedMotion: 'reduce' }); await v.p.evaluate(() => document.querySelector('.hero [data-press="start"]').scrollIntoView({ block: 'center', behavior: 'instant' })); await v.wait(400); await v.hand.tap(await v.middle('.hero [data-press="start"]')); const there = await v.until(() => document.querySelector('dialog.deck[open]')); await v.wait(300);
  const r = await v.p.evaluate(() => { const q = (s) => document.querySelector(`.deck ${s}`).getBoundingClientRect(), box = (e) => [e.left, e.top, e.right, e.bottom], cut = (a, b) => a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1;
    const all = Object.fromEntries(['cross', 'a', 'b', 'select', 'start'].map((k) => [k, box(q(`[data-part="${k}"]`))])); all.lit = box(q('canvas'));
    const round = (k) => { const [a, b, c] = all[k]; return [(a + c) / 2, b + (c - a) / 2, (c - a) / 2]; }, near = (a, b) => { const [x, y, p] = round(a), [u, v, s] = round(b); return Math.hypot(x - u, y - v) < p + s; }, bad = [];
    for (const k in all) { const [x, y, X, Y] = all[k]; if (x < 0 || y < 0 || X > innerWidth || Y > innerHeight) bad.push(`${k} out`); if (k !== 'lit' && cut(all[k], all.lit)) bad.push(`${k} on the display`); }
    for (const [a, b] of [['a', 'b'], ['a', 'cross'], ['b', 'cross'], ['select', 'start'], ['select', 'cross'], ['start', 'b'], ['start', 'a'], ['select', 'b']]) if (near(a, b)) bad.push(`${a} on ${b}`);
    return { bad, a: Math.round(all.a[2] - all.a[0]), cross: Math.round(all.cross[2] - all.cross[0]), lit: Math.round(all.lit[2] - all.lit[0]) }; });
  ok(there && !r.bad.length && r.a >= 40 && r.cross >= 88, `${w}x${h} every part has room`, JSON.stringify(r)); await v.c.close();
}
ok(!errors.length, 'no error on the way', errors.slice(0, 3).join(' / '));
await site.close(); end();
