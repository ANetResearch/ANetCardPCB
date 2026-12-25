// The two sides of the tape: addresses, keys, contents, and what is loaded when.
import { H, $, $$, t, calm, copy, hush, say } from './base.js?v=fc948f8b';
import './film.js?v=fc948f8b';

const SIDE = { save: 'a', films: 'a', posters: 'a', cards: 'a', booklet: 'a', music: 'a', sounds: 'a', making: 'a', plan: 'b', calendar: 'b', copy: 'b', rules: 'b', downloads: 'b' };
const last = { a: '#save', b: '#plan' }, at = {};                          // where each side was left, and how far down
const mods = {
  films: () => import('./films.js?v=fc948f8b'), posters: () => import('./posters.js?v=fc948f8b'), cards: () => import('./cards.js?v=fc948f8b'), booklet: () => import('./booklet.js?v=fc948f8b'), music: () => import('./music.js?v=fc948f8b'), sounds: () => import('./sounds.js?v=fc948f8b'),
  plan: () => import('./plan.js?v=fc948f8b'), calendar: () => import('./calendar.js?v=fc948f8b'), copy: () => import('./copy.js?v=fc948f8b'), rules: () => import('./rules.js?v=fc948f8b'), downloads: () => import('./rules.js?v=fc948f8b'), viewer: () => import('./viewer.js?v=fc948f8b'),
};
const loaded = {};
const mod = id => loaded[id] ??= mods[id]?.().catch(e => { delete loaded[id]; throw e; });
const trouble = () => say(t('fail'));

function parse(hash = location.hash) {
  let s = hash.slice(1);
  try { s = decodeURIComponent(s); } catch { /* an address cut in the middle of a character */ }
  const i = s.indexOf('?'), [id, ...sub] = (i < 0 ? s : s.slice(0, i)).split('/');
  return { id, sub: sub.join('/'), q: new URLSearchParams(i < 0 ? '' : hash.slice(hash.indexOf('?') + 1)) };
}

