// The calendar: days counted from the premiere, a date for D, filters, details, and files for other calendars. The state of the
// view is kept in the address (#calendar?d=2027-01-18&c=x), nowhere else.
import { $, $$, el, t, lang, zh, data, copy, save, radios, goTo } from './base.js?v=fc948f8b';
import { media, thumbs } from './viewer.js?v=fc948f8b';
import { few, notices } from './text.js?v=fc948f8b';
import * as D from './dates.js?v=fc948f8b';

const box = $('#calendar'), out = $('[data-cal]', box), input = $('[data-d]', box), sel = $('[data-c]', box), current = $('[data-today]', box);
const groups = Object.fromEntries($$('.menu', box).map(g => [g.dataset.menu, radios(g, b => { q[g.dataset.menu] = b.dataset.v; put(); })]));
const q = { d: D.FIRST, c: '', l: '', p: '', g: '' }, own = { P: D.PHOTOS };             // own: dates of the other days from which a sequence counts
let J, C, shown = [];

function put() {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v && !(k === 'd' && v === D.FIRST)) p.set(k, v);
  if (q.g && own[q.g]) p.set('s', own[q.g]);
  const s = p.toString();
  history.replaceState(history.state, '', '#calendar' + (s ? '?' + s : '')); $('[data-other]').hash = location.hash;
  draw();
}
input.addEventListener('change', () => { if (D.parse(input.value)) { q.d = input.value; put(); } else input.value = q.d; });
sel.addEventListener('change', () => { q.c = sel.value; put(); });

const base = () => q.g ? D.parse(own[q.g]) : D.parse(q.d) || D.parse(D.FIRST);
const sign = n => D.sign(n, q.g || 'D');
const name = c => C.channels[c]?.name || C.extra[c] || c;
/** The entries of the choice in the order in which they are due, wherever on earth: 21:00 in Beijing comes before 09:00 in New York. */
function rows() {
  const b = base() || D.parse(D.FIRST), at = e => e.t ? +D.moment(D.add(b, e.d), e.t, e.z) : 0;
  return (q.g ? J.wait.filter(e => e.g === q.g) : J.rows).filter(e => (!q.c || e.c === q.c) && (!q.l || e.l === q.l) && (!q.p || String(e.paid || 0) === q.p)).map(e => [e, at(e)]).sort((x, y) => x[0].d - y[0].d || x[1] - y[1]).map(x => x[0]);
}
const items = n => t(n === 1 ? 'c.item' : 'c.items', { n }), sep = zh ? '，' : ', ';
const spoken = d => zh ? `${D.say(d)} ${D.wd(d)}` : `${D.wd(d)} ${D.say(d)}`;
const when = (e, day) => { if (!e.t) return null; const m = D.moment(day, e.t, e.z); return { m, ...D.beijing(m, day) }; };
const city = z => J.cities[z] || z;
/** "section 2.4" of the plan becomes a link. */
const linked = s => { const m = /^(.*?(?:第 |section ))(\d+(?:\.\d+)?)(.*)$/s.exec(s || ''); return m ? [m[1], el('a', { href: `#plan/${m[2]}`, text: m[2] }), m[3]] : s; };

