// Tests the built page in a browser. Run it after every build:
//     node check.mjs <out folder> [--only=<part of a name>] [--shots=<folder for screenshots of failures>]
// Needs Playwright (from LAUNCH_NODE or the current folder) and a Chromium; CHROME names its program if Playwright has none of its own.
// Everything runs against a small server of its own, below the same path as on GitHub Pages. The release files are not fetched: they
// are listed, because a draft release answers 404 until it is published. Ends with 1 if anything failed.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
import { serve } from './serve.mjs';

const [out] = process.argv.slice(2).filter(x => !x.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter(x => x.startsWith('--')).map(x => { const i = x.indexOf('='); return i < 0 ? [x.slice(2), '1'] : [x.slice(2, i), x.slice(i + 1)]; }));
if (!out || !fs.existsSync(path.join(out, 'index.html'))) { console.log('node check.mjs <out folder> [--only=] [--shots=]'); process.exit(1); }
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || process.cwd(), 'x.js'))('playwright');
const read = f => fs.readFileSync(path.join(out, f), 'utf8'), json = f => JSON.parse(read(f)), here = f => fs.existsSync(path.join(out, f));

let failed = 0, passed = 0;
const must = (ok, text) => { if (!ok) throw new Error(text); };
async function test(name, run) {
  if (opt.only && !name.includes(opt.only)) return;
  const t = Date.now();
  try { const say = await run(); passed++; console.log(`ok    ${name}${say ? '  ' + say : ''}  ${((Date.now() - t) / 1000).toFixed(1)} s`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message || e).split('\n').slice(0, 6).join('\n      ')}`); }
}

// ------------------------------------------------------------------------------------------------ files, without a browser
const media = json('data/media.json');
await test('files: every local address leads somewhere', () => {
  const miss = new Set(), hosts = {};
  for (const [f, base] of [['index.html', ''], ['en/index.html', 'en'], ['data/plan-zh.html', ''], ['data/plan-en.html', 'en']]) {
    const s = read(f), ids = new Set([...s.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
    for (const m of s.matchAll(/ (?:href|src|srcset|poster|data-src)="([^"]+)"/g)) for (const u of m[0].includes('srcset') ? m[1].split(',').map(x => x.trim().split(' ')[0]) : [m[1]]) {
      if (/^https?:/.test(u)) { const h = new URL(u).host; hosts[h] = (hosts[h] || 0) + 1; } else if (u.startsWith('#')) { const [a] = u.slice(1).split(/[/?]/); if (a && f.endsWith('index.html') && !ids.has(a)) miss.add(`${f} ${u}`); } else if (!/^(data|mailto):/.test(u)) {
        const p = path.posix.normalize(path.posix.join(base, u.split(/[?#]/)[0]));
        if (!p.startsWith('..') && !here(p)) miss.add(`${f} ${u}`);
      }
    }
  }
  for (const f of media.films) for (const k of ['web', 'cover', 'thumb', 'srt']) if (f[k] && !here(f[k])) miss.add(f.id + ' ' + f[k]);
  for (const p of media.posters) for (const k of ['file', 'thumb']) if (!here(p[k])) miss.add(p.id + ' ' + p[k]);
  must(!miss.size, `${miss.size} missing: ${[...miss].slice(0, 8).join(' | ')}`);
  return `${media.films.length} films, ${media.posters.length} pictures; outside: ${Object.entries(hosts).map(([h, n]) => `${h} ${n}`).join(', ')}`;
});
await test('files: addresses into the tools exist', () => {
  const copies = new Set(['zh', 'en'].flatMap(l => json(`data/copy-${l}.json`).map(x => x.id))), bad = new Set();
  for (const l of ['zh', 'en']) {
    const plan = read(`data/plan-${l}.html`), ids = new Set([...plan.matchAll(/ id="([^"]+)"/g)].map(m => m[1])), cal = json(`data/calendar-${l}.json`);
    for (const [, kind, id] of (plan + read(l === 'zh' ? 'index.html' : 'en/index.html')).matchAll(/href="#(copy|plan|films|posters)\/([^"]+)"/g)) {
      if (kind === 'copy' && !copies.has(id)) bad.add(`#copy/${id}`);
      if (kind === 'plan' && !ids.has('plan-' + id.replace('.', '-'))) bad.add(`#plan/${id}`);
      if (kind === 'films' && !media.films.some(x => x.id.startsWith(id))) bad.add(`#films/${id}`);
      if (kind === 'posters' && !media.posters.some(x => x.id.startsWith(id))) bad.add(`#posters/${id}`);
    }
    for (const e of [...cal.rows, ...cal.wait]) if (e.copy && !copies.has(e.copy)) bad.add(`calendar: ${e.copy}`);
  }
  must(!bad.size, [...bad].slice(0, 10).join(' | '));
});
await test('files: words that may not stand on the page', () => {
  const bad = [];
  for (const f of ['index.html', 'en/index.html']) {
    const s = read(f).replace(/<style.*?<\/style>/gs, '').replace(/<[^>]+>/g, ' ');
    for (const rx of [/掌机|游戏机|handheld console|game console/i, /实拍图|开箱视频/, /！/, /[\u{1F300}-\u{1FAFF}]/u, /\w!/]) { const m = rx.exec(s); if (m) bad.push(`${f}: ${s.slice(Math.max(0, m.index - 20), m.index + 20).trim()}`); }
  }
  for (const f of ['index.html', 'en/index.html', ...fs.readdirSync(path.join(out, 'data')).map(x => 'data/' + x)]) { const s = read(f), m = /in development|development stage|has not been authorized|planned price|开发阶段|样机|尚未制造|尚未量产|计划价|ANetCardPCB\/card\/|\/home\/|\/data\/projs|\/tmp\/|ghp_|sk-[A-Za-z0-9]{12}|built-in method|object at 0x|\{\{|\bundefined\b|&lt;br/i.exec(s); if (m) bad.push(`${f}: ${s.slice(Math.max(0, m.index - 20), m.index + 24)}`); }
  must(!bad.length, bad.join(' | '));
});
await test('files: signs are drawn, none is a character of a font', () => {
  // text and no sign: the pixel dialogue quoted in a text ("▶ 是　　否", "▶Yes No"), and the box that the maker shows for a character its font does not hold
  const rx = /[\u2190-\u21FF\u2300-\u23FF\u25A0\u25A2-\u25FF\u2600-\u27BF\u2900-\u297F\u2B00-\u2BFF\uFE0F\u{1F000}-\u{1FAFF}]/gu, bad = [];
  for (const f of ['index.html', 'en/index.html', ...['assets', 'data'].flatMap(d => fs.readdirSync(path.join(out, d)).filter(x => /\.(css|js|json|html|svg)$/.test(x)).map(x => `${d}/${x}`)), 'maker/maker.js', 'maker/maker.css']) {
    const s = read(f).replace(/▶ ?(?=是|Yes)/g, '');
    for (const m of s.matchAll(rx)) bad.push(`${f}: ${s.slice(Math.max(0, m.index - 16), m.index + 16).replace(/\s+/g, ' ')}`);
  }
  must(!bad.length, bad.slice(0, 8).join(' | '));
});
await test('files: no price stands anywhere', () => {
  const any = /(?:US\$|HK\$|[$€£¥￥]|\b(?:USD|EUR|GBP|CNY|RMB))\s?\d|\d\s?(?:美元|美金|块钱|元(?![宵旦])|dollars\b)|\baffordabl[ey]\b|平价/i, card = /(?<![\d.])39[.,]9\d?(?!\d)/;      // the plan and the calendar say what an advertisement may cost
  const bad = [], look = (f, s, rx) => { const m = rx.exec(s); if (m) bad.push(`${f}: ${s.slice(Math.max(0, m.index - 30), m.index + 20)}`); };
  for (const l of ['zh', 'en']) {
    const f = l === 'zh' ? 'index.html' : 'en/index.html';
    look(f, read(f).replace(/<(style|script).*?<\/\1>/gs, ''), any); look(`copy-${l}`, read(`data/copy-${l}.json`), any); look(`plan-${l}`, read(`data/plan-${l}.html`), card); look(`calendar-${l}`, read(`data/calendar-${l}.json`), card);
  }
  must(!bad.length, bad.slice(0, 8).join(' | '));
});
await test('files: the way to the product, and what search engines read', () => {
  for (const [l, f, to] of [['zh', 'index.html', 'https://card.agentnetwork.org.cn/'], ['en', 'en/index.html', 'https://card.agentnetwork.org.cn/en/']]) {
    const s = read(f), links = [...s.matchAll(/href="(https:\/\/card\.agentnetwork[^"]*)"/g)].map(m => m[1]);
    must(links.length > 2 && links.every(u => u === to), `${f}: ${[...new Set(links)].join(' ')}`);
    const d = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(s)[1]);
    must(d.about.url === to && d.inLanguage.startsWith(l) && !JSON.stringify(d).includes('offers'), `${f}: the structured data`);
    if (d.video) for (const k of ['contentUrl', 'thumbnailUrl']) must(here(d.video[k].slice(d.url.replace(/en\/$/, '').length)), `${f}: ${d.video[k]} is not there`);
  }
});

// ------------------------------------------------------------------------------------------------ in the browser
const { server, url } = await serve(out);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
const LANGS = { zh: '', en: 'en/' };
/** A page of its own; collects everything that goes wrong in it. */
async function open(w, address, { clock, ...more } = {}) {
  const phone = w < 700, c = await browser.newContext({ viewport: { width: w, height: phone ? 844 : w < 1100 ? 1180 : 900 }, deviceScaleFactor: phone ? 3 : 1, isMobile: w < 1100, hasTouch: w < 1100, locale: address.startsWith('en') ? 'en-GB' : 'zh-CN', permissions: ['clipboard-read', 'clipboard-write'], ...more });
  const p = await c.newPage(), wrong = [];
  if (clock) await p.clock.setFixedTime(new Date(clock));
  p.on('console', m => { if (m.type() === 'error') wrong.push('console: ' + m.text()); });
  p.on('pageerror', e => wrong.push('error: ' + e.message));
  p.on('response', r => { if (r.status() >= 400) wrong.push(r.status() + ' ' + r.url()); });
  p.on('request', r => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) wrong.push('elsewhere: ' + r.url()); });
  await p.addInitScript(() => { window.shift = 0; window.moved = []; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.shift += e.value; if (e.value > .02) window.moved.push(e.sources.slice(0, 3).map(s => (s.node?.className || s.node?.nodeName || 'inside a component') + ` ${Math.round(s.previousRect.y)} to ${Math.round(s.currentRect.y)}`).join(', ')); } }).observe({ type: 'layout-shift', buffered: true }); });
  await p.goto(url + address, { waitUntil: 'load' });
  p.fine = () => must(!wrong.length, [...new Set(wrong)].slice(0, 6).join(' | '));
  p.end = async () => { p.fine(); await c.close(); };
  p.has = async (s, text, ms = 20000) => { try { await p.locator(s).first().waitFor({ state: 'visible', timeout: ms }); } catch { if (opt.shots) await p.screenshot({ path: path.join(opt.shots, `missing-${Date.now()}.png`) }); throw new Error(`${text || 'not visible'}: ${s}  (${await p.evaluate(() => location.hash)}, ${wrong.join(' | ')})`); } };
  return p;
}
const side = p => p.evaluate(() => [document.documentElement.dataset.side, document.documentElement.dataset.tool, location.hash]);
const settle = p => p.waitForTimeout(250);
/** Waits until something is true in the page: the machine may be busy, so nothing is judged after a fixed time. */
const comes = async (p, fn, text, arg) => { try { await p.waitForFunction(fn, arg, { timeout: 20000 }); } catch { throw new Error(`${text}  (${(await side(p)).join(' ')})`); } };
/** Every address of a list fits: the first press on a filter brings the data, which takes its time. */
const every = (p, s, rx, text) => comes(p, ([s, rx]) => { const a = [...document.querySelectorAll(s)]; return a.length > 0 && a.every(x => new RegExp(rx).test(x.getAttribute('href'))); }, text, [s, rx]);
const turned = (p, s, text) => comes(p, s => document.documentElement.dataset.side === s, text, s);
const at = (p, start, text) => comes(p, s => location.hash.startsWith(s), text, start);
const shut = (p, text) => comes(p, () => !document.querySelector('#viewer').open, text);
/** A place to which a link leads stands in the upper part of the window, and nothing covers it. */
const lands = (p, s, text) => comes(p, s => { const e = document.querySelector(s), h = document.querySelector('.head'), y = e?.getClientRects().length && e.getBoundingClientRect().top - (getComputedStyle(h).position === 'sticky' ? h.getBoundingClientRect().bottom : 0); return y >= 0 && y <= 250; }, text, s);

