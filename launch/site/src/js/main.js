// The page, operated like the card. Loaded as a module after the HTML; the page is complete without it, and the form has a script of its own
// that runs first (form.js). This file puts the parts together and holds what belongs to none of them.
//
//   one word rules: rest       areas.js is the only listener of the scroll. While the page moves nothing is measured, drawn, compiled or decoded;
//                              everything begins when it has come to rest
//   the first screen           the software of the card (os/), the page keys that are the twins of its A and START, the slip with the visitor's own
//                              words, the line of help for the microphone
//   the card                   the model says what its display shows in every section and what each key does (scene/display.js), run.js when its scenes
//                              play, flat.js draws the display over the posters, play.js brings it near while somebody plays
//   the live card              started after the first paint when WebGL2 is there. For readers who asked for less motion it does not float and does
//                              not play by itself; its keys answer. Until it runs (and if it never does) the posters stand, with the display over them
//   the rest of the page       bar, languages, sound switch, film, questions (ui/), pictures (loader.js), entrances (enter.js), colours (here)
//
// The parts speak over one bus: emit(type, detail), on(type, f); every event is also sent to the window as anet:<type> (README.md, "Events").
import { createScreen } from './screen.js';
import * as sound from './sound.js';
import { CardOS } from './os/index.js';
import { speak } from './os/strings.js';
import { CardModel } from './scene/display.js';
import { flat } from './scene/flat.js';
import { initScenes } from './scene/run.js';
import { initPlay } from './scene/play.js';
import { initUi } from './ui/index.js';
import { initAreas } from './areas.js';
import { initIdle } from './idle.js';
import { initLoader, near } from './loader.js';
import { initEnter } from './enter.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const data = JSON.parse($('#anet-data').textContent);          // its content changes with the language (event "lang"): nobody keeps a piece of it
const still = window.ANET ? window.ANET.still : matchMedia('(prefers-reduced-motion: reduce)').matches;
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
const bus = new EventTarget();
const on = (type, fn) => { const h = (e) => fn(e.detail || {}); bus.addEventListener(type, h); return () => bus.removeEventListener(type, h); };
const emit = (type, detail = {}) => {
  bus.dispatchEvent(new CustomEvent(type, { detail }));
  window.dispatchEvent(new CustomEvent(`anet:${type}`, { detail }));
};

// ---- the engine, asked for as soon as the first screen is painted; read later, when the page is ready (startScene) ----------------------------
// Engine, case and print come side by side and behind everything else; left to themselves the case would wait until the engine has been read.
// The build names them on the <script> of this file. No test context here: creating and losing a WebGL2 context costs a long task on weak GPUs.
const light = !!navigator.connection?.saveData;
const canWebgl2 = (() => { try { return 'WebGL2RenderingContext' in window && typeof HTMLCanvasElement.prototype.getContext === 'function'; } catch { return false; } })();
const painted = () => new Promise((ok) => { if (performance.getEntriesByType?.('paint').length) ok(); else requestAnimationFrame(() => requestAnimationFrame(ok)); });
function fetchEngine() {
  for (const href of ($('script[data-engine]')?.dataset.engine ?? '').split(' ').filter(Boolean)) {
    const js = href.endsWith('.js'), l = Object.assign(document.createElement('link'), { rel: js ? 'modulepreload' : 'preload', href, crossOrigin: 'anonymous', fetchPriority: 'low' });
    if (!js) l.as = /\.(png|webp|jpg)$/.test(href) ? 'image' : 'fetch';
    l.dataset.own = '';
    document.head.append(l);
  }
}
if (canWebgl2 && !light && !window.ANET?.poster) painted().then(fetchEngine);

// ---- live region for the display ------------------------------------------------------------------------
const liveEl = $('[data-display-live]');
let sayTimer = 0;
function say(msg) {
  if (!liveEl || !msg) return;
  clearTimeout(sayTimer);
  liveEl.textContent = '';
  sayTimer = setTimeout(() => { liveEl.textContent = msg; }, 60);
}