function map(list) {
  const b = base();
  if (q.g || !b) return null;
  const n = {}, a = Math.min(...J.rows.map(e => e.d)), z = Math.max(...J.rows.map(e => e.d)), pad = (D.add(b, a).getUTCDay() + 6) % 7, now = Math.round((D.today() - b) / 864e5);
  for (const e of list) n[e.d] = (n[e.d] || 0) + 1;
  const cells = [], months = [];
  let last;
  for (let d = a; d <= z; d++) {
    const day = D.add(b, d), col = Math.floor((d - a + pad) / 7) + 1, m = D.month(day);
    if (m !== last && (d === a || day.getUTCDate() <= 7)) { const from = day.getUTCDate() === 1 && day.getUTCDay() !== 1 ? col + 1 : col; if (months.length && from - months[months.length - 1].col < 3) months.pop(); months.push({ col: from, m }); last = m; }
    cells.push(el('i', { class: `n${Math.min(4, n[d] || 0)}${d === 0 ? ' d0' : ''}${d === now ? ' now' : ''}`, 'data-day': String(d), title: `${spoken(day)} ${sign(d)}${sep}${n[d] ? items(n[d]) : t('c.empty')}`, style: d === a ? `grid-row:${pad + 1}` : null }));
  }
  return el('div', { class: 'map', 'aria-hidden': 'true', onclick: e => { const d = e.target.dataset?.day; if (d) jump(+d); } },
    el('div', { class: 'months' }, months.map(x => el('span', { style: `grid-column:${x.col}`, text: x.m }))), el('div', { class: 'cells' }, cells), el('p', { class: 'note', text: t('c.map') }));
}
/** The phases of the plan beside the map: from when to when, and how much. */
function phases(list) {
  const b = base();
  if (q.g || !b) return null;
  return el('ul', { class: 'phases' }, Object.entries(J.phases).map(([k, label]) => {
    const all = J.rows.filter(e => e.ph === k).map(e => e.d), n = list.filter(e => e.ph === k).length;
    if (!all.length) return null;
    const a = Math.min(...all), z = Math.max(...all);
    return el('li', {}, el('button', { type: 'button', disabled: !n, onclick: () => jump(a) }, el('b', { text: label }), el('span', { text: a === z ? D.say(D.add(b, a)) : `${D.say(D.add(b, a))} – ${D.say(D.add(b, z))}` }), el('span', { class: 'num', text: n ? items(n) : t('c.empty') })));
  }));
}
/** While the campaign runs, the first button leads to the day on which one looks. It stands there before the entries have arrived. */
function today(list) {
  const b = D.parse(q.d), n = Math.round((D.today() - b) / 864e5), [a, z] = current.dataset.today.split(' ').map(Number), due = list?.filter(e => e.d === n).length, next = list?.find(e => e.d > n);
  current.hidden = !!q.g || n < a || n > z || (!!list && !due && !next);
  if (current.hidden) return;
  current.textContent = list && !due ? t('c.free', { d: D.say(D.add(b, next.d)) }) : t('c.today', { d: D.say(D.add(b, n)) }) + (due ? sep + items(due) : '');
  current.onclick = () => list && jump(due ? n : next.d);
}
function jump(d) {
  const days = $$('.day', out), e = days.find(x => +x.dataset.d >= d) || days[days.length - 1];
  e?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/** Who does it and how long it takes: one person with the role, several as the calendar puts it. */
function people(e) {
  const h = Object.entries(e.h || {}), c = zh ? '，' : ', ';
  if (/^[ABC]$/.test(e.who) && h.length < 2) return t('c.' + e.who) + (h[0] ? c + t('c.h', { n: h[0][1] }) : '');
  return e.who + (h.length ? (zh ? '；' : '; ') + h.map(([p, n]) => `${p} ${t('c.h', { n })}`).join(c) : '');
}
/** What an entry waits for: the photographs, if they come first, and the condition of the plan. */
const waits = e => [e.p && t('c.photos'), e.if].filter(Boolean).join(zh ? '；' : '; ');
function details(e) {
  const pair = (k, v) => v && [el('dt', { text: t(k) }), el('dd', {}, v)];
  const say = C.channels[e.c]?.say, ai = e.labels.includes('ai'), more = el('div', { class: 'more' }), miss = e.miss || [];
  more.append(...[
    el('p', { class: 'brief', text: e.brief }),
    el('p', { class: 'do' }, e.copy ? el('a', { class: 'btn', href: `#copy/${e.copy}`, text: t('c.text') }) : el('span', { class: 'note', text: t(e.own ? 'c.owner' : 'c.nocopy') }), e.fill && el('span', { class: 'note', text: t(e.fill === 1 ? 'c.fill' : 'c.draft') }), e.link && el('a', { class: 'lk', href: e.link, text: e.link.replace(/^https?:\/\//, '').replace(/\/$/, '') })),
    el('div', { class: 'pics' }),
    el('dl', { class: 'facts' }, [pair('c.if', linked(waits(e))), pair('c.shots', e.shots?.join(zh ? '、' : ', ')), pair('c.goal', e.goal), pair('c.kpi', linked(e.kpi)), pair('c.aud', e.aud), pair('c.who', people(e)), pair('c.make', linked(e.make)),
      pair('c.labels', e.labels.length ? notices(C, e.labels.filter(k => !miss.includes(k)), miss, e.l) : null), ai && say && pair('c.declare', say)]),
  ]);
  if (e.a?.length) media().then(() => $('.pics', more).append(...thumbs(e.a)), () => {});
  return more;
}

function entry(e, day) {
  const w = day && when(e, day), abroad = e.z && e.z !== 'Asia/Shanghai', li = el('li', { class: 'entry' + (e.paid ? ' ad' : '') });
  const b = el('button', { type: 'button', 'aria-expanded': 'false', onclick: () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    if (open) li.append(details(e)); else $('.more', li)?.remove();
  } },
    el('span', { class: 'at' }, el('span', {}, el('span', { class: 'num', text: e.t || '' }), abroad && el('i', { text: city(e.z) })), abroad && w && el('small', { text: t('c.bj', { t: (w.shift && zh ? t('c.next') + ' ' : '') + w.time + (w.shift && !zh ? ' ' + t('c.next') : '') }) })),
    el('span', { class: 'ch', text: name(e.c) }),
    el('span', { class: 'what' }, el('span', { text: e.i || e.brief, lang: e.i && (e.l === 'zh' ? 'zh-CN' : 'en') }), ' ', el('small', { text: [C.kinds[e.k] || e.k, t(e.l), e.paid && `${t('c.ad')}${e.tier ? ' ' + e.tier : ''}`].filter(Boolean).join(zh ? '，' : ', ') })));
  li.append(b);
  return li;
}

for (const b of $$('[data-fold]', box)) {
  b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    $('#' + b.getAttribute('aria-controls')).classList.toggle('open', open);
  });
}
/** What is chosen, on the folded line of a phone. */
function chosen() {
  const of = k => q[k] && $(`[data-menu="${k}"] [aria-checked="true"]`, box)?.textContent;
  $('[data-chosen]', box).textContent = [q.c && name(q.c), of('l'), of('p'), of('g')].filter(Boolean).join(zh ? '，' : ', ');
}

function draw() {
  const list = shown = rows(), b = base(), byDay = new Map(), body = [], now = b && Math.round((D.today() - b) / 864e5);
  chosen(); today(list);
  for (const e of list) byDay.has(e.d) ? byDay.get(e.d).push(e) : byDay.set(e.d, [e]);
  if (q.g) body.push(el('div', { class: 'anchor' }, el('h3', { text: J.anchors[q.g] }), el('p', { class: 'note', text: t('c.wait') }),
    el('label', { class: 'field d' }, el('span', { text: t('c.after') }), el('input', { type: 'date', value: own[q.g] || '', onchange: e => { own[q.g] = e.target.value; put(); } }))));
  if (!list.length) body.push(el('p', { class: 'none', text: t('c.none') }));
  else {
    const a = list[0].d, z = list[list.length - 1].d;
    body.push(el('p', { class: 'count', role: 'status', text: !b ? t('c.sum', { n: list.length }) : list.length === 1 ? t('c.one', { a: D.say(D.add(b, a), true) }) : t('c.count', { n: list.length, a: D.say(D.add(b, a), true), b: D.say(D.add(b, z), D.add(b, a).getUTCFullYear() !== D.add(b, z).getUTCFullYear()) }) }), list.some(e => e.t) && el('p', { class: 'count', text: t('c.zone') }), el('div', { class: 'overview' }, map(list), phases(list)));
    let week;
    const ol = el('ol', { class: 'weeks' });
    for (const [d, es] of byDay) {
      const wk = q.g ? 0 : Math.floor((d + 21) / 7) + 1, day = b && D.add(b, d);
      if (wk && wk !== week) ol.append(el('li', { class: 'wk' }, el('h3', { text: t('c.weekof', { n: wk }) }), b && el('span', { text: `${D.say(D.add(b, wk * 7 - 28))} – ${D.say(D.add(b, wk * 7 - 22))}` })));
      week = wk;
      ol.append(el('li', { class: 'day' + (d === 0 ? ' d0' : ''), 'data-d': String(d), id: `day${d}` },
        el('div', { class: 'date' }, day && el('time', { datetime: D.iso(day) }, el('b', { text: D.say(day) }), ' ', el('span', { text: D.wd(day) })), d === now && el('em', { text: t('c.now') }), ' ', el('span', { class: 'pix', text: sign(d) })),
        el('ul', {}, es.map(e => entry(e, day)))));
    }
    body.push(ol);
  }
  out.replaceChildren(...body.filter(Boolean));
}

// files
const url = h => location.href.split('#')[0] + h;
function records() {
  const b = base();
  return shown.map(e => { const day = b && D.add(b, e.d), w = day && when(e, day); return { e, day, w }; });
}
const cell = v => { v = String(v ?? ''); return /[",\n]/.test(v) || /^[=+@-]/.test(v) ? `"${(/^[=+@]/.test(v) ? "'" : '') + v.replace(/"/g, '""')}"` : v; };
$('[data-csv]', box).addEventListener('click', async () => {
  await ready();
  const lines = [t('c.head').split('|')];
  for (const { e, day, w } of records()) lines.push([sign(e.d), day ? D.iso(day) : '', day ? D.wd(day) : '', e.t || '', e.z ? city(e.z) : '', w ? `${D.iso(w.date)} ${w.time}` : '', name(e.c), t(e.l), e.i, e.copy || '', e.copy ? url(`#copy/${e.copy}`) : '', (e.a || []).join(' '), C.kinds[e.k] || e.k, e.paid ? t('c.ad') : '', J.phases[e.ph] || '', e.goal || '', e.kpi || '', e.who || '', waits(e), few(e.labels).map(k => C.labels[k]?.name || k).join(zh ? '、' : ', '), e.link || '']);
  save(`${t('c.file')}-${q.g || D.iso(base())}.csv`, '\ufeff' + lines.map(l => l.map(cell).join(',')).join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
});
const fold = s => { const b = new TextEncoder().encode(s); if (b.length <= 74) return s; const o = []; let c = '', n = 0; for (const ch of s) { const k = new TextEncoder().encode(ch).length; if (n + k > 73) { o.push(c); c = ' '; n = 1; } c += ch; n += k; } o.push(c); return o.join('\r\n'); };
const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
$('[data-ics]', box).addEventListener('click', async () => {
  await ready();
  if (!base()) { $('.anchor input', out)?.focus(); return; }
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ANetResearch//ANet Card launch//' + (zh ? 'ZH' : 'EN'), 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(t('c.file').replace(/-/g, ' '))}`];
  const seen = {};
  for (const { e, day, w } of records()) {
    let id = `${q.g || 'd'}${e.d}-${e.c}-${(e.copy || e.i || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${e.t || ''}`.replace(/:/g, '');
    seen[id] = (seen[id] || 0) + 1; if (seen[id] > 1) id += '-' + seen[id];
    L.push('BEGIN:VEVENT', `UID:${id}@anet-card-launch`, `DTSTAMP:${stamp(new Date())}`, ...(w ? [`DTSTART:${stamp(w.m)}`, `DTEND:${stamp(new Date(w.m.getTime() + 18e5))}`] : [`DTSTART;VALUE=DATE:${D.iso(day).replace(/-/g, '')}`]),
      `SUMMARY:${esc(`${name(e.c)}${zh ? '｜' : ' | '}${e.i || e.brief}`)}`,
      `DESCRIPTION:${esc([e.brief, waits(e) && `${t('c.if')}${zh ? '：' : ': '}${waits(e)}`, `${t('c.who')}${zh ? '：' : ': '}${e.who}`, e.a?.length && `${t('c.media')}${zh ? '：' : ': '}${e.a.join(' ')}`, e.labels.length && `${t('c.labels')}${zh ? '：' : ': '}${few(e.labels).map(k => C.labels[k]?.name || k).join(zh ? '、' : ', ')}`].filter(Boolean).join('\n'))}`,
      e.copy ? `URL:${url(`#copy/${e.copy}`)}` : `URL:${url('#calendar')}`, 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  save(`${t('c.file')}-${q.g || D.iso(base())}.ics`, L.map(fold).join('\r\n') + '\r\n', 'text/calendar;charset=utf-8');
});
$('[data-link]', box).addEventListener('click', () => copy(location.href, t('c.linked')));

async function ready() { if (!J) [J, C] = await Promise.all([data(`calendar-${lang}.json`), data(`channels-${lang}.json`)]); }
let drawn;
export async function show(sub, p, how) {
  if (!J) { q.d = D.parse(p.get('d')) ? p.get('d') : D.FIRST; q.g = p.get('g') || ''; today(); }
  try { await ready(); } catch { out.replaceChildren(el('p', { class: 'wait', text: t('fail') }), el('button', { type: 'button', class: 'btn', text: t('retry'), onclick: () => show(sub, p, how) })); return; }
  const day = p.get('day');
  for (const k of ['c', 'l', 'p', 'g']) q[k] = p.get(k) || '';
  q.d = D.parse(p.get('d')) ? p.get('d') : (day !== null && q.d) || D.FIRST;
  if (q.g && p.get('s')) own[q.g] = p.get('s');
  if (![...sel.options].some(o => o.value === q.c)) q.c = '';
  if (!J.anchors[q.g]) q.g = '';
  input.value = q.d; sel.value = q.c; for (const k of ['l', 'p', 'g']) groups[k].set(q[k]);
  const key = JSON.stringify([q, own, D.iso(D.today())]);
  if (key !== drawn) draw();
  drawn = key;
  if (day !== null && !how?.back) { const e = $(`#day${CSS.escape(day)}`, out); if (e) { const p = e.previousElementSibling; goTo(p?.matches('.wk') ? p : e); e.classList.add('lit'); setTimeout(() => e.classList.remove('lit'), 2400); } }
}
