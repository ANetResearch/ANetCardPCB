// The live card of the page. One canvas (#stage) hangs in the area where the reader is ([data-stage], README.md) and scrolls with the page like any
// picture; nothing is measured or drawn while the page moves. The first screen, the gesture, the request and Kindred can have it; every other
// area, and each of these while the card is somewhere else, shows its poster with a flat display over it (flat.js).
//
// The exchange. It happens when the page has come to rest (areas.js), in one task and so in one frame: the new area is drawn exactly as its poster has
//   it, the canvas moves there, data-live hides that poster, and the poster of the old area stands again. When the old area is still in view, the
//   card first goes back to the pose of its poster (HOME). A card in another colour than the posters leaves a picture of its own behind (keep).
//   An area that is not ready, because its programs or the second card are not there yet, keeps its poster and gets the card at a later rest.
// The scenes run by the clock of the card model (display.js), which sends the keys and the lights; how the cards move there is in scenes.js.
// The first screen: there the card is alive. It floats and yields (body.js), it is taken with the hand (touch.js), its keys, power switch and wheel
//   follow the software of the card (events key, switch, roller, float, os), also when it plays by itself. While somebody plays (play.js) it comes
//   so near that its display fills a rectangle of the window, straight and still (near).
//
// When it draws. Under a hand, in a scene, and while somebody plays: every frame. While the card plays by itself 30 pictures a second at most, while
//   it only floats a new one when it has moved by a third of a pixel, 10 to 20 a second. Nothing moves, nothing is drawn: a card at rest, a hidden
//   tab, a page that moves. A renderer without a graphics chip: 8 a second, and none for the floating when a picture takes longer than 120 ms;
//   then the card is live in the first screen only.
// No long tasks. Programs, textures, the second card and the first picture of an area are made one by one, each when the page has time (api.idle).
// Pixels: one and a half for each of a plain screen, two for each of a fine one, as far as MOST goes; fewer when the chip is too slow for it (probe).
import * as THREE from 'three';
import { DETENT, WHEEL } from './card.js';
import { Studio, POSES, KEYS, GROUNDS, COLOURWAY, CARD_W } from './studio.js';
import { gestureAt, kindredAt, MEET } from './scenes.js';
import { Body } from './body.js';
import { Touch } from './touch.js';
import { spring } from './spring.js';

const LIVE = ['hero', 'gesture', 'asks', 'kindred'];
const WIDEST = 2200;                                        // px of the page: a canvas does not get wider
const CALM = 1000 / 30, SWIM = [50, 100], STEP = 0.33;      // ms from picture to picture when the card does something by itself; when it only floats: px it moves in between
const SLOW = 1000 / 8, HEAVY = 120;                         // without a graphics chip; a picture that is too dear
const THROUGH = 7e5;                                        // pixels of what is seen through the Smoke shell; the buffer for it has four samples and is the largest thing on the chip
const LATE = 24, LATES = 20;                                // ms: a moving picture that took longer is late; so many are looked at
const HOME = 320, JOIN = 400, COMING = 250;                 // ms: back to the pose of the poster; into a scene that is running; over a poster in another colour
const RESIZED = 120;                                        // ms after the last change of size
const CENTRE = [0.5, 0.485], HALFW = 0.36, HALFH = 0.236;   // the case of the first screen in its frame, shares of the frame's width and height (HALFH: of the width)
const DRIFTS = ['x', 'y', 'yaw', 'pitch', 'roll'];           // what floating adds to a pose (body.js)
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
const later = (f) => new Promise((ok, no) => setTimeout(() => { try { ok(f()); } catch (e) { no(e); } }, 50));
class Gone extends Error {}

export class Stage {
  constructor(api, files, { onLost = null } = {}) {
    Object.assign(this, { api, files, onLost, areas: api.areas, still: !!api.still, debug: /[?&]debug\b/.test(location.search) });
    const idle = api.idle ?? later;
    this.idle = (f) => idle(() => { if (this.failed) throw new Gone('the stage is gone'); return f(); });
    this.list = api.slots().filter((s) => LIVE.includes(s.dataset.stage)).map((slot) => {
      const pose = slot.dataset.stage, base = POSES[pose], part = slot.querySelector('[data-frame]')?.dataset.frame.split(' ').map(Number);
      return { slot, pose, base, part: part?.length === 4 ? part : [0, 0, 1, 1], frame: slot.querySelector('.slot__frame') ?? slot, ground: new THREE.Color(GROUNDS[base.ground]), view: null, box: null, css: null, X: 0, Y: 0, colour: 'cream', kept: null };
    });
    this.hero = this.list.find((a) => a.pose === 'hero') ?? null;
    this.at = this.to = this.home = this.shown = this.from = null;     // the area that has the card; the one it goes to; on its way back to its poster; what was drawn last
    this.keys = {};                     // key -> { s: spring, soft: the software has it down, hand: a pointer has it, shown }
    this.a2 = { x: 0, v: 0 };           // A of the second card
    this.leds = Array.from({ length: 6 }, () => ({ x: 0, v: 0 }));
    this.leds2 = Array.from({ length: 6 }, () => ({ x: 0, v: 0 }));
    // the first screen: body, switch (0 off .. 1 on), wheel (degrees), back light, what the software says
    this.body = new Body();
    this.slider = { x: 1, v: 0 }; this.push = null;
    this.wheel = { x: 0, v: 0 }; this.wheelGoal = 0; this.reel = 0;
    this.glow = { x: 0, v: 0 };
    this.on = true; this.floats = !api.still; this.page = ''; this.own = false; this.point = null; this.leans = null;
    this.hush = { x: 0, v: 0 };         // evening on the page while somebody talks
    this.play = { x: 0, v: 0, goal: 0, rect: null, where: null };       // somebody plays: how near the card has come
    this.acted = this.played = this.lit = this.drawnAt = this.rested = -1e9;
    this.used = { wheel: -1e9, switch: -1e9 };       // when they moved last: the card shows that side for a moment
    this.touches = [];
    this.seen = new Set();              // the areas in the window
    this.raf = this.timer = this.last = this.joined = 0;
    this.pictures = 0; this.picture = 0; this.times = []; this.water = 1; this.swim = SWIM[0]; this.lates = []; this.less = 1;
    this.fresh = false;                 // the display has a new picture
    this.deaf = false;                  // it belongs to an area where the card is not
    this.paused = document.hidden;
    this.ready = this.failed = this.kin = false;
    this.glass = null;                  // says whether a press on the display means something now (play.js)
    this.asked = 'cream';
    this.ends = new AbortController();  // every listener of this stage
    this.offs = [];
    this.known = new Set();             // programs and textures that are ready
    this.tick = this.tick.bind(this);
    this.wake = this.wake.bind(this);
  }

