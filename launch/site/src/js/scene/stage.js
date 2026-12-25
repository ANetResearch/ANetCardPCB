// The stage: one WebGL canvas for the whole page, behind nothing and above the text (it takes no pointer events), in
// which the card is drawn into the rectangle of the current stage area ([data-stage], see README.md). Each area has a
// pose; the card moves between poses with slow springs, its keys with fast ones. Nothing moves without a reason: the
// loop runs only while something moves, and stops when nothing is to be seen (no area on screen, hidden tab).
//
// Studio: renderer, light (light.js), the card(s), the shadow on the floor (floor.js), the framing. Used by the page
//   (Stage, below) and by tools/posters.mjs, so that a poster and the first live frame are the same picture.
// Stage: reads the stage areas while the page scrolls, blends the poses of touching areas by how much of each is
//   visible, runs the springs, follows the keys, lights, colour and display of the card model (display.js), and
//   hands Kindred to two.js and the open view's labels to the DOM.
//
// Framing: every pose is set in a 4:3 frame, the poster's. In an area of any shape, the frame is the largest 4:3
// rectangle that fits, centred (the poster's object-fit: contain), and the camera sees at least that frame. The picture
// itself is not cut there: with data-bleed on the area, card and shadow run on to the edges of its band (.band).
// Ground: the canvas is transparent, the studio is the CSS of the band. The stage tells every band with an area at which
// height the card stands in it (--stand-y, px from the top of the band), so that wall and floor meet behind the card.
import * as THREE from 'three';
import { Card } from './card.js';
import { StudioLight, uncurve } from './light.js';
import { FloorShadow, slab } from './floor.js';
import { Kindred, KINDRED_GAP, CARD_H } from './two.js';
import { spring } from './spring.js';

const D2R = Math.PI / 180;
export const FOV = 22;                       // vertical field of the 4:3 frame, degrees: a long product lens
export const CARD_W = 0.0892;
// the grounds of the page (tokens.css): the Smoke shell lets them through
export const GROUNDS = { paper: '#E8E5E2', greige: '#D9D5D1', lilac: '#C9C3C7', smoke: '#8B8885', night: '#1C1B1F' };
// the page's names of the colourways -> the card's
export const COLOURWAY = { cream: 'cream', 'two-tone': 'two', 'lilac-grey': 'lilac', smoke: 'smoke' };

// Poses. yaw, pitch, roll: the card, degrees (roll in its own plane first, then pitch about x, then yaw about the
// vertical); turn: the table with everything on it, degrees; el: the camera's elevation, degrees; size: share of the
// frame's width the card's 89.2 mm take; x, z: where the card stands (m, to the right and toward the camera); tx, ty: where
// the camera looks (m); open: 0 closed .. 1 apart; sd: the microSD card, 0 in its slot .. 1 half pulled out; env, key: the
// light of the room and of the lamp, 1 as in the stills; ground: the band (seen through the Smoke shell).
// steps: changes for a step of the section.
const BASE = { yaw: 0, pitch: 0, roll: 0, turn: 0, el: 8, size: 0.7, x: 0, z: 0, tx: 0, ty: 0, open: 0, sd: 0, env: 1, key: 1 };
export const POSES = {
  hero: { ...BASE, yaw: 21, el: 9, size: 0.72, ground: 'paper' },
  // the opening while A is held, set in [data-stage-hold]: the whole card, close, turned to the reader; the light of the room
  // steps back as the ground of the page does (--hush in tokens.css), the lamp stays
  hold: { ...BASE, yaw: 9, el: 7, size: 0.92, env: 0.6, key: 0.95, ground: 'paper' },
  // at the left of the page, so it turns to the right: to the words and to the lamp; from step to step more to the reader
  gesture: { ...BASE, yaw: 16, el: 8, size: 0.74, ground: 'paper',
    steps: { talk: { yaw: 13, size: 0.75, ty: 0.0005 }, letgo: { yaw: 9, size: 0.765, ty: 0.001 }, page: { yaw: 6, size: 0.79, ty: 0.002 } } },
  asks: { ...BASE, yaw: -9, el: 6, size: 0.76, ground: 'greige' },
  // Kindred: the two cards lie on the table and meet top edge to top edge, across the picture from corner to corner; card 2
  // (two.js) lies beyond the seam, turned half round, so that the two half faces at the upper edges of the displays make one
  kindred: { ...BASE, pitch: -90, turn: -42, el: 40, size: 0.56, z: CARD_H / 2 + KINDRED_GAP / 2, ty: -0.004, ground: 'lilac' },
  // night: the card on its back, its upper edge to the reader, the microSD card half out
  privacy: { ...BASE, yaw: 22, pitch: -90, roll: 180, el: 27, size: 1.02, tx: -0.012, ty: -0.006, sd: 1, env: 0.62, ground: 'night' },
  inside: { ...BASE, yaw: 28, pitch: -90, el: 30, size: 0.44, ty: 0.006, ground: 'smoke' },
};
export const KEYS = Object.keys(BASE);
export function poseOf(name, step = null) {
  const p = POSES[name] || POSES.hero;
  return { ...p, ...(step && p.steps?.[step]) };
}

