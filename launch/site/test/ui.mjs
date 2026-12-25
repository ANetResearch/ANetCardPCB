#!/usr/bin/env node
// What the interface promises, tried in a browser with the posters in place of the live card (README.md, "Interface"): run it after node build.mjs.
//   node test/ui.mjs                        everything, with a mouse at 1280 px and with a finger at 390 px
//   node test/ui.mjs --only=form,film       these parts: voice form trouble place still plain hands shift film book looks signs
//   node test/ui.mjs --width=390  --all  --firefox     one width; also the figures of what is right; in Firefox (or --webkit)
import { LANGUAGES } from '../src/languages.mjs';
import { start, WIDTHS, argv, ok as line, end, copy, built, plain } from './browser.mjs';

const want = (n) => !argv.only || String(argv.only).split(',').includes(n);
const site = await start(), errors = [];

for (const W of WIDTHS) {
  const H = W < 500 ? 844 : 800, ok = (yes, what, more) => line(yes, `${W} ${what}`, more);
  const open = async (where = 'en/', o = {}) => {
    const c = await site.visitor(W, o), p = await c.newPage();
    p.loads = 0; p.said = [];
    p.on('load', () => p.loads++);
    p.on('pageerror', (e) => { if (!/ViewTransition|Transition was/.test(e.message)) errors.push(e.message); });      // an answer of the service has no styles, so it cannot take part in a soft change
    p.on('console', (m) => { if (/warn|error/.test(m.type())) p.said.push(m.text()); });
    await p.goto(`${site.url}${where}?poster`); p.loads = 1;                 // Firefox counts its empty first page, too
    if (o.javaScriptEnabled !== false) { await p.waitForFunction(() => document.querySelector('[data-sound]') && !document.querySelector('[data-sound]').hidden, null, { timeout: 60000 }); await p.waitForTimeout(300); }
    return p;
  };
  // a page that moves, without the live card: the posters stand because the browser has no WebGL
  const moving = async (where = 'en/') => {
    const c = await site.visitor(W), p = await c.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : get.call(this, t, ...a); }; });
    await p.goto(`${site.url}${where}`);
    await p.waitForFunction(() => document.querySelector('.is-book') && !document.querySelector('[data-sound]').hidden, null, { timeout: 60000 });
    return p;
  };
  const press = (p, sel) => (W < 500 ? p.tap(sel) : p.click(sel));
  const text = async (p, sel) => plain(await p.evaluate((q) => document.querySelector(q).textContent, sel));
  const has = (p, name, sel = '.hero [data-signup]') => p.waitForFunction(([q, c]) => document.querySelector(q).classList.contains(c), [sel, name], { timeout: 20000 });
  // the language in three places: the page, the strings of its scripts, the address
  const lang = (p) => p.evaluate(() => { const d = document.querySelector('#anet-data'); return [document.documentElement.lang.slice(0, 2), d ? JSON.parse(d.textContent).lang : '', location.pathname.split('/').at(-2)].join(); });
  const settled = (p, l) => p.waitForFunction((x) => {
    const d = document.querySelector('#anet-data'), key = document.querySelector('[data-sound]');
    return d && JSON.parse(d.textContent).lang === x && key && !key.hidden && !document.documentElement.classList.contains('is-changing') && !document.querySelector('[data-lang]').open;
  }, l, { timeout: 20000 });
  const choose = async (p, l) => { await press(p, '.lang__key'); await p.waitForTimeout(80); await press(p, `.lang__list a[data-to-lang="${l}"]`); };
  const fromFoot = (p, l) => p.evaluate((x) => document.querySelector(`.foot__langs a[data-to-lang="${x}"]`).click(), l);

  if (want('voice')) {                                    // chosen with the keyboard: the focus stays, and somebody who listens is told
    const p = await open(), active = (f) => p.evaluate(f);
    await p.focus('.lang__key'); await p.keyboard.press('Enter'); await p.waitForTimeout(80);
    ok(await active(() => document.querySelector('[data-lang]').open), 'languages: Enter opens the list');
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown');
    ok(await active(() => document.activeElement.lang) === 'fr', 'languages: the arrows walk through the list');
    await p.keyboard.press('End');
    ok(await active(() => document.activeElement === [...document.querySelectorAll('.lang__link')].at(-1)), 'languages: End leads to the last one');
    await p.keyboard.press('Home'); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    ok(await active(() => !document.querySelector('[data-lang]').open && document.activeElement.matches('.lang__key')), 'languages: Escape closes the list, the focus is on the key');
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(80);
    await p.keyboard.press('Enter'); await settled(p, 'fr'); await p.waitForTimeout(200);
    ok(await active(() => document.activeElement.matches('.lang__key') && document.activeElement.getAttribute('aria-label')) === `${copy('fr', 'bar.languageLabel')}: ${LANGUAGES.fr.name}`, 'languages: then the focus is on the key, its name is in the new language');
    ok(await text(p, '[data-display-live]') === copy('fr', 'a11y.live.language'), 'languages: a reader with a screen reader is told', await text(p, '[data-display-live]'));
    ok(await p.title() === plain(built('fr').match(/<title>(.*?)<\/title>/s)[1]), 'languages: the title of the window', await p.title());
    await p.context().close();
  }

  if (want('form')) {                                     // what is typed stays, what the form says is said again, what it sends is the language that is read
    const p = await open(), H1 = '.hero ';
    await p.fill(`${H1}[name=email]`, 'nora@home');
    await press(p, `${H1}[data-submit]`); await p.waitForTimeout(400);
    ok(await text(p, `${H1}[data-error]`) === copy('en', 'form.errors.invalid') && await p.evaluate(() => document.activeElement.name === 'email' && document.activeElement.getAttribute('aria-invalid') === 'true'), 'form: a wrong address is explained, the focus is in the field');
    await choose(p, 'es'); await settled(p, 'es');
    ok(await text(p, `${H1}[data-error]`) === copy('es', 'form.errors.invalid') && await p.inputValue(`${H1}[name=email]`) === 'nora@home', 'form: the reason in the next language, what was typed is still there');
    await p.fill(`${H1}[name=email]`, 'busy@example.com'); await p.waitForTimeout(400);
    ok(await text(p, `${H1}[data-error]`) === '' && !(await p.evaluate(() => document.querySelector('.hero [name=email]').hasAttribute('aria-invalid'))), 'form: the reason goes with the next letter');
    site.list = () => ({ status: 429, json: { state: 'busy' } });
    await press(p, `${H1}[data-submit]`); await has(p, 'is-told');
    ok(await text(p, `${H1}[data-status]`) === copy('es', 'form.states.busy'), 'form: too many tries');
    await choose(p, 'fr'); await settled(p, 'fr');
    ok(await text(p, `${H1}[data-status]`) === copy('fr', 'form.states.busy'), 'form: the same in the next language');
    site.list = null;
    await p.fill(`${H1}[name=email]`, 'nora@example.com'); await press(p, `${H1}[data-submit]`); await has(p, 'is-joined'); await p.waitForTimeout(700);
    const sent = site.seen.at(-1), consent = built('fr').match(/name="consent_version" value="([^"]+)"/)[1];
    ok(sent.language === 'fr' && sent.source === '/fr/' && sent.consent === 'yes' && sent.consent_version === consent, 'form: the service gets the language that is read and the version of the consent', JSON.stringify(sent));
    ok(await p.evaluate(() => document.activeElement.matches('[data-thanks-line]')), 'form: the focus is on the thanks');
    const thanks = (l) => `${copy(l, 'form.thanks')} ${copy(l, 'form.written').replace('{email}', 'nora@example.com')}`;
    ok(await text(p, `${H1}[data-thanks-line]`) === thanks('fr'), 'form: the thanks', await text(p, `${H1}[data-thanks-line]`));
    await choose(p, 'en'); await settled(p, 'en');
    ok(await text(p, `${H1}[data-thanks-line]`) === thanks('en') && await p.evaluate(() => document.querySelector('#list [data-signup]').classList.contains('is-joined')), 'form: the thanks in the next language, and at the end of the page too');
    const n = site.seen.length;
    await press(p, `${H1}[data-again]`); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.activeElement.name === 'email' && document.activeElement.value === ''), 'form: "Use another address" gives the empty field back');
    await p.fill(`${H1}[name=email]`, 'Nora@example.com'); await press(p, `${H1}[data-submit]`); await has(p, 'is-joined');
    ok(site.seen.length === n, 'form: an address that has been written to in this visit is not sent twice');
    await p.context().close();
    const q = await open('es/');
    site.list = () => ({ drop: true });
    await q.fill(`${H1}[name=email]`, 'net@example.com'); await press(q, `${H1}[data-submit]`); await has(q, 'is-told');
    ok(await text(q, `${H1}[data-status]`) === copy('es', 'form.states.network') && await q.inputValue(`${H1}[name=email]`) === 'net@example.com', 'form: no network: it is said, and the address stays');
    site.list = null; await press(q, `${H1}[data-submit]`); await has(q, 'is-joined');
    ok(true, 'form: the second press gets through');
    await q.context().close();
    const r = await open('fr/'); let k = 0;
    site.list = () => (k++ ? null : { status: 400, json: { state: 'invalid', field: 'retry' } });
    await r.fill(`${H1}[name=email]`, 'retry@example.com'); await r.keyboard.press('Enter'); await has(r, 'is-joined');
    ok(k === 2, 'form: asked to wait, it sends once more by itself'); site.list = null;
    await r.context().close();
  }

  if (want('trouble')) {                                  // whatever goes wrong before the change: the page is not touched, the browser follows the link
    const fr = built('fr');
    for (const [name, answer] of [
      ['a page that breaks off', { status: 200, body: fr.slice(0, fr.length >> 1) }],
      ['an answer of 500', { status: 500, body: 'no' }],
      ['another edition of the page', { status: 200, body: fr.replace('<style>', '<style>.x{color:red}') }],
      ['another element somewhere', { status: 200, body: fr.replace('<div class="qas">', '<div class="qas"><p>Un mot de plus</p>') }],
    ]) {
      const p = await open();
      site.hook = (q) => (q.url === '/fr/' && !q.doc ? answer : null);
      // while it goes on, no picture of the page has two languages in it
      await p.evaluate(() => { window.__mixed = 0; const one = document.querySelector('h1'), two = document.querySelector('.hero .wide__label'), a = one.textContent, b = two.textContent; new MutationObserver(() => { if ((one.textContent === a) !== (two.textContent === b)) window.__mixed++; }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
      const nav = p.waitForNavigation({ timeout: 15000 }).catch(() => null);
      await choose(p, 'fr'); const mixed = await p.evaluate(() => window.__mixed ?? 0).catch(() => 0); await nav; site.hook = null; await settled(p, 'fr');
      ok(await lang(p) === 'fr,fr,fr' && p.loads === 2 && !mixed, `languages: ${name}: the browser opens it`, `${await lang(p)}, ${p.loads} loads`);
      await p.context().close();
    }
    {
      const p = await open(); site.hook = (q) => (q.url === '/fr/' ? { wait: 3000 } : null);
      await choose(p, 'fr'); await p.waitForTimeout(700);
      ok(await p.evaluate(() => document.querySelector('[data-lang]').classList.contains('is-waiting') && document.documentElement.lang.startsWith('en')), 'languages: a slow page: the key breathes, the words stay');
      await settled(p, 'fr'); site.hook = null;
      ok(p.loads === 1, 'languages: then the words change on the spot');
      await p.context().close();
    }
    for (const [name, late] of [['a page', /\/fr\/$/], ['a script', /\/words-[^/]+\.js$/]]) {
      const p = await open(); let n = 0; site.hook = (q) => (late.test(q.url) && n++ === 0 ? { wait: 9000 } : null);
      const nav = p.waitForNavigation({ timeout: 15000 }).catch(() => null); await choose(p, 'fr'); await nav; site.hook = null; await settled(p, 'fr');
      ok(p.loads === 2 && n > 0, `languages: ${name} that does not come: the browser opens the page`);
      await p.context().close();
    }
    {
      const p = await open(); let n = 0; site.hook = (q) => (/\/words-[^/]+\.js$/.test(q.url) && n++ === 0 ? { wait: 3500 } : null);
      await choose(p, 'fr'); await p.waitForTimeout(700); const breathes = await p.evaluate(() => document.querySelector('[data-lang]').classList.contains('is-waiting'));
      await fromFoot(p, 'es'); await settled(p, 'es'); await p.waitForTimeout(500); site.hook = null;
      ok(n > 0 && breathes && await lang(p) === 'es,es,es' && p.loads === 1 && !await p.evaluate(() => document.querySelector('[data-lang]').classList.contains('is-waiting')), 'languages: another choice while the script is on its way: the last one counts', `${await lang(p)}, ${p.loads} loads, ${n} times asked for, the key ${breathes ? 'breathes' : 'does not breathe'}`);
      await p.context().close();
    }
    {
      const p = await open(); site.hook = (q) => (q.url === '/fr/' ? { wait: 4800 } : null);
      await choose(p, 'fr'); await p.waitForTimeout(500); const t = Date.now(); await fromFoot(p, 'es'); await settled(p, 'es'); const took = Date.now() - t;
      await p.waitForTimeout(4600); site.hook = null;
      ok(took < 4000 && await lang(p) === 'es,es,es' && p.loads === 1, 'languages: another choice while a page is on its way: that page is not waited for', `${took} ms, ${await lang(p)}`);
      await p.context().close();
    }
    {
      const p = await open(); await p.context().setOffline(true);
      await choose(p, 'fr'); await p.waitForTimeout(1200);
      ok(await p.evaluate(() => document.documentElement.lang.startsWith('en') && document.querySelector('.lang__list [aria-current]').lang.startsWith('en')) && await text(p, '[data-display-live]') === copy('en', 'form.states.network'), 'languages: without a line the page stays, and it is said');
      await p.context().setOffline(false); await choose(p, 'fr'); await settled(p, 'fr');
      ok(p.loads === 1 || argv.webkit, 'languages: with the line it goes on the spot');           // WebKit never asks again for a script that did not come: there the link does it
      await p.context().close();
    }
    {
      const p = await open(); await choose(p, 'fr'); await settled(p, 'fr'); await p.waitForTimeout(700);
      await p.context().setOffline(true); await p.goBack(); await settled(p, 'en');
      ok(await lang(p) === 'en,en,en' && p.loads === 1, 'languages: Back without a line', await lang(p));
      await p.context().close();
    }
    {
      const p = await open();
      await press(p, '.lang__key'); await p.waitForTimeout(80);
      await p.evaluate(() => { for (const l of ['fr', 'es']) document.querySelector(`.lang__list a[data-to-lang="${l}"]`).click(); });
      await settled(p, 'es'); await p.waitForTimeout(400);
      ok(await lang(p) === 'es,es,es' && await text(p, '.lang__now') === LANGUAGES.es.key, 'languages: two choices at once: the last one counts', await lang(p));
      await fromFoot(p, 'en'); await p.waitForTimeout(140); await fromFoot(p, 'fr');
      await settled(p, 'fr'); await p.waitForTimeout(300);
      ok(await lang(p) === 'fr,fr,fr' && p.loads === 1, 'languages: a second choice while the words are on their way', await lang(p));
      await p.context().close();
    }
  }

  if (want('place')) {                                    // what the reader looks at, at 40 per cent of the window, keeps its place in every part of the page
    const p = await open(), off = [], total = await p.evaluate(() => document.documentElement.scrollHeight);
    let now = 'en';
    for (let y = 300; y < total - H; y += Math.round(H * 1.37)) {
      await p.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y); await p.waitForTimeout(700);
      const to = { en: 'fr', fr: 'es', es: 'en' }[now];
      const was = await p.evaluate(() => {
        const main = document.querySelector('main'), at = innerHeight * 0.4;
        let el = [0.5, 0.25, 0.75].map((x) => document.elementFromPoint(innerWidth * x, at)).filter((n) => n && !n.closest('.bar') && n !== document.body && n !== document.documentElement).sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height)[0];
        while (el && el !== main && getComputedStyle(el).display.startsWith('inline')) el = el.parentElement;
        window.__at = []; for (let q = el; q && q !== document.documentElement; q = q.parentElement) window.__at.push([q, q.getBoundingClientRect().top]);      // a line that is set anew: the block around it
        return window.__at.length;
      });
      await fromFoot(p, to); await settled(p, to); await p.waitForTimeout(450);
      if (was) off.push([Math.abs(await p.evaluate(() => { const [q, top] = window.__at.find(([n]) => n.isConnected); return q.getBoundingClientRect().top - top; })), y, `${now} > ${to}`]);
      now = to;
    }
    off.sort((a, b) => b[0] - a[0]);
    ok(off[0][0] < 1, `languages: the reader keeps his place, in ${off.length} places`, `at most ${off[0][0].toFixed(2)} px, at ${off[0][1]}, ${off[0][2]}`);
    await p.context().close();
  }

  if (want('still')) {                                    // reduced motion: every change is there at once
    const p = await open('en/', { reducedMotion: 'reduce' }), moving = () => p.evaluate(() => document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime > 5).length);
    await choose(p, 'fr'); await settled(p, 'fr');
    ok(await moving() === 0, 'reduced motion: no words breathe');
    await p.evaluate(() => document.querySelector('.qa:nth-child(2) .qa__q').click());
    ok(await p.evaluate(() => document.querySelector('.qa:nth-child(2)').open) && await moving() === 0, 'reduced motion: an answer is there at once');
    await p.fill('.hero [name=email]', 'calm@example.com'); await press(p, '.hero [data-submit]'); await has(p, 'is-joined'); await p.waitForTimeout(400);
    const smile = await p.evaluate(() => getComputedStyle(document.querySelector('.hero [data-smile]')).opacity), still = await moving();
    ok(smile === '1' && still === 0, 'reduced motion: the thanks stand there with their smile', `opacity ${smile}, ${still} movements`);
    await p.context().close();
  }

  if (want('plain')) {                                    // no script: list, questions and form as the browser does them
    const p = await open('en/', { javaScriptEnabled: false });
    await press(p, '.lang__key'); await p.waitForTimeout(400);
    const seen = await p.locator('.lang__list a[hreflang="fr"]').isVisible();
    await press(p, '.lang__list a[hreflang="fr"]'); await p.waitForURL('**/fr/**', { timeout: 10000 }).catch(() => {});
    ok(seen && new URL(p.url()).pathname.endsWith('/fr/'), 'no script: the list opens and its links lead on', p.url());
    await p.waitForTimeout(700);                          // the one page goes over into the other: until then a tap falls on the picture of the transition
    await p.locator('.qa:nth-child(2) .qa__q').scrollIntoViewIfNeeded(); await press(p, '.qa:nth-child(2) .qa__q'); await p.waitForTimeout(200);
    ok(await p.locator('.qa:nth-child(2) .qa__a').isVisible(), 'no script: a question opens');
    const n = site.seen.length;
    await p.locator('.hero [name=email]').fill('plain@example.com'); await press(p, '.hero [data-submit]'); await p.waitForTimeout(600);
    ok(site.seen.length === n + 1 && site.seen[n].language === 'fr' && site.seen[n].email === 'plain@example.com', 'no script: the form posts by itself', JSON.stringify(site.seen[n] || {}));
    await p.context().close();
  }

  if (want('hands')) {                                    // 44 px for a finger: the place that answers, not the drawing
    const p = await open(); await press(p, '.lang__key'); await p.waitForTimeout(400); await p.waitForFunction(() => !document.querySelector('.lang__list').getAnimations().length, null, { timeout: 4000 }).catch(() => {});
    const small = await p.evaluate(() => [...document.querySelectorAll('.bar a, .bar button, .bar summary, .signup button, .signup input:not([type=hidden]), .qa__q, .film__open, .key, .cross__arm, .textkey, .foot__links a, .chip, .arrow, .stop')].map((el) => {
      if (el.matches('.skip, [tabindex="-1"]') || el.closest('[hidden], dialog, .trap') || !el.offsetWidth) return '';
      const r = el.getBoundingClientRect(), a = getComputedStyle(el, '::after'), more = el.matches('.wide--sm') && a.content !== 'none' && a.position === 'absolute' ? -parseFloat(a.top) - parseFloat(a.bottom) : 0;
      return r.width < 43.9 || r.height + more < 43.9 ? `${el.className || el.nodeName} ${r.width.toFixed(0)} x ${(r.height + more).toFixed(0)}` : '';
    }).filter(Boolean));
    ok(!small.length, 'every control has 44 px', small.join('; '));
    await p.context().close();
  }

  if (want('shift')) {                                    // nothing jumps: the bar while the page is read, the form in all its states
    // the page comes in two pieces and is painted in between: the words, which stand in the middle, must not move when the rest is there
    const moved = [], places = ['<p class="lead hero__lead"', '<div class="signup__ask"', '<div class="signup__slot"', '<div class="signup__foot"', '<div class="signup__thanks"', '<div class="hero__card"'];
    for (const cut of places) {
      const c = await site.visitor(W), p = await c.newPage(), at = built('en').indexOf(cut); if (at < 0) { moved.push(`${cut} is not there`); continue; }
      site.hook = (q) => (q.doc && q.url === '/en/' ? { cut, rest: 700 } : null);
      await p.goto(`${site.url}en/?poster`); await p.waitForTimeout(400); site.hook = null;
      const cls = await p.evaluate(() => new Promise((done) => { let n = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) n += e.value; }).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => done(n), 200); }));
      if (cls > 0.0005) moved.push(`${cls.toFixed(4)} before ${cut}`);
      await c.close();
    }
    ok(!moved.length, 'the page comes in two pieces: nothing shifts', moved.join('; '));
    const p = await open();
    await p.evaluate(() => { window.__cls = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cls.push([e.value, e.sources.map((x) => x.node?.className || x.node?.nodeName).join('|')]); }).observe({ type: 'layout-shift' }); });
    const bar = () => p.evaluate(() => ['.lang__key', '[data-sound]', '.wordmark'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().left * 10) / 10).join()), a = await bar();
    await p.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' }));
    await p.waitForFunction(() => document.querySelector('[data-bar-join]').classList.contains('is-shown'), null, { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.querySelector('[data-bar-join]').classList.contains('is-shown')) && a === await bar(), 'the way to the list comes, and nothing in the bar moves', `${a} | ${await bar()} | ${await p.evaluate(() => document.querySelector('[data-bar-join]').className)}`);
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(400);
    const heights = {}, height = async (n) => { heights[n] = await p.evaluate(() => document.querySelector('.hero [data-signup]').offsetHeight); };
    const send = async (address) => { await p.fill('.hero [name=email]', address); await press(p, '.hero [data-submit]'); };
    await height('empty'); await send('x'); await p.waitForTimeout(400); await height('wrong');
    site.list = () => ({ status: 429, json: { state: 'busy' } }); await send('busy@example.com'); await has(p, 'is-told'); await p.waitForTimeout(400); await height('told');
    site.list = () => ({ wait: 900, status: 202, json: { ok: true, state: 'check-mail' } }); await send('a.rather.long.address@example-of-a-long-name.com'); await p.waitForTimeout(500); await height('sending');
    await has(p, 'is-joined'); await p.waitForTimeout(900); await height('joined'); site.list = null;
    ok(new Set(Object.values(heights)).size === 1, 'the form keeps its height in every state', JSON.stringify(heights));
    const cls = await p.evaluate(() => window.__cls); ok(cls.reduce((n, c) => n + c[0], 0) < 0.001, 'nothing shifts during all of it', cls.map((c) => c.join(' ')).join('; '));
    await p.context().close();
  }

  if (want('book')) {                                     // the booklet: what lies there after every kind of turn, and that nothing stays in the air
    const p = await moving(), wide = W >= 768;
    await p.evaluate(() => document.querySelector('[data-book-stage]').scrollIntoView({ block: 'center' }));
    await p.waitForFunction(() => [...document.querySelectorAll('.page__img')].every((i) => i.complete && i.naturalWidth), null, { timeout: 20000 });
    const lies = () => p.evaluate(() => `${document.querySelector('[data-book-no]').textContent} ${[...document.querySelectorAll('.page')].filter((x) => getComputedStyle(x).visibility === 'visible').map((x) => x.dataset.page).join()}`);
    const calm = () => p.waitForFunction(() => document.querySelector('.book__leaf').hidden, null, { timeout: 6000 }).then(() => p.waitForTimeout(60)), up = () => p.evaluate(() => !document.querySelector('.book__leaf').hidden);
    await p.waitForTimeout(2200); await calm();                                                              // its cover has lifted once and lies again
    ok(await lies() === '1 / 8 1', 'book: closed at first', await lies());
    const drag = async (share, back = 1) => { const b = await p.locator('[data-book-pages]').boundingBox(), y = b.y + b.height * 0.6, way = wide ? b.width : b.width * 0.94, from = b.x + b.width * (back > 0 ? 0.94 : 0.06); await p.mouse.move(from, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(from - back * way * share * i / 8, y); await p.waitForTimeout(24); } await p.waitForTimeout(120); await p.mouse.move(from - back * way * share, y); await p.waitForTimeout(40); };
    await drag(0.2); const air = await up(); await p.mouse.up(); await calm();
    ok(air && await lies() === '1 / 8 1', 'book: let go too early, the page falls back', `in the air ${air}, ${await lies()}`);
    await drag(0.8); await p.mouse.up(); await calm();
    ok(await lies() === (wide ? '2–3 / 8 2,3' : '2 / 8 2'), 'book: drawn over by hand', await lies());
    await press(p, '[data-book-turn="1"]'); await p.waitForTimeout(150); const half = await up(); await calm();
    ok(half && await lies() === (wide ? '4–5 / 8 4,5' : '3 / 8 3'), 'book: its key turns the page, one can see it turn', `${half}, ${await lies()}`);
    for (let i = 0; i < 9; i++) { await p.evaluate(() => document.querySelector('[data-book-turn="1"]').click()); await p.waitForTimeout(30); } await calm();
    ok(await lies() === '8 / 8 8', 'book: many quick presses end at the last page', await lies());
    await drag(0.8, -1); await p.mouse.up(); await calm();
    ok(await lies() === (wide ? '6–7 / 8 6,7' : '7 / 8 7'), 'book: drawn back by hand', await lies());
    await p.focus('[data-book-pages]'); await p.keyboard.press('Home'); await p.waitForTimeout(150);
    ok(await lies() === '1 / 8 1' && await p.evaluate(() => document.querySelector('[data-book-turn="-1"]').getAttribute('aria-disabled') === 'true'), 'book: Home leads to the cover', await lies());
    await p.context().close();
  }

  if (want('looks') && /nine-looks-16x9[^"]*mp4/.test(built('en'))) {       // the film runs by itself; a small card stops it at its look; the key lets it go on; a film with sound stops it
    const p = await moving(), times = JSON.parse(built('en').match(/<script type="application\/json" id="anet-data">(.*?)<\/script>/s)[1]).looks;
    const film = () => p.evaluate(() => { const v = document.querySelector('[data-reel="looks"] video'); return { t: v.currentTime, runs: !v.paused, lit: document.querySelector('.chip.is-shown input')?.value, sign: document.querySelector('[data-reel-key="looks"] .sign').dataset.sign }; });
    ok(!await p.evaluate(() => performance.getEntriesByType('resource').some((e) => /\.mp4/.test(e.name))), 'looks: no film is fetched before somebody is near');
    await p.evaluate(() => document.querySelector('.looks').scrollIntoView({ block: 'start' }));
    const runs = await p.waitForFunction(() => { const v = document.querySelector('[data-reel="looks"] video'); return !v.paused && v.currentTime > 1.9; }, null, { timeout: 25000 }).then(() => true, () => false), a = await film();
    ok(runs && a.lit !== 'cream' && a.sign === 'pause', 'looks: the film runs, and the small card of the look that is seen is lit', JSON.stringify(a));
    const stand = async (name) => { const at = times[name][2]; await p.waitForFunction(([t]) => { const v = document.querySelector('[data-reel="looks"] video'); return v.paused && !v.seeking && Math.abs(v.currentTime - t) < 0.2; }, [at], { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(250); return film(); };
    await press(p, '.chip:has([value="sage"])'); const s = await stand('sage');
    ok(!s.runs && Math.abs(s.t - times.sage[2]) < 0.2 && s.lit === 'sage' && s.sign === 'play', 'looks: a press on a small card, and the card turns to that look and stands', JSON.stringify(s));
    await press(p, '.chip:has([value="lemon"])'); await p.waitForTimeout(90); await press(p, '.chip:has([value="indigo"])'); const i = await stand('indigo');
    ok(!i.runs && Math.abs(i.t - times.indigo[2]) < 0.2 && i.lit === 'indigo', 'looks: two quick presses, the last one counts', JSON.stringify(i));
    await press(p, '[data-reel-key="looks"]'); await p.waitForTimeout(900); const g = await film();
    ok(g.runs && g.t > i.t + 0.2 && g.sign === 'pause', 'looks: its key lets the film go on', JSON.stringify(g));
    await press(p, '[data-reel-key="looks"]'); await p.waitForTimeout(200);
    ok(!(await film()).runs, 'looks: and stops it');
    ok(await p.evaluate(() => [...document.forms].filter((f) => /signup/.test(f.id)).some((f) => new FormData(f).get('colour') === 'indigo')), 'looks: the look goes with the form');
    await p.context().close();
  }

  if (want('film') && built('en').includes('data-film-play') && built('fr').includes('data-film-play')) {
    const p = await open(), room = () => p.evaluate(() => document.querySelector('[data-cinema]').open);
    await p.evaluate(() => document.querySelector('[data-film-play]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(600);
    await p.focus('[data-film-play]'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    ok(await room() && await p.evaluate(() => document.activeElement.matches('[data-film-video]') && !!document.activeElement.poster), 'film: it opens in its room, the focus is on the player, its first picture is the cover');
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    ok(!await room() && await p.evaluate(() => document.activeElement.matches('[data-film-play]') && document.querySelector('[data-film-video]').paused), 'film: Escape leads back to the cover');
    await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-film-video]').dispatchEvent(new Event('ended'))); await press(p, '[data-cinema-close]'); await p.waitForTimeout(400);
    const label = async () => [await text(p, '[data-film-label]'), await p.evaluate(() => document.querySelector('[data-film-play] .sign').dataset.sign)].join();
    ok(await label() === `${copy('en', 'film.again')},again`, 'film: seen to its end, the key says so', await label());
    await fromFoot(p, 'fr'); await settled(p, 'fr');
    ok(await label() === `${copy('fr', 'film.play')},play` && await p.evaluate(() => [...document.querySelectorAll('[data-film-video] source')].every((x) => /-fr-/.test(x.src))), 'film: another language has a film of its own', await label());
    await p.focus('[data-film-play]'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    await p.goBack(); await settled(p, 'en'); await p.waitForTimeout(300);
    ok(!await room(), 'film: Back while it plays closes the room', await lang(p));
    await p.context().close();
  }

  if (want('signs')) {                                    // the signs change with what they stand for
    const p = await open(), name = (q) => p.evaluate((x) => document.querySelector(x).dataset.sign, q); await p.waitForTimeout(800);
    await press(p, '[data-sound]'); await p.waitForTimeout(600); const off = await name('[data-sound] .sign'), pressed = await p.getAttribute('[data-sound]', 'aria-pressed');
    await press(p, '[data-sound]'); await p.waitForTimeout(600); ok(off === 'sound-off' && pressed === 'false' && await name('[data-sound] .sign') === 'sound-on', 'signs: sound off and on');
    await press(p, '.lang__key'); await p.waitForTimeout(600); const up = await name('.lang__key .sign');
    await p.keyboard.press('Escape'); await p.waitForTimeout(600); ok(up === 'up' && await name('.lang__key .sign') === 'down', 'signs: the list open and closed');
    await p.evaluate(async () => { const k = document.querySelector('.qa:nth-child(4) .qa__q'); for (let i = 0; i < 7; i++) { k.click(); await new Promise((r) => setTimeout(r, 45)); } }); await p.waitForTimeout(900);
    const shows = () => p.evaluate(() => { const q = document.querySelector('.qa:nth-child(4)'); return [q.open, q.querySelector('.sign').dataset.sign, q.querySelector('path').getAttribute('d')].join(); });
    await p.waitForFunction(() => document.querySelector('.qa:nth-child(4) path').getAttribute('d') === 'M5 12h14', null, { timeout: 4000 }).catch(() => {});
    ok(await shows() === 'true,minus,M5 12h14', 'signs: seven quick presses on a question: open, with the whole sign', await shows());
    await p.context().close();
  }
}
line(!errors.length, 'no errors in the page', errors.slice(0, 4).join(' | '));
await site.close();
end();
