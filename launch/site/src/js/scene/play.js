// Somebody plays (event play { on, id, halted } of the software of the card; id: 'shelf' or a game).
// In a window that is not wide (phones, tablets) the small card is played where it stands, with its own keys, and nothing moves. The key "Play" of the page
// takes it into the hands: it fills the window and lies turned for two thumbs (js/deck, handed in as hands()). In a wide window the card comes nearer until its display is large and looks straight at the reader, and the
// words step back; at the end everything is as before. The rest of this file is about that, and about a small window in which that code did not arrive. The live card does it itself (stage.js, near);
// without one the poster and its display come nearer together (flat.js, near). Here is where the display has to be, and what the pointer, the
// keyboard and the two keys of the page mean meanwhile. No three.js in here: this is part of main.js.
//
//   pointer    On the display, and while somebody plays anywhere in the window, a press belongs to the software (os.glass says how: 'now' at once,
//              'tap' as a short press, '' not at all), unless it is on a key of the live card (touch.js). A mouse also tells where it is.
//   keyboard   the arrows, A, Space and Enter (A), B, P (START), Escape (out). For the whole window, but never while a field has the focus.
//   page       is-playing on the root (play.css); [data-steps-back] cannot be reached; [data-playkeys] holds [data-play-leave] and [data-play-pause]
//              (what stands on the shelf cannot be paused)
import { mm, part, arms, PARTS } from '../deck/layout.js';

const RATIO = 172 / 320, CASE = 0.363;            // the display: its height in its width; its width in the width of the case
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'a', A: 'a', ' ': 'a', Enter: 'a', b: 'b', B: 'b', p: 'start', P: 'start', Backspace: 'select' };
const TAP = [500, 10];                             // a tap: shorter than so many ms, and less than so many px of way
const OWN = 'a, button, input, select, textarea, summary, label, [contenteditable], [data-bar]';           // what the page itself wants to be pressed

// room for the card with all of its keys, when its display is large
export const roomy = (w, h, em = 16) => w >= 64 * em && h > 36 * em;
// where the display has to be: px of the window, the first screen at the top of it. bar: height of the bar; ratio: pixels of the screen for each
export function display(w, h, bar, em = 16, ratio = 1) {
  const free = h - bar, wide = roomy(w, h, em), low = !wide && h <= 36 * em && w > h, most = h > 1340 ? 640 : 560, on = (v) => Math.round(v * ratio) / ratio;
  // A game has 160 x 86 pixels: each gets a whole number of pixels of the screen, where that changes the size by less than 8 %
  const whole = (d, room) => { const u = 160 / ratio, e = Math.round(d / u) * u; return Math.abs(e / d - 1) <= 0.08 && e <= room && (e >= 340 || !wide) ? e : d; };
  let d, x, y;
  if (wide) {
    // the card as a whole, in the middle of what is free. The display is not in the middle of the case, but 5.6 mm to the right of it and a little above
    const room = Math.max(340, CASE * (w - 48));
    d = whole(Math.min(room, most, Math.max(340, free * 0.5)), Math.min(room, most));
    x = w / 2 + 0.0625 * d / CASE - d / 2; y = bar + free / 2 - 0.0125 * d / CASE - d * RATIO / 2;
  } else {
    // A low window (a phone held sideways) has the two keys at the sides of the display, 44 px each and 8 px free; 1.16: the dark rim round it
    const tall = (free - 16) / RATIO, room = low ? (w - 104) / 1.16 : w - 24;
    d = whole(Math.min(room, tall, most), Math.min(low ? room : w - 12, tall, most));
    x = (w - d) / 2; y = Math.max(bar + 8, bar + free * (low ? 0.5 : 0.42) - d * RATIO / 2);
  }
  return { x: on(x), y: on(y), w: d, h: d * RATIO };
}

