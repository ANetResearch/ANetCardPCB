// The copy library: a list to search and filter, and a reader with a button for everything that has to be pasted somewhere.
import { $, $$, el, t, root, lang, zh, data, copy, radios, goTo, wide } from './base.js?v=80a1e72e';
import { media, thumbs } from './viewer.js?v=80a1e72e';
import { sign } from './dates.js?v=80a1e72e';
import { blanks, holes, notices, plain, type, typed } from './text.js?v=80a1e72e';

const box = $('#copy'), lib = $('[data-copy]', box), list = $('[data-list]', box), reader = $('[data-reader]', box), field = $('[data-q]', box), sel = $('[data-c]', box), aud = $('[data-a]', box);
const q = { l: lang, c: '', a: '', q: '' }, lib2 = {};
let C, J, M, U, now = null, spot = 0, shown = [];
const menu = radios($('[data-menu="l"]', box), b => { q.l = b.dataset.v; put(); });

function put() {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v && !(k === 'l' && v === lang)) p.set(k, v);
  if (q.l === '') p.set('l', 'all');
  const s = p.toString();
  history.replaceState(history.state, '', '#copy' + (s ? '?' + s : '')); $('[data-other]').hash = location.hash;
  now = null; draw();
}
let wait;
field.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => { q.q = field.value.trim(); put(); }, 160); });
sel.addEventListener('change', () => { q.c = sel.value; put(); });
aud.addEventListener('change', () => { q.a = aud.value; put(); });

async function texts(l) { lib2[l] ??= await data(`copy-${l}.json`); return lib2[l]; }
const name = c => C.channels[c]?.name || c;
/** Where a channel has several fields, "## name" begins one in the text; what stands before the first is the text itself and comes after the small fields.
    Everywhere else such a line is a heading of the article. */
function split(r) {
  if (!Object.keys(C.channels[r.c]?.parts || {}).length) return null;
  const [text, ...rest] = r.body.split(/^(?=## )/m).reduce((a, x) => { const m = /^## (.+)\n?/.exec(x); if (m) a.push({ name: m[1].trim(), text: x.slice(m[0].length).trim() }); else a[0].text = x.trim(); return a; }, [{ name: '', text: '' }]);
  return rest.length ? [...rest, ...(text.text ? [text] : [])] : null;
}
const heads = body => body.replace(/^#{2,4} .*$/gm, '').trim().split('\n').find(x => x.trim()) || '';
/** A post without a title is called by its first words: up to the end of a sentence, else to a comma, else to a space. */
function titled(r) {
  const s = r.t || heads(r.body), max = r.l === 'zh' ? 36 : 84;
  if (r.t || s.length <= max) return s;
  const a = s.slice(0, max), last = (...x) => Math.max(...x.map(y => a.lastIndexOf(y))), end = last('. ', '? ', '。', '？'), gap = [last(', ', '; ', ': ', '，', '；', '：'), last(' ')].find(i => i > max * .4) || max;
  return end > max * .4 ? a.slice(0, end + 1) : a.slice(0, gap) + '…';
}
/** 1988 finds 1988, 按 A finds 按 A; several words must all be there. */
const words = () => q.q.toLowerCase().split(/\s+/).filter(Boolean);
const hay = r => r._h ??= [r.id, r.t, r.body, r.tags.join(' '), r.aud, name(r.c)].join('\n').toLowerCase();
/** The day of a text: counted from the premiere, or from a gate. */
const due = r => { const d = U.days[r.id], w = U.wait[r.id]; return d ? sign(d[0]) : w ? sign(w.d, w.g) : ''; };

function mark(s, ws) {
  if (!ws.length) return [s];
  const rx = new RegExp(`(${ws.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return s.split(rx).map((x, i) => i % 2 ? el('mark', { text: x }) : x);
}
function draw() {
  const ws = words(), rows = (q.l ? [q.l] : ['zh', 'en']).flatMap(l => lib2[l] || []);
  shown = rows.filter(r => (!q.c || r.c === q.c) && (!q.a || r.g.includes(q.a)) && ws.every(w => hay(r).includes(w)));
  lib.classList.toggle('reading', !!now);
  const ul = el('ul', {}), parts = [];
  let last;
  for (const r of shown) {
    if (r.c !== last && !q.c) ul.append(el('li', { class: 'group' }, el('h3', { text: name(r.c) }), el('span', { class: 'num', text: String(shown.filter(x => x.c === r.c).length) })));
    last = r.c;
    const title = titled(r), hit = ws.length > 0 && !ws.some(w => title.toLowerCase().includes(w)) && r.body.split('\n').find(x => ws.some(w => x.toLowerCase().includes(w)));
    ul.append(el('li', {}, el('a', { href: `#copy/${r.id}`, 'aria-current': now === r.id ? 'true' : null, 'data-id': r.id, lang: r.l === 'zh' ? 'zh-CN' : 'en' },
      el('span', { class: 'what' }, mark(title, ws)), hit && el('span', { class: 'hit' }, mark(hit.length > 70 ? '…' + hit.slice(Math.max(0, hit.toLowerCase().indexOf(ws.find(w => hit.toLowerCase().includes(w))) - 20)).slice(0, 70) + '…' : hit, ws)),
      el('small', { text: [C.kinds[r.k] || r.k, due(r), r.paid ? t('c.ad') : ''].filter(x => x && x !== name(r.c)).join(zh ? '，' : ', ') }))));
  }
  parts.push(el('p', { class: 'count', role: 'status', text: shown.length ? t('k.count', { n: shown.length }) : t('k.none') }));
  list.replaceChildren(...parts, ul);
  if (!now && wide()) first();
}
/** Wide windows show a text at once: the first of the list, without changing the address. */
function first() {
  const r = shown[0];
  if (!r) { reader.replaceChildren(); return; }
  read(r); reader.scrollTop = 0; $('a[data-id]', list)?.setAttribute('aria-current', 'true');
}