for (const [lang, dir] of Object.entries(LANGS)) for (const w of [390, 820, 1440]) await test(`page: ${lang} at ${w}`, async () => {
  const p = await open(w, dir);
  await p.waitForTimeout(700);
  const first = await p.evaluate(() => performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).reduce((n, e) => n + (e.encodedBodySize || 0), 0));
  must(first < 1e6, `the first view weighs ${Math.round(first / 1000)} KB`);
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 700) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(80); }
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, shift: +window.shift.toFixed(3), noalt: [...document.images].filter(i => !i.hasAttribute('alt')).length, ids: [...document.querySelectorAll('[id]')].map(e => e.id).filter((x, i, a) => a.indexOf(x) !== i),
    small: [...document.querySelectorAll('button, a')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height < 20 && getComputedStyle(e).display !== 'inline'; }).map(e => e.textContent.trim().slice(0, 20)), nameless: [...document.querySelectorAll('button, a')].filter(e => !e.textContent.trim() && !e.getAttribute('aria-label') && !e.querySelector('img[alt]:not([alt=""])')).length, maker: !!document.querySelector('life-card-maker')?.shadowRoot?.querySelector('canvas') }));
  must(r.wide <= 0, `wider than the window by ${r.wide} px`); must(!r.noalt, `${r.noalt} pictures without alt`); must(!r.ids.length, `id twice: ${r.ids.slice(0, 4)}`); must(!r.nameless, `${r.nameless} buttons or links without a name`); must(r.maker, 'the maker has not come up'); must(r.shift < 0.1, `layout shift ${r.shift}: ${await p.evaluate(() => window.moved.join(' | '))}`);
  await p.end();
  return `first view ${Math.round(first / 1000)} KB, shift ${r.shift}`;
});

