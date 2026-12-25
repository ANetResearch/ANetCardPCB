// The booklet: leaves that turn on a desk, a strip to push with the thumb on a phone.
import { $, $$ } from './base.js?v=fc948f8b';

const box = $('#booklet'), book = $('[data-book]', box), leaves = $$('.leaf', book), strip = $('[data-strip]', box), pages = $$('li', strip);
const back = $('[data-leaf="-1"]', box), next = $('[data-leaf="1"]', box), no = $('[data-page-no]', box), name = $('[data-page-name]', box);
const names = pages.map(p => p.dataset.name);
let at = 0;                                                                // leaves turned

const wide = () => getComputedStyle(book).display !== 'none';
const page = () => wide() ? at : Math.round(strip.scrollLeft / (strip.scrollWidth / pages.length));
function say() {
  const n = pages.length, p = page();
  const [a, b] = wide() ? [Math.max(1, at * 2), Math.min(n, at * 2 + 1)] : [p + 1, p + 1];
  no.textContent = a === b ? a : `${a}–${b}`;
  name.textContent = [...new Set([names[a - 1], names[b - 1]])].filter(Boolean).join(names[0]?.match(/[\u4e00-\u9fff]/) ? '、' : ', ');
  back.disabled = wide() ? at === 0 : p === 0; next.disabled = wide() ? at === leaves.length : p === n - 1;
}
function set(n) {
  at = Math.max(0, Math.min(leaves.length, n));
  book.dataset.at = at === 0 ? 'cover' : at === leaves.length ? 'end' : 'open';
  leaves.forEach((l, i) => {
    l.classList.toggle('turned', i < at);
    l.style.zIndex = i < at ? i + 1 : leaves.length * 2 - i;
    for (const img of $$('img', l)) if (Math.abs(i - at) < 2) img.loading = 'eager';
  });
  say();
}
const go = d => wide() ? set(at + d) : strip.scrollTo({ left: (page() + d) * strip.scrollWidth / pages.length });
for (const b of [back, next]) b.addEventListener('click', () => go(+b.dataset.leaf));
book.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b) go(+b.dataset.to); });
box.addEventListener('keydown', e => { if (e.target.closest('.turnover, .strip') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); } });
strip.addEventListener('scroll', say, { passive: true });
addEventListener('resize', say);
set(0);
export {};