// Where a pose stands in an area of w x h px: the height (px from its top) of the floor under the middle of the card.
const HALF = [CARD_W / 2, CARD_H / 2, 0.0055];
export function standLine(p, w, h) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.pitch * D2R, p.yaw * D2R, p.roll * D2R, 'YXZ')).elements;
  const low = Math.abs(m[1]) * HALF[0] + Math.abs(m[5]) * HALF[1] + Math.abs(m[9]) * HALF[2];
  const e = p.el * D2R, t = Math.tan(FOV * D2R / 2), d = CARD_W / (2 * t * 4 / 3 * p.size);
  const y = -low - p.ty;                                                     // from the point the camera looks at
  return h / 2 - (y * Math.cos(e)) / ((d - y * Math.sin(e)) * t) * Math.min(w, h * 4 / 3) * 3 / 8;
}

export { spring };

// ---- Studio ----------------------------------------------------------------------------------------------------------
export class Studio {
  constructor({ canvas, context = undefined, pixelRatio = 1, antialias = true, files = {}, preserve = false }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: preserve, powerPreference: 'default' });
    const r = this.renderer;
    r.setPixelRatio(pixelRatio);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.CustomToneMapping;          // the curve of the stills (light.js)
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;                   // drawn again only when something has moved (updateShadow)
    r.autoClear = false;
    r.transmissionResolutionScale = 0.5;
    this.files = files;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 4 / 3, 0.02, 3);
    this.rig = new THREE.Group();
    this.scene.add(this.rig);
    this.holder = new THREE.Group();        // card 1, placed by the pose
    this.rig.add(this.holder);
    this.holder2 = new THREE.Group();       // card 2 (Kindred), placed by two.js
    this.holder2.visible = false;
    this.rig.add(this.holder2);
    this.ground = new THREE.Color();
    this.setGround(new THREE.Color(GROUNDS.paper));
    this.target = new THREE.Vector3();
    this.distance = 0.4;
    this.el = 8;
    this.box = new THREE.Box3();
    this.placeKey = this.keysKey = '';
    this.textures = [];
  }

  async load() {
    this.light = new StudioLight(this.renderer, this.scene);
    this.room = this.lamp = 1;
    this.shadow = new FloorShadow();
    this.groundOf = null;
    this.scene.add(this.shadow.object);
    this.card = new Card({ files: this.files });
    await this.card.load();
    this.holder.add(this.card.group);
    this.body1 = this.shadow.add(slab(), this.card.group);
    return this;
  }

  // the second card shares nothing but the files (THREE.Cache keeps them), so each has its own state
  async loadSecond(colour) {
    if (this.card2) return this.card2;
    this.card2 ??= new Card({ files: this.files, colour });
    this.secondPromise ??= this.card2.load().then(() => {
      this.holder2.add(this.card2.group);
      this.body2 = this.shadow.add(slab(), this.card2.group);
      this.placeKey = '';
      return this.card2;
    });
    return this.secondPromise;
  }

  setDisplay(which, canvas) {
    const card = which === 2 ? this.card2 : this.card;
    if (!card || !canvas) return null;
    const tex = new THREE.CanvasTexture(canvas);
    this.textures[which] = tex;
    card.screen(tex);
    return tex;
  }

  // the card's place and turn, the camera's distance and height, from a pose (numbers as in POSES)
  apply(p) {
    const h = this.holder;
    h.position.set(p.x, 0, p.z || 0);
    h.rotation.set(p.pitch * D2R, p.yaw * D2R, p.roll * D2R, 'YXZ');
    this.rig.rotation.y = (p.turn || 0) * D2R;
    this.card.pull(p.sd || 0);
    if (Math.abs(this.card.openAmount - p.open) > 1e-4) this.card.open(p.open < 1e-4 ? 0 : p.open);
    this.target.set(p.tx, p.ty, 0);
    const tanH = Math.tan(FOV * D2R / 2) * 4 / 3;
    this.distance = CARD_W / (2 * tanH * Math.max(0.05, p.size));
    this.size = p.size;
    this.el = p.el;
    const lamp = p.key ?? 1;
    if (Math.abs(this.room - p.env) > 1e-4 || Math.abs(this.lamp - lamp) > 1e-4) {
      this.room = p.env; this.lamp = lamp;
      this.light.strength(p.env, lamp);
    }
  }

  // c: a colour of the page. Behind the Smoke shell it is light, before the tone curve
  setGround(c) {
    if (this.groundOf?.equals(c)) return;
    this.groundOf = c.clone();
    const srgb = c.clone().convertLinearToSRGB().toArray();
    this.ground.setRGB(...uncurve(srgb));
    this.shadow?.tint(srgb);
  }

  // camera for an area (view, CSS px): the 4:3 frame is the largest that fits, centred; drawn is the part of the picture in
  // clip, which may be larger than the area
  frame(view, clip = view) {
    const fw = Math.min(view.w, view.h * 4 / 3), fh = fw * 3 / 4;
    const tanV = Math.tan(FOV * D2R / 2) * view.h / fh;
    const cam = this.camera;
    cam.fov = 2 * Math.atan(tanV) / D2R;
    const e = this.el * D2R;
    cam.position.set(0, Math.sin(e), Math.cos(e)).multiplyScalar(this.distance).add(this.target);
    cam.near = this.distance * 0.25; cam.far = this.distance * 4;
    cam.lookAt(this.target);
    cam.setViewOffset(view.w, view.h, clip.x - view.x, clip.y - view.y, clip.w, clip.h);
    cam.updateMatrixWorld();
    this.vp = clip;
  }

  // the floor under the lowest point of what stands on the stage; the shadow on the floor is drawn again only when a card
  // has moved, the lamp's shadow map also when a key has. moving: more movement follows, a quick shadow will do
  updateShadow(moving = false) {
    this.rig.updateMatrixWorld(true);
    const cards = this.holder2.visible ? [this.card, this.card2] : [this.card];
    const place = cards.map((c) => c.group.matrixWorld.elements.map((v) => v.toFixed(5)).join() + c.openAmount.toFixed(4) + c.pulled.toFixed(4) + c.palette.now.front.getHex() + c.palette.now.rear.getHex()).join('|');
    const keys = cards.map((c) => Object.values(c.keys).map((v) => v.toFixed(3)).join()).join('|');
    if (place !== this.placeKey || (this.quick && !moving)) {
      this.placeKey = place;
      this.quick = moving;
      this.box.makeEmpty();
      for (const c of cards) this.box.union(c.bounds());
      const floor = this.box.min.y - 0.00003;
      this.floorY = floor;
      this.light.aim(floor, this.box);
      for (const c of cards) c.standing(this.light.key.position, floor);
      cards.forEach((c, i) => {
        const b = i ? this.body2 : this.body1;
        // what the floor sees of the card throws light back: less from the Smoke shell, next to none from the open view,
        // whose parts let some light through between them
        const o = Math.min(1, c.openAmount * 3);
        b.front.copy(c.palette.now.front).multiplyScalar((1 - 0.7 * c.palette.smoke) * (1 - o)); b.rear.copy(c.palette.now.walls).multiplyScalar((1 - 0.6 * c.palette.smoke) * (1 - o));
        b.density = 1 - 0.5 * o; b.clear = 0.85 * c.palette.smoke;
        b.stretch.set(c.layers.screws.position.z, c.layers.lens.position.z);     // the open view: one tall body
      });
      if (this.body2) this.body2.visible = this.holder2.visible;
      this.shadow.update(this.renderer, floor, moving);
      this.keysKey = '';
    }
    if (keys !== this.keysKey) { this.keysKey = keys; this.renderer.shadowMap.needsUpdate = true; }
  }

  clear() {
    const r = this.renderer;
    r.setScissorTest(false);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, true);
  }

  // draw the area view (CSS px, origin top left of the canvas) and what lies round it, inside clip; H: the canvas height
  draw(view, clip, H) {
    const r = this.renderer;
    this.frame(view, clip);
    r.setViewport(clip.x, H - clip.y - clip.h, clip.w, clip.h);
    r.setScissor(clip.x, H - clip.y - clip.h, clip.w, clip.h);
    r.setScissorTest(true);
    r.setClearColor(this.ground, 1);        // what the Smoke shell lets through where nothing stands behind it
    const k = r.getPixelRatio() * r.transmissionResolutionScale, frame = Math.min(view.w, view.h * 4 / 3);
    for (const c of [this.card, this.card2]) {
      if (!c?.group.parent) continue;
      c.seen(this.camera, CARD_W / (this.size * frame * r.getPixelRatio()));
      if (c.palette.smoke > 0) c.blur(clip.w * k, frame * k * this.size / CARD_W);
    }
    r.render(this.scene, this.camera);
    r.setScissorTest(false);
  }

  // a point of a card (card space, metres) on the canvas (CSS px), as it was drawn last
  project(card, p, out = new THREE.Vector3()) {
    const v = this.vp;
    out.copy(p).applyMatrix4(card.group.matrixWorld).project(this.camera);
    return { x: v.x + (out.x * 0.5 + 0.5) * v.w, y: v.y + (0.5 - out.y * 0.5) * v.h, z: out.z };
  }

  async warm() {
    this.frame({ x: 0, y: 0, w: 400, h: 300 });
    await this.card.warm(this.renderer, this.scene, this.camera);
  }

  dispose() {
    this.card?.dispose(); this.card2?.dispose(); this.shadow?.dispose(); this.light?.dispose();
    this.textures.forEach((t) => t?.dispose());
    this.renderer.dispose();
  }
}

