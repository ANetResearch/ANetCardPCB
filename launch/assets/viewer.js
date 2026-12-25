// One viewer for films and pictures. It lies over whatever is on the page, so that a tool of side B stays where it is.
// Its address is #films/<id> or #posters/<id>; a shorter name (save-60, life-door) finds the nearest version.
import { H, $, $$, el, t, root, lang, zh, data, ratio, copy, solo, hush, menu, phrases } from './base.js?v=80a1e72e';
import { few } from './text.js?v=80a1e72e';

const dlg = $('#viewer'), pane = $('[data-pane]', dlg), about = $('[data-about]', dlg);
const RATIOS = ['16x9', '9x16', '3x4', '4x5', '1x1'], lists = {};
let M, C, row, kind, pushed = false, opener, under = '#save', set = null;  // under: the address below the viewer; set: the group from which it was opened

/** The wall and the prints say in which order the arrows go. */
export const provide = (k, f) => { lists[k] = f; };
export async function media() {
  if (!M) { [M, C] = await Promise.all([data('media.json'), data(`channels-${lang}.json`)]); M.all = new Map([...M.films, ...M.posters].map(x => [x.id, x])); }
  return M;
}
const kindOf = r => r.film ? 'films' : 'posters';
/** Title and description in the language of the page: some pictures exist in one language only and are named in the other as well. */
export const named = r => r[zh ? 'tz' : 'te'] || r.title;
export const told = r => r[zh ? 'az' : 'ae'] || r.alt;
const stem = (k, r) => k === 'films' ? r.film + '-' + r.cut : r.name;
/** The row for a name, whole or short: language of the page first, then the natural ratio. */
export function find(k, id) {
  const hit = M.all.get(id);
  if (hit) return hit;
  const m = /^(.+?)(?:-(zh|en))?(?:-(\d+x\d+))?$/.exec(id), [, name, l, r] = m, rows = M[k];
  const near = rows.filter(x => stem(k, x) === name || (k === 'films' && (x.film === name || x.film === name.replace(/-\d+(ad)?$/, ''))));
  const score = x => (stem(k, x) === name ? 8 : 0) + (x.lang === (l || lang) ? 4 : 0) + (x.ratio === (r || (k === 'films' ? (M.lines[x.film]?.use === 'scene' ? '9x16' : '16x9') : '3x4')) ? 2 : 0) + (k === 'films' && x.web ? 1 : 0);
  return near.sort((a, b) => score(b) - score(a))[0];
}
export const label = r => r.cut ? t('sec', { n: parseInt(r.cut) }) + (r.ad ? (zh ? '，投放版' : ', ad version') : '') : '';
export const daySign = d => d === 0 ? 'D' : d > 0 ? `D+${d}` : `D−${-d}`;

/** The material of a text or of a day in the order in which it is posted. What is not finished yet keeps its place and shows its name. */
export function thumbs(ids) {
  const rows = ids.map(id => M.all.get(id));
  return [
    el('div', { class: 'thumbs', 'data-set': true }, rows.map((r, i) => {
      const no = ids.length > 1 ? String(i + 1) : '';
      if (!r) return el('span', { class: 'gone' }, el('span', {}, ids[i], ' ', el('small', { text: t('v.gone') })), no && el('b', { class: 'pix', text: no }));
      const s = `${named(r)}${zh ? '，' : ', '}${ratio(r.ratio)}`;
      return el('a', { href: `#${kindOf(r)}/${r.id}`, title: s }, el('img', { src: root + r.thumb, alt: no ? `${no}. ${s}` : s, loading: 'lazy', style: `aspect-ratio:${r.ratio.replace('x', '/')}` }), (no || r.film) && el('b', { class: 'pix', 'aria-hidden': 'true', text: [r.film && '▶', no].filter(Boolean).join(' ') }));
    })),
    rows.some(r => r?.ai) && el('p', { class: 'note', text: t('v.small') }),
  ].filter(Boolean);
}

function figure() {
  pane.replaceChildren();
  pane.dataset.kind = kind;
  if (kind === 'posters') {
    const img = el('img', { src: root + row.file, width: row.ww, height: row.wh, alt: told(row), style: `background-image:url(${root + row.thumb})` });
    pane.append(img);
    for (const d of [1, -1]) { const n = near(d); if (n?.file) new Image().src = root + n.file; }
  } else if (row.web) {
    const v = solo(el('video', { controls: true, autoplay: true, playsinline: true, preload: 'auto', poster: root + row.cover, src: root + row.web, 'aria-label': row.title }));
    v.playsInline = true; shape(v);
    pane.append(v);
    v.play().catch(() => {});
  } else pane.append(shape(el('img', { src: root + row.cover, alt: row.title })), el('p', { class: 'only', text: t('v.only') }));
}
/** Size of a film before anything of it has arrived. */
function shape(e) { const [w, h] = row.ratio.split('x').map(Number); e.style.aspectRatio = `${w}/${h}`; e.style.setProperty('--vr', (w / h).toFixed(4)); e.classList.toggle('flat', w > h); return e; }

