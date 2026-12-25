// The live card in the hands: on phones and tablets the card of the first screen comes up, turns, and fills the window in its own proportions, seen
// straight from the front, and it is used like the thing itself: two thumbs on its keys, its switch, its wheel, its motor. No other keys are drawn: what
// is seen is the live card (scene/stage.js, near) or, before it has come and without WebGL, its picture (scene/flat.js, near).
//
//   const deck = createDeck({ os, on, emit, data, slot, near, at, still });   near(where): the card comes near, null: it goes back (play.js);
//                                                                            at(x, y): a place in the window in px of the display, or null
//                                                                            far(): how near it is, 0 at home .. 1
//   deck.open(); deck.close(); deck.on; deck.again()                         again: the live card has come, or is gone
//
// The window. A phone may give the whole screen, and turn it (Android): then the card lies level in it. Where it does not (an iPhone), the card itself is turned
// by a quarter in an upright window (layout.js), and lies level as soon as the window is wide.
// Hands. Every pointer is a hand of its own. Nobody looks at the keys while playing, so every place near a key means that key; a thumb rolls over the
// cross and between A and B. Places are reckoned on the card (mm), so all is the same however it lies.
import css from './deck.css?text';
import { layout, mm, part, arms, PARTS } from './layout.js';
import { createFeel } from './feel.js';
import { SIGNS } from '../ui/signs-data.js';

const TAP = [500, 1.8], NOTCH = 2.2;        // a tap: ms, mm of way; the wheel clicks every so many mm
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'a', A: 'a', ' ': 'a', Enter: 'a', b: 'b', B: 'b', p: 'start', P: 'start', Backspace: 'select' };
// An entry in the history, so that the way back of the phone puts the card down. Not in WeChat on an iPhone, which would show a bar with arrows for it
const APART = /MicroMessenger/.test(navigator.userAgent) && /iP(hone|ad|od)/.test(navigator.userAgent);

