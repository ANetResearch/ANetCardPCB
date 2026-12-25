// The key of the languages: one sign, one list under it (<details>, template/shell.mjs). It opens as Menu dropdown of transitions.dev and closes as
// softly: with Escape, with a press beside it, when the keyboard goes on. The chosen language is marked at once; the words follow on the spot
// (words.js, which comes when somebody is near a link to another language), for the links in the list, for those in the foot, and for Back and Forward.
import { setSign } from './signs.js';
import * as time from './time.js';

const { ms, wait, LATE } = time;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// '#questions': the section that is read here, for a page that opens anew
const section = () => { const s = $$('main section[id]').filter((x) => x.getBoundingClientRect().top < innerHeight * 0.4).pop(); return s && s.id !== 'top' ? `#${s.id}` : ''; };

export function initLanguages({ data, emit, say, sound }) {
  const box = document.querySelector('[data-lang]');
  if (!box) return;
  const key = box.querySelector('summary'), list = box.querySelector('ul'), links = $$('a', list), sign = key.querySelector('.sign');
  const home = { path: location.pathname, lang: data.lang };             // the page may have been opened at an address without a language
  const waiting = (yes) => box.classList.toggle('is-waiting', yes);

  // ---- the list ---------------------------------------------------------------------------------------------------------------------------------
  let going = 0;
  const close = (back = false) => {
    if (back) key.focus({ preventScroll: true });
    if (!box.open || going) return;
    box.classList.add('is-closing');
    setSign(sign, 'down');
    going = setTimeout(() => { going = 0; box.open = false; box.classList.remove('is-closing'); }, ms('--duration-quick'));
  };
  const open = () => {
    clearTimeout(going); going = 0;
    box.classList.remove('is-closing');
    box.open = true;
    setSign(sign, 'up');
    if (!navigator.connection?.saveData) for (const a of links) near(a);
  };
  key.addEventListener('click', (e) => { e.preventDefault(); if (box.open && !going) close(); else open(); });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (box.open) { e.stopPropagation(); close(true); } return; }
    const i = links.indexOf(document.activeElement), n = links.length;
    const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? n - 1 : i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined || (i < 0 && !e.key.startsWith('Arrow'))) return;
    e.preventDefault(); e.stopPropagation();
    if (!box.open || going) open();
    links[(to + n) % n].focus();
  });
  addEventListener('pointerdown', (e) => { if (box.open && !box.contains(e.target)) close(); }, { passive: true });
  box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) close(); });

  // ---- the words --------------------------------------------------------------------------------------------------------------------------------
  let words = null;
  const load = () => (words ??= import('./words.js').then((m) => m.initWords({ data, emit, say, section, waiting, stays, time }), (e) => { words = null; throw e; }));
  const near = (a) => { const { toLang } = a.dataset; if (toLang && toLang !== data.lang) load().then((w) => w.page(toLang), () => {}); };
  // the list answers before the page does: the check is drawn at the new language, then the list goes
  const mark = (lang) => {
    const at = links.findIndex((a) => a.dataset.toLang === lang), other = !links[at]?.hasAttribute('aria-current');
    links.forEach((a, i) => { if (i === at) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    list.style.setProperty('--at', at);
    return other;
  };
  // no line at all: the page is worth more than a message of the browser. The key shakes its head, as the form does
  const stays = () => { mark(data.lang); key.classList.remove('is-shaking'); void key.offsetWidth; key.classList.add('is-shaking'); say(data.form.states.network); };
  // The code for it may be on its way as well: the same sign and the same patience as for the page (words.js), then the link. The last choice counts.
  let slow = 0, last = 0;
  const go = (lang, push, link) => {
    const mine = ++last, then = (f) => (w) => { if (mine === last) { clearTimeout(slow); waiting(false); f(w); } };
    clearTimeout(slow); slow = setTimeout(waiting, ms('--wait-shown'), true);
    Promise.race([load(), wait(LATE).then(() => Promise.reject(new Error('late')))]).then(then((w) => w.want(lang, push)), then(() => { if (lang !== data.lang) { if (navigator.onLine) link(); else stays(); } }));
  };
  // the next visit at the bare address begins in it (boot.js)
  const keep = (lang) => { try { localStorage.setItem('language', lang); } catch { /* no storage: it holds for this visit */ } };
  const chosen = (lang) => {
    keep(lang);
    const other = mark(lang);
    if (other) sound?.play?.('page');
    if (box.open) setTimeout(() => close(box.contains(document.activeElement)), other ? ms('--duration-fast') : 0);
  };
  const it = (e) => e.target.closest?.('a[hreflang][lang]');
  for (const type of ['pointerover', 'focusin', 'pointerdown']) addEventListener(type, (e) => { const a = it(e); if (a) near(a); }, { passive: true });
  addEventListener('click', (e) => {
    const a = it(e);
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const { toLang } = a.dataset;
    if (toLang) {
      e.preventDefault();
      chosen(toLang);
      go(toLang, true, () => { location.href = a.href + section(); });
    } else if (a.hasAttribute('aria-current')) { e.preventDefault(); close(true); } else if (a.closest('main, .bar, .foot__langs')) { keep(a.hreflang); a.hash = section(); }      // a language with a page of its own
  });
  addEventListener('popstate', () => {
    const lang = $$('a[data-to-lang]').find((a) => a.pathname === location.pathname)?.dataset.toLang ?? (location.pathname === home.path ? home.lang : null);
    if (!lang || (lang === data.lang && !words)) return;
    chosen(lang);
    go(lang, false, () => location.reload());
  });
}