const same = (a, b) => a.film ? a.film === b.film : !b.film && a.name === b.name;
/** What the arrows go through: the group on the page from which the viewer was opened, else the wall or the prints as they are filtered, else the series. */
function order() {
  if (set) return set;
  const l = lists[kind]?.();
  return l?.some(x => same(x, row)) ? l : M[kind].filter(x => x.lang === row.lang && (kind === 'films' ? x.ratio === row.ratio : x.series === row.series));
}
function near(d) { const a = order(), i = a.findIndex(x => x.id === row.id), j = i < 0 ? a.findIndex(x => same(x, row)) : i; return j < 0 ? a[0] : a[(j + d + a.length) % a.length]; }

function menus() {
  const rows = M[kind].filter(x => same(x, row)), has = f => rows.some(f), out = [];
  const to = want => { const best = rows.map(x => [x, Object.entries(want).reduce((n, [k, v]) => n + (x[k] === v ? 1 : 0), 0) + (x.cut === row.cut ? .4 : 0) + (x.lang === row.lang ? .3 : 0) + (x.ratio === row.ratio ? .2 : 0)]).sort((a, b) => b[1] - a[1])[0][0]; show(best, true); };
  const langs = ['zh', 'en'].filter(l => has(x => x.lang === l)), cuts = [...new Set(rows.map(x => x.cut))].filter(Boolean), ratios = [...new Set([...RATIOS, ...rows.map(x => x.ratio)])].filter(r => has(x => x.ratio === r));
  if (langs.length > 1) out.push(menu('v-lang', t('lang'), langs.map(l => [l, t(l)]), row.lang, v => to({ lang: v })));
  if (cuts.length > 1) out.push(menu('v-cut', t('length'), cuts.map(c => [c, label(rows.find(x => x.cut === c))]), row.cut, v => to({ cut: v })));
  if (ratios.length > 1) out.push(menu('v-ratio', t('ratio'), ratios.map(r => [r, ratio(r), !has(x => x.ratio === r && x.lang === row.lang && x.cut === row.cut)]), row.ratio, v => to({ ratio: v })));
  return out;
}

function facts() {
  const i = M.info[row.info], used = M.used[row.id] || [[], []], out = [];
  const add = (k, v) => v && v !== '—' && out.push(el('dt', { text: t(k) }), el('dd', {}, v));
  if (i) {
    const [use, where, cn, abroad, must, more] = i[lang];
    add('v.for', use); add('v.where', where); add('v.cn', cn); add('v.abroad', abroad);
    add('v.must', must.length || more ? [must.length ? el('a', { href: '#rules/labels', text: few(must).map(k => C.labels[k].name).join(zh ? '、' : ', ') }) : null, more ? (must.length ? (zh ? '；' : '; ') : '') + more : null] : null);
  }
  const texts = [...new Set([...used[0].map(x => x[2]), ...used[1]])].filter(Boolean);
  if (used[0].length) add('v.dates', el('ul', {}, used[0].slice(0, 6).map(([d, c]) => el('li', {}, el('a', { href: `#calendar?day=${d}`, text: `${daySign(d)} ${C.channels[c]?.name || c}` }))), used[0].length > 6 && el('li', { text: t('v.more', { n: used[0].length - 6 }) })));
  if (texts.length) add('v.texts', el('ul', {}, texts.slice(0, 6).map(x => el('li', {}, el('a', { href: `#copy/${x}`, text: x }))), texts.length > 6 && el('li', { text: t('v.more', { n: texts.length - 6 }) })));
  return out.length ? el('dl', { class: 'facts' }, out) : null;
}