const pick = v => v && typeof v === 'object' ? v : { zh: v, en: v };
/** The limit of a part of a text, by the names in copy/channels.json. */
function limit(r, part) {
  const c = C.channels[r.c] || {};
  if (part === undefined) return pick(c.body)[r.l] || 0;
  for (const [k, v] of Object.entries(c.parts || {})) if (k.split('|').some(a => part === a || part.endsWith(' ' + a) || part.startsWith(a + ' '))) return pick(v)[r.l] || 0;
  return c.parts?.['*'] ? pick(c.parts['*'])[r.l] : 0;
}
function count(r, n, max, part) {
  const c = C.channels[r.c] || {}, w = /words$/.test(part || '');
  const s = max ? t(w ? 'k.words' : c.x ? 'k.weighted' : 'k.max', { n: n.toLocaleString('en'), m: max.toLocaleString('en') }) : t('k.chars', { n: n.toLocaleString('en') });
  return el('span', { class: 'num len' + (max && n > max ? ' toomuch' : ''), text: s });
}
/** One block to be pasted. Articles are copied twice at once, as type and as plain text: the editor takes the form it knows. */
function block(r, head, text, len, what, cls, inner) {
  const form = typed(text, r.c), n = blanks(text), more = (form ? t('k.typed') : '') + (n ? t(n === 1 ? 'k.left1' : 'k.left', { n }) : '');
  const b = el('button', { type: 'button', class: 'btn quiet', 'aria-label': `${t('k.copy')}${zh ? '' : ' '}${what.trim()}`, text: t('k.copy'), onclick: () => copy(form ? plain(text) : text, what + more, form && el('div', {}, type(text)).innerHTML) });
  return el('section', { class: 'part ' + (cls || '') }, el('header', {}, el('h3', {}, head, inner && el('small', { text: t('k.inner') })), len, b), el('div', { class: 'text' + (form ? ' typed' : ''), lang: r.l === 'zh' ? 'zh-CN' : 'en' }, form ? type(text, true) : holes(text)));
}
/** All pictures of a text, one after the other, with their number in front: so they lie in the folder in the order in which they are posted. */
async function fetchAll(b, rows) {
  b.disabled = true;
  for (const [i, x] of rows.entries()) {
    const a = el('a', { href: root + x.file, download: `${String(i + 1).padStart(2, '0')}-${x.id}.jpg` });
    document.body.append(a); a.click(); a.remove();
    await new Promise(ok => setTimeout(ok, 400));
  }
  b.disabled = false;
}

