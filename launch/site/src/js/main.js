// The page, operated like the card. Loaded as a module after the HTML; the page is complete without it.
// - the card model: what the display shows for each section and each key (hold A, the request, Kindred)
// - the page keys (A, B, cross key), the sound switch, the colour choice, the bar's ground, the form
// - the live card: started after the first paint when WebGL2 is there and the reader did not ask for less motion.
//   Until it runs (and if it never does) the posters stand, with the display drawn over them where the poster says.
// Interface for the scene (src/js/scene/index.js exports start(api)): see README.md, "Stage areas and the scene".
import { createScreen } from './screen.js';
import * as sound from './sound.js';
import { initForm } from './form.js';
import { CardModel } from './scene/display.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const data = JSON.parse($('#anet-data').textContent);
const still = window.ANET ? window.ANET.still : matchMedia('(prefers-reduced-motion: reduce)').matches;
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
const bus = new EventTarget();
const emit = (type, detail = {}) => {
  bus.dispatchEvent(new CustomEvent(type, { detail }));
  window.dispatchEvent(new CustomEvent(`anet:${type}`, { detail }));
};
const typingTarget = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

// ---- live region for the display ------------------------------------------------------------------------
const liveEl = $('[data-display-live]');
let sayTimer = 0;
function say(msg) {
  if (!liveEl || !msg) return;
  clearTimeout(sayTimer);
  liveEl.textContent = '';
  sayTimer = setTimeout(() => { liveEl.textContent = msg; }, 60);
}

// ---- bar: its ground follows the band under it -------------------------------------------------------------
function initBar() {
  const bar = $('[data-bar]');
  if (!bar) return;
  const bands = $$('main [data-ground], footer[data-ground]');
  let raf = 0;
  const update = () => {
    raf = 0;
    const y = bar.offsetHeight + 1;
    let g = 'paper';
    for (const b of bands) { const r = b.getBoundingClientRect(); if (r.top <= y && r.bottom > y) { g = b.dataset.ground; break; } }
    if (bar.dataset.ground !== g) bar.dataset.ground = g;
    bar.classList.toggle('is-scrolled', window.scrollY > 4);
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  update();
}

// ---- sound switch -----------------------------------------------------------------------------------------
function initSound() {
  const btn = $('[data-sound]');
  if (!btn) return;
  const state = $('[data-sound-state]', btn);
  btn.hidden = false;
  btn.addEventListener('click', () => {
    sound.setOn(!sound.isOn());
    btn.setAttribute('aria-pressed', String(sound.isOn()));
    state.textContent = sound.isOn() ? data.sound.on : data.sound.off;
    if (sound.isOn()) sound.click(true, 'pill');
    say(sound.isOn() ? data.live.soundOn : data.live.soundOff);
    emit('sound', { on: sound.isOn() });
  });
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

// The words of the gesture: the beat that the card shows has full ink, the others are quiet (sections.css).
function markStep({ pose, step }) {
  const sec = pose === 'gesture' && $('[data-section="gesture"]');
  if (!sec || !step) return;
  sec.dataset.step = step;
  const beat = step === 'page' ? 'letgo' : step;      // the last beat stays while the reader is at the page it has written
  for (const el of $$('.beat', sec)) el.classList.toggle('is-active', el.dataset.stageStep === beat);
}

// ---- page controls -------------------------------------------------------------------------------------------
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
  el.addEventListener('blur', () => onUp());
  el.addEventListener('click', (e) => e.preventDefault());
  // The key is on the page from the first paint, this script a little later on a slow line: a key that is down already
  // counts from now on.
  if (el.matches(':active')) {
    pid = EARLY;
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, end, { once: true });
    setTimeout(() => { if (pid === EARLY) onDown(); });      // when the page is ready, below
  }
}

function initHero(card) {
  const wrap = $('[data-try]');
  const btn = $('[data-hold-a]');
  if (!wrap || !btn) return;
  wrap.hidden = false;
  // With scripts, the line appears when A is let go; without, the example stands there. The critical CSS hides the example
  // and shows the key before the first paint (html.js), so the first frame is the final one.
  const list = $('[data-diary]');
  const note = $('[data-diary-note]');
  if (list) { list.hidden = true; list.replaceChildren(); }
  if (note) note.hidden = true;
  holdable(btn, () => card.press('a', true, 'hero'), () => card.press('a', false, 'hero'));
  // While A is held the words step back and the card comes close (the scene frames it in [data-stage-hold]). is-held: from
  // the press until the line is written and the card goes back; is-writing: from the release on; is-written: a line stands
  // on the page, in the place of the lead (sections.css). is-hushed, on the root: the room is quiet as long, bar included.
  const hero = $('#top');
  bus.addEventListener('zoom', (e) => {
    hero.classList.toggle('is-held', e.detail.on);
    root.classList.toggle('is-hushed', e.detail.on);
    if (!e.detail.on) hero.classList.remove('is-writing');
  });
  bus.addEventListener('key', (e) => { if (e.detail.key === 'a' && !e.detail.down && hero.classList.contains('is-held')) hero.classList.add('is-writing'); });
  bus.addEventListener('written', () => hero.classList.add('is-written'));
  // The letter A holds A only while the focus is in the opening section (WCAG 2.1.4: a one-letter shortcut acts only
  // where it is focused), and never while the reader types.
  addEventListener('keydown', (e) => {
    const f = document.activeElement;
    if ((e.key === 'a' || e.key === 'A') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && f && f !== document.body && hero.contains(f) && !typingTarget(f)) {
      card.press('a', true, 'hero');
    }
  });
  addEventListener('keyup', (e) => { if ((e.key === 'a' || e.key === 'A') && card.held) card.press('a', false, 'hero'); });
}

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
  // The card itself takes the arrow keys only while it has focus.
  const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'a', ' ': 'a', a: 'a', A: 'a', b: 'b', B: 'b', Escape: 'b' };
  for (const s of $$('[data-card-focus]')) {
    const section = s.closest('[data-section]')?.dataset.section;
    s.addEventListener('keydown', (e) => {
      const k = map[e.key];
      if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) card.press(k, true, section);
    });
    s.addEventListener('keyup', (e) => { const k = map[e.key]; if (k) card.press(k, false, section); });
  }
}

