// The page, operated like the card. Loaded as a module after the HTML; the page is complete without it, and the form has a script of its own
// that runs first (form.js).
// - the first screen: the software of the card (os/), the page key that is the twin of its A, the keyboard on the card, the slip with
//   the visitor's own words, the line of help for the microphone
// - the card model for all other sections: what the display shows there and what each key does (scene/display.js)
// - the bar (its ground, the way to the list, the sound switch), the colour choice, the film
// - the live card: started after the first paint when WebGL2 is there. For readers who asked for less motion it does not float and does not
//   play by itself; its keys answer. Until it runs (and if it never does) the posters stand, with the display drawn over them.
// Interface for the scene (src/js/scene/index.js exports start(api)): see README.md, "Stage areas and the scene".
import { createScreen } from './screen.js';
import * as sound from './sound.js';
import { CardOS } from './os/index.js';
import { CardModel } from './scene/display.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const data = JSON.parse($('#anet-data').textContent);
const still = window.ANET ? window.ANET.still : matchMedia('(prefers-reduced-motion: reduce)').matches;
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
const bus = new EventTarget();
const on = (type, fn) => { const h = (e) => fn(e.detail || {}); bus.addEventListener(type, h); return () => bus.removeEventListener(type, h); };
const emit = (type, detail = {}) => {
  bus.dispatchEvent(new CustomEvent(type, { detail }));
  window.dispatchEvent(new CustomEvent(`anet:${type}`, { detail }));
};

// ---- live region for the display ------------------------------------------------------------------------
const liveEl = $('[data-display-live]');
let sayTimer = 0;
function say(msg) {
  if (!liveEl || !msg) return;
  clearTimeout(sayTimer);
  liveEl.textContent = '';
  sayTimer = setTimeout(() => { liveEl.textContent = msg; }, 60);
}

