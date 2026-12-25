// The language of the page changes on the spot: the words breathe out and in again, everything else stays, the card goes on floating.
// The links to the other languages stay links: this happens only for data-to-lang (template/shell.mjs), and whenever something is not as it should
// be, before anything has been touched, the browser follows the link. This code comes when somebody is near such a link (languages.js).
//
//  1. The other page is fetched at the same time: the address that the link leads to, nothing else.
//  2. Both pages are walked side by side (tree.js); the answer is a list of changes. It is complete before the first of them is made.
//  3. The words in the window step out, all changes are made in one task (the page is never in two languages), the words step in. In the same
//     task: the strings of the scripts (#anet-data), the event "lang" for everybody who writes words, the address, the reader's place.
import { compare } from './tree.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
// What steps out and in as one: a block of text; of a key, a panel or a field only the words, never the thing they stand on.
const BLOCK = '.wide__label, .key__label, .film__playlabel, .lang__now, .chip__name, .playkey > span, .signup__label, h1, h2, h3, h4, p, li, figcaption, a, .textkey';
// Things among the words: when a line more or less gives them another place, they glide there.
const THINGS = '.signup__strip, .hero__near .key__well, .snap, .film, .sheet, .qa, .demo, .chips, .book__stage, .slot';

const inWindow = (r) => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 0 && r.height > 0;
const outermost = (set) => [...set].filter((el) => { for (let p = el.parentElement; p; p = p.parentElement) if (set.has(p)) return false; return true; });

