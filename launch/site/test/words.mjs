#!/usr/bin/env node
// The language of the page changes on the spot: is the page afterwards the same as one that was opened in that language? (README.md, "Interface")
//   node test/words.mjs                 with the posters, at 1280 and 390 px        --live         with the live card (slow without a graphics chip)
//   node test/words.mjs --width=390     one width                                   --negative     only the check of the build: does it notice a difference?
// Compared is every element, attribute and text of head and body, but for what belongs to a script (data-own) and the states that a visit leaves behind.
import { LANGUAGES } from '../src/languages.mjs';
import { sameShape, fontSigns } from '../src/words-check.mjs';
import { start, WIDTHS, argv, ok, end, built } from './browser.mjs';

const LANGS = Object.keys(LANGUAGES).filter((l) => { try { return LANGUAGES[l].inPlace && built(l); } catch { return false; } });

// the check in build.mjs has to stop when one language gets another element, another picture, another script, or a sign of a font
{
  const pages = Object.fromEntries(LANGS.map((l) => [l, built(l)])), l = LANGS.at(-1), wrong = (f) => sameShape({ ...pages, [l]: f(pages[l]) }).length > 0;
  ok(sameShape(pages).length === 0, 'the languages are one tree', sameShape(pages).join('; '));
  ok(wrong((h) => h.replace('<div class="qas">', '<div class="qas"><p>x</p>')), 'the build notices an element more');
  ok(wrong((h) => h.replace(/<img class="[^"]*"/, '<img class="another"')) && wrong((h) => h.replace(/<source type="image\/avif"([^>]*)srcset="/, '<source type="image/avif"$1srcset="/x.avif 1w, ')), 'the build notices another class and another picture');
  ok(wrong((h) => h.replace('<style>', '<style>.x{}')) && wrong((h) => h.replace(/<script type="module" src="[^"]*"/, '<script type="module" src="/x.js"')), 'the build notices other styles and other scripts');
  ok(fontSigns('a \u25B6 b, \\u25B6, &#x2715;, \u{1F44D}, close \u00D7').length === 4 && fontSigns('89 \u00D7 58 mm, \u201Cok\u2026\u201D, \u00A9 2026 \u00B7 A\u2122').length === 0, 'the build notices signs of a font');
}
if (argv.negative) { end(); process.exit(); }

const tree = (page) => page.evaluate(() => {
  const out = [], STATES = /\b(is-scrolled|is-shown|is-in|is-seen|is-late|is-below|is-on|is-put|has-more|is-gone|is-active)\b/g;
  (function walk(n, d) {
    if (n.nodeType === 3) { if (n.data.trim()) out.push(`${d}"${n.data.replace(/\s+/g, ' ')}"`); return; }
    if (n.nodeType !== 1) return;
    if (n.getAttribute('data-own') === '') { if (n.nodeName !== 'I') out.push(`${d}<${n.nodeName} own ${n.matches('[data-hold-text], [data-ears-note]') ? n.textContent : ''}>`); return; }
    const kept = (n.getAttribute('data-own') || '').split(' ');
    const a = [...n.attributes].filter((x) => !kept.includes(x.name) && !/^(loading|fetchpriority|data-live)$/.test(x.name) && !(x.name === 'data-ground' && n.matches('.bar')))
      .map((x) => [x.name, x.name === 'class' ? x.value.replace(STATES, '').replace(/\s+/g, ' ').trim() : x.value]).filter(([k, v]) => !(k === 'class' && !v)).sort((x, y) => (x[0] < y[0] ? -1 : 1));
    if (!/modulepreload/.test(n.rel || '')) out.push(`${d}<${n.nodeName}${a.map(([k, v]) => ` ${k}="${v}"`).join('')}>`);
    for (const c of n.childNodes) walk(c, `${d} `);
  })(document.documentElement, '');
  return out;
});
const differ = (a, z) => {
  const i = Array.from({ length: Math.max(a.length, z.length) }).findIndex((_, n) => a[n] !== z[n]);
  if (i < 0) return '';
  const [x, y] = [a[i], z[i]].map((s) => String(s).trim()); let k = 0; while (x[k] === y[k]) k++;
  return `line ${i}: ${[x, y].map((s) => `${s.slice(0, 30)} … ${s.slice(Math.max(0, k - 30), k + 60)}`).join('  |  ')}`;
};

const site = await start(argv.live ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), query = argv.live ? '' : '?poster';
const settled = async (p) => {
  await p.waitForFunction(() => document.readyState === 'complete' && document.querySelector('[data-sound]') && !document.querySelector('[data-sound]').hidden, null, { timeout: 60000 });
  if (argv.live) await p.waitForFunction(() => document.documentElement.dataset.scene === 'live', null, { timeout: 180000 });
  await p.waitForTimeout(argv.live ? 1500 : 500);
};
const still = async (p, l) => {
  await p.waitForFunction((x) => JSON.parse(document.querySelector('#anet-data').textContent).lang === x && !document.documentElement.classList.contains('is-changing') && !document.querySelector('.is-waiting') && !document.querySelector('[data-lang]').open, l, { timeout: 60000 });
  await p.waitForFunction(() => document.querySelector('.lang__key path').getAttribute('d').length < 20, null, { timeout: 60000 });      // the sign on the key has come to rest
  await p.waitForTimeout(500);
};
for (const W of WIDTHS) {
  const direct = {}, visitor = () => site.visitor(W).then((c) => c.newPage());
  for (const l of LANGS) { const p = await visitor(); await p.goto(`${site.url}${l}/${query}`, { timeout: 180000 }); await settled(p); direct[l] = await tree(p); await p.context().close(); }
  const p = await visitor(), errors = []; let loads = 0;
  p.on('load', () => loads++); p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (/error|warning/.test(m.type()) && !/GL Driver|GPU stall|WebGL/.test(m.text())) errors.push(m.text()); });
  await p.goto(`${site.url}${LANGS[0]}/${query}`, { timeout: 180000 }); await settled(p); loads = 1;      // Firefox counts its empty first page, too
  const same = async (l, how) => { const d = differ(await tree(p), direct[l]); ok(!d && new URL(p.url()).pathname.endsWith(`/${l}/`), `${W} ${how} ${l}: the page is the one opened in ${l}`, d || p.url()); };
  const from = (l, list) => p.evaluate(([x, q]) => document.querySelector(`${q} a[data-to-lang="${x}"]`).click(), [l, list]);
  // through all languages and back again, from the bar; then from the foot; then the way back and forward; then a bookmark
  const way = [...LANGS.slice(1), LANGS[0], ...LANGS.slice(1).reverse()];
  for (const l of way) { await p.click('.lang__key'); await p.waitForTimeout(60); await from(l, '.lang__list'); await still(p, l); await same(l, 'chosen,'); }
  await p.evaluate(() => document.querySelector('.foot').scrollIntoView()); await p.waitForTimeout(400);
  await from(LANGS[0], '.foot__langs'); await still(p, LANGS[0]); await same(LANGS[0], 'from the foot,');
  await p.goBack(); await still(p, way.at(-1)); await same(way.at(-1), 'Back,');
  await p.goBack(); await still(p, way.at(-2)); await same(way.at(-2), 'Back again,');
  await p.goForward(); await still(p, way.at(-1)); await same(way.at(-1), 'Forward,');
  ok(loads === 1, `${W} one load for all of it`, loads);
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300);           // a browser opens a page again where it was left, and the live card is made where it is seen
  await p.reload({ timeout: 180000 }); await settled(p); await same(way.at(-1), 'a bookmark,');
  ok(!errors.length, `${W} no errors in the page`, errors.slice(0, 4).join(' | '));
  await p.context().close();
}
await site.close();
end();