function side(asked) {
  const a = order(), i = a.findIndex(x => x.id === row.id), n = i < 0 ? a.findIndex(x => same(x, row)) : i, movie = kind === 'films', group = movie ? t('films') : M.series.find(s => s.id === row.series)?.title[lang];
  const zip = !movie && `${M.release}/${row.zip}`;
  about.replaceChildren(...[
    el('p', { class: 'kick' }, el('span', { text: group }), n >= 0 && a.length > 1 && el('span', { class: 'num', text: t('v.of', { n: n + 1, m: a.length }) })),
    el('h2', { id: 'v-title', tabindex: '-1', text: named(row) }),
    el('p', { class: 'one' }, movie ? phrases(M.lines[row.film]?.[lang] || '') : told(row)),
    asked && asked !== row.id && /-(zh|en)-/.test(asked) && el('p', { class: 'note', text: t('v.near', { id: asked }) }),
    el('div', { class: 'choose' }, menus()),
    el('p', { class: 'do' },
      movie ? row.web && el('a', { class: 'btn', href: root + row.web, download: row.id + '.mp4', text: `${t('v.webfilm')}　${row.web_mb} MB` }) : el('a', { class: 'btn', href: root + row.file, download: row.id + '.jpg', text: `${t('v.jpg')}　${row.kb} KB` }),
      movie && row.master && el('a', { class: row.web ? 'lk' : 'btn', href: row.master, text: `${t('v.master')}　${Math.round(row.mb)} MB` }),
      movie && row.srt && el('a', { class: 'lk', href: root + row.srt, download: '', text: t('v.srt') }),
      zip && el('a', { class: 'lk', href: zip, text: t('v.zip', { what: 'JPG' }) }), zip && el('a', { class: 'lk', href: zip.replace('.zip', '-png.zip'), text: t('v.zip', { what: 'PNG' }) }),
      el('button', { type: 'button', class: 'lk', text: t('v.link'), onclick: () => copy(location.href.split('#')[0] + `#${kind}/${row.id}`, t('v.copied.link')) }),
      !movie && el('button', { type: 'button', class: 'lk', text: t('v.alt'), onclick: () => copy(row.alt, t('v.copied.alt')) })),
    el('p', { class: 'note', text: t(row.ai ? 'v.ai' : 'v.noai') }),
    facts(),
    el('p', { class: 'id num', text: row.id }),
  ].filter(Boolean));
  about.scrollTop = 0; dlg.scrollTop = 0;
}

/** Shows a row in the open viewer; keep: the choice came from the viewer, so the focus stays in its menu. */
function show(r, keep, asked) {
  const m = keep && document.activeElement?.closest('.menu')?.dataset.menu;
  row = r; kind = kindOf(r); hush();
  figure(); side(asked);
  if (m) $(`[data-menu="${m}"] [aria-checked="true"]`, about)?.focus({ preventScroll: true });
  else if (dlg.open && !dlg.contains(document.activeElement)) ($('video', pane) || $('#v-title')).focus({ preventScroll: true });   // what had the keys is gone
  const h = `#${kind}/${row.id}`;
  if (location.hash !== h) history.replaceState(history.state, '', h);
  for (const b of $$('[data-step]', dlg)) b.hidden = order().length < 2;
}

/** Opens the viewer over the page. From a click the address is a new entry, so that Back closes it; the entry keeps what lies below and the group. */
export async function open(k, id, how = {}) {
  await media();
  const r = find(k, id), rows = [...new Set((how.set || []).map(i => find(k, i)).filter(Boolean))];
  if (!r) { about.replaceChildren(el('h2', { id: 'v-title', tabindex: '-1', text: id }), el('p', { class: 'one', text: t('v.missing') }), el('p', { class: 'do' }, el('button', { type: 'button', class: 'btn', text: t(k === 'films' ? 'v.films' : 'v.posters'), onclick: () => dlg.close() }))); pane.replaceChildren(); row = null; }
  if (!dlg.open) { under = how.under || '#' + k; set = rows.length > 1 && rows.includes(r) ? rows : null; }
  if (how.click) { opener = document.activeElement; if (!dlg.open) { pushed = true; history.pushState({ seen: 1, under, set: set && how.set }, '', `#${k}/${r ? r.id : id}`); } }
  kind = k;
  if (!dlg.open) { dlg.showModal(); H.classList.add('held'); }
  if (r) show(r, false, id); else for (const b of $$('[data-step]', dlg)) b.hidden = true;
  // the film gets the keys (space, arrows), a picture leaves them to the viewer; no ring before the first key is pressed
  dlg.classList.add('fresh'); ($('video', pane) || $('#v-title')).focus({ preventScroll: true });
}
/** Follows the address: called for every change of it, with the place in the viewer or with nothing. */
export function sync(top) {
  if (dlg.open && !top) { pushed = false; dlg.close(); }
}
dlg.addEventListener('close', () => {
  pane.replaceChildren(); H.classList.remove('held');
  if (pushed) { pushed = false; history.back(); }
  else if (/^#(films|posters)\//.test(location.hash)) history.replaceState({ seen: 1 }, '', under);
  opener?.isConnected && opener.focus({ preventScroll: true }); opener = null;
});
const step = d => { const n = row && near(d); if (n) show(n); };
dlg.addEventListener('click', e => {
  const b = e.target.closest('[data-step], [data-shut], a[href^="#"]');
  if (!b) { if (e.target === pane && matchMedia('(min-width: 1000px)').matches) dlg.close(); return; }
  if (b.dataset.step) step(+b.dataset.step);
  else if (b.dataset.shut !== undefined) dlg.close();
  else { pushed = false; opener = null; dlg.close(); }                      // a link into a tool: the address follows it
});
dlg.addEventListener('keydown', e => {
  dlg.classList.remove('fresh');
  if (e.target.closest('.menu, video') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
});
let x0, y0;
pane.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
pane.addEventListener('pointerup', e => { const dx = e.clientX - x0, dy = e.clientY - y0; if (kind === 'posters' && e.pointerType !== 'mouse' && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1); });