// ---- bar: its ground follows the band under it; the way to the list comes when no form is in view ------------------
function initBar() {
  const bar = $('[data-bar]');
  if (!bar) return;
  const bands = $$('main [data-ground], footer[data-ground]');
  // the band under the lower edge of the bar gives it its ground: the browser tells when it changes, nothing is asked while the page moves
  let under = null, eye = null;
  const look = () => {
    const y = bar.offsetHeight + 1, on = new Set();
    if (under === y + innerHeight / 1e5) return;                       // the same window as before
    under = y + innerHeight / 1e5; eye?.disconnect();
    eye = new IntersectionObserver((list) => {
      for (const i of list) if (i.isIntersecting) on.add(i.target); else on.delete(i.target);
      const g = bands.find((b) => on.has(b))?.dataset.ground ?? 'paper';
      if (bar.dataset.ground !== g) bar.dataset.ground = g;
    }, { rootMargin: `-${y}px 0px ${y + 1 - innerHeight}px 0px` });
    bands.forEach((b) => eye.observe(b));
  };
  const top = document.createElement('i');                     // the first pixels of the page: out of the window as soon as somebody scrolls
  top.setAttribute('aria-hidden', 'true');
  top.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:5px;pointer-events:none';
  document.body.prepend(top);
  new IntersectionObserver(([i]) => bar.classList.toggle('is-scrolled', !i.isIntersecting)).observe(top);
  addEventListener('resize', look, { passive: true });
  look();
  const join = $('[data-bar-join]', bar);
  const forms = $$('[data-signup]');
  if (!join || !forms.length) return;
  const inView = new Map(forms.map((f, i) => [f, i === 0]));      // the page opens with a form in view
  const io = new IntersectionObserver((list) => {
    for (const i of list) inView.set(i.target, i.isIntersecting);
    join.classList.toggle('is-shown', ![...inView.values()].includes(true));
  }, { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` });
  forms.forEach((f) => io.observe(f));
  // with a mouse the field is ready to type in at once; on a touch screen the keyboard would cover the place the reader has asked for
  $('a', join)?.addEventListener('click', () => {
    if (matchMedia('(hover: hover)').matches) setTimeout(() => $('#list [name="email"]')?.focus({ preventScroll: true }), 0);
  });
}

let barSound = -1e9;      // when the switch in the bar was last used: the roller of the card turns with it, and nobody has touched the card
// ---- sound switch: the roller of the card moves it as well --------------------------------------------------------
function initSound() {
  const btn = $('[data-sound]');
  if (!btn) return;
  btn.hidden = false;
  const show = () => btn.setAttribute('aria-pressed', String(sound.isOn()));
  sound.onChange(() => { show(); emit('sound', { on: sound.isOn() }); });
  btn.addEventListener('click', () => {
    barSound = performance.now();
    sound.setOn(!sound.isOn());
    show();
    if (sound.isOn()) sound.click(true, 'pill');
    say(sound.isOn() ? data.live.soundOn : data.live.soundOff);
  });
  show();
}

// The list of languages closes as softly as it opens: with Escape, with a press beside it, and when the keyboard goes on. The other
// page opens at the section that is read here.
function initLang() {
  const box = $('[data-lang]');
  if (!box) return;
  const key = $('summary', box);
  let going = 0;
  const close = (back = false) => {
    if (!box.open || going) return;
    box.classList.add('is-closing');
    going = setTimeout(() => { going = 0; box.open = false; box.classList.remove('is-closing'); }, still ? 0 : 150);
    if (back) key.focus();
  };
  key.addEventListener('click', (e) => { if (box.open) { e.preventDefault(); close(); } });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(true); return; }
    const links = $$('a', box), i = links.indexOf(document.activeElement);
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : null;
    if (to === null || !box.open) return;
    e.preventDefault(); e.stopPropagation();
    links[(to + links.length) % links.length].focus();
  });
  addEventListener('pointerdown', (e) => { if (box.open && !box.contains(e.target)) close(); }, { passive: true });
  box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) close(); });
  for (const a of $$('a', box)) {
    a.addEventListener('click', (e) => {
      if (a.hasAttribute('aria-current')) { e.preventDefault(); close(true); return; }
      const at = $$('main section[id]').filter((s) => s.getBoundingClientRect().top < innerHeight * 0.4).pop();
      a.hash = at && at.id !== 'top' ? at.id : '';
    });
  }
}

// ---- stage areas: which one is current, and which step inside it --------------------------------------------
const slots = $$('[data-stage]');
const stage = { slot: null, pose: null, step: null };
function currentSlot() {
  const vh = innerHeight;
  let best = null, score = 0;
  for (const s of slots) {
    const r = s.getBoundingClientRect();
    const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    if (vis > score) { score = vis; best = s; }
  }
  return score > 0 ? best : null;
}
function currentStep(slot) {
  const sec = slot && slot.closest('[data-section]');
  if (!sec) return null;
  const steps = $$('[data-stage-step]', sec);
  if (!steps.length) return null;
  const mid = innerHeight * 0.55;
  let best = steps[0], d = Infinity;
  for (const el of steps) { const r = el.getBoundingClientRect(); const dd = Math.abs((r.top + r.bottom) / 2 - mid); if (dd < d) { d = dd; best = el; } }
  return best.dataset.stageStep;
}
function watchStage(onChange) {
  let raf = 0;
  const tick = () => {
    raf = 0;
    const s = currentSlot();
    const pose = s ? s.dataset.stage : null;
    const step = currentStep(s);
    if (pose !== stage.pose || step !== stage.step) {
      Object.assign(stage, { slot: s, pose, step });
      onChange({ ...stage });
      emit('stage', { ...stage });
    }
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  tick();
}

// The words of the gesture: the one that the card shows has full ink, the others are quiet (sections.css).
function markStep({ pose, step }) {
  const sec = pose === 'gesture' && $('[data-section="gesture"]');
  if (!sec || !step) return;
  sec.dataset.step = step;
  const beat = step === 'page' ? 'letgo' : step;      // the last word stays while the reader is at the page it has written
  for (const el of $$('[data-beat]', sec)) el.classList.toggle('is-active', el.dataset.beat === beat);
}

// ---- a key of the page that can be held ------------------------------------------------------------------------------
const EARLY = 'early';
function holdable(el, onDown, onUp) {
  let pid = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pid !== null) return;
    pid = e.pointerId;
    try { el.setPointerCapture(pid); } catch { /* old browser */ }
    onDown();
  });
  const end = (e) => { if (pid === null || (pid !== EARLY && e.pointerId !== pid)) return; pid = null; onUp(); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // Space, Enter and the letter of the key itself hold it while the key has focus
  const isKey = (e) => e.key === ' ' || e.key === 'Enter' || ((e.key === 'a' || e.key === 'A') && !e.ctrlKey && !e.metaKey && !e.altKey);
  el.addEventListener('keydown', (e) => {
    if (!isKey(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) onDown();
  });
  el.addEventListener('keyup', (e) => { if (isKey(e)) { e.preventDefault(); e.stopPropagation(); if (pid === EARLY) pid = null; onUp(); } });
  // A plain click without a pointer, which is what screen readers, voice control and switches send: the first one holds, the next one lets go.
  let latched = false;
  el.addEventListener('blur', () => { latched = false; onUp(); });
  el.addEventListener('click', (e) => {
    e.preventDefault();
    if (e.detail !== 0 || pid !== null) return;
    latched = !latched;
    if (latched) onDown(true); else onUp();
  });
  // The key is on the page from the first paint, this script a little later on a slow line: a key that is down already
  // counts from now on.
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
      return createEars({ lang: data.lang, assets: data.speech.assets, mirrors: data.speech.mirrors, wholes: data.speech.wholes, late: data.speech.late, base: data.base, onState });
    } catch (e) {
      console.warn('voice did not load', e);
      onState('failed');
      return deaf('failed');
    }
  })());
}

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
  const btn = $('[data-hold-a]', near), text = $('[data-hold-text]', near), timer = $('[data-hold-timer]', near);
  // A key that is only tapped says for a moment what it wants: to be held (os/ takes less than 0.35 s for a tap).
  let downAt = 0, tapped = 0;
  const label = () => { text.textContent = since ? data.hero.held : tapped ? data.hero.tap : data.hero.key; };
  holdable(btn, (byClick = false) => {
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
  // The page key is the twin of A: it goes down with the A of the card, whoever presses it, but not when the card plays by itself.
  on('key', ({ key, down, source }) => { if (key === 'a' && source !== 'self') btn.classList.toggle('is-down', !!down); });
  // While somebody talks, the key says what comes next, the seconds run beside it, and the room is quiet, bar included (is-hushed).
  let since = 0, tick = 0;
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

  // The hint goes with the first thing that a person does to the card.
  const hint = $('[data-hint]', near);
  const offs = [on('key', ({ source }) => { if (source !== 'self') tried(); }), on('roller', () => { if (performance.now() - barSound > 300) tried(); }), on('switch', () => tried())];
  const tried = () => { hint?.classList.add('is-gone'); offs.forEach((f) => f()); };

  // One line of help for the microphone; when there is nothing to say, the promise stands there again. While the card writes, and when it has
  // understood nothing, the line says that too: the display speaks English, and without WebGL nobody sees it.
  const note = $('[data-ears-note]', near);
  let help = data.hero.note, page = '';
  const tell = () => { const t = { writing: data.live.osWriting, nothing: data.live.osNothing }[page] || help; if (note.textContent !== t) note.textContent = t; };
  on('ears', ({ state }) => { help = data.hero.ears[state] || data.hero.note; tell(); });
  on('os', (o) => { page = o.own ? '' : o.page; tell(); });

  // The slip: the visitor's own words come out from under the card, with their time. Nothing of it is kept: it goes with "Clear" or with the page.
  const slip = $('[data-slip]', near), words = $('[data-slip-text]', slip), play = $('[data-slip-play]', slip);
  const slipName = slip.getAttribute('aria-label');
  let last = null;
  on('entry', (e) => {
    last = e;
    $('[data-slip-time]', slip).textContent = paperTime(e.time);
    words.textContent = e.text;
    if (e.own === false) slip.removeAttribute('aria-label'); else slip.setAttribute('aria-label', slipName);
    play.hidden = typeof e.play !== 'function';
    slip.hidden = false;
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
  $('[data-slip-clear]', slip).addEventListener('click', () => { if (os.forget) os.forget(); else emit('entry-clear'); btn.focus({ preventScroll: true }); });

  // Somebody has joined the list (form.js): the card says THANK YOU. A sign-up that was faster than this script counts too.
  const thanks = () => { bus.dispatchEvent(new CustomEvent('joined', { detail: {} })); os.thanks(); };
  addEventListener('anet:joined', thanks);
  if (window.ANET?.joined) thanks();
}

// The keyboard on the card. Only while the card has the focus (it also gets it with a click), so a one-letter key never acts anywhere else
// (WCAG 2.1.4). Escape leaves the card; Tab goes on as everywhere.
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
    // a press with the pointer gives the card the keyboard, too, but no ring: that comes with the first key (data-pointer, layout.css)
    s.addEventListener('pointerdown', () => { s.dataset.pointer = ''; if (document.activeElement !== s) s.focus({ preventScroll: true }); });
    s.addEventListener('keydown', (e) => {
      delete s.dataset.pointer;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { s.blur(); return; }
      if (section === 'hero' && /^[+=\-_]$/.test(e.key)) { e.preventDefault(); os.roll(e.key === '+' || e.key === '=' ? 1 : -1); return; }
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

// ---- colours: one choice for the whole page. The panels, the page "Color" of the card, both forms -----------------------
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

// ---- the film: a native player under its cover; nothing plays by itself -------------------------------------------
function initFilm() {
  const box = $('[data-film]');
  if (!box) return;
  const video = $('[data-film-video]', box);
  video.inert = true;                           // until it is opened, or Tab would stop at a player that nobody sees
  const open = () => {
    if (box.classList.contains('is-playing')) return;
    const cover = $$('[data-film-cover] img', box).find((i) => i.offsetWidth && i.currentSrc);
    if (cover) video.poster = cover.currentSrc;       // loaded already: the cover stays until the film has a picture of its own
    box.classList.add('is-playing');
    video.inert = false;
  };
  const start = () => {
    open();
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => {});
    video.focus({ preventScroll: true });
    video.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });   // the control stands under the picture
  };
  $('[data-film-play]', box).addEventListener('click', start);
  $('[data-film-cover]', box).addEventListener('click', start);
  video.addEventListener('play', open);
}

// ---- the display over a poster (no live card) --------------------------------------------------------------------
// A poster may say where its display is: data-display="u1 v1 u2 v2 u3 v3 u4 v4" (corners in the picture, 0..1,
// clockwise from top left; a second quad after ";" for the second card). The display canvas is mapped onto it.
function homography(w, h, q) {
  // maps (0,0) (w,0) (w,h) (0,h) to the four points q, as a CSS matrix3d
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, hh = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${c},${f},0,1)`;
}
// The poster's sidecar may also give the window of the cover glass in the display picture (data-window="x0 y0 x1 y1 r c",
// 0..1 of the display canvas, r the corner radius and c the cut of the upper left corner, both in shares of the height):
// the display is drawn only inside it, with soft edges and a transparent margin, so its border is filtered, not stepped.
function windowPath(g, w, h, win) {
  const [x0, y0, x1, y1, r = 0, c = 0] = win;
  const X0 = x0 * w, Y0 = y0 * h, X1 = x1 * w, Y1 = y1 * h, R = r * h, Cc = c * h;
  g.beginPath();
  g.moveTo(X0 + Cc, Y0);
  g.lineTo(X1 - R, Y0); g.arcTo(X1, Y0, X1, Y0 + R, R);
  g.lineTo(X1, Y1 - R); g.arcTo(X1, Y1, X1 - R, Y1, R);
  g.lineTo(X0 + R, Y1); g.arcTo(X0, Y1, X0, Y1 - R, R);
  g.lineTo(X0, Y0 + Cc);
  g.closePath();
}
function posterDisplays(card) {
  const overlays = [];
  const drawn = new Set();        // the posters that can be painted: loaded and decoded
  let gone = false;
  const place = () => {
    for (const o of overlays) {
      const pic = o.pic, img = pic.querySelector('img');
      const frame = pic.parentElement;
      const fw = frame.clientWidth, fh = frame.clientHeight;
      if (!fw || !drawn.has(pic)) continue;            // hidden until its picture is there: a display never hangs in the air
      // the proportions as the build wrote them: naturalWidth is rounded, and after a resize still that of the size loaded before
      const iw = +img.getAttribute('width'), ih = +img.getAttribute('height');
      // the 4:3 frame of the pose fills the area (contain); a poster may show more room around it (data-frame)
      const [x0, y0, x1, y1] = pic.dataset.frame ? pic.dataset.frame.split(' ').map(Number) : [0, 0, 1, 1];
      const bw = iw * (x1 - x0), bh = ih * (y1 - y0);
      const k = Math.min(fw / bw, fh / bh), ox = (fw - bw * k) / 2 - x0 * iw * k, oy = (fh - bh * k) / 2 - y0 * ih * k;
      const q = o.quad.map((v, i) => (i % 2 ? oy + v * ih * k : ox + v * iw * k));
      o.el.style.transform = homography(o.el.width, o.el.height, q);
      o.el.style.visibility = '';
    }
  };
  const make = (pic, quad, screen, win) => {
    const el = document.createElement('canvas');
    el.className = 'slot__display';
    el.width = screen.canvas.width; el.height = screen.canvas.height;
    el.setAttribute('aria-hidden', 'true');
    el.style.visibility = 'hidden';
    pic.parentElement.appendChild(el);
    const ctx = el.getContext('2d');
    const copy = () => {
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.save();
      if (win) { windowPath(ctx, el.width, el.height, win); ctx.clip(); }
      ctx.drawImage(screen.canvas, 0, 0);
      ctx.restore();
    };
    const un = screen.on(copy); copy();
    overlays.push({ el, pic, quad, un });
  };
  const waiting = [];
  for (const pic of $$('.slot__poster[data-display]')) {
    const quads = pic.dataset.display.split(';').map((s) => s.trim().split(/\s+/).map(Number));
    const wins = (pic.dataset.window || '').split(';').map((s) => s.trim() ? s.trim().split(/\s+/).map(Number) : null);
    if (quads[0].length === 8) make(pic, quads[0], card.d, wins[0]);
    if (quads[1] && quads[1].length === 8) {
      // the second display exists once the reader reaches Kindred; the live card may have taken over by then
      const later = () => { if (gone || !card.d2) return; make(pic, quads[1], card.d2, wins[1] || wins[0]); place(); };
      if (card.d2) later(); else { bus.addEventListener('display', later, { once: true }); waiting.push(later); }
    }
  }
  addEventListener('resize', place, { passive: true });
  for (const pic of $$('.slot__poster[data-display]')) {
    const img = pic.querySelector('img');
    const ready = () => img.decode().catch(() => {}).then(() => { drawn.add(pic); place(); });
    if (img.complete && img.naturalWidth) ready(); else img.addEventListener('load', ready, { once: true });
  }
  return () => {
    gone = true;
    waiting.forEach((f) => bus.removeEventListener('display', f));
    overlays.forEach((o) => { o.un?.(); o.el.remove(); });
    overlays.length = 0;
    removeEventListener('resize', place);
  };
}

// ---- the live card ------------------------------------------------------------------------------------------------
// No test context here: creating and losing a WebGL2 context costs a long task on weak GPUs. The renderer's own context
// is the test; when it cannot be made, the scene fails and the posters stay.
const afterPaint = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
  if ('requestIdleCallback' in window) requestIdleCallback(ok, { timeout: 1500 }); else setTimeout(ok, 200);
})));
function noWebgl() {
  root.dataset.mode = 'poster';
  root.dataset.why = 'no-webgl';
}
function canWebgl2() {
  if (!('WebGL2RenderingContext' in window)) return false;
  // a page or a test may take getContext away (no WebGL): ask without creating anything heavy
  try { return typeof HTMLCanvasElement.prototype.getContext === 'function'; } catch { return false; }
}