// ---- keys of the page that are twins of keys of the card -----------------------------------------------------------------
const EARLY = 'early';
// A key that can be held: with the pointer, with Space, Enter and its own letter, and by a plain click without a pointer, which is what screen
// readers, voice control and switches send: the first one holds, the next one lets go.
function holdable(el, letter, onDown, onUp) {
  let pid = null, latched = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pid !== null) return;
    pid = e.pointerId;
    try { el.setPointerCapture(pid); } catch { /* old browser */ }
    onDown();
  });
  const end = (e) => { if (pid === null || (pid !== EARLY && e.pointerId !== pid)) return; pid = null; onUp(); };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  const isKey = (e) => e.key === ' ' || e.key === 'Enter' || (e.key.toLowerCase() === letter && !e.ctrlKey && !e.metaKey && !e.altKey);
  el.addEventListener('keydown', (e) => {
    if (!isKey(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) onDown();
  });
  el.addEventListener('keyup', (e) => { if (isKey(e)) { e.preventDefault(); e.stopPropagation(); if (pid === EARLY) pid = null; onUp(); } });
  el.addEventListener('blur', () => { latched = false; onUp(); });
  el.addEventListener('click', (e) => {
    e.preventDefault();
    if (e.detail !== 0 || pid !== null) return;
    latched = !latched;
    if (latched) onDown(true); else onUp();
  });
  // The key is on the page from the first paint, this script a little later on a slow line: a key that is down already counts from now on.
  if (el.matches(':active')) {
    pid = EARLY;
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, end, { once: true });
    setTimeout(() => { if (pid === EARLY) onDown(); });      // when the page is ready, below
  }
}

// ---- ears: the voice function, fetched with the first press on A (os/ calls ears()) -------------------------------------
// Without speech files in the build, or when the code does not arrive, the card gets ears that hear nothing: it writes its examples.
const deaf = (state) => ({ state, progress: 0, open: async () => false, start() {}, level: () => 0, stop: async () => ({ text: '', ms: 0 }), cancel() {}, close() {} });
let earsReady = null;
function ears() {
  return (earsReady ??= (async () => {
    // a model that did not arrive is asked for again with the next press: ears that have failed are not kept
    const onState = (state, progress = 0) => { if (state === 'failed') earsReady = null; emit('ears', { state, progress }); };
    if (!data.speech || !Object.keys(data.speech.assets).length) { onState('unsupported'); return deaf('unsupported'); }
    try {
      const { createEars } = await import('./ears/index.js');
      // the page says how many pieces a file has, and how their names begin (template/page.mjs, packed)
      const assets = Object.fromEntries(Object.entries(data.speech.assets).map(([n, { pieces: [name, many], ...a }]) => [n, { ...a, pieces: many ? Array.from({ length: many }, (_, i) => `${name}.${String(i).padStart(3, '0')}.bin`) : [name] }]));
      return createEars({ lang: data.lang, assets, mirrors: data.speech.mirrors, wholes: data.speech.wholes, late: data.speech.late, base: data.base, onState });
    } catch (e) {
      console.warn('voice did not load', e);
      onState('failed');
      return deaf('failed');
    }
  })());
}
on('lang', () => { const old = earsReady; earsReady = null; old?.then((e) => e.close?.()); });      // the next press fetches the ears of the new language

// The display keeps the 24 hours of the firmware; on paper the English page writes the time as its readers do.
const paperTime = (t) => {
  const m = data.lang === 'en' && /^(\d{1,2}):(\d{2})$/.exec(t);
  return m ? `${m[1] % 12 || 12}:${m[2]} ${m[1] < 12 ? 'AM' : 'PM'}` : t;
};