// time: the module time.js, handed in, so that it does not become a file of its own
export function initWords({ data, emit, say, section, waiting, stays, time: { ms, curve, wait, still, LATE } }) {
  const plays = (d) => d && !still();
  const pages = new Map();                                               // address -> Promise of its text, with stop()
  const link = (lang) => $(`a[data-to-lang="${lang}"]`).href;

  const page = (href) => {
    if (!pages.has(href)) {
      const line = new AbortController();
      const p = fetch(href, { headers: { Accept: 'text/html' }, signal: line.signal }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`answer ${r.status}`))))
        .then((t) => (/<\/html>\s*$/i.test(t) ? t : Promise.reject(new Error('half a page'))));
      p.catch(() => pages.delete(href));                                 // it is asked for again with the next wish
      p.stop = () => line.abort();
      pages.set(href, p);
    }
    return pages.get(href);
  };

  // ---- the list of changes ----------------------------------------------------------------------------------------------------------------------
  function plan(html, other, lang) {
    const json = $('#anet-data', other).textContent, next = JSON.parse(json);
    if (next.lang !== lang) throw new Error('another language');
    // the same edition of the page: its styles, its scripts, its policy
    const edition = (d) => $$('style, script[src], meta[http-equiv]', d).map((n) => n.getAttribute('src') ?? n.getAttribute('content') ?? n.textContent);
    const mine = edition(document);
    if (edition(other).some((x, i) => x !== mine[i])) throw new Error('another edition');
    const list = compare(document.body, other.body);
    // the head is looked up piece by piece, because scripts may have put something in there: its title, what is said about the page, its addresses
    const heads = 'title, meta[content]:not([http-equiv]), link[rel="canonical"], link[rel="alternate"]', here = $$(heads, document.head);
    const id = (n) => [n.nodeName, ...['name', 'property', 'rel', 'hreflang'].map((k) => n.getAttribute(k))].join();
    for (const n of $$(heads, other.head)) { const h = here.find((x) => id(x) === id(n)); if (h) compare(h, n, {}, list); }
    list.push({ node: root, name: 'lang', value: other.documentElement.lang });
    // what a browser without scripts would read is one text in the open page and elements in the other: it is taken from the file as it is
    const plain = [...html.matchAll(/<noscript>([\s\S]*?)<\/noscript>/g)];
    $$('noscript').forEach((n, i) => { if (plain[i]) list.push({ node: n, whole: plain[i][1] }); });
    // words that a script writes: it writes them again at "lang"; they breathe with the others
    const own = $$('[data-own=""]', other).filter((n) => n.textContent.trim())
      .map((n) => $(n.getAttributeNames().filter((k) => /^data-(?!own$)/.test(k)).map((k) => `[${k}]`).join('') || 'x')).filter(Boolean);
    return { list, next, json, own };
  }

  const make = ({ node, name, value, from, whole }) => {
    if (from) node.replaceChildren(...[...from.childNodes].map((c) => document.importNode(c, true)));
    else if (whole != null) node.textContent = whole;
    else if (!name) node.data = value;
    else if (value === null) node.removeAttribute(name);
    else node.setAttribute(name, value);
  };

  // the blocks of text in the window that will read differently, from top to bottom
  function breathing({ list, own }) {
    const all = new Set(own);
    for (const { node, name } of list) if (!name) { const b = (node.nodeType === 3 ? node.parentElement : node)?.closest(BLOCK); if (b) all.add(b); }
    return outermost(all).map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => inWindow(r) && (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true))
      .sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left).map(({ el }) => el);
  }

  // What the reader looks at, at 40 per cent of the window: it keeps its distance to the upper edge.
  function reading() {
    if (scrollY < 2) return null;
    const main = $('main'), y = innerHeight * 0.4;
    let el = [0.5, 0.25, 0.75].map((x) => document.elementFromPoint(innerWidth * x, y)).filter((n) => n && !n.closest('.bar, dialog') && n !== root && n !== document.body)
      .sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height)[0];
    while (el && el !== main && getComputedStyle(el).display.startsWith('inline')) el = el.parentElement;
    for (let p = el; p && p !== main; p = p.parentElement) if (getComputedStyle(p).position === 'sticky') el = p.parentElement;
    return el;
  }

  // ---- the change -------------------------------------------------------------------------------------------------------------------------------
  async function change(lang, html, push) {
    const other = new DOMParser().parseFromString(html, 'text/html');
    await wait(0);                                                       // three tasks: parsing, walking, changing
    let made;
    try { made = plan(html, other, lang); } catch (e) { console.warn(`the words cannot change here (${e.message}): the page is opened instead`); return false; }
    // Text states swap, transitions.dev, without its blur: the words leave upwards and the new ones come from below
    root.classList.add('is-changing');
    const out = ms('--duration-quick'), time = ms('--duration-fast'), glide = ms('--duration-medium'), each = ms('--duration-stagger');
    const move = curve('--ease-in-out'), soft = curve('--ease-smooth-out'), step = (i, share) => Math.min(i, 6) * each * share;      // they leave almost together and come one after the other
    const gone = breathing(made), read = reading();
    const outs = plays(out) ? gone.map((el, i) => el.animate({ opacity: 0, translate: '0 calc(var(--distance-micro) * -1)' }, { duration: out, delay: step(i, 0.25), easing: move, fill: 'forwards' })) : [];
    if (outs.length) await wait(out + step(gone.length - 1, 0.25));

    // one task from here to the end of the exchange: nothing of it is seen before it is complete
    outs.forEach((a) => a.cancel());
    const held = [], focus = document.activeElement;                     // a line that is set anew is gone afterwards: then the block around it counts
    for (let p = read; p && p !== root; p = p.parentElement) held.push([p, p.getBoundingClientRect().top]);
    const place = (el) => { const r = el.getBoundingClientRect(); return { el, x: r.left, y: r.top, w: r.width, seen: inWindow(r) }; };
    const things = outermost(new Set($$(THINGS))).map(place), keys = $$('.wide').map(place).filter((k) => k.seen);
    made.list.forEach(make);
    for (const k of Object.keys(data)) if (!(k in made.next)) delete data[k];
    Object.assign(data, made.next);
    $('#anet-data').textContent = made.json;
    if (push) history.pushState({ lang }, '', link(lang).replace(/[?#].*$/, '') + location.search + location.hash);
    emit('lang', { lang, data });
    const kept = held.find(([el]) => el.isConnected), way = kept ? kept[0].getBoundingClientRect().top - kept[1] : 0;
    if (Math.abs(way) >= 0.1) scrollBy({ top: way, behavior: 'instant' });
    if (!focus?.isConnected) $('[data-lang] summary')?.focus({ preventScroll: true });

    if (plays(time)) {
      // everything is read before anything moves
      const come = breathing(made), ways = things.map(({ el, x, y, seen }) => { const n = place(el); return { el, x: x - n.x, y: y - n.y, seen: seen || n.seen }; });
      const wide = keys.map(({ el, w }) => ({ el, w, to: el.getBoundingClientRect().width }));
      come.forEach((el, i) => el.animate({ opacity: [0, 1], translate: ['0 var(--distance-micro)', '0 0'] }, { duration: time, delay: step(i, 0.5), easing: move, fill: 'backwards' }));
      for (const { el, x, y, seen } of ways) if (seen && Math.abs(x) + Math.abs(y) > 0.5) el.animate({ translate: [`${x}px ${y}px`, '0 0'] }, { duration: glide, easing: soft });
      for (const { el, w, to } of wide) if (Math.abs(w - to) > 1) el.animate({ width: [`${w}px`, `${to}px`], flexGrow: [0, 0] }, { duration: glide, easing: soft });
      wait(time + step(9, 0.5)).then(() => root.classList.remove('is-changing'));
    } else root.classList.remove('is-changing');
    say(data.live.language);
    return true;
  }

  // ---- wishes: the last one counts. It does not wait for the page of the one before, only for words that are on their way -------------------------
  let wish = null, busy = false, next = null;
  async function want(lang, push) {
    wish = { lang, push };
    next?.();
    if (busy) return;
    busy = true;
    while (wish) {
      const w = wish, href = link(w.lang);
      let html = null;
      if (w.lang !== data.lang) {
        const slow = setTimeout(waiting, ms('--wait-shown'), true), coming = page(href);
        html = await Promise.race([coming, wait(LATE), new Promise((ok) => { next = ok; })]).catch(() => null);
        clearTimeout(slow); waiting(false);
        if (wish !== w) continue;
        if (!html) coming.stop();                                        // or the browser would wait for it before it asks again
      }
      wish = null;
      if (w.lang === data.lang) continue;
      if (!html && !navigator.onLine) { stays(); continue; }             // no line at all: the page is worth more than a message of the browser
      const before = data.lang, done = html && await change(w.lang, html, w.push).catch((e) => { console.error(e); return false; });
      if (!done) { if (w.push) location.href = href + section(); else location.reload(); return; }          // the browser takes over
      if (!navigator.connection?.saveData) page(link(before)).catch(() => {});          // for Back: it is in the cache of the browser, and stays at hand without a line
    }
    busy = false;
  }
  return { page: (lang) => { page(link(lang)).catch(() => {}); }, want };
}