let removePosterDisplays = () => {};
async function startScene(card, os) {
  if (window.ANET?.poster) return;              // ?poster in the address: the page keeps its pictures
  if (!canWebgl2()) { noWebgl(); return; }
  await afterPaint();
  let mod;
  try { mod = await import('anet:scene'); } catch (e) { console.warn('scene did not load', e); return; }
  if (typeof mod.start !== 'function') return;   // no scene in this build: the posters stay
  let wasLive = false;
  const api = {
    base: data.base,
    still,
    slots: () => slots,
    stage: () => ({ ...stage }),
    display: card.d,
    display2: () => card.d2,
    model: card,
    lights: () => card.lights,
    leds: () => os.leds(),
    floating: () => os.floating,
    state: () => os.state,
    colour: colour.get,
    press: (key, down) => card.press(key, down, 'card'),
    roll: (steps) => os.roll(steps),
    power: (v) => os.power(v),
    touched: (x, y) => os.touched(x, y),
    limit: (n) => os.limit(n),
    on,
    live: () => {
      wasLive = true;
      root.dataset.scene = 'live';
      setTimeout(() => ahead(), 300);
      removePosterDisplays();
      removePosterDisplays = () => {};
      const st = $('#stage');
      if (st) { st.removeAttribute('aria-hidden'); st.setAttribute('role', 'img'); st.setAttribute('aria-label', data.canvas); }
    },
    // a fatal error or a lost context: the posters come back, with the display drawn over them again
    fail: () => {
      if (root.dataset.scene === 'failed') return;
      root.dataset.scene = 'failed';
      for (const s of slots) delete s.dataset.live;
      const st = $('#stage');
      if (st) { st.setAttribute('aria-hidden', 'true'); st.removeAttribute('role'); st.removeAttribute('aria-label'); }
      removePosterDisplays();
      removePosterDisplays = posterDisplays(card);
      card.kin.driven = false;
      card.show(stage.pose, stage.step);
      if (!wasLive) noWebgl();
    },
    say,
  };
  try { await mod.start(api); } catch (e) { console.warn('scene failed', e); api.fail(); }
}

