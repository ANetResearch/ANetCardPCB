// What a hand does with the live card in a stage area: keys, cross key, power switch, wheel, and the body itself.
//
//   keys      down as long as the pointer is down, several at a time (one for each finger); on the cross key the thumb rolls from
//             arm to arm
//   switch    a click changes it, or it is pushed along its way
//   wheel     mouse wheel over it, pushed up or down (a click for every 24 degrees of its rim), a click on its upper or lower
//             end; pressed: a click on its middle, or held and let go
//   body      drawn sideways it turns with the hand (body.js), a tap gives it a push, or brings it back from its back side
//
// A mouse means what it points at. A finger takes the nearest part within 44 px of the part's middle. The page still scrolls with
// a swipe over the card, and never has to wait for this script to know it: on touch a key goes down at once, but it counts after 70 ms or when it
// is let go; if the browser has made a scroll of the movement before, nothing was pressed. Only over key A, which is held to talk, and over the
// wheel lies a small element that keeps the page still (.slot__hold, touch-action: none).
// In a small window (api.small) the keys are too small for a finger: there a tap anywhere on the card takes it into the hands (play.js, js/deck), and only
// two things are done here: A is held to talk, and the body turns.
// The stage draws (stage.js), the software answers (api.press, roll, power); nothing here knows what a key does.
const FINGER = 44, WAIT = 70, HELD = 420, TALK = 320;
const near = (px, py, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / l)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Touch {
  // sides: switch and wheel, body: the card can be turned (the first screen); without them the keys only (the request)
  constructor(stage, slot, { sides = false, body = false, signal } = {}) {
    Object.assign(this, { stage, slot, sides, body, closed: false, grips: new Map(), over: null, at: null, turning: 0, stepped: 0 });
    Object.assign(slot.style, { touchAction: 'pan-y pinch-zoom', userSelect: 'none', webkitUserSelect: 'none', webkitTouchCallout: 'none', webkitTapHighlightColor: 'transparent' });
    const on = (type, fn, o = {}) => slot.addEventListener(type, fn, { signal, ...o });
    on('pointerdown', (e) => this.down(e));
    on('pointermove', (e) => { const g = this.grips.get(e.pointerId); if (g) this.move(g, e); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(type, (e) => { const g = this.grips.get(e.pointerId); if (g) { this.grips.delete(e.pointerId); this.up(g, e, type !== 'pointerup'); } });
    on('contextmenu', (e) => { if (this.grips.size) e.preventDefault(); });
    on('dragstart', (e) => e.preventDefault());
    this.wheel = (e) => this.scroll(e);
    if (sides) this.holds = this.keepStill();
  }

  // the scene is gone (stage.js, fail): nothing new is taken; what is held still tells the software when it is let go
  close() { this.closed = true; this.hover(null); this.slot.style.cursor = ''; for (const e of this.holds ?? []) e.remove(); }
  // the two small elements, laid over the parts as the poster has them
  keepStill() {
    const st = this.stage.studio, area = this.stage.hero, at = (p) => { const [a, b] = p.lines[0], q = st.project(st.card, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: a[2] }); return [q.x / 10, q.y / 7.5]; };
    st.apply(area.base); st.rig.updateMatrixWorld(true); st.frame({ x: 0, y: 0, w: 1000, h: 750 });
    return ['a', 'wheel'].map((key) => {
      const e = document.createElement('i'), [x, y] = at(this.parts().find((p) => p.key === key));
      e.className = `slot__hold slot__hold--${key}`; e.setAttribute('aria-hidden', 'true'); e.setAttribute('data-own', '');
      e.style.left = `${x.toFixed(2)}%`; e.style.top = `${y.toFixed(2)}%`;
      this.slot.append(e);
      return e;
    });
  }
  get busy() { return this.grips.size > 0; }

  // ---- where things are ---------------------------------------------------------------------------------------------------
  // places in card space (m): a point or a line, its half width r, and half of the part's size
  parts() {
    if (this.list) return this.list;
    const p = this.stage.studio.card.parts, at = (n) => p[n].userData.rest, d = at('key-dpad'), arm = 0.0065, z = 0.0073;
    const round = (key, n, r) => { const q = at(n); return { key, lines: [[[q.x, q.y, z], [q.x, q.y, z]]], r, size: r }; };
    this.list = [round('a', 'key-a', 0.0041), round('b', 'key-b', 0.0041), round('select', 'key-select', 0.0028), round('start', 'key-start', 0.0028),
      { key: 'cross', lines: [[[d.x - arm, d.y, z], [d.x + arm, d.y, z]], [[d.x, d.y - arm, z], [d.x, d.y + arm, z]]], r: 0.0037, size: 0.0102, at: [d.x, d.y, z] }];
    if (this.sides) {
      const s = p.slider.userData.rest, w = p.wheel.userData.rest;
      this.list.push({ key: 'switch', side: -1, lines: [[[-0.0452, 0.0060, -0.0006], [-0.0452, -0.0021, -0.0006]]], r: 0.0016, size: 0.0055 },
        { key: 'wheel', side: 1, lines: [[[0.0456, w.y + 0.0042, w.z], [0.0456, w.y - 0.0042, w.z]]], r: 0.0010, size: 0.0052 });
    }
    return this.list;
  }
  // the part under a pointer (px in the window), or null
  find(x, y, finger) {
    const st = this.stage, eye = st.eye(), k = st.scale();
    let best = null, least = Infinity;
    for (const p of this.parts()) {
      // a key is seen from the front, a side part from its side and a little beyond
      if (p.side ? p.side * eye.x < -0.14 : eye.z < 0.25) continue;
      const d = Math.min(...p.lines.map(([a, b]) => near(x, y, st.spot(a), st.spot(b)))) - p.r * k;
      const reach = finger ? Math.max(10, (p.side ? 34 : FINGER) - p.size * k) : p.side ? 8 : 3;
      if (d < reach && d < least) { least = d; best = p; }
    }
    return best;
  }
  // The card sinks when it is switched off, and rises when it is switched on: the switch goes away from under the pointer. A second
  // click at the same place is still meant for it.
  again(x, y, finger) {
    const l = this.last;
    if (!l || performance.now() - l.at > 20000 || Math.hypot(x - l.x, y - l.y) > (finger ? 22 : 9)) { this.last = null; return null; }
    return this.parts().find((p) => p.key === 'switch');
  }
  arm(x, y, now) {
    const st = this.stage, p = this.parts().find((q) => q.key === 'cross'), [cx, cy, cz] = p.at, o = st.spot(p.at), u = st.spot([cx + 0.01, cy, cz]), v = st.spot([cx, cy + 0.01, cz]);
    const a = [u[0] - o[0], u[1] - o[1]], b = [v[0] - o[0], v[1] - o[1]], w = [x - o[0], y - o[1]], det = a[0] * b[1] - a[1] * b[0] || 1;
    const X = (w[0] * b[1] - w[1] * b[0]) / det, Y = (a[0] * w[1] - a[1] * w[0]) / det;             // cm on the card
    const h = Math.abs(X) > Math.abs(Y) * (now === 'up' || now === 'down' ? 1.35 : now ? 0.74 : 1);      // the arm that is down keeps a little ground
    return h ? (X > 0 ? 'right' : 'left') : Y > 0 ? 'up' : 'down';
  }

  // ---- a pointer goes down ------------------------------------------------------------------------------------------------
  down(e) {
    const st = this.stage, { clientX: x, clientY: y } = e, finger = e.pointerType === 'touch';
    if (this.closed || e.anet || e.button !== 0 || this.grips.has(e.pointerId) || !st.shows(this.slot)) return;       // anet: it is meant for the display (play.js)
    const small = this.body && !!st.api.small?.(), hit = small ? this.find(x, y, finger) : this.again(x, y, finger) ?? this.find(x, y, finger), part = small && hit?.key !== 'a' ? null : hit;
    if (!part && !(this.body && st.onCard(x, y, finger ? 10 : 2))) return;
    if (!part && (this.turning || st.play.goal)) return;                      // one hand turns it, and nobody who plays
    st.act(); if (this.body) st.touched(...st.where(x, y)); else st.api.touched?.();
    try { this.slot.setPointerCapture(e.pointerId); } catch { /* old browser */ }
    const g = { id: e.pointerId, finger, x, y, lx: x, ly: y, t: e.timeStamp, at: performance.now(), moved: false };
    this.grips.set(e.pointerId, g);
    if (finger && navigator.userActivation?.hasBeenActive !== false && part) navigator.vibrate?.(8);
    if (!part) { g.kind = 'body'; this.turning++; if (!finger) this.slot.style.cursor = 'grabbing'; return; }
    if (part.side) this.at = part.key;                                          // the card shows this side (stage.js)
    if (part.key === 'switch') { Object.assign(g, { kind: 'switch', from: st.on ? 1 : 0 }); return; }
    if (part.key === 'wheel') {
      const [a, b] = part.lines[0].map((q) => st.spot(q)), r = (y - (a[1] + b[1]) / 2) / Math.max(1, (b[1] - a[1]) / 2);       // -1 its upper end .. 1 its lower
      Object.assign(g, { kind: 'wheel', end: r, steps: 0, middle: !finger && Math.abs(r) < 0.36 });
      if (g.middle) st.hand('roller', true);
      g.timer = setTimeout(() => { if (!g.moved && !g.gone) { g.middle = true; st.hand('roller', true); st.wake(); } }, HELD);          // it goes in, and counts when it is let go
      return;
    }
    g.kind = part.key === 'cross' ? 'cross' : 'key';
    g.key = part.key === 'cross' ? this.arm(x, y) : part.key;
    if (small) { g.long = true; g.timer = setTimeout(() => { st.hand(g.key, true); this.count(g); }, TALK); return; }
    st.hand(g.key, true);
    // somebody who plays has decided already
    if (!finger || performance.now() - this.stepped < 1500) this.count(g); else g.timer = setTimeout(() => this.count(g), WAIT);
  }
  // the key counts: the software hears of it
  count(g) {
    if (g.sent || g.gone) return;
    clearTimeout(g.timer);
    g.sent = true; this.stepped = performance.now();
    this.stage.api.press(g.key, true);
  }

  // ---- it moves -----------------------------------------------------------------------------------------------------------
  move(g, e) {
    const st = this.stage, x = e.clientX, y = e.clientY, dx = x - g.x, dy = y - g.y;
    st.act();
    if (g.kind === 'key') {
      // a quick sideways swipe that began on a key means the card
      if (!g.sent && this.body && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) && !this.turning) { clearTimeout(g.timer); st.hand(g.key, false); Object.assign(g, { kind: 'body', x, y }); this.turning++; }
      return;
    }
    if (g.kind === 'cross') {
      const k = this.arm(x, y, g.key);
      if (k === g.key) return;
      st.hand(k, true); st.hand(g.key, false);
      if (g.sent) { st.api.press(g.key, false); st.api.press(k, true); this.stepped = performance.now(); }
      g.key = k;
      return;
    }
    if (g.kind === 'switch') {
      if (Math.abs(dy) > 2) g.moved = true;
      if (!g.moved) return;
      const v = clamp(g.from + dy / (0.0015 * st.scale() * 1.5), 0, 1);
      st.push = v; st.wake();
      const on = st.on ? v > 0.35 : v > 0.65;                                   // it snaps over a little behind the middle
      if (on !== st.on) st.api.power?.(on);
      return;
    }
    if (g.kind === 'wheel') {
      // a flick is meant for the page
      if (!g.moved && g.finger && performance.now() - g.at < 90 && Math.abs(dy) > 26) { g.gone = true; st.hand('roller', false); return; }
      if (g.gone) return;
      if (Math.abs(dy) > 4) { if (!g.moved) { g.moved = true; clearTimeout(g.timer); st.hand('roller', false); } }
      if (!g.moved) return;
      const step = Math.max(9, 0.00302 * st.scale()), way = -dy / step, n = Math.round(way - Math.sign(way - g.steps) * 0.12);
      if (n !== g.steps) { st.roll(n - g.steps); g.steps = n; }
      st.reel = clamp(way - g.steps, -0.6, 0.6) * 0.55; st.wake();
      return;
    }
    if (g.kind === 'body') {
      const b = st.body, w = st.scale() * 0.0892;
      if (!g.moved) {
        if (Math.abs(dx) < (g.finger ? 7 : 4) && (g.finger || Math.abs(dy) < 6)) return;
        g.moved = true; g.x = x; g.y = y; g.speed = 0; b.hold();
        return;
      }
      const ms = Math.max(1, e.timeStamp - g.t);
      g.speed += ((x - g.lx) / w * 180 / ms * 1000 - g.speed) * Math.min(1, ms / 45);
      g.lx = x; g.t = e.timeStamp;
      b.drag((x - g.x) / w * 180, g.finger ? 0 : 9 * Math.tanh((y - g.y) / w * 2.2));
      st.wake();
    }
  }

  // ---- it is let go -------------------------------------------------------------------------------------------------------
  up(g, e, lost) {
    const st = this.stage;
    clearTimeout(g.timer);
    if (g.kind === 'key' || g.kind === 'cross') {
      if (!g.sent && !lost && !g.long) this.count(g);                           // a quick tap
      g.gone = true;
      st.hand(g.key, false);
      if (g.sent) { st.api.press(g.key, false); this.stepped = performance.now(); }
    } else if (g.kind === 'switch') {
      st.push = null;
      this.last = { x: e.clientX || g.x, y: e.clientY || g.y, at: performance.now() };
      if (!g.moved && !lost) st.api.power?.(!st.on);
    } else if (g.kind === 'wheel') {
      g.gone = true;
      st.reel = 0; st.hand('roller', false);
      if (!g.moved && !lost) { if (g.middle) { st.hand('roller', true); st.api.press('roller', true); st.api.press('roller', false); st.hand('roller', false); } else st.roll(g.end < 0 ? 1 : -1); }
    } else if (g.kind === 'body') {
      this.turning--;
      if (g.moved) st.body.release(e.timeStamp - g.t > 90 ? 0 : g.speed);
      else if (!lost) { if (st.body.back) st.body.face(); else st.nudge(g.x, g.y); }
      this.slot.style.cursor = '';
    }
    if (g.finger) this.at = null;
    st.act(); st.wake();
  }

  // ---- a mouse passes over it -----------------------------------------------------------------------------------------------
  hover(e) {
    const st = this.stage, own = e && !this.closed && e.pointerType !== 'touch' && st.shows(this.slot) && this.slot.contains(e.target);
    if (this.grips.size && e) return;
    const p = own ? this.find(e.clientX, e.clientY, false) : null, c = !own ? '' : p ? (p.key === 'wheel' ? 'ns-resize' : 'pointer') : !this.body || st.play.goal || !st.onCard(e.clientX, e.clientY, 0) ? '' : st.glass?.() && st.onGlass(e.clientX, e.clientY) ? 'pointer' : 'grab';
    if (this.slot.style.cursor !== c) this.slot.style.cursor = c;
    const at = p?.side && !st.dear ? p.key : null;
    if (at !== this.at) { this.at = at; st.wake(); }
    // the page's own scrolling is only listened to while the arrow stands on the wheel
    const w = p?.key === 'wheel';
    if (w !== !!this.over) { this.over = w; if (w) { this.slot.addEventListener('wheel', this.wheel, { passive: false }); this.rest = 0; } else this.slot.removeEventListener('wheel', this.wheel); }
  }
  scroll(e) {
    const st = this.stage, now = performance.now();
    if (this.closed || e.ctrlKey || st.areas.moving || now - st.rested < 300) return;           // the page came to the wheel, not the hand
    e.preventDefault(); st.act();
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    if (now - (this.spun ?? 0) > 250) this.rest = 0;
    this.spun = now;
    if (Math.abs(d) >= 60) { this.rest = 0; st.roll(d < 0 ? 1 : -1); return; }          // a notch of a mouse
    this.rest += d;                                                              // the glide of a touchpad
    if (Math.abs(this.rest) >= 36) { st.roll(this.rest < 0 ? 1 : -1); this.rest = 0; }
  }
}