export function createDeck({ os, on, emit, data, slot, near, at, far = () => 0, still = false }) {
  const root = document.documentElement, hero = slot.closest('.hero'), state = { on: false, open, close, again }, held = new Map(), grips = new Map(), typed = new Map(), feel = createFeel(emit);
  const others = () => document.querySelectorAll('[data-bar], .foot, main > *:not(.hero), .hero [data-steps-back]'), strip = document.querySelector('meta[name="theme-color"]'), paper = strip?.content;
  let leave = null, L = null, back = null, whole = false, off = null, timer = 0;

  function build() {
    const sheet = document.createElement('style'), ground = document.createElement('div');
    sheet.textContent = css; document.head.append(sheet);
    ground.className = 'deck'; ground.setAttribute('data-own', '');
    leave = document.createElement('button'); leave.type = 'button'; leave.className = 'deck__leave'; leave.setAttribute('data-own', '');
    leave.innerHTML = `<svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNS.x}"/></svg>`;
    leave.addEventListener('click', close);
    hero.append(ground, leave);
    void ground.offsetWidth;                                                        // the first time it comes softly, too
    hands();
    on('feel', ({ what }) => { if (state.on) feel.motor(what); });
    on('os', ({ page }) => { if (state.on && (page === 'talk' || page === 'entry')) feel.motor(page === 'talk' ? 'talk' : 'written'); });
    on('switch', () => { if (state.on) feel.motor('switch'); });
  }

  // ---- the window -------------------------------------------------------------------------------------------------------------------------------
  const size = () => [root.clientWidth, innerHeight];
  const where = () => { const [w, h] = size(); L = layout(w, h); leave.style.left = `${L.leave.x}px`; leave.style.top = `${L.leave.y}px`; return L.display; };
  // the whole screen, and level: only asked for where both can be had, and nobody waits long for it
  async function level() {
    const o = screen.orientation;
    if (!root.requestFullscreen || !document.fullscreenEnabled || !o?.lock || !matchMedia('(pointer: coarse)').matches) return;
    const ask = (async () => { try { await root.requestFullscreen({ navigationUI: 'hide' }); whole = true; if (!state.on) { document.exitFullscreen?.().catch(() => {}); return; } await o.lock('landscape'); } catch { /* it stays as it is */ } })();
    await Promise.race([ask, new Promise((ok) => setTimeout(ok, 900))]);
    if (whole) await new Promise((ok) => setTimeout(ok, 160));                      // the window has its new size
  }

  // ---- it is taken, and put down ------------------------------------------------------------------------------------------------------------------
  async function open() {
    if (state.on) return;
    if (!leave) build(); else if (timer) cleared();
    state.on = true; whole = false; back = document.activeElement;
    if (scrollY > 0) scrollTo({ top: 0, behavior: 'instant' });
    emit('deck', { on: true }); emit('cinema', { open: true });
    os.hand(true);
    leave.setAttribute('aria-label', data.putDown);
    root.classList.add('is-held');
    slot.focus?.({ preventScroll: true }); slot.dataset.pointer = '';
    off = [...others()].filter((e) => !e.inert); for (const e of off) e.inert = true;
    if (strip) strip.content = '#DEDAD6';
    try { if (!APART && !history.state?.deck) history.pushState({ ...history.state, deck: true }, ''); } catch { /* an embedded page */ }
    await level();
    if (state.on) near(where);
  }
  function close() {
    if (!state.on) return;
    state.on = false; drop(); for (const k of typed.values()) up(k); typed.clear();
    os.escape(); os.hand(false);
    near(null);
    // the card goes first; the page comes back when it is nearly home
    root.classList.add('is-put');
    const t0 = performance.now(), look = () => { const t = performance.now() - t0; if (still || (t > 420 && far() < 0.14) || t > 4000) cleared(); else timer = setTimeout(look, 40); };
    timer = setTimeout(look, 0);
    emit('deck', { on: false }); emit('cinema', { open: false });
    if (whole && document.fullscreenElement) { try { screen.orientation.unlock?.(); } catch { /* not locked */ } document.exitFullscreen?.().catch(() => {}); }
    whole = false;
    if (history.state?.deck) history.back();
  }
  function cleared() {
    clearTimeout(timer); timer = 0;
    if (!state.on) root.classList.remove('is-held'); root.classList.remove('is-put');
    for (const e of off ?? []) e.inert = false; off = null;
    if (strip) strip.content = paper;
    // what comes back softly takes the focus a moment later (play.css)
    const to = back?.isConnected && back !== document.body ? back : slot, focus = () => { if (!state.on && (document.activeElement === slot || document.activeElement === document.body)) to.focus?.({ preventScroll: true }); };
    focus(); setTimeout(focus, 450);
  }
  function again() { if (state.on) near(where); }

  // ---- hands ----------------------------------------------------------------------------------------------------------------------------------------
  const down = (k) => { const c = held.get(k) ?? 0; held.set(k, c + 1); if (!c) os.press(k, true, 'card'); };
  const up = (k) => { const c = held.get(k) ?? 0; if (c > 1) held.set(k, c - 1); else if (c) { held.delete(k); os.press(k, false, 'card'); } };
  const drop = () => { for (const g of grips.values()) end(g, null); grips.clear(); };
  // the keys that a hand has down: what is new goes down, what has been left comes up
  function hold(g, keys) {
    const was = g.keys;
    if (was.join() === keys.join()) return;
    g.keys = keys;
    for (const k of was) if (!keys.includes(k)) up(k);
    const more = keys.filter((k) => !was.includes(k));
    more.forEach(down);
    if (g.touch && more.length) feel.key(true);
  }
  const thumb = ([x, y], was) => { const c = PARTS.cross; return arms((x - c.x) / c.r, (c.y - y) / c.r, was, os.page === 'play' && os.arcade?.G?.meta.pointer === 'move'); };
  function side([x, y], was) {
    const far = (k) => Math.hypot(x - PARTS[k].x, y - PARTS[k].y) / PARTS[k].r - (was === k ? 0.3 : 0), a = far('a'), b = far('b');
    return Math.min(a, b) > 4 ? [] : [a < b ? 'a' : 'b'];
  }
  function begin(e, p) {
    const touch = e.pointerType === 'touch', q = mm(p), kind = part(...q, touch), g = { kind, q, t: e.timeStamp, keys: [], moved: false, touch };
    if (!kind) return;
    try { slot.setPointerCapture(e.pointerId); } catch { /* old browser */ }
    grips.set(e.pointerId, g);
    if (kind === 'cross') hold(g, thumb(q, [])); else if (kind === 'a' || kind === 'b') { g.kind = 'ab'; hold(g, [kind]); } else if (kind === 'select' || kind === 'start') hold(g, [kind]);
    else if (kind === 'lit') { g.now = os.glass(touch) === 'now'; if (g.now) os.point('down', ...p, touch); } else if (kind === 'power') g.from = os.on; else g.steps = 0;
  }
  function move(e, p) {
    const g = grips.get(e.pointerId), touch = e.pointerType === 'touch';
    if (!g) { if (!touch) os.point('move', ...p, false); return; }
    const q = mm(p), dy = q[1] - g.q[1];
    if (Math.hypot(q[0] - g.q[0], dy) > (g.kind === 'wheel' ? 1 : TAP[1])) g.moved = true;
    if (g.kind === 'cross') hold(g, thumb(q, g.keys)); else if (g.kind === 'ab') hold(g, side(q, g.keys[0]));
    else if (g.kind === 'lit') { if (g.now) os.point('move', ...p, touch); }
    // the switch goes with the thumb: down is on, as on the card
    else if (g.kind === 'power') { if (Math.abs(dy) > 1.6 && (dy < 0) !== os.on) { os.power(dy < 0); g.q = q; } }
    else if (g.kind === 'wheel' && g.moved) { const n = Math.trunc(dy / NOTCH); if (n !== g.steps) { os.roll(n - g.steps); g.steps = n; if (touch) feel.key(true); } }
  }
  function end(g, e, p) {
    const had = g.keys.length; hold(g, []); if (had && g.touch && e) feel.key(false);
    const lost = !e || e.type !== 'pointerup', tap = !lost && !g.moved && e.timeStamp - g.t < TAP[0];
    if (g.kind === 'lit') { if (g.now) os.point('up', ...(p ?? [0, 0]), g.touch); else if (tap && p) { os.point('down', ...p, g.touch); os.point('up', ...p, g.touch); } }
    else if (g.kind === 'power') { if (tap && os.on === g.from) os.power(!os.on); }
    else if (g.kind === 'wheel' && !g.moved && !lost) { if (g.touch) feel.key(true); os.press('roller', true, 'card'); os.press('roller', false, 'card'); }
  }
  function hands() {
    const mine = (e) => (state.on || timer) && !leave.contains(e.target), take = (type, f, o = {}) => addEventListener(type, (e) => { if (mine(e)) f(e); }, { capture: true, ...o });
    const stop = (e) => { e.stopPropagation(); if (e.pointerType !== 'touch' && e.cancelable) e.preventDefault(); };
    take('pointerdown', (e) => { stop(e); if (e.button !== 0 || !state.on) return; const p = at(e.clientX, e.clientY); if (p) begin(e, p); });
    take('pointermove', (e) => { e.stopPropagation(); const p = at(e.clientX, e.clientY); if (p) move(e, p); });
    for (const type of ['pointerup', 'pointercancel']) take(type, (e) => { const g = grips.get(e.pointerId); if (g) { e.stopPropagation(); grips.delete(e.pointerId); end(g, e, at(e.clientX, e.clientY)); } });
    // no scrolling, no zoom, no way back from the edge of the screen, no magnifying glass: the thumbs belong to the card
    for (const type of ['touchstart', 'touchmove']) take(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    for (const type of ['contextmenu', 'gesturestart', 'dragstart', 'selectstart']) take(type, (e) => e.preventDefault());
    let rolled = 0; take('wheel', (e) => { rolled += e.deltaY; const n = Math.trunc(rolled / 60); if (n) { rolled -= n * 60; os.roll(-n); } }, { passive: true });
    addEventListener('keydown', (e) => {
      if (!state.on || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
      if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === leave) return;
      if (/^[+=\-_]$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); os.roll(/^[+=]$/.test(e.key) ? 1 : -1); return; }
      const k = KEYS[e.key]; if (!k) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat || typed.has(e.code)) return;
      typed.set(e.code, k); down(k);
    }, { capture: true });
    addEventListener('keyup', (e) => { const k = typed.get(e.code); if (k) { typed.delete(e.code); e.stopImmediatePropagation(); up(k); } }, { capture: true });
    addEventListener('blur', () => { if (!state.on) return; for (const k of typed.values()) up(k); typed.clear(); drop(); });
    addEventListener('popstate', () => { if (state.on && !history.state?.deck) close(); });
    document.addEventListener('fullscreenchange', () => { if (state.on && whole && !document.fullscreenElement) close(); });     // the way back of an Android phone
    // the phone is turned, its bars come and go
    new ResizeObserver(() => { if (!state.on) return; const [w, h] = size(); if (L && (L.w !== w || L.h !== h)) { drop(); near(where); } }).observe(root.querySelector('.deck'));
    addEventListener('resize', () => { if (!state.on) return; const [w, h] = size(); if (L && (L.w !== w || L.h !== h)) { drop(); near(where); } }, { passive: true });
  }
  return state;
}