/** What has to be seen to first: the day from which it counts, the photographs it waits for, a rule of the community, blanks, the posting note, the declaration, the notices. */
function before(r, c) {
  const w = U.wait[r.id], colon = zh ? '：' : ': ', line = (cls, label, ...kids) => el('p', { class: cls }, label && el('strong', { text: label + colon }), kids);
  const n = blanks(r.t) + blanks(r.body), shots = U.shots[r.id], have = r.notices || [], miss = [...U.need[r.id] || []].filter(k => !have.includes(k));
  return el('div', { class: 'before' }, el('h3', { text: t('k.first') }),
    w && line('', t('k.gate'), el('a', { href: `#calendar?g=${w.g}`, text: J.anchors[w.g] }), zh ? `（${sign(w.d, w.g)}）。` : ` (${sign(w.d, w.g)}). `, w.if && `${t('c.if')}${colon}${w.if}${/[。.]$/.test(w.if) ? '' : zh ? '。' : '.'}`),
    shots && line('', t(w ? 'c.shots' : 'c.if'), !w && t('c.photos') + (shots.size ? colon : ''), [...shots].join(zh ? '、' : ', '), zh ? '。' : '.'),
    c.human && line('must', '', t('k.human')),
    n > 0 && line('must', '', t(n === 1 ? 'k.fill1' : 'k.fill', { n })),
    r.note && el('p', { text: r.note, lang: r.l === 'zh' ? 'zh-CN' : 'en' }),
    c.say && line('', t('c.declare'), c.say),
    have.length + miss.length > 0 && line('', t('c.labels'), notices(C, have, miss, r.l)));
}

