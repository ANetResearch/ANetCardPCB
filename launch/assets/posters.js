// The prints: a contact sheet for every series, in one language and one ratio; a print opens the viewer.
import { $, $$, el, t, root, lang, ratio, radios, phrases } from './base.js?v=fdb71d4d';
import { media, named, provide, told } from './viewer.js?v=fdb71d4d';

const state = { lang, ratio: '3x4' }, ORDER = ['3x4', '4x5', '9x16', '1x1', '16x9'];
let M, shown = [];
/** Columns of a sheet: as content/series.json has them for upright pictures, one more for 9:16, one less for 16:9. The same rule is in build.py. */
const columns = (n, r, want) => Math.max(Math.min(want + ({ '9x16': 1, '16x9': -1 }[r] || 0), n), { '16x9': 3, '9x16': 5 }[r] || 4);
const small = (n, r, want) => Math.max(Math.min(want + ({ '9x16': 1, '16x9': -1 }[r] || 0), n), { '16x9': 2 }[r] || 3);
/** The name of the series is not repeated under every picture. */
const short = s => { const x = s.replace(/^(人生卡片：|Life cards?: |使用说明书 \d\/\d · |Instruction Booklet \d\/\d · )/, ''); return x[0].toUpperCase() + x.slice(1); };
/** Covers and banners have a table of their own among the downloads. */
const sheets = () => M.series.filter(s => $(`#series-${s.id}`));

/** The rows of a series for the choice; if it does not exist, the nearest that does. */
function pick(s) {
  const all = M.posters.filter(x => x.series === s.id), inLang = all.filter(x => x.lang === state.lang), rows = inLang.length ? inLang : all;
  if (s.row) return { rows: ['16x9', '9x16', '3x4', '4x5', '1x1'].flatMap(r => rows.filter(x => x.ratio === r)), lang: rows[0]?.lang };
  const near = [state.ratio, ...(state.ratio === '16x9' ? ['1x1'] : []), ...ORDER].find(r => rows.some(x => x.ratio === r));
  return { rows: rows.filter(x => x.ratio === near), ratio: near, lang: rows[0]?.lang };
}
function draw() {
  shown = [];
  for (const s of sheets()) {
    const box = $(`#series-${s.id}`), { rows, ratio: r, lang: l } = pick(s), sheet = $('[data-prints]', box), say = [];
    shown.push(...rows);
    if (!s.row && r !== state.ratio) say.push(t('p.instead', { want: ratio(state.ratio), have: ratio(r) }));
    if (l !== state.lang) say.push(t('p.nolang', { have: t(l) }));
    $('[data-instead]', box).textContent = say.join(' '); $('[data-instead]', box).hidden = !say.length;
    if (rows[0]) { sheet.style.setProperty('--r', (rows[0].ww / rows[0].wh).toFixed(4)); if (!s.row) { sheet.dataset.r = r; sheet.style.setProperty('--n', columns(rows.length, r, s.cols[0])); sheet.style.setProperty('--m', small(rows.length, r, s.cols[1])); } }
    sheet.replaceChildren(...rows.map((p, i) => el('a', { class: 'print', href: `#posters/${p.id}`, style: s.row ? `--r:${(p.ww / p.wh).toFixed(4)}` : null },
      el('img', { src: root + p.thumb, width: p.ww, height: p.wh, alt: told(p), loading: 'lazy', decoding: 'async' }), el('span', {}, el('b', { class: 'pix', text: String(i + 1).padStart(2, '0') }), ' ', el('span', {}, ...(s.row ? [ratio(p.ratio)] : phrases(short(named(p)))))))));
  }
}
export async function ready() { M = await media(); if (!shown.length) for (const s of sheets()) shown.push(...pick(s).rows); }
for (const g of $$('[data-posters] .menu')) radios(g, async b => { state[g.dataset.menu] = b.dataset.v; await ready(); draw(); });
provide('posters', () => shown);
ready().catch(() => {});
