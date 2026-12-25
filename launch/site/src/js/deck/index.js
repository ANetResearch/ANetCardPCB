// The whole window is the card: its display as large as the window allows, and under the thumbs every part of the card, the cross key, A and B, SELECT and
// START, the switch, the wheel. For windows in which a live card that has come near would lose its keys over the edge (phones and tablets; the others:
// scene/play.js). Everything the card can do can be done here, not only the games; the way out is the corner that the case leaves free.
//
//   const deck = createDeck({ os, screen, on, emit, data, colour, live, from, still })
//     live      the live region of the page: it moves in here, since a page behind a dialog is silent;  from(): where the small card stands, { card, lit }
//   deck.open()     the small card opens out into the window;  deck.close(): and back;  deck.on
//
// Hands: every pointer is a hand of its own, so several keys can be down. A thumb does not have to hit: every place of the case means the part that is
// nearest (layout.js, part), and on the cross, and between A and B, it can roll from one to the other. What a key does is the business of the software.
// The display is the canvas of the software itself, with as many pixels as the window has for it (screen.js, fit). While the card is in the hands, it does
// not play by itself (os.hand), the live card rests, and nothing moves behind it (events "deck" and "cinema").
import css from './deck.css?text';
import { layout, part, arms } from './layout.js';
import { body, lens, print, path, shape, LOOKS, nameOf } from './case.js';
import { ms, curve } from '../ui/time.js';
import { SIGNS } from '../ui/signs-data.js';

const ARROWS = ['up', 'left', 'right', 'down'], ROUND = ['a', 'b', 'select', 'start'];
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'a', A: 'a', ' ': 'a', Enter: 'a', b: 'b', B: 'b', p: 'start', P: 'start', Backspace: 'select' };
const TAP = [500, 12], NOTCH = 11;                     // a tap: shorter than so many ms, less than so many px of way; the wheel clicks every so many px
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), px = (v) => `${v}px`;