// ---- the first screen ------------------------------------------------------------------------------------------------
let clicked = false;                    // A is held by a click: the next click lets it go, and the words for the ear say so
const sayOs = (msg) => say(clicked && msg === data.live.listening ? data.live.listeningClick : msg);
const clockText = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function initHero(os) {
  const near = $('[data-near]');
  if (!near) return;
  const talk = $('[data-hold-a]', near), text = $('[data-hold-text]', near), timer = $('[data-hold-timer]', near);
  // A key that is only tapped says for a moment what it wants: to be held (os/ takes less than 0.35 s for a tap).
  let downAt = 0, tapped = 0, since = 0, tick = 0;
  const label = () => { text.textContent = since ? data.hero.held : tapped ? data.hero.tap : data.hero.key; };
  holdable(talk, 'a', (byClick = false) => {
    clearTimeout(tapped); tapped = 0;
    clicked = byClick;
    downAt = performance.now();
    os.press('a', true, 'page');
  }, () => {
    if (!downAt) return;
    const short = performance.now() - downAt < 350;
    downAt = 0;
    os.press('a', false, 'page');
    if (short) { tapped = setTimeout(() => { tapped = 0; label(); }, 2500); label(); say(data.hero.tap); }
  });
  // The other key, the twin of START, opens the shelf. It is pressed, not held: a click without a pointer is one press.
  const start = $('[data-press="start"]', near);
  if (start) {
    let down = false;
    const press = (yes) => { if (yes !== down) { down = yes; os.press('start', yes, 'page'); } };
    start.addEventListener('pointerdown', (e) => { if (e.button === 0) press(true); });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) start.addEventListener(type, () => press(false));
    start.addEventListener('click', (e) => { if (e.detail === 0) { press(true); press(false); } });
  }
  // Both go down with their twins on the card, whoever presses those, but not when the card plays by itself.
  const twins = { a: talk, start };
  on('key', ({ key, down, source }) => { if (source !== 'self') twins[key]?.classList.toggle('is-down', !!down); });
  // While somebody talks, the key says what comes next, the seconds run beside it, and the room is quiet, bar included (is-hushed).
  const talking = (yes) => {
    if (yes === !!since) return;
    since = yes ? performance.now() : 0;
    clearInterval(tick);
    label();
    timer.textContent = yes ? clockText(0) : '';
    if (yes) tick = setInterval(() => { timer.textContent = clockText(performance.now() - since); }, 200);
    root.classList.toggle('is-hushed', yes);
  };
  on('os', ({ page, own }) => talking(page === 'talk' && !own));

  // One line of help for the microphone; when there is nothing to say, the promise stands there again. While the card writes, and when it has
  // understood nothing, the line says that too: the display speaks English, and without WebGL nobody sees it.
  const note = $('[data-ears-note]', near);
  let heard = '', page = '';
  const tell = () => { const t = { writing: data.live.osWriting, nothing: data.live.osNothing }[page] || data.hero.ears[heard] || data.hero.note; if (note.textContent !== t) note.textContent = t; note.classList.toggle('is-news', t !== data.hero.note); };
  on('ears', ({ state }) => { heard = state; tell(); });
  on('os', (o) => { page = o.own ? '' : o.page; tell(); });

  // The slip: the visitor's own words come out from under the card, with their time. Nothing of it is kept: it goes with "Clear" or with the page.
  const slip = $('[data-slip]', near), words = $('[data-slip-text]', slip), play = $('[data-slip-play]', slip);
  let last = null;
  const name = () => { if (last?.own === false) slip.removeAttribute('aria-label'); else slip.setAttribute('aria-label', data.hero.slip); };
  on('entry', (e) => {
    last = e;
    $('[data-slip-time]', slip).textContent = paperTime(e.time);
    words.textContent = e.text;
    name();
    play.hidden = typeof e.play !== 'function';
    slip.hidden = false;
    slip.style.setProperty('--room', `${Math.round(talk.getBoundingClientRect().top - slip.offsetParent.getBoundingClientRect().top - slip.offsetTop - parseFloat(getComputedStyle(slip).getPropertyValue('--tuck')) * 16)}px`);
    slip.classList.remove('is-out');
    void slip.offsetWidth;                  // from the start each time: a new slip for new words
    slip.classList.add('is-out');
    root.classList.add('has-slip');
    // a long take scrolls inside the slip: then it can be reached with the keyboard, and its last line fades while there is more
    words.scrollTop = 0;
    if (more()) words.tabIndex = 0; else words.removeAttribute('tabindex');
  });
  const more = () => words.classList.toggle('has-more', words.scrollHeight - words.clientHeight - words.scrollTop > 4);
  words.addEventListener('scroll', more, { passive: true });
  on('entry-clear', () => { slip.classList.remove('is-out'); slip.hidden = true; root.classList.remove('has-slip'); last = null; });
  play.addEventListener('click', () => last?.play?.());
  $('[data-slip-clear]', slip).addEventListener('click', () => { if (os.forget) os.forget(); else emit('entry-clear'); talk.focus({ preventScroll: true }); });

  // Somebody has joined the list (form.js): the card says THANK YOU. A sign-up that was faster than this script counts too.
  const thanks = () => { bus.dispatchEvent(new CustomEvent('joined', { detail: {} })); os.thanks(); };
  addEventListener('anet:joined', thanks);
  if (window.ANET?.joined) thanks();

  on('lang', () => { label(); tell(); name(); });
}

