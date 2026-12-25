// The thank-you mail and the page behind its key: what they contain, what they weigh, and when the key presses itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { thanksMessage, linkUrl, loadConfig, LANGS } from '../core.mjs';
import { loadCopy, loadPictures } from '../node.mjs';
import { buildMime } from '../mail.mjs';
import { thanksHtml, FLOOR, LANGUAGE } from '../mail/template.mjs';
import { SCRIPT } from '../pages.mjs';
import { readMail } from './mime.mjs';
import { baseEnv } from './helpers.mjs';

const { config } = loadConfig(baseEnv());
const TOKEN = 'AbCdEfGhIjKlMnOpQr_-12';
const compose = (lang, copy = loadCopy().copy, extra = {}) => thanksMessage({ config: { ...config, ...extra }, copy, pictures: loadPictures(), lang,
  to: 'lea@example.com', confirmUrl: linkUrl(config, 'confirm', { token: TOKEN, lang }), leaveUrl: linkUrl(config, 'leave', { token: TOKEN, lang }) });

test('the mail in every language: every word of the copy, every link, in the HTML and in the text', () => {
  const { copy } = loadCopy();
  for (const lang of LANGS) {
    const m = compose(lang, copy);
    const words = copy[lang].thanks;
    const plain = m.html.replace(/<!--[\s\S]*?-->/g, '').replace(/<style>[\s\S]*?<\/style>/g, '').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
      .replace(/<\/?span[^>]*>/g, ''); // the pieces of a Chinese line
    for (const [key, value] of Object.entries(words)) {
      const shown = value.replace('{days}', '14').replaceAll('\u200b', '');
      assert.ok(plain.includes(shown), `${lang}.${key} is missing in the HTML`);
      if (!['subject', 'preview', 'picture'].includes(key)) assert.ok(m.text.includes(shown), `${lang}.${key} is missing in the text`);
    }
    for (const url of [linkUrl(config, 'confirm', { token: TOKEN, lang }), linkUrl(config, 'leave', { token: TOKEN, lang }),
      `https://example.org/card/${lang}/privacy/`, `https://example.org/card/${lang}/`]) {
      assert.ok(plain.includes(`href="${url}"`), `${lang}: ${url} in the HTML`);
      assert.ok(m.text.includes(`\n${url}\n`), `${lang}: ${url} in the text`);
    }
    assert.match(m.html, new RegExp(`<html lang="${LANGUAGE[lang].tag}"`));
    assert.ok(m.html.includes('Example Card Ltd') && m.html.includes('00000 Example Town'), 'company and postal address');
    assert.doesNotMatch(m.html + m.text, /\{[a-z_]+\}|undefined|\[object|\u200b/, 'nothing left to fill in');
    assert.doesNotMatch(m.text + words.subject, /!|console|handheld|prototype|in development/i);
  }
});

test('the mail fetches nothing, works without its style blocks, and stays small', () => {
  for (const lang of LANGS) {
    const m = compose(lang);
    assert.deepEqual([...m.html.matchAll(/<img [^>]*src="([^"]+)"/g)].map((x) => x[1]), ['cid:card@example.org'], 'one picture, the one in the mail');
    assert.doesNotMatch(m.html, /url\(|@import|@font-face|<link|<script|<iframe|<form|background="/i);
    // With all style blocks gone (some mail programs drop them), ground, ink, key and sizes still stand in the tags.
    const bare = m.html.replace(/<style>[\s\S]*?<\/style>/g, '');
    assert.match(bare, new RegExp(`bgcolor="${FLOOR}"`));
    assert.match(bare, new RegExp(`<h1 [^>]*style="[^"]*font-size:${LANGUAGE[lang].title[0]}px[^"]*color:#1C1B1F`));
    // The key: a berry ground of its own under the gradient, light words, and no border, which some programs would turn light.
    const key = /<a class="key"[^>]*style="([^"]*)"/.exec(bare)[1];
    assert.match(key, /background-color:#8D3751;/);
    assert.match(key, /;color:#FCF6F2;/);
    assert.doesNotMatch(key, /border(-top|-bottom)?:/);
    for (const [, style] of bare.matchAll(/<(?:p|h1) [^>]*style="([^"]*)"/g)) assert.match(style, /margin:0;font-family:/);
    // Outlook for Windows: the key as VML, with the same address, and the other key hidden from it.
    assert.match(m.html, /<!--\[if mso\]><v:roundrect href="https:\/\/list\.example\.org\/confirm\?[^"]+"[^>]*fillcolor="#8D3751">/);
    assert.match(m.html, /<!--\[if !mso\]><!--><a class="key"/);
    assert.equal(m.html.match(/<!--\[if/g).length, m.html.match(/<!\[endif\]-->/g).length);
    assert.match(m.html, /<meta name="color-scheme" content="light dark">/);
    const html = Buffer.byteLength(m.html);
    const all = buildMime(m).length;
    assert.ok(html < 60_000, `HTML ${html}`); // Gmail cuts a mail off at 102 KB of HTML
    assert.ok(all < 200_000, `whole mail ${all}`);
    test.diagnostic?.(`${lang}: HTML ${html} bytes, whole mail ${all} bytes`);
  }
});

test('the mail keeps the headers that let people leave in one step and mark it as automatic', () => {
  const m = compose('en', undefined, { unsubscribeMailto: 'leave@example.org', replyTo: 'help@example.org' });
  const { headers } = readMail(buildMime(m));
  assert.equal(headers['list-unsubscribe'], `<https://list.example.org/leave?token=${TOKEN}&lang=en>, <mailto:leave@example.org?subject=unsubscribe>`);
  assert.equal(headers['list-unsubscribe-post'], 'List-Unsubscribe=One-Click');
  assert.equal(headers['auto-submitted'], 'auto-generated');
  assert.equal(headers['content-language'], 'en');
  assert.equal(headers['reply-to'], 'help@example.org');
});

test('texts from settings and copy are escaped in the HTML', () => {
  const { copy } = loadCopy();
  const html = thanksHtml({ lang: 'en', words: { ...copy.en.thanks, title: 'A & "B"' }, cid: 'card@example.org', confirmUrl: 'https://list.example.org/confirm?a=1&b=2',
    leaveUrl: 'https://list.example.org/l', privacyUrl: 'https://example.org/p', homeUrl: 'https://example.org/', siteUrl: 'https://example.org/',
    days: 14, companyName: 'Card <Ltd>', companyAddress: '1 "Road", Town' });
  assert.ok(html.includes('A &amp; &quot;B&quot;') && html.includes('Card &lt;Ltd&gt;') && html.includes('1 &quot;Road&quot;,'));
  assert.ok(html.includes('href="https://list.example.org/confirm?a=1&amp;b=2"'));
  assert.doesNotMatch(html, /<Ltd>/);
});

for (const [lang, { data, type }] of Object.entries(loadPictures())) test(`header picture ${lang}: a JPEG of 1200 x 600 of at most 90 KB`, () => {
  assert.equal(type, 'image/jpeg');
  assert.ok(data.length <= 90_000, `${data.length} bytes`);
  assert.deepEqual([data[0], data[1], data.at(-2), data.at(-1)], [0xff, 0xd8, 0xff, 0xd9]);
  for (let i = 2; i < data.length;) { // walk the segments to the frame header
    assert.equal(data[i], 0xff);
    const size = data[i + 2] * 256 + data[i + 3];
    if (data[i + 1] >= 0xc0 && data[i + 1] <= 0xc2) {
      assert.deepEqual([data[i + 7] * 256 + data[i + 8], data[i + 5] * 256 + data[i + 6]], [1200, 600]);
      return;
    }
    i += 2 + size;
  }
  assert.fail('no frame header');
});

// ---------------------------------------------------------------------------------------------------------------
// The script of the two pages, run against a page of cardboard: only what it touches, a clock that is turned by hand.

function openPage({ alone = true, touch = false, webdriver = false, visible = true, answer = { ok: true, state: 'confirmed' }, broken = false } = {}) {
  const page = { posts: [], submitted: 0, title: 'Confirm my address · ANet Card' };
  const listeners = {};
  const el = (extra = {}) => ({ className: '', hidden: false, innerHTML: '', ...extra });
  const lights = el({ hidden: true, children: Array.from({ length: 5 }, () => el()) });
  const key = el();
  const said = el({ querySelector: () => ({ textContent: /<h1>(.*?)<\/h1>/.exec(said.innerHTML)[1], focus() { page.focused = true; } }) });
  const ask = el({ parentNode: { insertBefore: (node) => node } });
  const form = { action: 'https://list.example.org/confirm?lang=en', elements: { token: { value: TOKEN } }, hasAttribute: (n) => n === 'data-alone' && alone,
    submit: () => { page.submitted += 1; }, addEventListener: (n, fn) => { listeners[`form:${n}`] = fn; } };
  const main = { getAttribute: (n) => ({ 'data-wait': '<h1>One moment.</h1>', 'data-done': '<h1>You are on the list.</h1><p>x</p>' })[n] };
  const document = { visibilityState: visible ? 'visible' : 'hidden', prerendering: false, activeElement: null, title: page.title,
    querySelector: (s) => ({ main, form, button: key, '.ask': ask, '.lights': lights })[s], createElement: () => said };
  let tick = null;
  const window = { AbortController, matchMedia: () => ({ matches: touch }),
    fetch: async (url, init) => { page.posts.push({ url, ...init }); if (broken) throw new Error('offline'); return { json: async () => answer }; } };
  const context = vm.createContext({ window, document, ...window, setTimeout, clearTimeout, navigator: { webdriver, maxTouchPoints: touch ? 5 : 0 },
    addEventListener: (n, fn) => { listeners[n] = fn; }, setInterval: (fn) => { tick = fn; return 1; }, clearInterval: () => { tick = null; } });
  vm.runInContext(SCRIPT, context);
  const settle = async () => { for (let i = 0; i < 12; i++) await null; };
  return Object.assign(page, { document, ask, said, key, lights, listeners,
    lit: () => lights.children.filter((x) => x.className === 'on').length,
    /** Turns the clock by so many milliseconds. */
    pass: async (ms) => { for (let i = 0; i < ms / 100; i++) tick?.(); await settle(); },
    move: (x, trusted = true) => listeners.pointermove?.({ isTrusted: trusted, screenX: x, screenY: 1 }),
    press: async () => { let stopped = false; listeners['form:submit']({ preventDefault: () => { stopped = true; } }); await settle(); return stopped; } });
}

test('the key of the confirmation page presses itself for somebody at a mouse, a second after the page was seen', async () => {
  const p = openPage();
  assert.equal(p.said.innerHTML, '<h1>One moment.</h1>');
  assert.equal(p.ask.hidden, true);
  p.move(10);
  p.move(14);
  await p.pass(800);
  assert.equal(p.posts.length, 0, 'not before somebody could have seen it');
  assert.equal(p.lit(), 4);
  await p.pass(200);
  assert.equal(p.posts.length, 1);
  assert.equal(p.posts[0].method, 'POST');
  assert.equal(p.posts[0].url, 'https://list.example.org/confirm?lang=en');
  assert.equal(p.posts[0].body, `token=${TOKEN}&by=sight`);
  assert.equal(p.said.innerHTML, '<h1>You are on the list.</h1><p>x</p>');
  assert.equal(p.document.title, 'You are on the list · ANet Card');
  assert.equal(p.lit(), 5);
  await p.pass(5000);
  assert.equal(p.posts.length, 1, 'once');
});

test('the same on a touch screen without any further movement', async () => {
  const p = openPage({ touch: true });
  await p.pass(1000);
  assert.equal(p.posts.length, 1);
});

test('a program that opens the link, with a complete browser even, confirms nothing: the key waits', async () => {
  for (const [what, options, act] of [
    ['nobody moves anything', {}, () => {}],
    ['a pointer that only rests somewhere', {}, (p) => { p.move(10); p.move(10); }],
    ['movements made by a script', {}, (p) => { p.move(10, false); p.move(20, false); p.move(30, false); }],
    ['a browser under remote control', { webdriver: true, touch: true }, (p) => { p.move(10); p.move(20); }],
  ]) {
    const p = openPage(options);
    act(p);
    await p.pass(20_000);
    assert.equal(p.posts.length, 0, what);
    assert.equal(p.ask.hidden, false, `${what}: the key is there`);
    assert.equal(p.said.innerHTML, '', what);
  }
});

test('a page in the background waits until it is seen', async () => {
  const p = openPage({ touch: true, visible: false });
  await p.pass(10_000);
  assert.equal(p.posts.length, 0);
  p.document.visibilityState = 'visible';
  p.document.prerendering = true;
  await p.pass(10_000);
  assert.equal(p.posts.length, 0, 'made in advance is not seen');
  p.document.prerendering = false;
  await p.pass(1000);
  assert.equal(p.posts.length, 1);
});

test('the page for leaving never acts by itself; its key answers in place', async () => {
  const p = openPage({ alone: false, touch: true, answer: { ok: true, state: 'left' } });
  p.listeners.pointermove?.({ isTrusted: true, screenX: 1, screenY: 1 });
  await p.pass(20_000);
  assert.equal(p.posts.length, 0);
  assert.equal(p.lights.hidden, true);
  p.document.activeElement = p.key;
  assert.equal(await p.press(), true);
  assert.equal(p.posts[0].body, `token=${TOKEN}&by=key`);
  assert.equal(p.focused, true, 'the focus goes to the answer when the key that had it is gone');
});

test('when something fails, the plain form takes over', async () => {
  const dead = openPage({ alone: false, answer: { ok: false, state: 'link-expired' } });
  await dead.press();
  assert.equal(dead.submitted, 1, 'the post without script leads to the page that explains');
  const offline = openPage({ alone: false, broken: true });
  await offline.press();
  assert.equal(offline.submitted, 0);
  assert.equal(offline.ask.hidden, false);
  assert.equal(await offline.press(), false, 'the next press is an ordinary one, and the browser says what is wrong');
  assert.equal(offline.posts.length, 1);
});