await test('other windows: nothing sticks out, the photograph keeps its label, the words have room', async () => {
  for (const [lang, dir] of Object.entries(LANGS)) for (const hash of ['', '#calendar', '#copy']) {
    const p = await open(1440, dir + hash); await p.waitForTimeout(500);
    if (hash) await p.has(hash === '#copy' ? '#copy [data-list] a' : '#calendar .day');
    for (const [width, height] of [[360, 640], [600, 900], [768, 1024], [900, 700], [1024, 768], [1110, 620], [1240, 700], [1366, 633], [1920, 950], [2560, 1300]]) {
      await p.setViewportSize({ width, height }); await settle(p);
      const r = await p.evaluate(() => { const d = document.documentElement, b = document.querySelector('.stage .photo').getBoundingClientRect(), n = document.querySelector('[data-other]').getBoundingClientRect(), [s, j, f] = ['.stage', '.stage .join', '.stage .facts'].map(q => document.querySelector(q).getBoundingClientRect()); return { over: d.scrollWidth - d.clientWidth, photo: b.width / b.height, end: n.right - innerWidth, low: Math.round(f.bottom - s.bottom), near: Math.round(f.top - j.bottom) }; });
      must(r.over <= 0 && r.end <= 0, `${lang} ${hash} at ${width}: ${Math.max(r.over, Math.round(r.end))} px too wide`);
      if (!hash) { must(Math.abs(r.photo / (1720 / 1524) - 1) < 0.02, `${lang} at ${width} x ${height}: the photograph is cropped, ${r.photo.toFixed(3)}`); must(r.low <= 0 && r.near >= 0, `${lang} at ${width} x ${height}: the words need ${Math.max(r.low, -r.near)} px more`); }
    }
    await p.end();
  }
});