// The keyboard on the card. Only while the card has the focus (it also gets it with a click), so a one-letter key never acts anywhere else
// (WCAG 2.1.4). Escape leaves the card; Tab goes on as everywhere. While somebody plays, play.js has the keyboard.
const KEYS = {
  hero: { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'a', A: 'a', ' ': 'a', b: 'b', B: 'b', Enter: 'start', Backspace: 'select' },
  asks: { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'a', A: 'a', ' ': 'a', Enter: 'a', b: 'b', B: 'b' },
};
function initKeyboard(card, os) {
  for (const s of $$('[data-card-focus]')) {
    const section = s.closest('[data-section]')?.dataset.section;
    const map = KEYS[section] || KEYS.asks;
    const held = new Set();
    const up = (k) => { if (held.delete(k)) card.press(k, false, 'keyboard'); };
    // a press with the pointer gives the card the keyboard, too, but no ring: that comes with the first key (data-pointer, slot.css)
    s.addEventListener('pointerdown', () => { s.dataset.pointer = ''; if (document.activeElement !== s) s.focus({ preventScroll: true }); });
    s.addEventListener('keydown', (e) => {
      delete s.dataset.pointer;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { s.blur(); return; }
      if (section === 'hero' && /^[+=\-_]$/.test(e.key)) { e.preventDefault(); os.roll(e.key === '+' || e.key === '=' ? 1 : -1, 'keyboard'); return; }
      const k = map[e.key];
      if (!k) return;
      e.preventDefault();
      if (e.repeat || held.has(k)) return;
      held.add(k);
      card.press(k, true, 'keyboard');
    });
    s.addEventListener('keyup', (e) => { const k = map[e.key]; if (k) up(k); });
    s.addEventListener('blur', () => { delete s.dataset.pointer; [...held].forEach(up); });
  }
}

// ---- the gesture: the word of the present step has full ink; a press on a word plays the card from there --------------------
function initWords() {
  const box = $('[data-beats]');
  if (!box) return;
  const words = $$('[data-beat]', box);
  on('step', ({ pose, step, on: runs }) => {
    if (pose !== 'gesture') return;
    if (runs) box.dataset.step = step; else delete box.dataset.step;
    for (const w of words) w.classList.toggle('is-lit', !!runs && w.dataset.beat === step);
  });
  for (const w of words) w.addEventListener('click', () => emit('replay', { pose: 'gesture', from: w.dataset.beat }));
}

// ---- the request: its keys under the card -------------------------------------------------------------------------------
function initAsks(card) {
  const demo = $('[data-asks-demo]');
  if (!demo) return;
  demo.hidden = false;
  // the two arms of the cross key say which answer is chosen (Deny at the start)
  const arms = $$('[data-card-key="left"], [data-card-key="right"]', demo);
  const mark = () => arms.forEach((b, i) => b.setAttribute('aria-pressed', String(card.ask.focus === i)));
  mark();
  card.onAsk = mark;
  for (const b of $$('[data-card-key]', demo)) {
    const k = b.dataset.cardKey;
    b.addEventListener('pointerdown', () => b.classList.add('is-down'));
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('is-down'));
    b.addEventListener('click', () => { card.press(k, true, 'asks'); card.press(k, false, 'asks'); });
  }
}

// ---- the look: one choice for the whole page. The small cards under the film (ui/looks.js), the page "Color" of the card, both forms, the live cards --------
const chosen = () => ($('[data-colour-input]:checked') || {}).value;
const colour = {
  get: () => chosen() || 'cream',
  set(name) {
    const r = $(`[data-colour-input][value="${name}"]`);
    if (!r || r.checked) return;
    r.checked = true;
    root.dataset.colour = name;
    emit('colour', { colour: name });
  },
};
function initColours() {
  for (const r of $$('[data-colour-input]')) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      root.dataset.colour = r.value;
      emit('colour', { colour: r.value });
      say(fill(data.live.colour, { name: data.colours[r.value] }));
    });
  }
  if (chosen()) root.dataset.colour = chosen();       // the browser brings back an earlier choice
}

// ---- the live card ------------------------------------------------------------------------------------------------
// The renderer's own context is the test; when it cannot be made, the scene fails and the posters stay.
const quiet = () => new Promise((ok) => { if ('requestIdleCallback' in window) requestIdleCallback(ok, { timeout: 1500 }); else setTimeout(ok, 200); });
function noWebgl() {
  root.dataset.mode = 'poster';
  root.dataset.why = 'no-webgl';
}