  // ---- it is made ------------------------------------------------------------------------------------------------------------------
  async start() {
    const { api } = this, signal = this.ends.signal, host = this.host = document.getElementById('stage');
    if (!host) throw new Error('no #stage');
    const canvas = this.canvas = document.createElement('canvas'), probe = this.probe = document.createElement('i');
    canvas.className = 'stage__canvas'; probe.className = 'stage__probe';
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas, probe);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    // native MSAA while the drawing stays below 4 million pixels (phones, and screens without a high ratio); above that the
    // pixels are fine enough, and four samples each would cost more than the whole card
    const antialias = innerWidth * innerHeight * ratio * ratio <= 4e6;
    // the context is made here, quietly: without WebGL2 the scene fails and the page keeps its posters (main.js)
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias, premultipliedAlpha: true, depth: true, stencil: false, preserveDrawingBuffer: false, powerPreference: 'default' });
    if (!gl) throw new Error('no WebGL2 context');
    let maker = String(gl.getParameter(gl.RENDERER));
    if (/^webkit webgl$/i.test(maker)) maker = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));       // others tell at once
    this.slow = /swiftshader|llvmpipe|softpipe|basic render/i.test(maker);
    api.limit?.(this.slow ? 8 : 30);
    // Screens without a high ratio get one and a half pixels to theirs: the grooves and the lettering are finer than one. Not where the processor
    // has to draw
    this.fine = this.slow ? 1 : 1.5;
    this.most = antialias ? 4e6 : 5.2e6;            // pixels of the drawing, at most
    const st = this.studio = new Studio({ canvas, context: gl, pixelRatio: 1, antialias, files: this.files, through: THROUGH });
    st.renderer.debug.checkShaderErrors = this.debug;       // else three.js waits for every program twice
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fail('context lost', true); }, { signal });
    this.layout();
    const sizes = new ResizeObserver(() => { clearTimeout(this.resizing); this.resizing = setTimeout(() => this.layout(), RESIZED); });
    sizes.observe(probe); for (const a of this.list) sizes.observe(a.slot);
    const eye = new IntersectionObserver((l) => { for (const i of l) if (i.isIntersecting) this.seen.add(i.target); else this.seen.delete(i.target); });
    for (const a of this.list) eye.observe(a.slot);
    this.offs.push(() => sizes.disconnect(), () => eye.disconnect(), () => clearTimeout(this.resizing));

    await st.load(this.idle);
    this.display1 = st.setDisplay(1, api.display.canvas);
    this.offs.push(api.display.on(() => { if (this.deaf) return; this.fresh = this.display1.needsUpdate = true; this.wake(); }));
    this.keyPlaces();
    this.hear();
    this.asked = COLOURWAY[api.colour()] || 'cream';
    if (this.asked === 'smoke') await st.card.loadBoard(this.idle);
    await st.card.setColour(this.asked, { instant: true });
    await this.programs();
    if (this.hero) await this.idle(() => this.glance(this.hero));
    if (this.failed) return;
    this.ready = true;
    if (this.asked !== 'cream') this.portraits();
    api.live(this);
    this.areas.still(() => this.arrive());
    this.ahead();
  }

  // what the page and the software of the card say
  hear() {
    const { api } = this, signal = this.ends.signal, on = (type, fn) => this.offs.push(api.on(type, fn)), now = () => performance.now();
    on('move', () => { cancelAnimationFrame(this.raf); clearTimeout(this.timer); this.raf = this.timer = this.last = 0; });
    on('rest', () => { this.rested = now(); this.arrive(); });
    // an area gives the display to another one: what stood on it stays on the card until that has left
    on('left', () => { if (this.deaf || !this.at) return; this.display1.needsUpdate = true; this.studio.renderer.initTexture(this.display1); this.deaf = true; });
    on('key', ({ key, down, source }) => this.key(key, down, source));
    on('roller', ({ steps = 0 }) => { this.wheelGoal += steps * DETENT; this.lit = this.used.wheel = now(); this.wake(); });
    on('switch', ({ on }) => { this.on = !!on; this.lit = this.used.switch = now(); this.wake(); });
    on('float', ({ on }) => { this.floats = !!on && !api.still; this.wake(); });
    on('os', ({ page, own }) => { this.page = page; this.own = !!own; this.lit = now(); this.wake(); });
    on('lights', () => { this.lit = now(); this.wake(); });
    on('step', this.wake);
    on('rumble', ({ ms, force }) => { this.shook = { at: now(), ms, force }; this.wake(); });
    on('colour', ({ colour }) => { this.colour(colour).catch(() => {}); });
    on('display', ({ which }) => { if (which === 2) this.secondDisplay(); });
    on('lang', () => { clearTimeout(this.resizing); this.resizing = setTimeout(() => this.layout(), 0); });          // other words: the areas may have moved by a pixel or two
    const state = api.state?.();
    if (state) { this.on = state.on !== false; this.page = state.page ?? ''; this.own = !!state.own; }
    if (api.floating) this.floats = !!api.floating() && !api.still;
    const seen = () => { this.paused = document.hidden; this.last = 0; if (!this.paused) this.wake(); };
    document.addEventListener('visibilitychange', seen, { signal });
    for (const a of this.list) {
      if (a === this.hero) this.touches.push(new Touch(this, a.slot, { sides: true, body: true, signal }));
      else if (a.pose === 'asks') this.touches.push(new Touch(this, a.slot, { signal }));
    }
    addEventListener('pointermove', (e) => this.pointer(e), { passive: true, signal });
    document.documentElement.addEventListener('pointerleave', () => { this.point = null; this.wake(); }, { signal });
  }

  // Kindred needs a second card, its display and what is seen through its clear shell: made ready when the reader is within two windows of it, or some
  // seconds after the card has come
  ahead() {
    const k = this.list.find((a) => a.pose === 'kindred');
    if (!k || (this.debug && window.__anetCalm)) return;         // a test that asks for it itself: second()
    let timer = 0;
    const go = () => { eye.disconnect(); clearTimeout(timer); this.second().catch(() => {}); };
    const eye = new IntersectionObserver((l) => { if (l.some((i) => i.isIntersecting)) go(); }, { rootMargin: '200% 0px' });
    eye.observe(k.slot); timer = setTimeout(go, 6000);
    this.offs.push(() => { eye.disconnect(); clearTimeout(timer); });
  }
  other() { return 'smoke'; }                                      // the friend's card is clear, whatever the visitor has chosen
  second() {
    if (performance.now() < (this.again ?? 0) || (this.dear && !this.debug)) return Promise.resolve();
    return (this.coming ??= (async () => {
      const st = this.studio, c = await st.loadSecond(this.other(this.asked), this.idle), smoke = [st.card, c].find((x) => x.wanted === 'smoke');
      if (smoke) await smoke.loadBoard(this.idle).catch(() => {});               // without its board Smoke is not clear, and plays all the same
      await c.setColour(this.other(this.asked), { instant: true });
      await this.api.model?.ensureSecond?.();
      this.secondDisplay();
      await this.programs(true);
      const k = this.list.find((a) => a.pose === 'kindred');
      await this.idle(() => this.glance(k));
      this.kin = true;
      if (this.asked !== 'cream') this.portraits();
      this.areas.still(() => this.arrive());
    })().catch((e) => { this.coming = null; if (e instanceof Gone) return; console.warn('second card', e); this.again = performance.now() + 8000; setTimeout(() => { if (!this.failed && (this.tries = (this.tries ?? 0) + 1) < 6) this.second(); }, 8200); }));
  }
  secondDisplay() {
    const d2 = this.api.display2?.(), st = this.studio;
    if (!d2 || !st.card2 || this.display2) return;
    this.display2 = st.setDisplay(2, d2.canvas);
    this.offs.push(d2.on(() => { this.display2.needsUpdate = this.fresh = true; this.wake(); }));
  }

  // ---- programs, textures: one thing at a time ---------------------------------------------------------------------------------------
  // behind: also for the pass that draws what is seen through a clear shell; it has no tone curve and its own colour space, so it needs programs of its
  // own. Only what is solid is drawn there
  async programs(behind = this.studio.card.palette.smoke > 0) {
    const st = this.studio, { renderer: r, scene, camera } = st, meshes = [], maps = new Set();
    st.frame({ x: 0, y: 0, w: 400, h: 300 });
    scene.traverse((o) => {
      if (!o.isMesh) return;
      meshes.push(o);
      const m = o.material;
      for (const v of [...Object.values(m), ...Object.values(m.userData.u ?? {}).map((u) => u.value)]) if (v?.isTexture && !v.isRenderTargetTexture && v.image && !this.known.has(v)) maps.add(v);
    });
    const speck = this.speck ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    const onto = (f) => (m) => { r.setRenderTarget(speck); try { f(m); } finally { r.setRenderTarget(null); } }, ask = (m) => r.compile(m, camera, scene);
    await this.row(meshes, ask);
    if (behind) await this.row(meshes.filter(({ material: m }) => !m.transparent && !(m.transmission > 0)), onto(ask));
    await this.row([st.shadow], onto((q) => r.compile(q.scene, q.camera)));
    // the driver makes them beside us, where it can; then each is asked what it is made of, and that waits for an answer some seventy times
    while (r.extensions.has('KHR_parallel_shader_compile') && r.info.programs.some((p) => !this.known.has(p) && !p.isReady())) await this.idle(() => {});
    await this.row(r.info.programs.filter((p) => !this.known.has(p)), (p) => { p.getUniforms(); p.getAttributes(); this.known.add(p); });
    await this.row([...maps], (t) => { r.initTexture(t); this.known.add(t); });
  }
  // f for everything in a list: as many as fit into a few ms, the rest when there is time again
  async row(list, f) {
    const left = [...list];
    while (left.length) await this.idle(() => { const t0 = performance.now(); let n = 0; do f(left.shift()); while (left.length && ++n < 8 && performance.now() - t0 < 5); });
  }
  // One picture of an area that nobody sees: 64 x 48 px, in the corner of the canvas, and in the same task the present one again. What the chip still
  // needs for that area is sent by it: shapes, the lamp's map, the shadow on the floor
  glance(area) { this.show(area, this.atRest(area), { view: { x: 0, y: 0, w: 64, h: 48 }, clip: { x: 0, y: 0, w: 64, h: 48 } }); this.redo(); }
  redo() { if (this.at && this.shown) this.show(this.at, this.shown, { view: this.at === this.hero && this.play.x > 0 ? this.closer(this.play.x) : null }); }

  // ---- places ------------------------------------------------------------------------------------------------------------------------
  // One size for all areas, so that nothing is made anew when the card changes its place: as wide as the page, as high as the window or as the highest
  // area with the shadow round it. The canvas is laid in shares of its area: while a window is drawn larger or smaller, it goes with the
  // poster and the card stays exactly on its place, until the picture is drawn again in the new size.
  measure() {
    const W = Math.max(1, document.documentElement.clientWidth), d = window.devicePixelRatio || 1, up = scrollY, tall = Math.max(innerHeight, this.probe.clientHeight);
    const rects = this.list.map((a) => a.slot.getBoundingClientRect());
    const w = Math.min(W, WIDEST), h = Math.ceil(Math.max(tall, ...rects.map((r) => r.height * 1.1))), on = (v) => Math.round(v * d) / d;       // on whole pixels of the screen
    this.list.forEach((a, i) => {
      const r = rects[i];
      if (!r.width || !r.height) { a.view = null; return; }
      const y = r.top + up, free = 0.1 * r.height;
      // the first screen: round the middle of the window and from its upper edge, for a card that comes nearer needs all of it
      a.X = on(clamp(a === this.hero ? W / 2 : r.left + r.width / 2, w / 2, W - w / 2) - w / 2);
      a.Y = on(a === this.hero ? Math.max(0, r.bottom + up + free - h) : y + (r.height - h) / 2);
      // where the poster is seen: browsers lay a picture on whole pixels of the screen, up to half a pixel beside its place, and the card has to
      // stand where the poster was. part: the 4:3 frame in the picture
      const [u0, v0, u1, v1] = a.part, W0 = r.width / (u1 - u0), H0 = r.height / (v1 - v0), x0 = on(r.left - u0 * W0), y0 = on(y - v0 * H0), x1 = on(r.left - u0 * W0 + W0), y1 = on(y - v0 * H0 + H0);
      a.view = { x: x0 + u0 * (x1 - x0) - a.X, y: y0 + v0 * (y1 - y0) - a.Y, w: (u1 - u0) * (x1 - x0), h: (v1 - v0) * (y1 - y0) };
      a.box = { x: r.left - a.X, y: y - a.Y, w: r.width, h: r.height };
      const pc = (v, of) => `${(v / of * 100).toFixed(4)}%`;
      a.css = { left: pc(a.X - r.left, r.width), top: pc(a.Y - y, r.height), width: pc(w, r.width), height: pc(h, r.height) };
    });
    return [w, h];
  }
  layout() {
    if (this.failed) return;
    const [w, h] = this.measure(), r = this.studio.renderer, d = Math.max(Math.min(window.devicePixelRatio || 1, 2), this.fine);
    const size = `${w} ${h} ${d}`;
    if (size !== this.size) { this.size = size; this.less = 1; this.lates = []; }                   // another window: it may try all pixels again
    const pr = Math.max(this.debug ? 0.25 : Math.min(1, d), Math.min(d, Math.sqrt(this.most / (w * h))) * this.less);
    if (w !== this.cw || h !== this.ch || pr !== this.cr) {
      // rounded, not cut off (setSize), as three.js does it with the viewport: else the picture would stand a pixel too high
      const px = (v) => (Math.round(v * pr) + 0.01) / pr;
      r.setPixelRatio(pr); r.setSize(px(w), px(h), false); this.cw = w; this.ch = h; this.cr = pr;
    }
    if (!this.at) return;
    Object.assign(this.host.style, this.at.css);
    if (this.play.where) this.play.rect = this.play.where();
    this.redo();
  }

  // ---- the exchange -------------------------------------------------------------------------------------------------------------------
  can(area) { return !!area.view && (area.pose !== 'kindred' || this.kin) && !(this.dear && area !== this.hero && !this.debug); }
  // the page has come to rest, or something has become ready
  arrive() {
    if (!this.ready || this.failed || this.areas.moving) return;
    const to = this.list.find((a) => a.slot === this.areas.now.slot);
    if (!to) return;                                             // nobody looks: the card stays as it is
    if (to === this.at) {                                        // it is here, or was about to leave: it goes on from where it is
      if (this.home) { this.home = this.to = null; this.from = this.shown; this.joined = performance.now(); }
      this.hearAgain(); this.wake(); return;
    }
    if (!this.can(to)) { if (to.pose === 'kindred') this.second(); return; }
    this.to = to;
    if (this.at && this.seen.has(this.at.slot) && !this.still) { this.home ??= { t0: performance.now(), from: this.shown, near: this.at === this.hero ? this.play.x : 0 }; this.wake(); } else this.leave();
  }
  hearAgain() { if (!this.deaf) return; this.deaf = false; this.fresh = this.display1.needsUpdate = true; }
  // the colour of a poster is Cream; another one is left behind as a picture
  same(area) { return area.colour === this.asked; }
  leave() {
    const { at: old, to } = this;
    if (!old || this.same(old)) { this.take(to); return; }
    this.show(old, this.atRest(old));
    this.keep(old).catch(() => {}).then(() => { if (!this.failed && this.to === to && this.at === old) { if (this.areas.moving) this.home = null; else this.take(to); } });
  }
  take(to) {
    const old = this.at, { host } = this;
    this.at = to; this.to = this.home = null;
    this.asOnPoster(to);
    this.hearAgain();
    Object.assign(host.style, to.css);
    if (host.parentNode !== to.slot) to.slot.append(host);
    // the first screen: its body begins at the pose of the poster by itself (body.js). In the middle of a game the card comes where the poster is, near
    if (to === this.hero) { const near = this.play.x > 0 ? this.closer(this.play.x) : null, p = near && { ...to.base, ...this.straight.p }; this.show(to, near ? { ...this.from, p } : this.from, { view: near }); this.from = null; } else this.show(to, this.from);
    clearTimeout(this.fading); host.classList.remove('is-coming');
    if (this.same(to)) to.slot.setAttribute('data-live', '');
    else {                                                       // softly, over a poster in another colour
      void host.offsetWidth; host.classList.add('is-coming');
      this.fading = setTimeout(() => { if (this.at === to && !this.failed) { to.slot.setAttribute('data-live', ''); host.classList.remove('is-coming'); } }, COMING);
    }
    if (old) old.slot.removeAttribute('data-live');
    this.wake();
  }
  // the numbers of an area as its poster has them
  atRest({ pose, base }) { return { p: base, d: null, keys: {}, leds: base.leds, two: pose === 'kindred' ? { x: MEET, turn: 0, leds: base.leds, a: 0 } : null, slid: 1, angle: 0, pushed: 0, glow: 0 }; }
  asOnPoster(area) {
    const md = this.api.model, here = md?.pose === area.pose;
    for (const k of Object.values(this.keys)) Object.assign(k, { s: { x: 0, v: 0 }, soft: false, shown: true });
    this.a2.x = this.a2.v = 0;
    this.leds.forEach((s, i) => { s.x = area.base.leds[i]; s.v = 0; }); this.leds2.forEach((s, i) => { s.x = i === 5 ? area.base.leds[5] : 0; s.v = 0; });
    this.from = this.atRest(area); this.joined = performance.now();
    if (area === this.hero) {
      this.body.rest(); this.reel = 0; this.point = null; this.swim = SWIM[0];
      Object.assign(this.slider, { x: 1, v: 0 }); Object.assign(this.glow, { x: 0, v: 0 }); this.wheel.x = this.wheel.v = 0; this.wheelGoal = 0;
      if (this.shown) this.play.x = this.still ? this.play.goal : 0;
      this.play.v = this.hush.x = this.hush.v = 0;
      this.lit = performance.now();
    }
    if (here && (md.held || md.a)) this.press('a', 'soft', true);      // somebody holds A, or the scene does
  }

  // ---- another colour --------------------------------------------------------------------------------------------------------------------
  async colour(name) {
    const cw = this.asked = COLOURWAY[name] || 'cream', st = this.studio, { card } = st;
    if (cw === 'smoke') {                                        // what is seen through the clear shell, and its programs, come first
      await card.loadBoard(this.idle).catch(() => {});
      if (!this.clear) { this.clear = true; await this.shellPrograms(card); }
    }
    if (this.failed || this.asked !== cw) return;                // another choice came after it
    const unseen = !this.at || this.areas.now.slot !== this.at.slot;       // nobody looks: no change is played
    await card.setColour(cw, { instant: unseen });
    if (st.card2) await st.card2.setColour(this.other(cw), { instant: unseen });
    if (this.failed || this.asked !== cw) return;
    if (unseen) await this.idle(() => this.redo()); else { this.wake(); await card.printed; this.wake(); }           // its print comes a little later
    await this.portraits();
  }
  async shellPrograms(card) {
    const st = this.studio, { renderer: r, scene, camera } = st;
    await this.idle(() => card.shell(true, () => { for (const m of card.mats.front ?? []) { const o = m && this.meshOf(card, m); if (o) r.compile(o, camera, scene); } }));
    await this.programs(true);
  }
  meshOf(card, m) { let found = null; card.group.traverse((o) => { if (o.material === m) found = o; }); return found; }

  // The areas without the card show it in the colour that was chosen: each gets a picture of its own in the place of its poster, drawn when the page has time
  async portraits() {
    const cw = this.asked;
    while (!this.failed && this.studio.card.changing) await later(() => {});
    for (const a of this.list) {
      if (this.failed || this.asked !== cw) return;
      if (this.same(a)) continue;
      if (cw === 'cream') { a.colour = 'cream'; a.slot.removeAttribute('data-kept'); a.kept?.remove(); a.kept = null; continue; }
      if (a === this.at || !this.can(a)) continue;
      await this.idle(() => {
        if (this.asked !== cw || a === this.at) return null;
        this.show(a, this.atRest(a));
        const done = this.keep(a);
        this.redo();
        return done;
      }).catch(() => {});
    }
  }
  // what the canvas shows now stays in the area, in the place of its poster. The picture is taken at once and handed over a little later
  async keep(area) {
    const { box: v } = area, c = this.canvas, k = c.width / this.cw, x0 = Math.max(0, Math.floor((v.x - 0.42 * v.w) * k)), y0 = Math.max(0, Math.floor((v.y - 0.1 * v.h) * k));
    const w = Math.min(c.width, Math.ceil((v.x + 1.14 * v.w) * k)) - x0, h = Math.min(c.height, Math.ceil((v.y + 1.2 * v.h) * k)) - y0, cw = this.asked;
    const picture = await createImageBitmap(c, x0, y0, w, h);
    if (this.failed) return;
    const el = area.kept ??= Object.assign(document.createElement('canvas'), { className: 'slot__kept' }), pc = (a, of) => `${(a / of * 100).toFixed(4)}%`;
    el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-own', '');
    el.width = w; el.height = h;
    el.getContext('bitmaprenderer').transferFromImageBitmap(picture);
    Object.assign(el.style, { left: pc(x0 / k - v.x, v.w), top: pc(y0 / k - v.y, v.h), width: pc(w / k, v.w), height: pc(h / k, v.h) });
    if (!el.parentNode) area.frame.insertBefore(el, area.frame.querySelector('.slot__display'));
    area.colour = cw; area.slot.setAttribute('data-kept', '');
  }

  // ---- the card's software ---------------------------------------------------------------------------------------------------------------
  // a key of the software (event `key`), and the same key under a pointer (touch.js): it is down while one of them has it
  key(name, down, source = '') {
    if (source !== 'self') { this.act(); if (down) this.played = performance.now(); }
    this.press(name, 'soft', down);
  }
  hand(name, down) { this.act(); this.press(name, 'hand', down); }
  press(name, who, down) {
    const k = this.keys[name] ??= { s: { x: 0, v: 0 }, soft: false, hand: false, shown: true };
    if (down && !k.soft && !k.hand) k.shown = false;                       // however short the press: its whole travel is seen once
    k[who] = !!down;
    this.wake();
  }
  // a click of the wheel: the software answers with the event `roller`, which turns it
  roll(steps) {
    const g = this.wheelGoal;
    this.act();
    this.api.roll?.(steps);
    if (this.wheelGoal === g) this.wheelGoal += steps * DETENT;               // it turns also where the volume ends
    this.wake();
  }
  // somebody does something: from now on every frame counts
  act() { this.acted = performance.now(); }

  // ---- places on the window (touch.js, play.js) ---------------------------------------------------------------------------------------------
  shows(slot) { return !!this.at && this.at.slot === slot && !!this.shown && !this.home && !this.failed && slot.hasAttribute('data-live'); }
  // a point of the card (m, card space) in px of the window, as it was drawn last; px for a metre at the card; the reader's eye in card space
  spot([x, y, z]) { const q = this.studio.project(this.studio.card, { x, y, z }), c = this.canvas.getBoundingClientRect(); return [c.left + q.x, c.top + q.y]; }
  scale() { const v = this.view; return Math.min(v.w, v.h * 4 / 3) * this.studio.size / CARD_W; }
  eye() { return this.studio.card.group.worldToLocal(this.studio.camera.position.clone()).normalize(); }
  onCard(x, y, slop) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) { const q = this.spot([i & 1 ? 0.0446 : -0.0446, i & 2 ? 0.0288 : -0.0288, i & 4 ? 0.0055 : -0.0055]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    return x > x0 - slop && x < x1 + slop && y > y0 - slop && y < y1 + slop;
  }
  // a key or a side part of the card is under the pointer
  keyAt(slot, x, y, finger) { return this.shows(slot) && this.touches.some((t) => t.slot === slot && !!t.find(x, y, finger)); }
  // a place in the window in px of the display (320 x 172), also beyond its edges; null when its back is turned
  toDisplay(x, y) {
    const { card, camera, vp } = this.studio, pane = card.pane, c = this.canvas.getBoundingClientRect();
    if (!vp || !pane || !c.width) return null;
    const k = this.cw / c.width, from = card.group.worldToLocal(camera.position.clone());
    const to = card.group.worldToLocal(new THREE.Vector3(((x - c.left) * k - vp.x) / vp.w * 2 - 1, 1 - ((y - c.top) * k - vp.y) / vp.h * 2, 0.5).unproject(camera)).sub(from);
    if (from.z <= pane.z || to.z >= 0) return null;
    const t = (pane.z - from.z) / to.z;
    return [(from.x + to.x * t - pane.x0) / (pane.x1 - pane.x0) * 320, (pane.y1 - from.y - to.y * t) / (pane.y1 - pane.y0) * 172];
  }
  onGlass(x, y) { const p = this.toDisplay(x, y); return !!p && p[0] > 0 && p[0] < 320 && p[1] > 0 && p[1] < 172; }
  // a finger touches the case, not a key: it gives way there
  nudge(x, y) {
    if (this.still) return;
    const o = this.spot([0, 0, 0.0055]), k = this.scale() * (this.eye().z < 0 ? -1 : 1);
    this.body.tap(clamp((x - o[0]) / k, -0.0446, 0.0446), clamp((o[1] - y) / Math.abs(k), -0.0288, 0.0288));
    this.wake();
  }
  // the arrow near the card: it leans toward it; the software hears that somebody is there
  pointer(e) {
    if (this.failed || this.areas.moving) return;
    for (const t of this.touches) t.hover(e);
    if (this.dear) return;
    if (e.pointerType === 'touch' || !this.hero || !this.shows(this.hero.slot) || this.play.goal) { if (this.point) { this.point = null; this.wake(); } return; }
    const [x, y] = this.where(e.clientX, e.clientY);
    const k = (1 - smooth(clamp((Math.abs(x) - 1.12) / 0.4))) * (1 - smooth(clamp((Math.abs(y) - 1.2) / 0.6)));
    const next = k > 0.01 ? [clamp(x, -1, 1) * k, clamp(y, -1, 1) * k] : null;
    if (!next && !this.point) return;
    this.point = next;
    if (next && performance.now() - (this.told ?? -1e9) > 60) { this.told = performance.now(); this.touched(x, y); }
    this.act(); this.wake();
  }
  // a place in the window as seen from the middle of the card at rest: its edges are at -1 and 1, y goes up
  where(px, py) {
    const r = this.hero.slot.getBoundingClientRect(), w = Math.min(r.width, r.height * 4 / 3);
    return [(px - r.left - r.width / 2 - (CENTRE[0] - 0.5) * w) / (HALFW * w), -(py - r.top - r.height / 2 - (CENTRE[1] - 0.5) * w * 0.75) / (HALFH * w)];
  }
  // the software hears where somebody is: the smiley looks there (y goes down on the display)
  touched(x, y) { this.api.touched?.(clamp(x, -1, 1), clamp(-y, -1, 1)); }
  // the middle of each key in card space, and which way it is pressed
  keyPlaces() {
    const p = this.studio.card.parts, d = p['key-dpad'].userData.rest, at = (n) => [p[n].userData.rest.x, p[n].userData.rest.y];
    this.places = { a: at('key-a'), b: at('key-b'), select: at('key-select'), start: at('key-start'), left: [d.x - 0.008, d.y], right: [d.x + 0.008, d.y], up: [d.x, d.y + 0.008], down: [d.x, d.y - 0.008] };
  }

  // ---- somebody plays (play.js) ------------------------------------------------------------------------------------------------------------
  // where: a function that says where the display has to be (x, y, w, h: px of the window while the first screen is at its upper edge); null: back
  // to its place. It is asked again when the window has another size
  near(where) {
    const q = this.play;
    q.where = where;
    if (where) q.rect = where();
    q.goal = where ? 1 : 0;
    // at once with less motion, and when the live card comes while somebody plays already: the poster is near then (flat.js)
    if (this.still || !this.shown) { q.x = q.goal; q.v = 0; }
    this.point = null; this.fresh = true;
    this.acted = performance.now(); this.wake();
  }
  // The camera looks straight at the glass: the display is a true rectangle. Where it is in the frame of that pose, shares of its width and height
  // On a phone that is held upright the picture is turned (play.rect.spin, js/deck)
  get straight() {
    const spin = this.play.rect?.spin ?? 0, levels = this.levels ??= {};
    if (levels[spin]) return levels[spin];
    const st = this.studio, b = this.hero.base, p = { ...b, yaw: 0, roll: 0, pitch: -b.el, spin }, { x0, y0, x1, y1, z } = st.card.pane, keep = [st.place, st.adrift];
    st.apply(p); st.rig.updateMatrixWorld(true); st.frame({ x: 0, y: 0, w: 1000, h: 750 });
    const a = st.project(st.card, { x: x0, y: y1, z }), c = st.project(st.card, { x: x1, y: y0, z });
    if (keep[0]) st.apply(...keep);
    return (levels[spin] = { p, u: Math.min(a.x, c.x) / 1000, v: Math.min(a.y, c.y) / 750, w: Math.abs(c.x - a.x) / 1000, h: Math.abs(c.y - a.y) / 750 });
  }
  closer(k) {
    const { rect: r } = this.play, s = this.straight, a = this.hero.view, w = r.w / s.w, b = { x: r.x - this.hero.X - s.u * w, y: r.y - this.hero.Y - s.v * w * 0.75, w };
    const u = s.u + s.w / 2, v = s.v + s.h / 2, W = a.w * (b.w / a.w) ** k;
    return { x: mix(a.x + u * a.w, b.x + u * b.w, k) - u * W, y: mix(a.y + v * a.h, b.y + v * b.w * 0.75, k) - v * W * 0.75, w: W, h: W * 0.75 };
  }

  // ---- the loop --------------------------------------------------------------------------------------------------------------------------------
  wake() {
    if (this.raf || this.paused || this.failed || !this.at || this.areas.moving) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = 0; }
    this.raf = requestAnimationFrame(this.tick);
  }
  // the processor draws, and takes long for it: nothing moves but what somebody does (no floating, no leaning to an arrow that passes)
  get dear() { return this.slow && !this.water; }
  // ms from the last picture to the next
  pace(now) {
    if (this.at !== this.hero || this.home || this.play.goal || this.play.x) return 0;
    if (now - this.acted < 900 || this.body.moves || this.touches.some((t) => t.busy)) return 0;
    if (this.slow) return this.water ? Math.max(SLOW, this.picture * 1.5) : Math.min(1000, Math.max(250, this.picture * 3));
    return this.fresh || this.stirs ? CALM : this.swim;
  }
  tick(now) {
    this.raf = 0;
    if (this.paused || this.failed || !this.at || this.areas.moving) return;
    if (!this.home && this.areas.now.slot !== this.at.slot) return;          // the reader is elsewhere
    if (this.slow && this.mark) return;                                      // the last picture is not done yet: it wakes us (probeTime)
    const wait = this.pace(now) - (now - this.drawnAt);
    if (wait > 6) { this.rest(wait); return; }
    // springs are exact for any step; a slow frame only makes a longer step (a hidden tab does not count)
    const dt = this.last ? Math.min(0.16, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    let more = false;
    try { more = this.home ? this.goHome(now) : this.update(dt, now); } catch (e) { this.fail(e); return; }
    if (!more) { this.last = 0; return; }
    const next = this.pace(now);
    if (next > 20) this.rest(next); else this.wake();
  }
  // the next picture in so many ms: a timer, then the frame after it
  rest(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => { this.timer = 0; this.wake(); }, Math.max(0, ms - 7)); }

  goHome(now) {
    const k = clamp((now - this.home.t0) / HOME);
    if (k < 1) {
      const s = smooth(k), near = this.home.near * (1 - s);
      if (this.at === this.hero) { this.play.x = near; this.play.v = 0; }
      this.show(this.at, this.between(this.home.from, this.atRest(this.at), s), { moving: true, view: near > 0 ? this.closer(near) : null });
      if (this.slow) this.probeTime();
      return true;
    }
    this.leave();
    return !!this.home;
  }

  update(dt, now) {
    const area = this.at, st = this.studio, card = st.card, md = this.api.model, still = this.still, hero = area === this.hero;
    let busy = false, moving = false, stirs = false;
    const s = { p: { ...area.base }, d: null, keys: {}, leds: null, two: null, slid: 1, angle: 0, pushed: 0, glow: 0 };

    // keys: down while the software or a pointer has them, and until their whole travel has been in a picture
    const forces = [];
    for (const [name, k] of Object.entries(this.keys)) {
      const goal = k.soft || k.hand || !k.shown ? 1 : 0;
      if (spring(k.s, goal, goal ? 55 : 32, dt, 1e-3)) stirs = true;
      const v = clamp(k.s.x);
      if (v > 0.97 && !k.shown) { k.shown = true; stirs = true; }
      s.keys[name] = v;
      if (name === 'roller') { if (v > 0.01) forces.push([WHEEL.x, WHEEL.y, 'left', v]); } else if (v > 0.01 && this.places[name]) forces.push([...this.places[name], 'in', v]);
    }

    let floats = false, view = null, lamps = null, lamps2 = null;
    if (hero) {
      // switch and wheel: their true travel, with the click of a detent
      const slid = this.slider, turn = this.wheel;
      if (spring(slid, this.push ?? (this.on ? 1 : 0), 62, dt, 1e-3)) { stirs = true; if (Math.abs(slid.v) > 0.5) forces.push([-0.0446, 0, slid.v > 0 ? 'down' : 'up', clamp(Math.abs(slid.v) / 14)]); }
      if (spring(turn, this.wheelGoal + this.reel * DETENT, 46, dt, 0.02)) { stirs = true; if (Math.abs(turn.v) > 40) forces.push([0.0446, 0, turn.v > 0 ? 'up' : 'down', clamp(Math.abs(turn.v) / 1200) * 0.6]); }
      s.slid = slid.x; s.angle = turn.x; s.pushed = s.keys.roller ?? 0;

      const b = this.body, q = this.play, w = Math.min(area.view.w, area.view.h * 4 / 3), narrow = innerWidth < 700, talks = this.page === 'talk' && !this.own;
      if (this.keys.a?.soft && this.page === 'talk' && b.back) b.face();        // who talks wants to see the display
      if (q.goal && b.back) b.face();
      // on a telephone it comes a little nearer under a finger
      const nearest = narrow ? clamp(0.92 * innerWidth / (2 * HALFW * w), 1, 1.3) : 1.08, close = talks || (narrow && now - this.played < 1500);
      if (this.slow) this.water = this.picture > (this.water ? HEAVY : HEAVY * 0.75) ? 0 : 1;
      if (!this.touches.some((t) => t.busy)) this.leans = this.point;             // under a pressed key it does not turn away
      const at = this.touches.map((t) => t.at).find(Boolean) ?? (now - this.used.wheel < 1100 ? 'wheel' : now - this.used.switch < 1100 ? 'switch' : ''), side = q.goal ? 0 : (at === 'wheel' ? 1 : at === 'switch' ? -1 : 0) * (b.back ? -1 : 1);
      if (!side !== !this.side) busy = true; this.side = side;
      // with less motion it hangs where its poster has it, and stands on the floor when it is switched off
      b.step(dt, { floats: still ? this.on : this.floats, water: q.goal ? 0 : this.water, lean: q.goal ? null : this.leans, side, forces: q.goal ? [] : forces, near: close && !q.goal ? 1 : 0, listens: talks, still });
      if (b.moves) busy = moving = true;
      if (b.stirs) stirs = true;
      floats = b.afloat && !q.goal;
      s.p = b.pose(area.base); s.d = b.drift;
      s.p.size *= 1 + (nearest - 1) * b.near.x;
      // somebody plays: straight, still, and as near as play.js wants the display
      if (q.x !== q.goal) { if (still || !spring(q, q.goal, 5.2, dt, 2e-4)) { q.x = q.goal; q.v = 0; } busy = moving = true; }
      if (q.x > 0) {
        const to = this.straight.p;
        if (s.d) { for (const k of DRIFTS) s.p[k] += s.d[k]; s.d = null; }
        for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'spin', 'size', 'tx', 'ty']) s.p[k] = mix(s.p[k], to[k], q.x);
        view = this.closer(q.x);
        // its motor runs: the whole card trembles in the hands
        const r = this.shook, t = r ? (now - r.at) / r.ms : 1;
        if (t < 1 && !still) { const a = r.force * (1 - t) * q.x; view.x += a * Math.sin((now - r.at) * 0.24); view.y += a * 0.7 * Math.cos((now - r.at) * 0.31); busy = true; } else if (r) { this.shook = null; busy = true; }
      }
      // somebody talks to the card and it is evening on the page (is-hushed): the light of the room and the lamp step back with it,
      // the pipes and the display shine
      const hush = document.documentElement.classList.contains('is-hushed') ? 1 : 0;
      if (still) this.hush.x = hush; else if (spring(this.hush, hush, 4.5, dt, 1e-3)) busy = true;
      s.p.env *= 1 - 0.52 * this.hush.x; s.p.key *= 1 - 0.26 * this.hush.x;
      // the cross of light on the back is on while the back is seen and the card is on
      if (spring(this.glow, this.on && b.faced > 96 ? 1 : 0, 5, dt, 2e-3)) busy = true;
      s.glow = clamp(this.glow.x);
      lamps = this.api.leds?.() ?? area.base.leds;
      if (now - this.lit < 1600) stirs = true;
    } else {
      // a scene: where the cards are is a matter of its clock alone
      const t = md?.pose === area.pose ? md.t : Infinity, T = md?.times[area.pose];
      if (t >= 0 && t < Infinity) busy = moving = true;
      lamps = this.lamps(md);
      if (area.pose === 'gesture') { const { near, to } = gestureAt(t, T); for (const k in to) s.p[k] = mix(s.p[k], to[k], near); if (md.lights === 'listen') busy = true; }
      if (area.pose === 'kindred') {
        const q = kindredAt(t, T);
        s.p.z += q.dz; lamps = q.leds; lamps2 = q.leds2;
        if (spring(this.a2, q.a2 ? 1 : 0, q.a2 ? 55 : 32, dt, 1e-3)) stirs = true;
        s.two = { x: q.x, turn: q.turn, leds: null, a: clamp(this.a2.x) };
      }
    }
    const light = (list, to) => list.map((l, i) => { if (spring(l, to?.[i] || 0, hero ? 16 : 30, dt, 2e-3)) stirs = true; return clamp(l.x); });
    s.leds = light(this.leds, lamps);
    if (s.two) s.two.leds = light(this.leds2, lamps2);

    if (card.update(dt)) busy = true;                                             // it changes its colour
    if (st.card2?.update(dt)) busy = true;
    // the first moments in an area: from its poster into what the scene has come to
    let out = s;
    const k = this.from && !still ? clamp((now - this.joined) / JOIN) : 1;
    if (k < 1) { out = this.between(this.from, s, smooth(k)); out.keys = s.keys; busy = moving = true; } else this.from = null;

    this.stirs = stirs;
    if (busy || stirs || floats || this.fresh || card.dirty || st.card2?.dirty || st.quick) {
      const way = floats && !busy ? this.swam(out) : 0;
      this.show(area, out, { moving, view });
      if (floats) this.swim = way > 0 ? clamp(STEP / way, ...SWIM) : SWIM[0];
      if (this.slow || (moving && this.lates && !this.home)) this.probeTime();
    }
    return busy || stirs || floats || st.quick;
  }
  // how fast the card floats: px in a ms, at its edge that moves most
  swam(s) {
    const d = s.d, was = this.drifted, now = performance.now(), k = this.scale();
    this.drifted = d && { ...d, at: now };
    if (!d || !was || now - was.at > 400) return 0;
    const e = 0.0446 * Math.PI / 180;
    return (Math.hypot(d.x - was.x, d.y - was.y) + e * Math.abs(d.roll - was.roll) + 0.25 * e * Math.abs(d.yaw - was.yaw)) * k / Math.max(1, now - was.at);
  }
  lamps(md) {
    const mode = md?.lights;
    // the five pipes under the display show the voice, from the middle outwards; the status light is on
    if (mode === 'listen') { const n = md.level * 3.2; return [...[2, 1, 0, 1, 2].map((d) => clamp(n - d * 0.95)), 1]; }
    return [0, 0, 0, 0, 0, mode === 'request' ? 1 : 0];
  }
  // from one picture to another
  between(a, b, k) {
    const p = {}, plus = (s, n) => s.p[n] + (s.d && DRIFTS.includes(n) ? s.d[n] : 0), list = (x, y) => x.map((v, i) => mix(v, y[i], k));
    for (const n of KEYS) p[n] = mix(plus(a, n), plus(b, n), k);
    const keys = {}; for (const n of new Set([...Object.keys(a.keys), ...Object.keys(b.keys)])) keys[n] = mix(a.keys[n] ?? 0, b.keys[n] ?? 0, k);
    const tooth = Math.round((a.angle - b.angle) / 20) * 20 + b.angle;                    // the wheel has a tooth every 20 degrees
    return { p, d: null, keys, leds: list(a.leds, b.leds), two: a.two && b.two ? { x: mix(a.two.x, b.two.x, k), turn: mix(a.two.turn, b.two.turn, k), leds: list(a.two.leds, b.two.leds), a: mix(a.two.a, b.two.a, k) } : b.two,
      slid: mix(a.slid, b.slid, k), angle: mix(a.angle, tooth, k), pushed: mix(a.pushed, b.pushed, k), glow: mix(a.glow, b.glow, k) };
  }

  // ---- one picture ----------------------------------------------------------------------------------------------------------------------------------
  // s: p the pose, d what the floating adds to it, keys 0..1, leds, two: the second card, slid, angle, pushed, glow: see atRest.
  // view, clip: elsewhere on the canvas than the area has it, and only a part of it
  show(area, s, { moving = false, view = null, clip = null } = {}) {
    const st = this.studio, { card, card2 } = st, set = (c, keys, leds) => {
      for (const k in c.keys) if (Math.abs(c.keys[k] - (keys[k] ?? 0)) > 1e-4) c.press(k, keys[k] ?? 0);
      if (leds.some((v, i) => Math.abs(v - c.leds[i]) > 1e-3)) c.lights(leds);
    };
    set(card, s.keys, s.leds);
    if (Math.abs(card.slid - s.slid) > 1e-4) card.slide(s.slid);
    if (Math.abs(card.angle - s.angle) > 0.01 || Math.abs(card.pushed - s.pushed) > 1e-4) card.dial(s.angle, s.pushed);
    if (Math.abs(card.glowAmount - s.glow) > 1e-3) card.glow(s.glow);
    st.holder2.visible = !!s.two && !!card2;
    if (s.two && card2) { st.second(s.two.x, s.two.turn); set(card2, { a: s.two.a }, s.two.leds); }
    st.setGround(area.ground);
    st.apply(s.p, s.d);
    st.updateShadow(moving);
    st.clear();
    st.draw(view ?? area.view, clip ?? { x: 0, y: 0, w: this.cw, h: this.ch }, this.ch);
    card.dirty = false; if (card2) card2.dirty = false;
    if (area !== this.at || clip) return;
    this.fresh = false; this.shown = s; this.view = view ?? area.view;
    this.drawnAt = performance.now(); this.pictures++;
  }

  // ---- how long a picture takes ------------------------------------------------------------------------------------------------------------------------
  // The chip is asked, not waited for: a mark behind the picture, and a look at it a little later. A chip that is late more often than not gets a third
  // fewer pixels, once, until the window has another size. Without a chip the time of a picture says how much the card may do, and the next one waits
  // for it: pictures that pile up would hold the whole page.
  probeTime() {
    if (this.mark) return;
    const { gl } = this, t0 = performance.now(), mark = this.mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!mark) return;
    gl.flush();
    const look = () => {
      if (this.failed) return;
      const ms = performance.now() - t0, done = gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED;
      if (!done && (this.slow ? ms < 3000 : ms < LATE)) { setTimeout(look, this.slow ? 16 : Math.max(4, LATE - ms)); return; }
      gl.deleteSync(mark); this.mark = null;
      if (this.slow) { this.took(ms); this.wake(); } else this.late(!done);
    };
    setTimeout(look, this.slow ? 8 : LATE);
  }
  late(yes) {
    if (!this.lates) return;
    this.lates.push(yes);
    if (this.lates.length < LATES) return;
    const many = this.lates.filter(Boolean).length > LATES / 2;
    this.lates = null;
    if (many && this.cr > 1) { this.less = 0.8; this.areas.still(() => { this.layout(); }); }
  }
  took(ms) {
    if (this.pictures < 3) return;                                              // the first ones make the programs
    this.times.push(ms);
    if (this.times.length > 5) this.times.shift();
    if (this.times.length < 3) return;
    const was = this.picture;
    this.picture = [...this.times].sort((a, b) => a - b)[this.times.length >> 1];
    if (!was || (was > HEAVY) !== (this.picture > HEAVY)) this.api.limit?.(this.picture > HEAVY ? 0 : 8);
    if (this.dear && this.at && this.at !== this.hero && !this.debug) { this.at.slot.removeAttribute('data-live'); this.at = this.shown = null; this.api.flat?.back(); }
  }

  // ---- the end ---------------------------------------------------------------------------------------------------------------------------------------------
  // An error, or the browser has taken the context away. The posters are there again in the same frame, whatever was going on; a key that a finger
  // still holds tells the software when it is let go (touch.js), and the software goes on as before.
  fail(e, lost = false) {
    if (this.failed) return;
    this.failed = true;
    if (!(e instanceof Gone)) console.warn('stage stopped:', e);
    cancelAnimationFrame(this.raf); clearTimeout(this.timer); clearTimeout(this.fading); this.raf = this.timer = 0;
    for (const t of this.touches) t.close();
    for (const a of this.list) { a.slot.removeAttribute('data-live'); a.slot.removeAttribute('data-kept'); a.kept?.remove(); }
    this.canvas?.remove(); this.probe?.remove();
    if (this.host) { this.host.classList.remove('is-coming'); document.body.append(this.host); }
    for (const off of this.offs) off?.();
    this.offs = [];
    this.api.fail();
    this.dispose();
    if (lost) this.onLost?.();
  }
  // everything of this stage is given back; hands that still hold a key let it go first
  dispose() {
    if (this.touches.some((t) => t.busy)) { setTimeout(() => this.dispose(), 400); return; }
    this.ends.abort();
    try { this.speck?.dispose(); this.studio?.dispose(); } catch { /* the context is gone */ }
  }
}