await test('addresses: every one works from outside', async () => {
  for (const [lang, dir, w] of [['zh', '', 1440], ['en', 'en/', 390]]) {
    const p = await open(w, dir);
    for (const [hash, want, seen] of [['#films', 'a', '#h-films'], ['#posters', 'a', '#h-posters'], ['#cards', 'a', '#h-cards'], ['#booklet', 'a', '#h-booklet'], ['#music', 'a', '#h-music'], ['#sounds', 'a', '#h-sounds'], ['#making', 'a', '#h-making'], ['#plan', 'b', '#plan-0 h3'], ['#plan/6.4', 'b', '#plan-6-4'], ['#calendar', 'b', '#h-calendar'], ['#calendar?day=0', 'b', '#day0'], ['#calendar?d=2027-03-01&c=x', 'b', '#h-calendar'],
      ['#copy', 'b', '#copy [data-list] a'], [`#copy/${lang === 'zh' ? 'en-x-01' : 'zh-xiaohongshu-01'}`, 'b', '#copy .reader h2'], ['#rules', 'b', '#h-rules'], ['#rules/paid', 'b', '#rules-paid h3'], ['#downloads', 'b', '#h-downloads'], ['#downloads/licences', 'b', '#downloads-licences h3'], ['#films/save-60', 'a', '#viewer video'], ['#posters/life-door', 'a', '#viewer img']]) {
      await p.goto('about:blank'); await p.goto(url + dir + hash, { waitUntil: 'load' });
      await p.has(seen, 'after ' + hash); await settle(p);
      const [s] = await side(p); must(s === want, `${hash} shows side ${s}`);
      const top = await p.locator(seen).first().evaluate(e => { const b = e.getBoundingClientRect(); return b.top < innerHeight && b.bottom > 0; });
      must(top, `${hash} at ${w} in ${lang}: ${seen} is outside the window`);
    }
    await p.end();
  }
});