let scene = null;                               // the stage, while the card lives
async function startScene({ card, os, areas, idle, loader, over, play, deck }) {
  if (window.ANET?.poster) return;              // ?poster in the address: the page keeps its pictures
  if (!canWebgl2) { noWebgl(); return; }
  await painted();
  await quiet();
  let mod;
  try { mod = await import('anet:scene'); } catch (e) { console.warn('scene did not load', e); return; }
  if (typeof mod.start !== 'function') return;   // no scene in this build: the posters stay
  let wasLive = false;
  const st = $('#stage'), name = () => { if (st && scene) st.setAttribute('aria-label', data.canvas); };
  on('lang', name);
  const api = {
    base: data.base,
    still,
    areas, idle, loader,
    flat: over,
    slots: () => LIVE,
    display: card.d,
    display2: () => card.d2,
    model: card,
    lights: () => card.lights,
    leds: () => os.leds(),
    floating: () => os.floating,
    state: () => os.state,
    colour: colour.get,
    small: play.small, covered: () => !!deck.now?.on,
    press: (key, down) => card.press(key, down, 'card'),
    roll: (steps) => os.roll(steps),
    power: (v) => os.power(v),
    touched: (x, y) => os.touched(x, y),
    limit: (n) => os.limit(n),
    on,
    live: (stage) => {
      scene = stage;
      wasLive = true;
      root.dataset.scene = 'live';
      if (st) { st.removeAttribute('aria-hidden'); st.setAttribute('role', 'img'); name(); }
      play.again?.();
      setTimeout(loader.ahead, 300);
    },
    // a fatal error or a lost context: the posters come back; the display lies over them all the time
    fail: () => {
      if (root.dataset.scene === 'failed') return;
      root.dataset.scene = 'failed';
      scene = null;
      for (const s of LIVE) delete s.dataset.live;
      if (st) { st.setAttribute('aria-hidden', 'true'); st.removeAttribute('role'); st.removeAttribute('aria-label'); }
      over.back();
      play.again?.();
      if (!wasLive) noWebgl();
    },
    say,
  };
  try { await mod.start(api); } catch (e) { console.warn('scene failed', e); api.fail(); }
}

// ---- start --------------------------------------------------------------------------------------------------------
const LIVE = $$('[data-stage]');
const bar = $('[data-bar]');
const areas = initAreas({ emit, slots: LIVE, bar: () => bar?.offsetHeight ?? 0 });
initUi({ data, still, light, near, on, emit, say, sound });
const idle = initIdle({ areas });
const loader = initLoader({ idle, light });
initEnter({ areas, still });
initColours();
// the display of the Chinese page speaks Chinese; its words are a chunk of their own
if (data.display.lang === 'zh') speak((await import('./os/strings-zh.js')).default);
const screen = await createScreen({ scale: 2 });
const os = new CardOS({ screen, strings: data, emit, sound, ears, say: sayOs, still, colour });
const card = new CardModel(screen, { data, still, emit, say, sound, createScreen, $, os });
on('lang', () => { os.strings = data; areas.check(); });
addEventListener('input', () => os.touched(), { passive: true });      // the card does not begin to play by itself beside somebody who types
initHero(os);
initWords();
initKeyboard(card, os);
initAsks(card);
const over = flat(card, { on, slots: LIVE });
initScenes({ on, areas, os, card, flat: over, still });
// The whole window as the card, for phones and tablets: a chunk of its own, fetched when nobody waits for anything, or with the first wish
const deck = { now: null, coming: null, get: () => (deck.coming ??= typeof HTMLDialogElement === 'undefined' ? Promise.resolve(null) : import('./deck/index.js').then((m) => (deck.now = m.createDeck({ os, screen, on, emit, data, colour, live: liveEl, from: smallCard, still })), (e) => { console.warn('the card for the hands did not load', e); deck.coming = null; return null; })) };
// where the small card stands: its case in the 4:3 frame of its area (hero.css), and its display
function smallCard() {
  const slot = $('.hero [data-stage="hero"]'), r = slot.getBoundingClientRect(), lit = over.where(slot);
  return lit && { card: { x: r.left + r.width * 0.14, y: r.top + r.height * 0.17, w: r.width * 0.72, h: r.height * 0.63 }, lit };
}
const play = initPlay({ on, os, hero: $('.hero'), stage: () => scene, flat: over, areas, hands: deck.get, still }) ?? {};
if (play.small?.() && !light) setTimeout(() => idle(() => { deck.get(); }), 2500);
const parts = { card, os, areas, idle, loader, over, play, deck };
// who saves data gets the live card when he reaches for it
if (light) { const off = on('key', ({ source }) => { if (source !== 'self') { off(); startScene(parts); } }); } else startScene(parts);
// The pictures further down come as soon as the card lives; where it does not, a moment after the page is there. Then the sounds.
const later = () => setTimeout(() => loader.ahead().then(() => idle(() => sound.load?.())), 4000);
if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