// The pictures further down come in the order of reading, one after the other, as soon as the first screen has what it needs: on a slow
// line they are there before the reader is. Who scrolls on at once gets the nearest ones first, as the browser asks for them.
let ahead = () => {
  ahead = () => {};
  if (navigator.connection?.saveData) return;
  const row = $$('main img[loading="lazy"]');
  (async () => {
    for (const i of row) {
      if (i.complete && i.naturalWidth) continue;
      i.fetchPriority = 'low'; i.loading = 'eager';
      await i.decode().catch(() => {});
    }
  })();
};

// Clicks for the keys that have no card logic (bar, form, film): the sound of a rubber key, when sound is on.
function keyClicks() {
  const sel = '.key:not([data-hold-a]):not([data-card-key]), .wide, .sound, .film__play';
  const pill = '.wide, .sound, .film__play';
  addEventListener('pointerdown', (e) => { const k = e.target.closest?.(sel); if (k && !k.matches('.sound')) sound.click(true, k.matches(pill) ? 'pill' : 'a'); }, { passive: true });
  addEventListener('pointerup', (e) => { const k = e.target.closest?.(sel); if (k) sound.click(false, k.matches(pill) ? 'pill' : 'a'); }, { passive: true });
}

// ---- start --------------------------------------------------------------------------------------------------------
initBar();
initLang();
initSound();
keyClicks();
initColours();
initFilm();
const screen = await createScreen({ scale: 2 });
const os = new CardOS({ screen, strings: data, emit, sound, ears, say: sayOs, still, colour });
const card = new CardModel(screen, { data, still, emit, say, sound, createScreen, $, os });
initHero(os);
initKeyboard(card, os);
initAsks(card);
watchStage((s) => { markStep(s); card.show(s.pose, s.step); });
removePosterDisplays = posterDisplays(card);
startScene(card, os).then(() => setTimeout(() => ahead(), 3000));