function initColours(card) {
  for (const r of $$('[data-colour-input]')) {
    r.addEventListener('change', () => {
      if (!r.checked) return;
      root.dataset.colour = r.value;
      emit('colour', { colour: r.value });
      say(fill(data.live.colour, { name: data.colours[r.value] }));
    });
  }
  const c = $('[data-colour-input]:checked');
  if (c) root.dataset.colour = c.value;
}
const colour = () => ($('[data-colour-input]:checked') || {}).value || 'cream';

// ---- the film: a native player under its cover; nothing plays by itself -------------------------------------------
function initFilm() {
  const box = $('[data-film]');
  if (!box) return;
  const video = $('[data-film-video]', box);
  const open = () => box.classList.add('is-playing');
  const start = () => {
    open();
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => {});
    video.focus({ preventScroll: true });
    video.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });   // the control stands under the picture
  };
  $('[data-film-play]', box).addEventListener('click', start);
  $('[data-film-cover]', box).addEventListener('click', start);
  video.addEventListener('focusin', open);      // reached with the keyboard: its own controls must be seen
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
// is the test; when it cannot be made, the scene fails and the posters stay, with the note.
const afterPaint = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
  if ('requestIdleCallback' in window) requestIdleCallback(ok, { timeout: 1500 }); else setTimeout(ok, 200);
})));
function noWebgl() {
  root.dataset.mode = 'poster';
  root.dataset.why = 'no-webgl';
  for (const n of $$('[data-no-webgl]')) n.hidden = false;
}
function canWebgl2() {
  if (!('WebGL2RenderingContext' in window)) return false;
  // a page or a test may take getContext away (no WebGL): ask without creating anything heavy
  try { return typeof HTMLCanvasElement.prototype.getContext === 'function'; } catch { return false; }
}

let removePosterDisplays = () => {};
async function startScene(card) {
  if (still) return;
  if (!canWebgl2()) { noWebgl(); return; }
  await afterPaint();
  let mod;
  try { mod = await import('anet:scene'); } catch (e) { console.warn('scene did not load', e); return; }
  if (typeof mod.start !== 'function') return;   // no scene in this build: the posters stay
  let wasLive = false;
  const api = {
    base: document.querySelector('script[type="module"][src]')?.src.replace(/assets\/[^/]+$/, '') || '/',
    still,
    slots: () => slots,
    stage: () => ({ ...stage }),
    display: card.d,
    display2: () => card.d2,
    model: card,
    lights: () => card.lights,
    colour,
    press: (key, down) => card.press(key, down, 'card'),
    on: (type, fn) => { const h = (e) => fn(e.detail); bus.addEventListener(type, h); return () => bus.removeEventListener(type, h); },
    live: () => {
      wasLive = true;
      root.dataset.scene = 'live';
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

// Clicks for the keys that have no card logic (bar, form): the sound of a rubber key, when sound is on.
function keyClicks() {
  const sel = '.key:not([data-hold-a]):not([data-card-key]), .sound, .film__play';
  addEventListener('pointerdown', (e) => { const k = e.target.closest?.(sel); if (k && !k.matches('.sound')) sound.click(true, k.matches('.film__play') ? 'pill' : 'a'); }, { passive: true });
  addEventListener('pointerup', (e) => { const k = e.target.closest?.(sel); if (k) sound.click(false, k.matches('.sound, .film__play') ? 'pill' : 'a'); }, { passive: true });
}

// ---- start --------------------------------------------------------------------------------------------------------
initBar();
initSound();
keyClicks();
initColours();
initFilm();
initForm(data, { onSent: () => sound.mark() });
const screen = await createScreen({ scale: 2 });
const card = new CardModel(screen, { data, still, emit, say, sound, createScreen, $ });
initHero(card);
initAsks(card);
watchStage((s) => { markStep(s); card.show(s.pose, s.step); });
removePosterDisplays = posterDisplays(card);
startScene(card);