function read(r) {
  const c = C.channels[r.c] || {}, parts = split(r), days = U.days[r.id] || [], w = U.wait[r.id], out = [], sep = zh ? '，' : ', ', code = r.l === 'zh' ? 'zh-CN' : 'en';
  out.push(el('p', { class: 'back' }, el('a', { class: 'lk', href: '#copy', onclick: e => { if (spot !== null) { e.preventDefault(); history.back(); } }, text: t('k.back') })));
  out.push(el('p', { class: 'kick' }, el('span', { text: [...new Set([name(r.c), C.kinds[r.k] || r.k, r.paid && t('c.ad')])].filter(Boolean).join(sep) }), el('span', { class: 'num', text: r.id })));
  out.push(el('h2', { text: titled(r), lang: code }));
  out.push(before(r, c));
  if (r.t) out.push(block(r, t('k.title'), r.t, c.title ? count(r, [...r.t].length, pick(c.title)[r.l]) : null, t('k.copied.title')));
  if (parts) for (const p of parts) out.push(block(r, p.name || t('k.body'), p.text, count(r, r.parts[p.name] ?? [...p.text].length, limit(r, p.name || undefined), p.name), p.name ? t('k.copied.part', { what: p.name }) : t('k.copied.body'), '', c.inner?.includes(p.name)));
  else out.push(block(r, t('k.body'), r.posted || r.body, count(r, r.n, limit(r)), t('k.copied.body')));
  const tags = r.tags.map(x => (c.hash ? '#' : '') + x.replace(/^#/, ''));
  if (tags.length) out.push(c.hash && tags.every(x => (r.posted || r.body).includes(x)) ? el('p', { class: 'note', text: t('k.inbody') }) : block(r, t('k.tags'), tags.join(c.hash || r.l === 'zh' ? ' ' : ', '), null, t('k.copied.tags'), 'small'));
  if (r.a.length) {
    const pics = r.a.map(id => M.all.get(id)).filter(x => x?.file);
    out.push(el('section', { class: 'part' }, el('header', {}, el('h3', { text: t('c.media') }), el('span', { class: 'num len', text: r.a.length > 1 ? String(r.a.length) : '' }), pics.length > 1 && el('button', { type: 'button', class: 'btn quiet all', text: t('k.all', { n: pics.length }), onclick: e => fetchAll(e.currentTarget, pics) })), thumbs(r.a)));
  }
  const facts = [], add = (k, v) => v && facts.push(el('dt', { text: t(k) }), el('dd', {}, v));
  const address = r.link && r.link.replace(/^https?:\/\//, '').replace(/\/$/, '').split('/').flatMap((x, i) => i ? ['/', el('wbr'), x] : [x]);
  add('k.cta', r.cta); add('k.link', address && el('a', { href: r.link }, address)); add('c.aud', r.aud); add('k.author', r.by);
  add('k.dates', days.length ? el('ul', {}, days.map(d => el('li', {}, el('a', { href: `#calendar?day=${d}`, text: sign(d) })))) : w ? el('a', { href: `#calendar?g=${w.g}`, text: `${J.anchors[w.g]}${sep}${due(r)}` }) : t('k.unplanned'));
  out.push(el('dl', { class: 'facts' }, facts), el('p', { class: 'note', text: t('k.draft') }));
  reader.replaceChildren(...out.filter(Boolean));
}

async function ready() {
  [C, J, M] = await Promise.all([data(`channels-${lang}.json`), data(`calendar-${lang}.json`), media()]);
  await Promise.all((q.l ? [q.l] : ['zh', 'en']).map(texts));
  for (const l of ['zh', 'en']) for (const r of lib2[l] || []) r.l = l;
  if (U) return;
  U = { days: {}, wait: {}, need: {}, shots: {} };                         // for each text: its days, the day of its own from which it counts, the notices it has to carry, the photographs it waits for
  for (const e of J.rows) if (e.copy) (U.days[e.copy] ??= []).push(e.d);
  for (const k in U.days) U.days[k] = [...new Set(U.days[k])].sort((a, b) => a - b);
  for (const e of J.wait) if (e.copy && !U.days[e.copy]) U.wait[e.copy] ??= e;
  for (const e of [...J.rows, ...J.wait]) if (e.copy) for (const k of e.labels) (U.need[e.copy] ??= new Set()).add(k);
  for (const e of [...J.rows, ...J.wait]) if (e.copy && (e.p || e.shots)) U.shots[e.copy] = new Set([...U.shots[e.copy] || [], ...e.shots || []]);
}
/** Bring a line of the list into view. Only the list moves, never the page. */
function reveal(a) {
  if (!a) return;
  const l = list.getBoundingClientRect(), b = a.getBoundingClientRect(), end = Math.min(l.bottom, innerHeight);
  if (b.top < l.top + 24 || b.bottom > end - 24) list.scrollTop += (b.top + b.bottom - l.top - end) / 2;
}
let was = null;
export async function show(sub, p, how) {
  if (sub && /^(zh|en)-/.test(sub) && q.l && !sub.startsWith(q.l)) q.l = sub.slice(0, 2);
  else if (!sub) { q.l = p.get('l') === 'all' ? '' : p.get('l') || (was ? q.l : lang); if (p.toString() || !was) { q.c = p.get('c') || ''; q.a = p.get('a') || ''; q.q = p.get('q') || ''; } }
  try { await ready(); } catch { list.replaceChildren(el('p', { class: 'wait', text: t('fail') }), el('button', { type: 'button', class: 'btn', text: t('retry'), onclick: () => show(sub, p, how) })); return; }
  field.value = q.q; sel.value = q.c; aud.value = q.a; menu.set(q.l);
  const r = sub && ['zh', 'en'].flatMap(l => lib2[l] || []).find(x => x.id === sub), narrow = !wide();
  if (sub && !now) spot = how?.same ? scrollY : null;                       // the place in the list, if the text was opened from there
  now = r ? r.id : null;
  if (!was || !$('ul', list) || !$$('a', list).length || (r && !shown.includes(r))) { if (r && was && !shown.includes(r)) { q.c = ''; q.a = ''; q.q = ''; field.value = ''; sel.value = ''; aud.value = ''; } draw(); }
  was = true;
  lib.classList.toggle('reading', !!now);
  for (const a of $$('a[data-id]', list)) a.dataset.id === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  if (r) {
    read(r);
    if (narrow) goTo(lib);
    else { reader.scrollTop = 0; reveal($(`a[data-id="${r.id}"]`, list)); }
    if (!how?.first) reader.focus({ preventScroll: true });
  } else {
    if (sub) reader.replaceChildren(el('p', { class: 'wait', text: t('v.missing') }));
    else if (!narrow) first();
    if (narrow && spot) { const y = spot; spot = 0; scrollTo({ top: y, behavior: 'instant' }); }
  }
}
