// The plan: one chapter at a time, or all of it; the contents beside it; links into the other tools; print.
import { $, $$, el, t, lang, data, goTo } from './base.js?v=fc948f8b';

const box = $('#plan'), doc = $('[data-plan]', box), toc = $('[data-toc]', box), links = $$('[data-ch]', toc), opener = $('[data-toc-open]', toc), whole = $('[data-whole]', toc);
let ch, all = false;

function set(id) {
  ch = links.some(a => a.dataset.ch === id) ? id : links[0].dataset.ch;
  for (const s of $$('.ch', doc)) s.classList.toggle('on', s.dataset.ch === ch);
  for (const a of links) a.dataset.ch === ch ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  const i = links.findIndex(a => a.dataset.ch === ch), a = links[i];
  $('[data-toc-no]', toc).textContent = $('.pix', a).textContent; $('[data-toc-name]', toc).textContent = $('span:last-child', a).textContent;
  $('.turns', doc).replaceChildren(...[links[i - 1] && el('a', { class: 'btn quiet', href: links[i - 1].hash }, `${t('plan.prev')}`), links[i + 1] && el('a', { class: 'btn', href: links[i + 1].hash }, `${t('plan.next')}　${$('span:last-child', links[i + 1]).textContent}`)].filter(Boolean));
}
function fold(open) { toc.classList.toggle('unfolded', open); opener.setAttribute('aria-expanded', String(open)); }
opener.addEventListener('click', () => fold(!toc.classList.contains('unfolded')));
whole.addEventListener('click', () => { all = !all; doc.classList.toggle('all', all); whole.setAttribute('aria-pressed', String(all)); whole.textContent = t(all ? 'plan.one' : 'plan.whole'); if (all) $(`#plan-${ch}`, doc)?.scrollIntoView(); else scrollTo({ top: 0 }); fold(false); });
$('[data-print]', toc).addEventListener('click', () => { fold(false); print(); });

let there;
async function ready() {
  if (there) return;
  doc.innerHTML = await data(`plan-${lang}.html`);
  // on a phone every row of a table stands on its own, with the heading of its column before each cell
  for (const tb of $$('table', doc)) { const h = $$('th', tb).map(x => x.textContent); for (const r of $$('tbody tr', tb)) [...r.cells].forEach((c, i) => { c.dataset.l = h[i] || ''; const d = el('div'); d.append(...c.childNodes); c.append(d); }); }
  for (const id of ['a', 'b']) $(`#plan-${id} > p`, doc)?.append(' ', el('a', { href: id === 'a' ? '#calendar' : '#calendar?g=O', text: t('plan.tool') }));
  doc.append(el('nav', { class: 'turns' }));
  there = true;
}
export async function show(sub, p, how) {
  try { await ready(); } catch { doc.replaceChildren(el('p', { class: 'wait', text: t('fail') }), el('button', { type: 'button', class: 'btn', text: t('retry'), onclick: () => show(sub, p, how) })); return; }
  const [id, part] = (sub || ch || '0').toLowerCase().split('.'), before = ch;
  set(id); fold(false);
  if (how?.back) return;
  const to = part ? $(`#plan-${id}-${part}`, doc) : all || (before && sub) ? $(`#plan-${ch}`, doc) : null;
  if (to) goTo(to, 54);
}