await test('sides: keys, buttons, language, back', async () => {
  const p = await open(1440, '');
  await p.waitForTimeout(400);
  await p.keyboard.press('b'); await p.has('#plan .ch.on h3'); must((await side(p))[0] === 'b', 'B does not turn');
  await p.click('.nav [data-go="calendar"]'); await p.has('#calendar .day'); must((await side(p))[1] === 'calendar', 'the head does not lead to the calendar');
  must((await p.getAttribute('[data-other]', 'href')).endsWith('#calendar'), 'the other language would lose the place');
  await p.keyboard.press('a'); await p.has('#h-save'); await p.keyboard.press('b'); await p.has('#calendar .day', 'B does not come back to the calendar');
  await p.reload({ waitUntil: 'load' }); await p.has('#calendar .day'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await settle(p); must(await p.evaluate(() => document.activeElement.id === 'main' && document.documentElement.dataset.side === 'b'), 'the link to the content leaves side B');
  await p.goBack(); await turned(p, 'a', 'Back does not lead to side A');
  await p.end();
  const q = await open(390, 'en/');
  await q.click('.bar [data-sheet]'); await q.has('#sheet [data-go="copy"]'); await q.click('#sheet [data-go="copy"]'); await q.has('#copy [data-list] a'); must(!(await q.isVisible('#sheet')), 'the contents stay open');
  await q.click('.bar [data-turn="a"]'); await turned(q, 'a', 'the key A does not turn on a phone');
  await q.end();
});

await test('sides: a line of the contents leads to its heading', async () => {
  for (const [dir, w] of [['', 1440], ['', 390], ['en/', 390]]) {
    const p = await open(w, dir + '#rules'), n = ` at ${w} ${dir}`;
    await p.click('#rules .rail a[href="#rules/paid"]'); await lands(p, '#rules-paid h3', 'the line leads past the paid placements' + n);
    await p.goto(url + dir + '#downloads'); await p.click('#downloads .rail a[href="#downloads/covers"]'); await lands(p, '#downloads-covers h3', 'the line leads past the covers' + n);
    await p.goto(url + dir + '#plan'); await p.has('#plan .turns .btn'); await p.locator('#plan .turns .btn').last().click(); await lands(p, '#plan .ch.on h3', 'the next chapter does not begin at its heading' + n);
    await p.end();
  }
});

await test('sides: the letters can be switched off', async () => {
  const p = await open(1440, ''); await p.waitForTimeout(400);
  await p.click('[data-letters]'); await p.keyboard.press('b'); await settle(p); must((await side(p))[0] === 'a', 'B still turns');
  await p.click('[data-letters]'); await p.keyboard.press('b'); await turned(p, 'b', 'B does not come back'); await p.end();
});

await test('film: plays with sound, chapters, end', async () => {
  for (const w of [390, 1440]) {
    const p = await open(w, '');
    await p.click('.stage .play');
    await p.waitForFunction(() => { const v = document.querySelector('.stage video'); return v && !v.paused && v.currentTime > .2 && !v.muted; }, null, { timeout: 15000 });
    const src = await p.evaluate(() => document.querySelector('.stage video').currentSrc); must(src.includes(w < 700 ? '9x16' : '16x9'), `${w}: ${src}`);
    await p.locator('.tape button').nth(3).click();
    await p.waitForFunction(() => document.querySelector('.stage video').currentTime >= 26, null, { timeout: 8000 });
    await p.click('.stage .leave'); must(!(await p.locator('.stage video').count()), 'the film stays');
    await p.locator('#years [role="radio"]').nth(1).click(); must(await p.isVisible('#years .told[data-f="2"]'), 'the second year does not come up');
    await p.end();
  }
});

await test('films: filters and viewer', async () => {
  const p = await open(1440, '#films');
  const hrefs = () => p.evaluate(() => [...document.querySelectorAll('#films .still')].map(a => a.getAttribute('href')));
  const pick = async (menu, v) => { await p.click(`#films [data-menu="${menu}"] [data-v="${v}"]`); await settle(p); return hrefs(); };
  await pick('lang', 'en'); await every(p, '#films .still', '-en-', 'language'); await pick('ratio', '9x16'); await every(p, '#films .still', '9x16$', 'ratio');
  await pick('ratio', ''); const short = await pick('len', 's'); must(short.length && short.every(h => /-(6|12|15)(ad)?-/.test(h)), 'length ' + short.join(' '));
  await pick('len', ''); const ads = await pick('use', 'ad'); must(ads.length > 0, 'nothing for paid use'); await pick('use', '');
  await p.locator('#films .still').first().click(); await p.has('#viewer video');
  await p.waitForFunction(() => { const v = document.querySelector('#viewer video'); return v && v.currentTime > .1; }, null, { timeout: 15000 });
  must(/^#films\/.+-en-/.test((await side(p))[2]), 'address of the film');
  await p.click('#viewer [data-menu="v-lang"] [data-v="zh"]'); await comes(p, () => location.hash.includes('-zh-'), 'the viewer does not change the language');
  must(await p.locator('#viewer .do a[download]').count() > 0, 'no download'); await p.click('#viewer [data-step="1"]'); await settle(p);
  await p.keyboard.press('Escape'); await shut(p, 'Esc does not close'); await comes(p, () => location.hash === '#films', 'the address after closing');
  must(await p.evaluate(() => !document.querySelector('video')), 'a film goes on playing');
  await p.end();
});

await test('posters: ratio, keyboard, back, swipe', async () => {
  const p = await open(1440, '#posters');
  await p.click('#posters [data-menu="ratio"] [data-v="9x16"]'); await every(p, '#series-life .print', '9x16$', 'ratio');
  await p.click('#posters [data-menu="lang"] [data-v="en"]'); await every(p, '#series-life .print', '-en-', 'language');
  await p.locator('#series-life .print').first().click(); await p.has('#viewer img');
  await at(p, '#posters/life-', 'address of the picture'); const a = (await side(p))[2]; await settle(p); await p.keyboard.press('ArrowRight'); await comes(p, a => location.hash !== a, 'the right arrow does not move on', a); await settle(p); await p.keyboard.press('ArrowLeft'); await comes(p, a => location.hash === a, 'the left arrow does not go back', a);
  must(await p.evaluate(() => { const r = document.querySelector('#viewer img').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'the picture is cut off');
  await p.goBack(); await shut(p, 'Back does not close the picture');
  await p.end();
  const q = await open(390, 'en/#posters/life-door'); await q.has('#viewer img'); must((await side(q))[2].includes('life-door-en'), 'nearest version'); await q.click('#viewer [data-shut]'); await shut(q, 'the close button'); await q.end();
});

await test('booklet and music', async () => {
  const p = await open(1440, '#booklet');
  await p.waitForTimeout(600); await p.click('#booklet [data-leaf="1"]');
  await comes(p, () => document.querySelector('[data-page-no]').textContent.trim() === '2–3', 'page number');
  await comes(p, () => { const l = document.querySelector('.leaf.turned .back')?.getBoundingClientRect(), b = document.querySelector('.book').getBoundingClientRect(); return l && l.width > 100 && l.left >= b.left - 2; }, 'the left page is not there');
  await p.goto(url + '#music'); await p.waitForTimeout(900); await p.locator('.tracks button').nth(1).click();
  await comes(p, () => document.querySelectorAll('.tracks button')[1].getAttribute('aria-pressed') === 'true', 'the piece does not play'); await p.end();
  const q = await open(390, 'en/#booklet'); await q.waitForTimeout(600); await q.click('#booklet [data-leaf="1"]'); await comes(q, () => document.querySelector('[data-page-no]').textContent.trim() === '2', 'the strip does not move'); await q.end();
});

await test('sounds: every file is there, a press plays it, steps, all in a row, download', async () => {
  const list = json('data/sounds.json'), miss = list.flatMap(s => s[3]).map(f => `sounds/${f[0]}.flac`).concat('sounds/preview.mp3', 'sounds/ANet-Card-sounds.zip').filter(f => !here(f)); must(!miss.length, `missing: ${miss.slice(0, 5)}`);
  for (const [w, dir] of [[1440, 'en/'], [390, '']]) {
    const p = await open(w, dir + '#sounds'), S = s => p.locator('#sounds ' + s), press = s => (w < 700 ? S(s).tap() : S(s).click()), now = () => S('[data-name]').textContent();
    must(await S('[data-s]').count() === list.length, 'number of sounds'); await comes(p, () => document.querySelector('#sounds [data-s][role="button"]'), 'the script of the sounds');
    await p.evaluate(() => { window.played = 0; const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.played++; return s.apply(this, a); }; });
    await press('[data-s="note"]'); await comes(p, () => window.played === 1, 'a press plays nothing'); must(await now() === 'note' && await S('[data-nth] button').count() === 15, 'the display'); await S('[data-nth] button').nth(6).click(); await comes(p, () => window.played === 2, 'a step plays nothing'); must((await S('[data-get]').getAttribute('href')).endsWith('sounds/note-7.flac'), 'the link to the file');
    const got = p.waitForEvent('download', { timeout: 20000 }); await press('[data-get]'); must((await got).suggestedFilename() === 'note-7.flac', 'the download');
    await press('[data-all]'); await comes(p, () => document.querySelector('#sounds [data-s="mark"]').hasAttribute('aria-current'), 'the sheet does not follow'); await press('[data-all]'); await comes(p, () => /^[A-Z连]/.test(document.querySelector('#sounds [data-word]').textContent), 'it does not stop');
    await p.end();
  }
  return `${list.length} sounds, ${list.reduce((n, s) => n + s[3].length, 0)} files`;
});

await test('maker of life cards', async () => {
  const p = await open(1440, '#cards');
  await p.waitForFunction(() => document.querySelector('life-card-maker')?.shadowRoot?.querySelector('canvas')?.width > 0, null, { timeout: 15000 });
  await p.locator('life-card-maker input').first().fill('Test'); await p.waitForTimeout(500);
  const got = p.waitForEvent('download', { timeout: 20000 }); await p.locator('life-card-maker .actions button').first().click(); const d = await got;
  must(fs.statSync(await d.path()).size > 20000, 'the picture is empty'); await p.end(); return d.suggestedFilename();
});

await test('plan: chapters, whole text, tables on a phone, print', async () => {
  const p = await open(1440, '#plan');
  await p.has('#plan-0 h3'); await p.click('[data-toc] a[href="#plan/10"]'); await p.has('#plan-10 h3'); must(await p.locator('#plan .ch:visible').count() === 1, 'more than one chapter');
  await p.click('#plan .turns .btn:last-child'); await p.has('#plan-11 h3'); await p.click('[data-whole]'); must(await p.locator('#plan .ch:visible').count() > 15, 'not the whole text');
  await p.emulateMedia({ media: 'print' }); must(!(await p.isVisible('.head')) && await p.isVisible('#plan .cover'), 'print style'); await p.end();
  const q = await open(390, 'en/#plan/6'); await q.has('#plan-6 h3'); await q.click('[data-toc-open]'); await q.has('[data-toc] a[href="#plan/12"]'); await q.click('[data-toc] a[href="#plan/12"]'); await q.has('#plan-12 h3'); must(await q.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'too wide on a phone'); await q.end();
});

await test('calendar: date, filters, gate, details, files', async () => {
  const p = await open(1440, '#calendar'), rows = json('data/calendar-zh.json').rows;
  await p.has('#calendar .day'); must(await p.locator('#calendar .entry').count() === rows.length, 'number of entries');
  await p.fill('#calendar [data-d]', '2027-03-01'); await settle(p); must((await side(p))[2].includes('d=2027-03-01'), 'the date is not in the address');
  must(await p.getAttribute('#day0 time', 'datetime') === '2027-03-01', 'D does not fall on the date'); must(await p.getAttribute('#calendar .day time', 'datetime') === '2027-02-08', 'the first day');
  const save = async what => { const got = p.waitForEvent('download', { timeout: 15000 }); await p.click(`#calendar [data-${what}]`); const d = await got; return [fs.readFileSync(await d.path(), 'utf8'), d.suggestedFilename()]; };
  const [csv, name] = await save('csv'); must(csv.startsWith('\ufeff') && csv.trim().split('\r\n').length >= rows.length + 1, 'CSV has ' + csv.trim().split('\r\n').length + ' lines'); must(csv.includes('2027-03-01'), 'CSV without the new date');
  const [ics] = await save('ics'); must((ics.match(/BEGIN:VEVENT/g) || []).length === rows.length, 'ICS entries'); must(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75), 'ICS lines too long'); must(new Set(ics.match(/UID:.+/g)).size === rows.length, 'UID twice');
  await p.selectOption('#calendar [data-c]', 'x'); await settle(p); must(await p.locator('#calendar .entry').count() === rows.filter(r => r.c === 'x').length, 'filter by channel');
  await p.click('#calendar [data-menu="p"] [data-v="1"]'); await settle(p); await p.has('#calendar .none, #calendar .entry'); await p.selectOption('#calendar [data-c]', ''); await settle(p); must(await p.locator('#calendar .entry').count() === rows.filter(r => r.paid).length, 'filter by placement');
  await p.click('#calendar [data-menu="p"] [data-v=""]'); await settle(p);
  const first = p.locator('#calendar .entry button').first(); await first.click(); await p.has('#calendar .more .facts'); await p.has('#calendar .more .do');
  await p.click('#calendar [data-menu="g"] [data-v="O"]'); await p.has('#calendar .anchor input'); await p.fill('#calendar .anchor input', '2027-04-05'); await p.locator('#calendar .anchor input').dispatchEvent('change'); await settle(p); must((await side(p))[2].includes('s=2027-04-05'), 'the date of the gate'); await p.has('#calendar time[datetime="2027-04-05"]');
  await p.end(); return name;
});

await test('calendar: every entry leads to its text and material', async () => {
  const p = await open(1440, 'en/#calendar?day=0'); await p.has('#day0'); const n = json('data/calendar-en.json').rows.filter(r => r.d === 0).sort((a, b) => (a.t || '').localeCompare(b.t || '')).findIndex(r => r.copy && r.a.some(x => media.films.concat(media.posters).some(m => m.id === x))); await p.locator('#day0 .entry > button').nth(n).click(); await p.has('#day0 .more .btn'); await p.waitForFunction(() => document.querySelectorAll('#day0 .thumbs > *').length > 0, null, { timeout: 8000 });
  if (await p.locator('#day0 .thumbs a').count()) { await p.locator('#day0 .thumbs a').first().click(); await p.has('#viewer h2'); await p.keyboard.press('Escape'); await settle(p); must((await side(p))[0] === 'b', 'after the picture the calendar is gone'); }
  await p.click('#day0 .more .btn'); await p.has('#copy .reader h2'); must((await side(p))[1] === 'copy', 'the text does not open'); await p.end();
});

await test('calendar: material in the order of posting, and the day stays below a picture', async () => {
  const J = json('data/calendar-zh.json'), there = new Set(media.films.concat(media.posters).map(x => x.id)), e = J.rows.find(r => r.a.length > 2 && r.a.every(a => there.has(a)));
  if (!e) return 'no entry with three finished pieces yet';
  const p = await open(1440, `#calendar?day=${e.d}&c=${e.c}`); await p.has('#day' + e.d);
  await p.locator(`#day${e.d} .entry > button`, { hasText: e.i }).first().click(); await p.has(`#day${e.d} .thumbs a`);
  must(JSON.stringify(await p.evaluate(d => [...document.querySelectorAll(`#day${d} .thumbs a`)].map(a => a.hash.split('/')[1]), e.d)) === JSON.stringify(e.a), 'not in the order of the calendar');
  await p.locator(`#day${e.d} .thumbs a`).nth(1).click(); await at(p, '#', 'no address'); await comes(p, id => location.hash.endsWith('/' + id), 'the second piece does not open', e.a[1]);
  must((await p.textContent('#viewer .kick .num')).includes(String(e.a.length)), 'the arrows leave the entry'); await p.reload({ waitUntil: 'load' }); await p.has('#viewer h2', 'the viewer after a reload'); must((await side(p))[1] === 'calendar', 'after a reload the calendar is gone');
  await p.keyboard.press('Escape'); await shut(p, 'Esc after a reload'); await at(p, '#calendar', 'the address after a reload'); await p.has(`#day${e.d}`); await p.end();
});

await test('calendar: today, while the campaign runs', async () => {
  const p = await open(1440, '#calendar', { clock: '2027-01-20T02:00:00Z' }); await p.has('#calendar .today'); await p.has('#day2 em');
  must((await p.textContent('#calendar .today')).includes('1 月 20 日'), 'the date of today'); await p.click('#calendar .today'); await comes(p, () => { const y = document.querySelector('#day2').getBoundingClientRect().top; return y > 0 && y < 300; }, 'the button does not lead to today'); await p.end();
  const q = await open(390, 'en/#calendar', { clock: '2028-01-20T02:00:00Z' }); await q.has('#calendar .day'); must(!(await q.isVisible('#calendar .today')), 'today, long after the campaign'); await q.end();
});

await test('copy: search, filters, reader, buttons', async () => {
  const p = await open(1440, '#copy'), zh = json('data/copy-zh.json');
  await p.has('#copy [data-list] a'); const all = await p.locator('#copy [data-list] a').count(); must(all === zh.length, `${all} of ${zh.length} texts`);
  await p.fill('#copy [data-q]', '1988'); await p.waitForTimeout(500); const few = await p.locator('#copy [data-list] a').count(); must(few > 0 && few < all, 'search'); must(await p.locator('#copy mark').count() > 0, 'the word found is not marked');
  await p.fill('#copy [data-q]', ''); await p.waitForTimeout(400); await p.selectOption('#copy [data-c]', 'weibo'); await settle(p); must(await p.locator('#copy [data-list] a').count() === zh.filter(r => r.c === 'weibo').length, 'channel');
  await p.selectOption('#copy [data-c]', ''); await p.selectOption('#copy [data-a]', 'elders').catch(() => {}); await p.selectOption('#copy [data-a]', ''); await settle(p);
  const read = async r => { await p.goto(url + '#copy/' + r.id); await p.has('#copy .reader .part'); await p.waitForFunction(id => document.querySelector('#copy .reader .kick .num')?.textContent === id, r.id); };
  const paste = async (n, id = r.id) => { await p.evaluate(() => navigator.clipboard.writeText('')); await p.locator('#copy .reader .part header .btn:not(.all)').nth(n).click(); await p.waitForFunction(async () => await navigator.clipboard.readText(), null, { timeout: 5000 }); return p.evaluate(() => navigator.clipboard.readText()); };
  const bare = t => t.replace(/^#/, ''), tagged = x => x.tags.length && x.tags.every(t => (x.posted || x.body).includes('#' + bare(t)));
  const r = zh.find(x => x.c === 'xiaohongshu' && x.t && tagged(x)); await read(r);
  must(await paste(0) === r.t, 'the title'); must((await paste(1)).trim() === (r.posted || r.body).trim(), 'the text'); must(await p.locator('#copy .reader .part header .btn:not(.all)').count() === 2, 'the tags are offered twice'); must(!(await p.locator('#copy .reader .before').textContent()).includes('undefined'), 'undefined');
  const s = zh.find(x => x.t && x.tags.length && !tagged(x)); if (s) { await read(s); const n = await p.locator('#copy .reader .part header .btn:not(.all)').count(), all = []; for (let i = 0; i < n; i++) all.push(await paste(i)); must(all.some(x => s.tags.every(t => x.includes(bare(t)))), `${s.id}: the tags cannot be copied`); }
  await p.end();
  const q = await open(390, 'en/#copy'); await q.has('#copy [data-list] a'); await q.evaluate(() => scrollTo(0, 1500)); await q.waitForTimeout(200); const y = await q.evaluate(() => scrollY); await q.locator('#copy [data-list] a').nth(14).click(); await q.has('#copy .reader h2'); must(!(await q.isVisible('#copy [data-list]')), 'list and reader together on a phone');
  await q.click('#copy .reader .back a'); await q.has('#copy [data-list] a'); await settle(q); const back = await q.evaluate(() => scrollY); must(Math.abs(back - y) < 700, `the list has lost its place (${y}, ${back})`); await q.end();
});

await test('copy: every text is there from the first word to the last', async () => {
  const p = await open(1440, '#copy'), lost = []; let n = 0;
  await p.has('#copy [data-list] a');
  for (const l of ['zh', 'en']) for (const r of json(`data/copy-${l}.json`)) {
    await p.evaluate(id => { location.hash = '#copy/' + id; }, r.id); await p.waitForFunction(id => document.querySelector('#copy .reader .kick .num')?.textContent === id, r.id, { polling: 20 });
    const got = (await p.evaluate(() => [...document.querySelectorAll('#copy .reader .part')].map(x => x.textContent).join(' '))).replace(/[\s#>*`-]/g, '');
    for (const line of (r.posted || r.body).split('\n')) { const x = line.replace(/^\d+\. /, '').replace(/[\s#>*`-]/g, ''); if (x && !got.includes(x)) { lost.push(`${r.id}: ${line.slice(0, 40)}`); break; } }
    n++;
  }
  must(!lost.length, `${lost.length} texts are incomplete: ${lost.slice(0, 6).join(' | ')}`); await p.end(); return `${n} texts`;
});

await test('copy: gates, blanks, notices, type', async () => {
  for (const [lang, dir] of Object.entries(LANGS)) {
    const J = json(`data/calendar-${lang}.json`), C = json(`data/channels-${lang}.json`), all = ['zh', 'en'].flatMap(l => json(`data/copy-${l}.json`)), due = new Set(J.rows.map(e => e.copy)), p = await open(1440, dir + '#copy');
    const read = async r => { await p.goto(url + dir + '#copy/' + r.id); await p.waitForFunction(id => document.querySelector('#copy .reader .kick .num')?.textContent === id, r.id); return p.textContent('#copy .reader .before'); };
    const w = J.wait.find(e => e.copy && !due.has(e.copy)); if (w) must((await read(all.find(r => r.id === w.copy))).includes(J.anchors[w.g]), `${w.copy} does not name its gate`);
    const f = J.rows.find(e => e.fill === 1 && e.copy); if (f) { await read(all.find(r => r.id === f.copy)); must(await p.locator('#copy .reader mark.fill').count() > 0, `${f.copy}: the blanks are not marked`); }
    const m = J.rows.concat(J.wait).find(e => e.copy && e.miss); if (m) { const l = all.find(r => r.id === m.copy); await read(l); await p.locator('#copy .reader .miss button').first().click(); await p.waitForTimeout(200); const got = await p.evaluate(() => navigator.clipboard.readText()); must(m.miss.some(k => C.labels[k].text[m.copy.slice(0, 2)] === got), 'the notice that is missing cannot be copied'); }
    const h = all.find(r => r.c === 'gongzhonghao' && /^### /m.test(r.body)); if (h) { await read(h); must(await p.locator('#copy .reader .typed h4').count() > 0 && !/^### /m.test(await p.textContent('#copy .reader .typed')), 'the marks of the article stand in the text'); await p.locator('#copy .reader .part:has(.typed) header .btn').first().click(); await p.waitForTimeout(200); const types = await p.evaluate(async () => (await navigator.clipboard.read())[0].types); must(types.includes('text/html') && types.includes('text/plain'), `an article is copied as ${types}`); }
    await p.end();
  }
});

await test('covers: a table by platform, the arrows stay in the row', async () => {
  const p = await open(1440, '#downloads/covers'); await p.has('#downloads-covers .covers a'); const row = p.locator('.covers tbody tr').first(), ids = await row.locator('a').evaluateAll(a => a.map(x => x.hash.split('/')[1]));
  await row.locator('a').nth(1).click(); await comes(p, id => location.hash === '#posters/' + id, 'the cover does not open', ids[1]); await settle(p); await p.keyboard.press('ArrowRight'); await comes(p, id => location.hash === '#posters/' + id, 'the arrow leaves the row', ids[2]);
  await p.keyboard.press('Escape'); await comes(p, () => location.hash === '#downloads/covers', 'the address below the cover'); must((await side(p))[1] === 'downloads', 'the downloads are gone'); await p.end();
  const q = await open(390, 'en/#posters'); await q.locator('.onward a').click(); await lands(q, '#downloads-covers h3', 'the posters do not lead to the covers'); await q.end();
});

await test('rules and downloads: notices can be copied, masters unfold', async () => {
  const p = await open(1440, 'en/#rules'); await p.has('#rules .notices button'); await p.locator('#rules .notices button').first().click(); await p.waitForTimeout(150); must(await p.evaluate(() => navigator.clipboard.readText()) === await p.locator('#rules .notices blockquote').first().textContent(), 'notice'); await p.has('#say');
  await p.click('.nav [data-go="downloads"]'); await p.has('#downloads summary'); await p.locator('#downloads summary').first().click(); await p.has('#downloads details[open] a'); must((await p.getAttribute('#downloads details[open] a', 'href')).includes('/releases/download/'), 'master address'); await p.end();
});

await test('without scripts, and with less motion', async () => {
  const p = await open(1440, '', { javaScriptEnabled: false }); for (const s of ['#h-save', '#films .still', '#series-life .print', '#h-rules', '#downloads summary']) must(await p.locator(s).first().isVisible(), 'without scripts: ' + s); await p.end();
  const q = await open(1440, '#booklet', { reducedMotion: 'reduce' }); await q.waitForTimeout(500); await q.click('#booklet [data-leaf="1"]'); await q.waitForTimeout(60); must(await q.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0, 'something moves'); await q.keyboard.press('b'); await q.has('#plan .ch.on h3'); await q.end();
});

await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