/** Marks a section as the current one in the head, in the bar and in the contents. */
let now;
function mark(id) {
  if (id === now || !SIDE[id]) return;
  now = id;
  for (const a of $$('[data-go]')) {
    if (a.dataset.go === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }
  const line = $(`#sheet [data-go="${id}"]`);
  $('[data-where]').textContent = $('.what', line).textContent;
  $('[data-where-no]').textContent = $('.no', line).textContent;
  if (H.dataset.side === 'a' && !location.hash.includes('/')) $('[data-other]').hash = '#' + id;       // the other language opens where one has scrolled to
}

function turn(side, then) {
  if (H.dataset.side === side) { then(); return Promise.resolve(); }
  hush();
  const go = () => { H.dataset.side = side; then(); };
  if (!document.startViewTransition || calm()) { go(); return Promise.resolve(); }
  H.classList.add('turning');
  const v = document.startViewTransition(go);
  v.ready.catch(() => {});                                                 // another turn came before this one was over
  v.finished.catch(() => {}).then(() => H.classList.remove('turning'));
  return v.updateCallbackDone;
}

const TITLE = document.title;
let where = parse(), first = true, back = false;
const key = p => SIDE[p.id] === 'b' ? p.id : 'a';
const film = p => (p.id === 'films' || p.id === 'posters') && p.sub ? p : null;       // an address of the viewer: one film or one picture
addEventListener('scroll', () => { at[key(where)] = scrollY; }, { passive: true });

/** Follows the address. The viewer lies over the page: what was there when it was opened stays below it, also when Back or a reload leads to it again. */
async function route() {
  const asked = parse(), top = film(asked), state = history.state, wasFirst = first, wasBack = back;
  const under = top ? state?.under || (wasFirst ? '#' + asked.id : last[H.dataset.side]) : location.hash || '#save';
  const old = where, p = where = top ? parse(under) : asked, side = SIDE[p.id] || 'a', same = !wasFirst && key(old) === key(p);
  first = back = false;
  if (!state) history.replaceState(top ? { seen: 1, under } : { seen: 1 }, '');       // a place that has been visited; a new link has no such mark
  const y = at[key(p)];
  if ($('#sheet').open) $('#sheet').close();
  if (loaded.viewer) (await loaded.viewer).sync(top);
  last[side] = under;
  await turn(side, () => {
    if (side === 'b') {
      H.dataset.tool = p.id; mark(p.id);
      if (!same) scrollTo({ top: wasBack && y ? y : 0, behavior: 'instant' });
    } else if (!same && !wasFirst && wasBack && y !== undefined) scrollTo({ top: y, behavior: 'instant' });
    else if (wasFirst ? top : !top && !(same && wasBack)) $('#' + CSS.escape(top ? asked.id : p.id || 'save'))?.scrollIntoView({ behavior: 'instant' });
  });
  $('[data-other]').hash = under;
  document.title = side === 'b' ? `${$(`#sheet [data-go="${p.id}"] .what`).textContent} · ANet Card` : TITLE;      // bookmarks and tabs of the tools
  if (side === 'b' && !(top && same)) {
    const m = await mod(p.id);
    if (p === where) await m.show(p.sub, p.q, { back: wasBack, first: wasFirst, same });
  }
  if (top && p === where) {
    await (await mod(asked.id)).ready();
    if (p === where) await (await mod('viewer')).open(asked.id, asked.sub, { under, set: state?.set });
  }
}
// Back and Forward lead to a place with a mark. A new link fires popstate too, but without one: it starts at its heading.
addEventListener('popstate', e => { back ||= !!e.state; });
addEventListener('hashchange', () => route().catch(trouble));

/** The keys: over to the other side at the place where it was left; on the same side, back to its start. */
function press(side) {
  if (H.dataset.side !== side) {
    back = true;
    if (location.hash === last[side]) route().catch(trouble); else location.hash = last[side];
    return;
  }
  if (side === 'a') { history.replaceState({ seen: 1 }, '', '#save'); last.a = '#save'; }
  scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
}

let letters = true;                                                        // the keys A and B of the keyboard: a switch in the foot, for this visit
document.addEventListener('click', async e => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  const x = s => e.target.closest?.(s), sheet = $('#sheet'), k = x('[data-turn]'), m = x('a[href^="#films/"], a[href^="#posters/"]'), a = x('a[href^="#"]'), c = x('[data-copy-text]'), sw = x('[data-letters]');
  if (k) { e.preventDefault(); press(k.dataset.turn); }
  else if (x('.skip')) { e.preventDefault(); $('#main').focus({ preventScroll: true }); if (H.dataset.side === 'b') scrollTo({ top: 0, behavior: 'instant' }); }      // stays on this side of the tape
  else if (m) {                                                            // a film or a picture opens over the page; the arrows go through the group it stands in
    e.preventDefault();
    const [, kind, id] = /^#(\w+)\/(.+)$/.exec(m.getAttribute('href')), group = m.closest('[data-set]');
    try { await (await mod('viewer')).open(kind, id, { click: true, under: location.hash || '#save', set: group && [...new Set($$('a[href*="/"]', group).map(x => x.hash.split('/')[1]))] }); await mod(kind); } catch { trouble(); }
  } else if (a) {
    if (sheet.open) sheet.close();
    if (a.hash === location.hash) { e.preventDefault(); route().catch(trouble); }
  } else if (c) copy(c.dataset.copyText, t('r.copied'));
  else if (sw) { letters = !letters; sw.textContent = t(letters ? 'keys.off' : 'keys.on'); }
  else if (x('[data-sheet]')) sheet.showModal();
  else if (e.target === sheet) sheet.close();
});
addEventListener('keydown', e => {
  if (!letters || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || $('dialog[open]') || e.target.closest?.('input, textarea, select, video, life-card-maker, [contenteditable]')) return;
  const k = e.key.toLowerCase();
  if (k === 'a' || k === 'b') press(k);
});

// Side A is one long sheet: the section in the middle of the window is the current one, and its script comes just before it does.
const seen = new IntersectionObserver(es => { for (const x of es) if (x.isIntersecting && H.dataset.side === 'a') mark(x.target.dataset.sec); }, { rootMargin: '-45% 0px -54% 0px' });
const near = new IntersectionObserver(es => { for (const x of es) if (x.isIntersecting) { near.unobserve(x.target); mod(x.target.id).catch(() => {}); } }, { rootMargin: '1500px 0px' });
for (const id of ['save', 'years', 'contents', 'films', 'posters', 'cards', 'booklet', 'music', 'sounds', 'making']) {
  const s = $('#' + id);
  if (!s) continue;
  s.dataset.sec = SIDE[id] ? id : 'save';
  seen.observe(s);
  if (mods[id]) near.observe(s);
}

mark(SIDE[where.id] ? where.id : 'save');
route().catch(trouble);
