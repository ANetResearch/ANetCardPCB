// The wall of films: language, ratio, length and purpose; a still opens the viewer.
import { $, $$, el, t, root, lang, clock, phrases, radios } from './base.js?v=80a1e72e';
import { media, provide, label } from './viewer.js?v=80a1e72e';

const box = $('#films'), state = { lang, ratio: '', len: '', use: '' }, LEN = { s: [0, 16], m: [17, 30], l: [31, 99] };
let M, shown;

/** One entry per film: the version that fits the choice best. */
function pick() {
  const out = [];
  for (const film of new Set(M.films.map(x => x.film))) {
    const use = M.lines[film]?.use || 'scene', scene = use === 'scene';
    if (state.use && state.use !== 'ad' && state.use !== use) continue;
    const rows = M.films.filter(x => x.film === film && x.lang === state.lang && (!state.ratio || x.ratio === state.ratio) && (!state.len || (x.s >= LEN[state.len][0] && x.s <= LEN[state.len][1])) && (state.use === 'ad' ? paid(x) : !x.ad));
    if (!rows.length) continue;
    const want = state.ratio || (scene ? '9x16' : '16x9'), r = rows.find(x => x.ratio === want && x.web) || rows.find(x => x.ratio === want) || rows.find(x => x.web) || rows[0];
    const cuts = [...new Set(rows.map(x => x.cut))].map(c => rows.find(x => x.cut === c && x.ratio === r.ratio) || rows.find(x => x.cut === c));
    out.push({ film, use, scene, r, cuts });
  }
  return out;
}
/** Cleared for paid use in the country of the language: chapter 15 of the plan. */
function paid(x) { return !!x.ad || /^可以/.test(M.info[x.info]?.zh[x.lang === 'zh' ? 2 : 3] || ''); }

const wide = r => r.ratio === '16x9';
function card({ film, scene, r, cuts }) {
  const href = `#films/${r.id}`;
  return el('figure', { class: 'film' + (!scene && !state.ratio && M.lines[film]?.span ? ' s' + M.lines[film].span : ''), 'data-film': film },
    el('a', { class: 'still', href, style: `aspect-ratio:${r.ratio.replace('x', '/')}` }, el('img', { src: root + r.thumb, srcset: r.big ? `${root}${r.thumb} ${wide(r) ? 720 : 360}w, ${root}${r.big} ${wide(r) ? 1120 : 540}w` : null, sizes: wide(r) ? '(max-width: 819px) 92vw, 720px' : '(max-width: 639px) 46vw, (max-width: 999px) 30vw, 300px', alt: r.title, loading: 'lazy', decoding: 'async' }), el('span', { class: 'slot' }, el('b', { text: clock(r.t) }))),
    el('figcaption', {}, el('h3', {}, el('a', { href, text: r.title })), el('p', {}, phrases(M.lines[film]?.[lang] || '')), cuts.length > 1 && el('p', { class: 'cuts' }, cuts.map(c => [el('a', { href: `#films/${c.id}`, text: label(c) }), ' ']))));
}
function draw() {
  shown = pick();
  const tall = state.ratio && state.ratio !== '16x9';
  for (const [name, scene] of [['films', false], ['scenes', true]]) {
    const w = $(`[data-wall="${name}"]`, box), rows = shown.filter(x => x.scene === scene);
    w.replaceChildren(...rows.map(card));
    w.classList.toggle('tall', !!tall && !scene); w.classList.toggle('flat', state.ratio === '16x9'); w.dataset.ratio = state.ratio;
  }
  $('[data-scenes]', box).hidden = !shown.some(x => x.scene);
  $('[data-none]', box).hidden = shown.length > 0;
}
export async function ready() { M = await media(); shown ??= pick(); }
for (const g of $$('[data-films] .menu')) radios(g, async b => { state[g.dataset.menu] = b.dataset.v; await ready(); draw(); });
provide('films', () => shown?.map(x => x.r));
ready().catch(() => {});