// ---- Stage ------------------------------------------------------------------------------------------------------------
const LABEL_LAYERS = ['front', 'keys', 'pads', 'board', 'battery', 'back'];

export class Stage {
  constructor(api, files) {
    this.api = api;
    this.files = files;
    this.slots = api.slots().filter((s) => POSES[s.dataset.stage]);
    this.springs = Object.fromEntries(KEYS.map((k) => [k, { x: 0, v: 0 }]));
    this.ground = { r: { x: 0, v: 0 }, g: { x: 0, v: 0 }, b: { x: 0, v: 0 } };
    this.keys = {};                     // key -> { s: spring, down, at }
    this.leds = Array.from({ length: 6 }, () => ({ x: 0, v: 0 }));
    this.hold = { x: 0, v: 0 };         // 0: the opening's own area .. 1: [data-stage-hold], while A is held
    this.chain = null;
    this.raf = 0;
    this.last = 0;
    this.paused = document.hidden;
    this.dirty = true;
    this.lastView = '';
    this.snapNext = true;
    this.isLive = false;
    this.failed = false;
    this.tick = this.tick.bind(this);
    this.wake = this.wake.bind(this);
  }

  async start() {
    const api = this.api;
    const host = document.getElementById('stage');
    if (!host) throw new Error('no #stage');
    THREE.Cache.enabled = true;
    const canvas = document.createElement('canvas');
    canvas.className = 'stage__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    this.host = host;
    this.canvas = canvas;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    // native MSAA while the drawing stays below 4 million pixels (phones, and screens without a high ratio); above that the
    // pixels are fine enough, and four samples each would cost more than the whole card
    const antialias = innerWidth * innerHeight * ratio * ratio <= 4e6;
    // the context is made here, quietly: without WebGL2 the scene fails and the page keeps its posters (main.js)
    const gl = canvas.getContext('webgl2', { alpha: true, antialias, premultipliedAlpha: true, depth: true, stencil: false, preserveDrawingBuffer: false, powerPreference: 'default' });
    if (!gl) { canvas.remove(); throw new Error('no WebGL2 context'); }
    // Screens without a high ratio get one and a half pixels to theirs, as far as the 4 million go: the grooves and the
    // lettering are finer than one. Not where the processor has to draw.
    const slow = /swiftshader|llvmpipe|softpipe|basic render/i.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) || '');
    this.dpr = slow ? ratio : Math.max(ratio, 1.5);
    this.most = antialias ? 4e6 : 5.2e6;            // pixels of the drawing, at most
    this.studio = new Studio({ canvas, context: gl, pixelRatio: this.dpr, antialias, files: this.files });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fail('context lost'); });
    this.layout();
    await this.studio.load();
    const st = this.studio;
    this.display1 = st.setDisplay(1, api.display.canvas);
    api.display.on(() => { if (this.display1) this.display1.needsUpdate = true; this.dirty = true; this.wake(); });
    await st.card.setColour(COLOURWAY[api.colour()] || 'cream', { instant: true });
    this.two = new Kindred(this);
    this.labels = this.makeLabels();

    // the card model's events
    api.on('key', ({ key, down }) => this.key(key, down));
    api.on('lights', () => this.wake());
    api.on('colour', ({ colour }) => this.colour(colour));
    api.on('display', () => this.two.displays());
    api.on('kindred', () => this.wake());
    api.on('stage', () => this.wake());
    api.on('zoom', () => this.wake());
    if (api.model) {
      api.model.kin.driven = true;
      if (api.model.held || api.model.gestureA) this.key('a', true);   // the reader holds A while the card arrives
    }

    addEventListener('scroll', this.wake, { passive: true });
    addEventListener('resize', () => { this.layout(); this.wake(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; if (!this.paused) this.wake(); });
    this.pointer();

    await st.warm();
    // the open view and Smoke are fetched when the reader comes near them (or chooses Smoke)
    this.prefetch();
    this.wake();
  }

  // ---- geometry ------------------------------------------------------------------------------------------------------
  layout() {
    const bar = document.querySelector('[data-bar]');
    this.barH = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
    const c = this.canvas;
    c.style.left = '0';
    c.style.top = this.barH + 'px';
    c.style.width = '100%';
    c.style.height = `calc(100lvh - ${this.barH}px)`;
    const h = Math.max(1, c.clientHeight || (innerHeight - this.barH));
    const w = Math.max(1, c.clientWidth || document.documentElement.clientWidth);
    const pr = Math.min(this.dpr, Math.sqrt(this.most / (w * h)));
    this.studio.renderer.setPixelRatio(pr);
    this.studio.renderer.setSize(w, h, false);
    this.cw = w; this.ch = h; this.cx = 0; this.cy = this.barH;
    this.stand();
    this.dirty = true;
  }

  // the ground of the bands: at which height the card stands in each (px from the top of the band)
  stand() {
    for (const s of this.slots) {
      const band = s.closest('.band');
      if (!band || getComputedStyle(s).position === 'sticky') continue;
      const r = s.getBoundingClientRect();
      if (r.height) band.style.setProperty('--stand-y', `${Math.round(r.top - band.getBoundingClientRect().top + standLine(poseOf(s.dataset.stage), r.width, r.height))}px`);
    }
  }

  // visible areas, grouped in chains of areas that touch; the chain with most on screen is current
  measure() {
    const vh = innerHeight, top = this.barH;
    const items = [];
    for (const s of this.slots) {
      let r = s.getBoundingClientRect();
      if (!r.height) continue;
      const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, top));
      const area = r;
      // while A is held the opening's area grows into the place the page keeps for it
      if (s.dataset.stage === 'hero' && this.hold.x > 1e-4) {
        const h = this.holdRect(s), k = this.hold.x;
        if (h) { const l = (a, b) => a + (b - a) * k; r = rect(l(r.left, h.left), l(r.top, h.top), l(r.width, h.width), l(r.height, h.height)); }
      }
      items.push({ s, r, area, vis, pose: s.dataset.stage });
    }
    items.sort((a, b) => a.area.top - b.area.top);
    const chains = [];
    for (const it of items) {
      const last = chains[chains.length - 1];
      const prev = last && last[last.length - 1];
      if (prev && Math.abs(it.area.top - prev.area.bottom) < 2 && Math.abs(it.area.left - prev.area.left) < 2) last.push(it); else chains.push([it]);
    }
    let best = null, bestVis = 0, cur = null, curVis = 0;
    const id = (ch) => ch.map((i) => i.pose).join('+');
    for (const ch of chains) {
      const v = ch.reduce((a, i) => a + i.vis, 0);
      if (v > bestVis) { bestVis = v; best = ch; }
      if (this.chain && ch.some((i) => this.chain.includes(i.pose))) { cur = ch; curVis = v; }
    }
    // hysteresis: stay with the chain on screen unless another has clearly more
    let pick = best;
    if (cur && curVis > 0 && best !== cur && bestVis < curVis + 24) pick = cur;
    if (!pick || bestVis <= 0) return null;
    const vis = pick.filter((i) => i.vis > 0);
    const total = vis.reduce((a, i) => a + i.vis, 0);
    const w = vis.map((i) => i.vis / total);
    const view = { x: 0, y: 0, w: 0, h: 0 };
    vis.forEach((i, k) => { view.x += i.r.left * w[k]; view.y += i.r.top * w[k]; view.w += i.r.width * w[k]; view.h += i.r.height * w[k]; });
    // what may be drawn on: the area, or with data-bleed its whole band; cut by the window
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of vis) {
      const c = i.s.hasAttribute('data-bleed') ? (i.s.closest('.band') || i.s).getBoundingClientRect() : i.area;
      x0 = Math.min(x0, c.left); y0 = Math.min(y0, c.top); x1 = Math.max(x1, c.right); y1 = Math.max(y1, c.bottom);
    }
    x0 = Math.max(0, x0); y0 = Math.max(top, y0); x1 = Math.min(this.cw, x1); y1 = Math.min(vh, y1);
    return { id: id(pick), poses: pick.map((i) => i.pose), items: vis, weights: w, view, clip: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
  }
  holdRect(slot) {
    const h = slot.closest('.band')?.querySelector('[data-stage-hold]')?.getBoundingClientRect();
    return h && h.width > 1 && h.height > 1 ? h : null;
  }

  // the pose of an area, with the state of its section (steps, the open view)
  poseFor(item) {
    const name = item.pose;
    const sec = item.s.closest('[data-section]');
    let p;
    if (name === 'gesture') p = poseOf('gesture', this.api.stage().pose === 'gesture' ? this.api.stage().step : null);
    else p = poseOf(name);
    if (name === 'hero' && this.held) p = poseOf('hold');
    if (name === 'inside') {
      const full = getComputedStyle(item.s).position !== 'sticky';
      let f;
      if (full) {
        // the open view across the window (wide screens): it opens as the area rises into view, all names on the picture
        const r = item.r, vh = innerHeight;
        const prog = clamp((vh - r.top) / Math.max(1, Math.min(r.height, vh - this.barH)));
        f = 5 * smooth(clamp((prog - 0.3) / 0.55));
        p = { ...p, open: smooth(clamp((prog - 0.3) / 0.45)) };
        this.insideAll = true;
      } else {
        f = this.stepIndex(sec);
        p = { ...p, open: smooth(clamp(f / 1.6)) };       // closed at the first step, apart from the third on
        this.insideAll = false;
      }
      // narrow areas: the open card stands a little to the left, so that the name of the part fits on the right. Closed, it
      // takes less room than its layers: the camera begins nearer and draws back while it opens
      const r = item.r.width, open = p.open;
      const size = r < 600 ? p.size * 0.92 : r < 900 ? Math.min(p.size, 0.44) : p.size;
      p.size = size * (1 + (r < 900 ? 0.55 : 0.2) * (1 - open));
      if (r < 900) p.tx += (r < 600 ? 0.15 : 0.1) * CARD_W / size * open;
      this.insideStep = f;
    }
    return p;
  }

  // where the reader is among the steps of a section, as a fractional index (0 = first step)
  stepIndex(sec) {
    const steps = sec ? [...sec.querySelectorAll('[data-stage-step]')] : [];
    if (!steps.length) return 0;
    const mid = innerHeight * 0.55;
    const c = steps.map((el) => { const r = el.getBoundingClientRect(); return (r.top + r.bottom) / 2; });
    if (mid <= c[0]) return 0;
    for (let i = 0; i < c.length - 1; i++) if (mid <= c[i + 1]) return i + (mid - c[i]) / (c[i + 1] - c[i]);
    return c.length - 1;
  }

  // ---- events of the card model --------------------------------------------------------------------------------------
  key(key, down) {
    const k = this.keys[key] ??= { s: { x: 0, v: 0 }, down: false, at: 0, until: 0 };
    if (down) { k.down = true; k.at = performance.now(); }
    else { k.down = false; k.until = Math.max(performance.now(), k.at + 110); }   // a click shows its travel
    this.wake();
  }

  async colour(name) {
    const cw = COLOURWAY[name] || 'cream';
    const st = this.studio;
    if (cw === 'smoke' && !st.card.boardReady) await st.card.loadBoard().catch(() => null);
    await st.card.setColour(cw);
    this.two.colour(cw);
    this.dirty = true;
    this.wake();
  }

  prefetch() {
    const near = () => {
      const sec = document.querySelector('[data-section="privacy"]') || document.querySelector('[data-section="inside"]');
      if (!sec) return;
      if (sec.getBoundingClientRect().top < innerHeight * 3 && !this.studio.card.boardPromise) {
        this.studio.card.loadBoard().then(() => this.studio.card.warm(this.studio.renderer, this.studio.scene, this.studio.camera, { board: true })).then(() => { this.dirty = true; this.wake(); }).catch(() => null);
      }
      const kin = document.querySelector('[data-section="kindred"]');
      if (kin && kin.getBoundingClientRect().top < innerHeight * 2.5) this.two.ensure();
    };
    addEventListener('scroll', near, { passive: true });
    near();
  }

  // ---- the loop --------------------------------------------------------------------------------------------------------
  wake() {
    if (this.raf || this.paused || this.failed) return;
    this.raf = requestAnimationFrame(this.tick);
  }

  tick(now) {
    this.raf = 0;
    if (this.paused || this.failed) return;
    // springs are exact for any step; a slow frame only makes a longer step (a hidden tab does not count)
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60;
    this.realDt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    let busy = false;
    try { busy = this.update(dt, now); } catch (e) { this.fail(e); return; }
    if (busy) this.wake(); else this.last = 0;
  }

  update(dt, now) {
    const st = this.studio;
    const still = this.api.still;
    let busy = false;
    // While A is held the card comes close, into [data-stage-hold]; without that place it stays where it is.
    const hero = this.slots.find((s) => s.dataset.stage === 'hero');
    this.held = !!(this.api.model?.heroZoom && hero && this.holdRect(hero));
    if (this.snapNext || still) { this.hold.x = +this.held; this.hold.v = 0; } else if (spring(this.hold, +this.held, 5.2, dt)) busy = true;
    const m = this.measure();
    if (!m) {
      if (this.chain) { this.chain = null; st.clear(); this.setLive([]); this.showLabels(null); }
      return false;
    }
    // a chain that shares no area with the last one: the card is there already, in its pose (no turn across the page)
    const snap = this.snapNext || !this.chain || !m.poses.some((p) => this.chain.includes(p));
    this.snapNext = false;
    this.chain = m.poses;
    // target pose: the poses of the visible areas, weighted by how much of each is visible
    const target = Object.fromEntries(KEYS.map((k) => [k, 0]));
    const gr = new THREE.Color(0, 0, 0), tmp = new THREE.Color();
    let wKindred = 0, wInside = 0;
    m.items.forEach((it, i) => {
      const p = this.poseFor(it), w = m.weights[i];
      for (const k of KEYS) target[k] += p[k] * w;
      tmp.set(GROUNDS[p.ground] || GROUNDS.paper);
      gr.r += tmp.r * w; gr.g += tmp.g * w; gr.b += tmp.b * w;
      if (it.pose === 'kindred') wKindred = w;
      if (it.pose === 'inside') wInside = w;
    });
    const pose = {};
    let moving = false;
    for (const k of KEYS) {
      const s = this.springs[k];
      if (snap || still) { s.x = target[k]; s.v = 0; } else if (spring(s, target[k], 5.2, dt)) busy = moving = true;
      pose[k] = s.x;
    }
    for (const c of ['r', 'g', 'b']) { const s = this.ground[c]; if (snap) { s.x = gr[c]; s.v = 0; } else if (spring(s, gr[c], 5.2, dt)) busy = true; }
    st.setGround(tmp.setRGB(this.ground.r.x, this.ground.g.x, this.ground.b.x));

    // Kindred: the second card, card 1's approach, both cards' lights and A keys
    const kin = this.two.update(dt, wKindred, m, snap);
    if (kin.busy) busy = moving = true;
    pose.z += kin.dz;
    st.apply(pose);

    // keys
    for (const [key, k] of Object.entries(this.keys)) {
      const goal = k.down || performance.now() < k.until ? 1 : 0;
      if (performance.now() < k.until) busy = true;
      const moving = spring(k.s, goal, goal ? 55 : 32, dt);
      if (moving) busy = true;
      const v = clamp(k.s.x);
      if (key in st.card.keys && Math.abs(st.card.keys[key] - v) > 1e-4) st.card.press(key, v);
    }
    // lights of card 1 (Kindred sets its own while it runs)
    const lt = kin.leds || this.ledTargets();
    let lchanged = false;
    for (let i = 0; i < 6; i++) { if (spring(this.leds[i], lt[i], kin.leds ? 30 : 16, dt)) { busy = true; } lchanged = true; }
    if (lchanged) {
      const cur = st.card.leds;
      const nv = this.leds.map((s) => clamp(s.x));
      if (nv.some((v, i) => Math.abs(v - cur[i]) > 1e-3)) st.card.lights(nv);
    }
    if (this.api.model?.lights === 'listen') busy = true;   // the level moves with the voice

    if (st.card.update(dt)) busy = true;
    if (st.card2 && st.card2.update(dt)) busy = true;

    // draw when anything changed
    const viewKey = [m.view.x, m.view.y, m.view.w, m.view.h, m.clip.x, m.clip.y, m.clip.w, m.clip.h].map((v) => v.toFixed(1)).join();
    const changed = busy || this.dirty || st.card.dirty || st.card2?.dirty || st.quick || viewKey !== this.lastView;
    if (changed) {
      this.lastView = viewKey;
      const view = { x: m.view.x - this.cx, y: m.view.y - this.cy, w: m.view.w, h: m.view.h };
      const y0 = Math.max(0, m.clip.y - this.cy), y1 = Math.min(this.ch, m.clip.y + m.clip.h - this.cy);
      const clip = { x: Math.max(0, m.clip.x - this.cx), y: y0, w: m.clip.w, h: Math.max(0, y1 - y0) };
      st.updateShadow(moving);
      st.clear();
      if (clip.h > 0 && clip.w > 0) st.draw(view, clip, this.ch);
      st.card.dirty = false; if (st.card2) st.card2.dirty = false;
      this.dirty = false;
      this.view = view; this.clip = clip;
      this.showLabels(wInside > 0.7 ? { view, clip, m, w: wInside } : null);
      if (!this.isLive) this.goLive();
      this.setLive(m.poses);
    }
    return busy;
  }

  ledTargets() {
    const md = this.api.model;
    const mode = md ? md.lights : this.api.lights();
    const l = md ? md.level : 0.5;
    if (mode === 'listen') {
      // the five pipes under the display show the voice, from the middle outwards; the status light is on
      const n = l * 3.2;
      const v = [2, 1, 0, 1, 2].map((d) => clamp(n - d * 0.95));
      return [...v, 1];
    }
    if (mode === 'request') return [0, 0, 0, 0, 0, 1];
    if (mode === 'kindred') return [0, 0, 0, 0, 0, 0.8];
    return [0, 0, 0, 0, 0, 0];
  }

  // ---- live and posters --------------------------------------------------------------------------------------------------
  goLive() {
    this.isLive = true;
    this.stand();                       // the fonts are there by now, and the bands have their height
    this.api.live();
  }
  // the areas the live card covers lose their poster (the crossfade); the others show it again at once
  setLive(poses) {
    const key = poses.join('+');
    if (key === this.liveKey) return;
    this.liveKey = key;
    for (const s of this.slots) {
      const on = poses.includes(s.dataset.stage);
      if (on && !s.hasAttribute('data-live')) s.setAttribute('data-live', '');
      else if (!on && s.hasAttribute('data-live')) s.removeAttribute('data-live');
    }
  }

  fail(e) {
    if (this.failed) return;
    this.failed = true;
    console.warn('stage stopped:', e);
    cancelAnimationFrame(this.raf);
    for (const s of this.slots) s.removeAttribute('data-live');
    if (this.api.model) this.api.model.kin.driven = false;   // without the live card the displays play Kindred alone
    this.canvas?.remove();
    this.labels?.root.remove();
    this.api.fail();
  }

  // ---- the open view's labels ----------------------------------------------------------------------------------------------
  // The names of the parts (read from the page, so in the reader's language) in a column right of the open card, each
  // with a hairline to its part. Names keep at least one line apart; the line bends to reach them. Where the area is
  // narrow, only the name of the current step is shown.
  makeLabels() {
    const names = [...document.querySelectorAll('[data-section="inside"] .part__name')].map((n) => n.textContent.trim());
    if (!names.length) return null;
    const NS = 'http://www.w3.org/2000/svg';
    const root = document.createElement('div');
    root.className = 'stage__labels';
    root.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'stage__leads');
    root.appendChild(svg);
    const items = names.slice(0, LABEL_LAYERS.length).map((name, i) => {
      const el = document.createElement('span');
      el.className = 'stage__label';
      el.textContent = name;
      root.appendChild(el);
      const path = document.createElementNS(NS, 'path');
      svg.appendChild(path);
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('r', '2.5');
      svg.appendChild(dot);
      return { el, path, dot, layer: LABEL_LAYERS[i] };
    });
    this.host.appendChild(root);
    return { root, svg, items, anchors: null };
  }

  // anchors: on each layer, in card space at rest
  labelAnchors() {
    const card = this.studio.card;
    if (!card.boardReady) return null;
    const out = {};
    const box = new THREE.Box3(), inv = new THREE.Matrix4();
    card.group.updateMatrixWorld(true);
    inv.copy(card.group.matrixWorld).invert();
    for (const layer of LABEL_LAYERS) {
      const g = card.layers[layer];
      if (!g) continue;
      box.makeEmpty();
      const z0 = g.position.z;
      g.position.z = 0; g.updateMatrixWorld(true);
      g.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); } });
      g.position.z = z0; g.updateMatrixWorld(true);
      if (box.isEmpty()) continue;
      // the near right corner of the layer's top: the open card lies on its back, its lower edge toward the reader,
      // so that corner of every layer is seen between the gaps
      const w = box.max.x - box.min.x, h = box.max.y - box.min.y;
      out[layer] = new THREE.Vector3(box.max.x - w * 0.1, box.min.y + h * 0.12, box.max.z);
    }
    return out;
  }

  showLabels(state) {
    const L = this.labels;
    if (!L) return;
    const card = this.studio.card;
    const open = card.openAmount;
    if (!state || open < 0.55 || !card.boardReady) { if (L.on) { L.root.classList.remove('is-on'); L.on = false; } return; }
    L.anchors ??= this.labelAnchors();
    if (!L.anchors) return;
    const { view, clip } = state;
    // with all names on the picture (wide screens) none is singled out; on phones the current step's name is
    const cur = this.insideAll ? -1 : Math.min(L.items.length - 1, Math.round(this.insideStep ?? 0));
    const pts = L.items.map((it) => {
      const a = L.anchors[it.layer];
      if (!a) return null;
      const p = a.clone(); p.z += card.layers[it.layer].position.z;
      const q = this.studio.project(card, p);
      return { x: this.cx + q.x, y: this.cy + q.y };
    });
    const vx = this.cx + view.x;
    const maxX = Math.max(...pts.filter(Boolean).map((p) => p.x));
    // the front lies nearest to the camera and reaches farther than the rest: no name begins on it
    const side = this.cx + Math.max(...[-1, 1].map((y) => this.studio.project(card, { x: CARD_W / 2, y: y * CARD_H / 2, z: card.layers.front.position.z }).x));
    L.widths ??= L.items.map((it) => it.el.getBoundingClientRect().width + 6);
    const wMax = Math.max(...L.widths);
    // the names keep at least a gutter from the window's edge
    const gutter = L.gutter ??= parseFloat(getComputedStyle(document.querySelector('.wrap, .split') || document.body).paddingLeft) || 24;
    const edge = Math.min(vx + view.w, innerWidth - gutter);
    let colX = Math.max(maxX + 34, side + 10);
    const narrow = !this.insideAll && colX + wMax > edge;
    if (narrow) colX = Math.min(maxX + 22, edge - L.widths[cur]);
    // names one line apart at least, in the order of their parts from top to bottom
    const shown = L.items.map((it, i) => ({ i, p: pts[i] })).filter((o) => o.p && (!narrow || o.i === cur)).sort((a, b) => a.p.y - b.p.y);
    const gap = 27;
    shown.forEach((o, k) => { o.y = k ? Math.max(o.p.y, shown[k - 1].y + gap) : o.p.y; });
    const spill = shown.length ? shown[shown.length - 1].y - (pts.filter(Boolean).reduce((m, p) => Math.max(m, p.y), -Infinity) + gap * 0.5) : 0;
    if (spill > 0) shown.forEach((o) => { o.y -= spill / 2; });
    const top = this.cy + clip.y, bottom = this.cy + clip.y + clip.h;
    L.root.style.clipPath = `inset(${top}px ${innerWidth - (this.cx + clip.x + clip.w)}px ${innerHeight - bottom}px ${this.cx + clip.x}px)`;
    const on = new Set(shown.map((o) => o.i));
    L.items.forEach((it, i) => {
      const vis = on.has(i);
      it.el.classList.toggle('is-shown', vis);
      it.el.classList.toggle('is-current', i === cur);
      it.path.style.opacity = it.dot.style.opacity = vis ? '' : '0';
    });
    for (const o of shown) {
      const it = L.items[o.i], p = o.p;
      it.el.style.transform = `translate(${Math.round(colX)}px, ${Math.round(o.y)}px) translateY(-50%)`;
      const bx = colX - 14;
      it.path.setAttribute('d', `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${Math.max(p.x + 4, bx - Math.abs(o.y - p.y) * 0.6).toFixed(1)} ${p.y.toFixed(1)}L${bx.toFixed(1)} ${o.y.toFixed(1)}L${(colX - 5).toFixed(1)} ${o.y.toFixed(1)}`);
      it.dot.setAttribute('cx', p.x.toFixed(1)); it.dot.setAttribute('cy', p.y.toFixed(1));
    }
    L.root.style.setProperty('--w', clamp((state.w - 0.7) / 0.25).toFixed(3));
    if (!L.on) { L.root.classList.add('is-on'); L.on = true; }
  }

  // ---- keys of the 3D card: press them with the pointer -----------------------------------------------------------------
  pointer() {
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const names = { 'key-a': 'a', 'key-b': 'b', 'key-dpad': 'dpad', 'key-select': 'select', 'key-start': 'start' };
    const hit = (e, slot) => {
      if (!this.isLive || !this.view || !this.chain?.includes(slot.dataset.stage)) return null;
      const v = this.clip;
      const x = e.clientX - this.cx, y = e.clientY - this.cy;
      ndc.set(((x - v.x) / v.w) * 2 - 1, -(((y - v.y) / v.h) * 2 - 1));
      this.studio.frame(this.view, v);
      ray.setFromCamera(ndc, this.studio.camera);
      const card = this.studio.card;
      const targets = Object.keys(names).map((n) => card.parts[n]).filter(Boolean);
      const h = ray.intersectObjects(targets, true)[0];
      if (!h) return null;
      let o = h.object; while (o && !names[o.name]) o = o.parent;
      if (!o) return null;
      let k = names[o.name];
      if (k === 'dpad') {
        const local = o.worldToLocal(h.point.clone());
        k = Math.abs(local.x) > Math.abs(local.y) ? (local.x > 0 ? 'right' : 'left') : (local.y > 0 ? 'up' : 'down');
      }
      return k;
    };
    for (const slot of this.slots) {
      const pose = slot.dataset.stage;
      if (pose !== 'hero' && pose !== 'asks') continue;
      let held = null, pid = null;
      slot.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || held) return;
        const k = hit(e, slot);
        if (!k || (pose === 'hero' && k !== 'a')) return;
        held = k; pid = e.pointerId;
        try { slot.setPointerCapture(pid); } catch { /* old browser */ }
        this.api.press(k, true);
      });
      const end = (e) => { if (!held || e.pointerId !== pid) return; const k = held; held = null; this.api.press(k, false); };
      slot.addEventListener('pointerup', end);
      slot.addEventListener('pointercancel', end);
      slot.addEventListener('lostpointercapture', end);
      let raf = 0, last = null;
      slot.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || raf) return;
        last = e;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const k = hit(last, slot);
          slot.style.cursor = k && (pose !== 'hero' || k === 'a') ? 'pointer' : '';
        });
      });
    }
  }
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