export function createDeck({ os, screen, on, emit, data, colour, live = null, from = () => null, still = false }) {
  const root = document.documentElement, state = { on: false, open, close }, held = new Map(), grips = new Map(), typed = new Map();
  let el = null, L = null, parts = {}, home = null, start = null, busy = false, turn = 0;

  // ---- it is made ------------------------------------------------------------------------------------------------------------------------------
  function build() {
    el = document.createElement('dialog');
    el.className = 'deck'; el.dataset.own = ''; el.setAttribute('aria-label', 'ANet Card');
    el.innerHTML = `<style>${css}</style><div class="deck__room" tabindex="-1" autofocus><div data-case></div><div class="deck__lens"><div data-lens></div></div>${'<i class="deck__part deck__lamp"></i>'.repeat(6)}`
      + `<div class="deck__part deck__cross" role="group" data-part="cross"><svg aria-hidden="true"></svg>${ARROWS.map((k) => `<button class="deck__arm" type="button" data-key="${k}"></button>`).join('')}</div>`
      + ROUND.map((k) => `<button class="deck__part deck__key deck__key--${k.length > 1 ? 'ss' : 'ab'}" type="button" data-key="${k}" data-part="${k}" aria-label="${k.toUpperCase()}"><span class="deck__cap"></span></button>`).join('')
      + '<button class="deck__part deck__power" type="button" role="switch" data-part="power"><i></i></button><div class="deck__part deck__wheel" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="10" data-part="wheel"><i></i></div>'
      + `<button class="deck__part deck__leave" type="button" data-part="leave"><svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNS.x}"/></svg></button></div>`;
    document.body.append(el);
    for (const e of el.querySelectorAll('[data-part]')) parts[e.dataset.part] = e;
    Object.assign(parts, { room: el.querySelector('.deck__room'), drawn: el.querySelector('[data-case]'), lens: el.querySelector('.deck__lens'), rim: el.querySelector('[data-lens]'), lamps: [...el.querySelectorAll('.deck__lamp')] });
    hands();
    on('key', ({ key }) => show(key)); on('lights', light); on('roller', wheel); on('switch', power);
    on('colour', () => { if (state.on) dress(true); });
    addEventListener('resize', () => { if (state.on) place(); }, { passive: true });
  }
  // the words of the parts, in the reader's language
  function name() {
    const w = data.hands ?? {};
    for (const b of el.querySelectorAll('.deck__arm')) b.setAttribute('aria-label', w[b.dataset.key] ?? b.dataset.key);
    parts.power.setAttribute('aria-label', w.power ?? 'Power'); parts.wheel.setAttribute('aria-label', w.volume ?? 'Volume'); parts.leave.setAttribute('aria-label', w.leave ?? 'Close');
  }

  // ---- where everything lies: at the beginning, and when the phone is turned ---------------------------------------------------------------------
  function place() {
    const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight, probe = getComputedStyle(parts.room), safe = Object.fromEntries(['top', 'right', 'bottom', 'left'].map((k) => [k, parseFloat(probe.getPropertyValue(`scroll-padding-${k}`)) || 0]));
    if (L && L.w === w && L.h === h) return;
    drop();
    L = layout(w, h, safe);
    const at = (e, { x, y }, wide, high = wide) => Object.assign(e.style, { left: px(x), top: px(y), width: px(wide), height: px(high) });
    el.style.setProperty('--s', L.s.toFixed(3));
    parts.drawn.innerHTML = body(L); parts.rim.innerHTML = lens(L);
    Object.assign(parts.lens.style, { left: px(L.frame.x), top: px(L.frame.y), width: px(L.frame.w), height: px(L.frame.h) });
    [...L.lamps, L.status].forEach((q, i) => at(parts.lamps[i], { x: q.x - q.s / 2, y: q.y - q.s / 2 }, q.s));
    for (const k of ROUND) { at(parts[k], L[k], L[k].r * 2.09); parts[k].style.setProperty('--r', px(L[k].r)); }
    const { r, arm } = L.cross, m = arm, c = r - m, z = 0.09 * r, plus = path([[c, 0, z], [r + m, 0, z], [r + m, c, z * 0.5], [2 * r, c, z], [2 * r, r + m, z], [r + m, r + m, z * 0.5], [r + m, 2 * r, z], [c, 2 * r, z], [c, r + m, z * 0.5], [0, r + m, z], [0, c, z], [c, c, z * 0.5]]);
    at(parts.cross, L.cross, 2 * r); parts.cross.style.setProperty('--r', px(r));
    parts.cross.querySelector('svg').outerHTML = `<svg width="${2 * r}" height="${2 * r}" viewBox="0 0 ${2 * r} ${2 * r}" aria-hidden="true"><defs><linearGradient id="dk-plus" x1=".75" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>`
      + `<radialGradient id="dk-dip" cx=".56" cy=".84" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".6" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient></defs>`
      + `<path d="${plus}" fill="none" stroke="#161214" stroke-width="${(r * 0.05).toFixed(1)}"/><path d="${plus}" class="deck__plus"/><path d="${plus}" fill="url(#dk-plus)"/><path d="${plus}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1" transform="translate(-.5 1)"/><circle cx="${r}" cy="${r}" r="${(m * 0.58).toFixed(1)}" fill="url(#dk-dip)"/></svg>`;
    at(parts.power, L.power, L.s * 11, L.power.h); at(parts.wheel, L.wheel, L.s * 11, L.wheel.h);
    const q = L.box.x + L.box.cut; at(parts.leave, { x: 0, y: 0 }, q * 1.1, (L.box.y + L.box.cut) * 1.1);
    Object.assign(parts.leave.querySelector('svg').style, { left: px(L.leave.x), top: px(L.leave.y) });
    dress(false); glass();
  }
  // the display: one pixel of the canvas for each pixel of the screen
  function glass() {
    const c = screen.canvas, { lit, frame } = L;
    screen.fit(clamp(Math.round(lit.w * (devicePixelRatio || 1)) / 320, 1, 5));
    Object.assign(c.style, { left: px(lit.x - frame.x), top: px(lit.y - frame.y), width: px(lit.w), height: px(lit.h), clipPath: `path("${shape({ ...lit, x: 0, y: 0 })}")` });
    if (c.parentNode !== parts.lens) parts.lens.append(c);
    os.repaint();
  }
  // the look that is chosen: colours pass from one to the other, the print of the one gives way to that of the other
  function dress(soft) {
    const name = nameOf(colour.get()), look = LOOKS[name], box = parts.drawn.querySelector('[data-print]');
    for (const [k, v] of Object.entries(look)) el.style.setProperty(`--${k}`, v || 'transparent');
    const next = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    next.innerHTML = print(L, name);
    if (!soft || still) { box.replaceChildren(next); return; }
    const t = ms('--duration-fast');
    for (const old of [...box.children]) old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: t * 0.6, fill: 'forwards' }).finished.then(() => old.remove(), () => old.remove());
    box.append(next);
    next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: t, delay: t * 0.3, fill: 'backwards' });
  }

  // ---- what the software says ----------------------------------------------------------------------------------------------------------------------
  function show(key) {
    if (!el) return;
    if (ARROWS.includes(key)) {
      const v = (a, b) => (os.pressed(a) ? 1 : 0) - (os.pressed(b) ? 1 : 0), x = v('right', 'left'), y = v('up', 'down'), c = parts.cross;
      c.style.setProperty('--right', x); c.style.setProperty('--up', y); c.classList.toggle('is-down', !!(x || y));
    } else if (key === 'roller') parts.wheel.classList.toggle('is-down', os.pressed('roller')); else parts[key]?.classList.toggle('is-down', os.pressed(key));
  }
  function light() { if (state.on) os.leds().forEach((v, i) => parts.lamps[i]?.style.setProperty('--v', v.toFixed(2))); }
  function wheel({ steps = 0, volume, muted } = {}) { turn -= steps * 5; parts.wheel.style.setProperty('--turn', turn); if (volume != null) parts.wheel.setAttribute('aria-valuenow', muted ? 0 : volume); }
  function power({ on: yes }) { parts.power.setAttribute('aria-checked', String(!!yes)); }

  // ---- hands -----------------------------------------------------------------------------------------------------------------------------------------
  const down = (k) => { const c = held.get(k) ?? 0; held.set(k, c + 1); if (!c) os.press(k, true, 'card'); };
  const up = (k) => { const c = held.get(k) ?? 0; if (c > 1) held.set(k, c - 1); else if (c) { held.delete(k); os.press(k, false, 'card'); } };
  const drop = () => { for (const g of grips.values()) end(g, null); grips.clear(); };
  const feel = (e, t = 8) => { if (e?.pointerType === 'touch') navigator.vibrate?.(t); };
  // the keys that a hand has down: what is new goes down, what has been left comes up
  function hold(g, keys, e) {
    const was = g.keys;
    if (was.join() === keys.join()) return;
    g.keys = keys;
    for (const k of was) if (!keys.includes(k)) up(k);
    const more = keys.filter((k) => !was.includes(k));
    more.forEach(down);
    if (more.length) feel(e, was.length ? 5 : 8);
  }
  const thumb = (x, y, was) => arms((x - L.cross.x) / L.cross.r, (y - L.cross.y) / L.cross.r, was, os.page === 'play' && os.arcade?.G?.meta.pointer === 'move');
  // between A and B a thumb rolls; far from both it has let go
  function side(x, y, was) {
    const far = (q) => Math.hypot(x - q.x, y - q.y) / q.r, a = far(L.a) - (was === 'a' ? 0.25 : 0), b = far(L.b) - (was === 'b' ? 0.25 : 0);
    return Math.min(a, b) > 3.6 && was ? [] : [a < b ? 'a' : 'b'];
  }
  const spot = (e) => [(e.clientX - L.lit.x) / L.lit.w * 320, (e.clientY - L.lit.y) / L.lit.h * 172, e.pointerType === 'touch'];
  function begin(e) {
    const x = e.clientX, y = e.clientY, kind = part(L, x, y), g = { kind, x, y, t: e.timeStamp, keys: [], moved: false };
    if (kind === 'leave') return;
    if (e.pointerType !== 'touch') e.preventDefault();                                  // the focus stays where it is
    try { el.setPointerCapture(e.pointerId); } catch { /* old browser */ }
    grips.set(e.pointerId, g);
    if (kind === 'cross') hold(g, thumb(x, y, []), e);
    else if (kind === 'ab') hold(g, side(x, y, ''), e);
    else if (kind === 'select' || kind === 'start') hold(g, [kind], e);
    else if (kind === 'lit') { g.now = os.glass(e.pointerType === 'touch') === 'now'; if (g.now) os.point('down', ...spot(e)); }
    else if (kind === 'power') g.from = os.on; else if (kind === 'wheel') { g.steps = 0; parts.wheel.classList.add('is-down'); }
  }
  function move(e) {
    const g = grips.get(e.pointerId), x = e.clientX, y = e.clientY;
    if (!g) { if (e.pointerType === 'mouse' && part(L, x, y) === 'lit') os.point('move', ...spot(e)); return; }
    const dy = y - g.y;
    if (Math.hypot(x - g.x, dy) > (g.kind === 'wheel' ? 5 : TAP[1])) g.moved = true;
    if (g.kind === 'cross') hold(g, thumb(x, y, g.keys), e);
    else if (g.kind === 'ab') hold(g, side(x, y, g.keys[0]), e);
    else if (g.kind === 'lit') { if (g.now) os.point('move', ...spot(e)); }
    // the switch goes with the thumb: down is on, as on the card
    else if (g.kind === 'power') { if (Math.abs(dy) > 9 && (dy > 0) !== os.on) { feel(e, 12); os.power(dy > 0); g.y = y; } }
    else if (g.kind === 'wheel' && g.moved) { parts.wheel.classList.remove('is-down'); const n = Math.trunc(-dy / NOTCH); if (n !== g.steps) { os.roll(n - g.steps); g.steps = n; feel(e, 4); } }
  }
  function end(g, e) {
    hold(g, [], null);
    const lost = !e || e.type !== 'pointerup', tap = !lost && !g.moved && e.timeStamp - g.t < TAP[0];
    if (g.kind === 'lit') { if (g.now) os.point('up', ...(e ? spot(e) : [0, 0, true])); else if (tap) { os.point('down', ...spot(e)); os.point('up', ...spot(e)); } }
    else if (g.kind === 'power') { if (tap && os.on === g.from) { feel(e, 12); os.power(!os.on); } }
    else if (g.kind === 'wheel') { parts.wheel.classList.remove('is-down'); if (!g.moved && !lost) { os.press('roller', true, 'card'); os.press('roller', false, 'card'); } }
  }
  function hands() {
    let rolled = 0;
    el.addEventListener('pointerdown', (e) => { if (e.button === 0 && !busy) begin(e); });
    el.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, (e) => { const g = grips.get(e.pointerId); if (g) { grips.delete(e.pointerId); end(g, e); } });
    // no scrolling, no zoom, no way back from the edge of the screen, no magnifying glass: the thumbs belong to the card
    el.addEventListener('touchstart', (e) => { if (!e.target.closest('.deck__leave')) e.preventDefault(); }, { passive: false });
    for (const type of ['contextmenu', 'gesturestart', 'dragstart', 'selectstart']) el.addEventListener(type, (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { rolled += e.deltaY; const n = Math.trunc(rolled / 60); if (n) { rolled -= n * 60; os.roll(-n); } }, { passive: true });
    parts.leave.addEventListener('click', close);
    // without a pointer (keyboard, screen reader, a switch): one press
    el.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      const k = e.target.closest('[data-key]')?.dataset.key;
      if (k) { down(k); setTimeout(() => up(k), 90); } else if (e.target.closest('.deck__power')) os.power(!os.on);
    });
    el.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const at = document.activeElement, own = at?.matches?.('button') && (e.key === 'Enter' || e.key === ' ');
      if (/^[+=\-_]$/.test(e.key) || (at === parts.wheel && /^Arrow(Up|Down)$/.test(e.key))) { e.preventDefault(); os.roll(/^([+=]|ArrowUp)$/.test(e.key) ? 1 : -1); return; }
      const k = KEYS[e.key];
      if (!k || own) return;
      e.preventDefault();
      if (e.repeat || typed.has(e.code)) return;
      typed.set(e.code, k); down(k);
    });
    el.addEventListener('keyup', (e) => { const k = typed.get(e.code); if (k) { typed.delete(e.code); up(k); } });
    addEventListener('blur', () => { for (const k of typed.values()) up(k); typed.clear(); if (state.on) drop(); });
    el.addEventListener('cancel', (e) => { e.preventDefault(); close(); });              // Escape, and the way back of an Android phone
    el.addEventListener('close', () => { if (state.on) done(); });
    addEventListener('popstate', () => { if (state.on && !history.state?.deck) close(); });      // the way back of the browser puts the card down and stays on the page
  }

  // ---- the small card opens out, and goes back ----------------------------------------------------------------------------------------------------------
  // the outline of the card, with its cut corner; the window is the same outline without cut and rounding, so that the one becomes the other
  const outline = ({ x, y, w, h }, cut, r) => {
    const turn = (cx, cy, from) => [0, 1, 2, 3, 4].map((i) => { const a = (from + i * 22.5) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
    return `polygon(${[[x + cut, y], ...turn(x + w - r, y + r, -90), ...turn(x + w - r, y + h - r, 0), ...turn(x + r, y + h - r, 90), [x, y + cut]].map((q) => q.map((v) => px(Math.round(v * 10) / 10)).join(' ')).join(',')})`;
  };
  const card = () => outline(start.card, start.card.w * 0.145, start.card.w * 0.045), whole = () => outline({ x: 0, y: 0, w: L.w, h: L.h }, 0, 0);
  const small = () => { const k = start.lit.w / L.lit.w; return `translate(${px(start.lit.x - (L.lit.x - L.frame.x) * k - L.frame.x)}, ${px(start.lit.y - (L.lit.y - L.frame.y) * k - L.frame.y)}) scale(${k})`; };
  // what the phone shows round the page (the strip with the clock, the sides beside a notch) takes the colour of the ground while the card is there
  const strip = document.querySelector('meta[name="theme-color"]'), paper = strip?.content;
  function settle(yes) { root.classList.toggle('is-there', yes); if (strip) strip.content = yes ? getComputedStyle(el).getPropertyValue('--ground').trim() : paper; }
  // An entry in the history, so that the way back of the phone puts the card down. Not in WeChat on an iPhone, which would show a bar with arrows for it
  const APART = /MicroMessenger/.test(navigator.userAgent) && /iP(hone|ad|od)/.test(navigator.userAgent);
  const things = () => [parts.cross, parts.b, parts.a, parts.select, parts.start, ...parts.lamps, parts.power, parts.wheel, parts.leave];
  function open() {
    if (state.on) return;
    if (!el) build();
    state.on = true;
    if (scrollY > 0) scrollTo({ top: 0, behavior: 'instant' });                          // the first screen stays the area of the software
    start = still ? null : from();
    home = { style: screen.canvas.getAttribute('style'), scale: screen.scale };
    emit('deck', { on: true }); emit('cinema', { open: true });
    os.hand(true);
    root.classList.add('is-deck');
    try { if (!APART && !history.state?.deck) history.pushState({ ...history.state, deck: true }, ''); } catch { /* an embedded page */ }
    name(); el.showModal();
    L = null; place(); light(); wheel({ volume: os.state.volume, muted: os.state.muted }); power({ on: os.on }); [...ARROWS, ...ROUND].forEach(show);
    if (live) { live.home = live.parentNode; el.append(live); }
    if (!start) { settle(true); return; }
    const t = ms('--duration-slow'), ease = curve('--ease-smooth-out'), step = ms('--duration-stagger');
    parts.room.animate([{ clipPath: card() }, { clipPath: whole() }], { duration: t * 1.1, easing: ease }).finished.then(() => { if (state.on && !busy) settle(true); }, () => {});
    parts.room.animate([{ opacity: 0 }, { opacity: 1 }], { duration: t * 0.22 });
    parts.lens.animate([{ transform: small() }, { transform: 'none' }], { duration: t * 1.1, easing: ease });
    things().forEach((e, i) => e.animate([{ opacity: 0, scale: 0.72 }, { opacity: 1, scale: 1 }], { duration: ms('--duration-medium'), delay: t * 0.28 + Math.min(i, 5) * step, easing: ease, fill: 'backwards' }));
  }
  async function close() {
    if (!state.on || busy) return;
    busy = true; drop(); settle(false);
    start = still ? null : from();
    if (start) {
      // the picture of the display stays in here on its way; the canvas goes back to the small card
      const c = screen.canvas, copy = document.createElement('canvas');
      copy.width = c.width; copy.height = c.height; copy.getContext('2d').drawImage(c, 0, 0); copy.style.cssText = c.style.cssText;
      c.replaceWith(copy); back();
      const t = ms('--duration-medium'), o = { duration: t, easing: curve('--ease-smooth-out'), fill: 'forwards' }, run = [parts.room.animate([{ clipPath: whole() }, { clipPath: card() }], o), parts.lens.animate([{ transform: 'none' }, { transform: small() }], o),
        ...things().map((e) => e.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], { duration: t * 0.45, easing: 'ease-out', fill: 'forwards' })), parts.room.animate([{ opacity: 1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], { duration: t, fill: 'forwards' })];
      await Promise.race([Promise.all(run.map((a) => a.finished.catch(() => {}))), new Promise((ok) => setTimeout(ok, t + 250))]);
      el.close(); run.forEach((a) => a.cancel()); copy.remove();
    } else el.close();
    busy = false;
  }
  // the software goes on in the small card
  function back() {
    if (!home) return;
    const c = screen.canvas, { style, scale } = home;
    home = null; c.remove(); if (style == null) c.removeAttribute('style'); else c.setAttribute('style', style);
    screen.fit(scale);
    os.escape(); os.hand(false); os.repaint();
    emit('deck', { on: false }); emit('cinema', { open: false });
  }
  function done() {
    state.on = false; drop(); for (const k of typed.values()) up(k); typed.clear(); back();
    if (live?.home) { live.home.append(live); live.home = null; }
    root.classList.remove('is-deck'); settle(false);
    if (history.state?.deck) history.back();
  }
  return state;
}