export function initPlay({ on, os, hero, stage = () => null, flat, areas, hands = async () => null, still = false }) {
  if (!hero) return { on: false };
  const root = document.documentElement, slot = hero.querySelector('[data-stage="hero"]'), card = hero.querySelector('[data-card-focus]') ?? slot;
  const aside = () => hero.querySelectorAll('[data-steps-back]'), bar = document.querySelector('[data-bar]');
  const keys = hero.querySelector('[data-playkeys]'), pause = hero.querySelector('[data-play-pause]');
  const state = { on: false, id: '', halted: false }, held = new Map();                   // key of the keyboard -> key of the card that it has down
  let deck = null;                                                         // js/deck, when it has come
  let coming = false;                                                      // the page is on its way to the first screen
  let grip = null, tap = null, timer = 0, arrow = null;                    // arrow: where the mouse is on the display, null beside it

  const em = () => parseFloat(getComputedStyle(root).fontSize) || 16, wide = () => roomy(root.clientWidth, innerHeight, em());
  const rect = () => display(root.clientWidth, innerHeight, bar?.offsetHeight ?? 0, em(), devicePixelRatio || 1);
  const near = (yes) => { const st = stage(); if (st?.near) { flat.near(slot, null); st.near(yes ? rect : null); } else flat.near(slot, yes ? rect() : null); };
  // the words leave at once and come back when the card is on its way home; what cannot be seen cannot be reached
  const words = (away) => { for (const e of aside()) { if (away && e.contains(document.activeElement)) focus(); e.inert = away; } };
  const focus = () => { if (document.activeElement !== card) { card.focus({ preventScroll: true }); card.dataset.pointer = ''; } };

  function begin(id) {
    state.on = true; state.id = id;
    root.classList.add('is-playing');
    focus(); words(true);
    // from further down the page first goes to the first screen; the card comes nearer when it is there
    coming = scrollY > 1;
    if (coming) scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); else areas.still(() => { if (state.on) near(true); });
  }
  function end() {
    state.on = coming = false; state.id = '';
    for (const k of held.values()) os.press(k, false, 'keyboard');
    held.clear(); drop(); aim(null);
    root.classList.remove('is-playing');
    words(false); near(false);
  }
  // The card into the hands. tap: on the small card, in place of a press on START: whatever it was doing, it is on, awake, and shows what it can do
  // How it comes near is the same as here: near and at are for js/deck
  const place = (where) => { const st = stage(); if (st?.near) { flat.near(slot, null); st.near(where); } else flat.near(slot, where ? where() : null); };
  let wished = -1e9;
  async function take() {
    deck ??= (await hands())?.({ slot, near: place, at, far: () => stage()?.play?.x ?? 0 });
    if (!deck) { if (os.game && !state.on) begin(os.game); return; }
    if (os.game) deck.open();                                              // else gone again in the meantime
  }
  // "Play" of the page. true: a game was on already, on the small card, and START would have halted it
  function wish() {
    if (wide()) return false;
    if (os.game && !os.own) { take(); return true; }
    wished = performance.now(); return false;
  }
  if (keys) keys.hidden = false;                                            // from now on play.css says when they are seen
  on('play', ({ on: yes, id = '', halted = false }) => {
    root.classList.toggle('is-gaming', yes && !wide());
    if (deck?.on) return;
    if (yes && !state.on && !wide()) { if (performance.now() - wished < 5000) { wished = -1e9; take(); } return; }
    if (pause) pause.hidden = id === 'shelf';
    state.halted = halted;
    if (yes && state.on) state.id = id; else if (yes) begin(id); else if (state.on) end();
    aim();
  });
  // The key that was pressed cannot be reached any more when its press ends: the browser gives the focus to the page as a whole
  addEventListener('focusin', (e) => { if (state.on && e.target !== card && e.target.contains?.(card)) focus(); });
  // Who scrolls on has finished playing. In another area the software has left already, and keeps a game that was running (os.leave)
  on('rest', ({ pose, share }) => {
    if (!state.on) return;
    const up = coming; coming = false;
    if (up && scrollY <= 1) near(true);
    else if (up && pose === 'hero') { scrollTo({ top: 0, behavior: 'auto' }); near(true); }          // something held it up on its way
    else if (up || (pose === 'hero' && share < 0.6)) os.escape?.();
  });
  // another window: the live card asks for the place by itself (stage.js, layout)
  addEventListener('resize', () => {
    if (!state.on) return;
    if (!wide()) { const id = state.id; end(); if (id) take(); return; }                   // a tablet has been turned: now the card lies in the hands
    if (stage()) return;
    clearTimeout(timer); timer = setTimeout(() => { if (state.on) near(true); }, 130);
  }, { passive: true });

  // ---- the pointer ------------------------------------------------------------------------------------------------------------
  const at = (x, y) => { const st = stage(); if (st) st.glass ??= () => os.glass?.(false); return (st?.shows?.(slot) ? st.toDisplay(x, y) : null) ?? flat.toDisplay(slot, x, y); };
  const inside = (p) => p && p[0] >= 0 && p[0] <= 320 && p[1] >= 0 && p[1] <= 172;
  const point = (kind, e) => { const p = kind === 'out' ? [0, 0] : at(e.clientX, e.clientY); if (p) os.point?.(kind, p[0], p[1], e?.pointerType === 'touch'); };
  // In a game that puts something of its own where the mouse is, the arrow would cover it: there it is not seen over the display while the game runs (play.css)
  const aim = (p = arrow) => { arrow = p; slot.toggleAttribute('data-aim', !!p && state.on && !state.halted && inside(p) && os.arcade?.G?.meta.pointer === 'move'); };
  const drop = () => { if (!grip) return; const g = grip; grip = null; os.point?.('up', ...(g.at ?? [0, 0]), g.touch); };
  // Before the live card is there, and without WebGL, the keys of its picture answer as well
  const fingers = new Map();
  function picture(e) {
    if (e.button !== 0 || !slot.contains(e.target) || stage()?.shows?.(slot) || state.on) return false;
    const p = at(e.clientX, e.clientY), k = p && !inside(p) ? part(...mm(p), e.pointerType === 'touch') : '', [x, y] = p ? mm(p) : [0, 0], c = PARTS.cross;
    if (!p || Math.abs(x) > 50 || Math.abs(y) > 34) return false;
    if (k === 'power') { os.power(!os.on); return true; }
    const key = k === 'cross' ? arms((x - c.x) / c.r, (c.y - y) / c.r)[0] : k === 'wheel' ? 'roller' : k;
    if (!key || key === 'lit') return false;
    fingers.set(e.pointerId, key); os.press(key, true, 'card'); return true;
  }
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { const k = fingers.get(e.pointerId); if (k) { fingers.delete(e.pointerId); os.press(k, false, 'card'); } }, { capture: true });
  addEventListener('pointerdown', (e) => {
    tap = null;
    if (deck?.on) return;
    if (picture(e)) return;
    if (e.button !== 0 || !e.isPrimary || !os.glass) return;
    if (!state.on && !slot.contains(e.target)) return;
    if (e.target.closest?.(OWN) || !(hero.contains(e.target) || e.target === document.body || e.target === root)) return;
    const touch = e.pointerType === 'touch', way = os.glass(touch), p = at(e.clientX, e.clientY);
    if (!way || !p || (!state.on && !inside(p))) return;
    if (!inside(p) && stage()?.keyAt?.(slot, e.clientX, e.clientY, touch)) return;            // a key of the card is meant
    if (way === 'tap') { tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; return; }
    e.anet = true;                                                     // touch.js leaves it alone
    grip = { id: e.pointerId, touch, at: p };
    try { slot.setPointerCapture(e.pointerId); } catch { /* old browser */ }
    if (!state.on) { slot.focus?.({ preventScroll: true }); slot.dataset.pointer = ''; }
    point('down', e);
  }, { capture: true });
  addEventListener('pointermove', (e) => {
    if (deck?.on) return;
    if (grip ? e.pointerId !== grip.id : !state.on || e.pointerType === 'touch') return;
    const p = at(e.clientX, e.clientY); if (!p) return;
    if (e.pointerType !== 'touch') aim(p);
    if (grip) grip.at = p; else if (!inside(p) && stage()?.keyAt?.(slot, e.clientX, e.clientY, false)) { point('out'); return; }        // the hand is at the keys: nothing follows the arrow
    os.point?.('move', p[0], p[1], e.pointerType === 'touch');
  }, { passive: true });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
    if (grip && e.pointerId === grip.id) { grip = null; point('up', e); return; }
    if (!tap || e.pointerId !== tap.id) return;
    const t = tap; tap = null;
    if (type !== 'pointerup' || e.timeStamp - t.t >= TAP[0] || Math.hypot(e.clientX - t.x, e.clientY - t.y) >= TAP[1]) return;
    point('down', e); point('up', e);
  }, { passive: true });
  root.addEventListener('pointerleave', () => { aim(null); if (state.on && !grip) point('out'); });

  // ---- the keyboard, while somebody plays ---------------------------------------------------------------------------------------
  const typing = () => /^(input|select|textarea)$/i.test(document.activeElement?.localName ?? '') || document.activeElement?.isContentEditable;
  addEventListener('keydown', (e) => {
    if (!state.on || e.ctrlKey || e.metaKey || e.altKey || typing()) return;
    if (e.key === 'Escape') { if (os.escape?.()) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    // a key of the page or the bar that has the focus keeps Enter and Space for itself
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.matches?.(OWN)) return;
    const k = KEYS[e.key];
    if (!k) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat || held.has(e.code)) return;
    held.set(e.code, k); os.press(k, true, 'keyboard');
  }, { capture: true });
  addEventListener('keyup', (e) => { const k = held.get(e.code); if (!k) return; held.delete(e.code); e.stopImmediatePropagation(); os.press(k, false, 'keyboard'); }, { capture: true });
  addEventListener('blur', () => { for (const k of held.values()) os.press(k, false, 'keyboard'); held.clear(); });

  // ---- the two keys of the page -----------------------------------------------------------------------------------------------------
  hero.querySelector('[data-play-leave]')?.addEventListener('click', () => { os.escape?.(); focus(); });
  pause?.addEventListener('click', () => { os.press('start', true, 'bar'); os.press('start', false, 'bar'); });

  return Object.assign(state, { small: () => !wide(), wish, again() { if (deck?.on) deck.again(); else if (state.on) near(true); } });                // the live card has come, or is gone
}
