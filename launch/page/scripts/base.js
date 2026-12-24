// Small tools shared by all scripts of the page.
export const H = document.documentElement;
export const lang = H.dataset.lang, root = H.dataset.root, zh = lang === 'zh';
export const $ = (s, e = document) => e.querySelector(s);
export const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const TEXT = JSON.parse($('#text').textContent);
/** A text of the page by its key, with {name} filled in. */
export const t = (k, a) => (TEXT[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => a?.[n] ?? '');
/** Element with attributes and children; keys beginning with "on" are listeners, null and false are left out. */
export function el(tag, attr, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'text') e.textContent = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(x => x || x === ''));
  return e;
}
/** Data files are fetched when their tool is opened, once. */
const got = {};
export const data = name => got[name] ??= fetch(`${root}data/${name}?v=${H.dataset.v}`).then(r => { if (!r.ok) throw new Error(`${name} ${r.status}`); return name.endsWith('.json') ? r.json() : r.text(); }).catch(e => { delete got[name]; throw e; });
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Chinese may break a line between any two characters. Short texts are kept in phrases, each up to a comma or a stop, and a bracket on its own; the same in templates/macros.html. */
export const phrases = s => zh ? (s.match(/（[^（）]*）[，。；？]*|[^，。；？（]*[，。；？]+[”’）]*|[^，。；？（]+|./g) || [s]).map(x => el('span', { class: 'ph', text: x })) : [s];
export const ratio = r => r.replace('x', ':').replace('235:100', '2.35:1');

/** Wide windows have the head at the top and the rail at the side. */
export const wide = () => matchMedia('(min-width: 1100px)').matches;
/** Scrolls so that an element stands below whatever stays at the top. */
export const goTo = (e, more = 0) => scrollTo({ top: e.getBoundingClientRect().top + scrollY - (wide() ? 90 : 14 + more), behavior: 'instant' });

let timer;
/** One line at the foot of the window, read aloud by screen readers. */
export function say(s) { const e = $('#say'); e.textContent = s; clearTimeout(timer); timer = setTimeout(() => { e.textContent = ''; }, 2600); }
/** Copies a text; with html it is copied twice at once, and the place where it is pasted takes the form it knows. */
export async function copy(s, what, html) {
  try {
    if (html) await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([s], { type: 'text/plain' }) })]);
    else await navigator.clipboard.writeText(s);
  } catch {                                                                // older browsers and those inside of apps copy what is selected
    const a = html ? el('div', { contenteditable: 'true' }) : el('textarea'), at = document.activeElement;
    a.style = 'position:fixed;top:0;opacity:0;white-space:pre-wrap'; if (html) a.innerHTML = html; else a.value = s;
    (at?.closest('dialog') || document.body).append(a);
    if (html) getSelection().selectAllChildren(a); else a.select();
    document.execCommand('copy'); getSelection().removeAllRanges(); a.remove(); at?.focus({ preventScroll: true });
  }
  say(t('copied', { what }));
}
export function save(name, text, type) {
  const u = URL.createObjectURL(new Blob([text], { type })), a = el('a', { href: u, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  say(t('saved', { what: name }));
}
/** Radio groups (menus, windows): click, arrow keys, home and end. onpick gets the button. */
export function radios(group, onpick) {
  const all = () => $$('[role="radio"]:not(:disabled)', group);
  const pick = (b, focus) => { for (const x of $$('[role="radio"]', group)) { x.setAttribute('aria-checked', x === b); x.tabIndex = x === b ? 0 : -1; } if (focus) b.focus(); onpick(b); };
  group.addEventListener('click', e => { const b = e.target.closest('[role="radio"]'); if (b && !b.disabled) pick(b); });
  group.addEventListener('keydown', e => {
    const a = all(), i = a.indexOf(document.activeElement), k = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: a.length - 1 }[e.key];
    if (k === undefined || i < 0) return;
    e.preventDefault(); e.stopPropagation(); pick(a[(k + a.length) % a.length], true);
  });
  return { set(v) { const b = $$('[role="radio"]', group).find(x => x.dataset.v === v); if (b) for (const x of $$('[role="radio"]', group)) { x.setAttribute('aria-checked', x === b); x.tabIndex = x === b ? 0 : -1; } }, get: () => $('[aria-checked="true"]', group)?.dataset.v };
}
/** A menu line made in the browser, the same as the macro in templates/macros.html. */
export function menu(name, label, options, chosen, onpick) {
  const g = el('div', { class: 'menu', role: 'radiogroup', 'aria-label': label, 'data-menu': name }, el('span', { class: 'lab', 'aria-hidden': 'true', text: label }),
    el('span', { class: 'opts' }, options.map(([v, s, off]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === chosen), tabindex: v === chosen ? 0 : -1, 'data-v': v, disabled: !!off, text: s }))));
  g.api = radios(g, b => onpick(b.dataset.v));
  return g;
}
/** Only one sound at a time: whoever starts, the others stop. */
const sounds = new Set();
export function solo(m) { sounds.add(m); m.addEventListener('play', () => { for (const x of sounds) if (x !== m && !x.paused) x.pause(); }); return m; }
export const hush = () => { for (const x of sounds) if (!x.paused) x.pause(); };
