// The stage: one WebGL canvas for the whole page, behind nothing and above the text (it takes no pointer events), in
// which the card is drawn into the rectangle of the current stage area ([data-stage], see README.md). Each area has a
// pose; the card moves between poses with slow springs, its keys with fast ones.
//
// Studio: renderer, light (light.js), the card(s), the shadow on the floor (floor.js), the framing. Used by the page
//   (Stage, below) and by tools/posters.mjs, so that a poster and the first live frame are the same picture.
// Stage: reads the stage areas while the page scrolls, blends the poses of touching areas by how much of each is
//   visible, runs the springs, follows the keys, lights, colour and display of the card's software, and
//   hands Kindred to two.js and the open view's labels to the DOM.
// The first screen: there the card is alive. It floats and yields (body.js), it is taken with the hand (touch.js), its keys,
//   power switch and wheel follow the software of the card (events key, switch, roller, float, os), also when it plays by itself.
//
// When it draws. Nothing moves, nothing is drawn: no area on screen, a hidden tab, a card at rest. While somebody uses the card
//   or a section moves: every frame. While the card only floats or plays by itself: 30 pictures a second at most; a software
//   renderer 8, and none for the floating when a picture takes longer than 120 ms (api.limit tells the software so).
//
// Framing: every pose is set in a 4:3 frame, the poster's. In an area of any shape, the frame is the largest 4:3
// rectangle that fits, centred (the poster's object-fit: contain), and the camera sees at least that frame. The picture
// itself is not cut there: with data-bleed on the area, card and shadow run on to the edges of its band (.band).
// Ground: the canvas is transparent, the studio is the CSS of the band. The stage tells every band with an area at which
// height the card stands in it (--stand-y, px from the top of the band), so that wall and floor meet behind the card.
import * as THREE from 'three';
import { Card, DETENT, WHEEL } from './card.js';
import { StudioLight, uncurve } from './light.js';
import { FloorShadow, slab } from './floor.js';
import { Kindred, KINDRED_GAP, CARD_H } from './two.js';
import { Body, HOVER, SWELL } from './body.js';
import { Touch } from './touch.js';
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
// frame's width the card's 89.2 mm take; x, y, z: where the card stands (m, to the right, up, and toward the camera); fly: 1, the
// floor stays where the upright card would stand on it, however high it floats, 0, the floor is under its lowest point; tx, ty: where
// the camera looks (m); open: 0 closed .. 1 apart; sd: the microSD card, 0 in its slot .. 1 half pulled out; env, key: the
// light of the room and of the lamp, 1 as in the stills; ground: the band (seen through the Smoke shell).
// steps: changes for a step of the section.
const BASE = { yaw: 0, pitch: 0, roll: 0, turn: 0, el: 8, size: 0.7, x: 0, y: 0, z: 0, fly: 0, tx: 0, ty: 0, open: 0, sd: 0, env: 1, key: 1 };
export const POSES = {
  // the first screen, afloat, leaning back a little: the whole front, the switch at the left side, a hint of the wheel at the right
  // one. The case takes 0.14 to 0.86 of the frame's width and 0.17 to 0.80 of its height: the page is laid out by these numbers
  // (tools/frame.mjs finds size, tx and ty for them)
  hero: { ...BASE, yaw: 3, pitch: -3, roll: -1.2, el: 8, size: 0.7046, y: HOVER, fly: 1, tx: 0.0001, ty: HOVER - 0.00115, ground: 'paper' },
  // at the left of the page, so it turns to the right: to the words and to the lamp; from step to step more to the reader. Its left
  // edge stays at 0.119 of the frame, on the margin of the text (tx)
  gesture: { ...BASE, yaw: 16, el: 8, size: 0.74, tx: -0.00031, ground: 'paper',
    steps: { talk: { yaw: 13, size: 0.75, tx: -0.00086, ty: 0.0005 }, letgo: { yaw: 9, size: 0.765, tx: -0.00171, ty: 0.001 }, page: { yaw: 6, size: 0.79, tx: -0.00312, ty: 0.002 } } },
  // turned so far that the switch at the left side is out of sight; the lamp nearer, for its face looks away from it
  asks: { ...BASE, yaw: -14, el: 6, size: 0.76, env: 1.12, key: 1.34, ground: 'greige' },
  // Kindred: the two cards lie on the table and meet top edge to top edge, across the picture from corner to corner; card 2
  // (two.js) lies beyond the seam, turned half round, so that the two half faces at the upper edges of the displays make one
  kindred: { ...BASE, pitch: -90, turn: -42, el: 40, size: 0.56, z: CARD_H / 2 + KINDRED_GAP / 2, ty: -0.004, ground: 'lilac' },
  // night: the card on its back, its upper edge to the reader, the microSD card half out
  privacy: { ...BASE, yaw: 22, pitch: -90, roll: 180, el: 27, size: 1.02, tx: -0.012, ty: -0.006, sd: 1, env: 0.62, ground: 'night' },
  inside: { ...BASE, yaw: 28, pitch: -90, el: 30, size: 0.5, ty: 0.006, ground: 'smoke' },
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
  const y = (p.fly ? -CARD_H / 2 : p.y - low) - p.ty;                        // from the point the camera looks at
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
  loadSecond(colour) {
    this.secondPromise ??= new Card({ files: this.files, colour }).load().then((c) => {
      this.card2 = c;
      this.holder2.add(c.group);
      this.body2 = this.shadow.add(slab(), c.group);
      this.placeKey = '';
      return c;
    }).catch((e) => { this.secondPromise = null; throw e; });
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

  // the card's place and turn, the camera's distance and height, from a pose (numbers as in POSES). drift: what the card does
  // beside it while it only floats (body.js): m and degrees
  apply(p, drift = null) {
    const h = this.holder, d = drift ?? { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0 };
    h.position.set(p.x + d.x, (p.y || 0) + d.y, p.z || 0);
    h.rotation.set((p.pitch + d.pitch) * D2R, (p.yaw + d.yaw) * D2R, (p.roll + d.roll) * D2R, 'YXZ');
    this.place = p; this.adrift = drift;
    this.floorAt = p.fly > 0.5 ? -CARD_H / 2 : null;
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

  // the floor under the lowest point of what stands on the stage, or where the pose has it; the shadow on the floor is drawn again
  // only when a card has moved, the lamp's shadow map also when a key has. moving: more movement follows, a quick shadow will do.
  // A card that only floats keeps its shadows: the floor blends two of them, the lamp's map goes along with it.
  updateShadow(moving = false) {
    if (this.adrift && !moving) { this.float(); return; }
    this.rig.updateMatrixWorld(true);
    const cards = this.holder2.visible ? [this.card, this.card2] : [this.card];
    const place = cards.map((c) => this.placeOf(c)).join('|') + this.floorAt, keys = cards.map((c) => this.keysOf(c)).join('|');
    if (place !== this.placeKey || (this.quick && !moving)) {
      this.placeKey = place;
      this.quick = moving;
      this.stand(cards);
      this.shadow.update(this.renderer, this.floorY, moving);
      this.keysKey = '';
    }
    if (keys !== this.keysKey) { this.keysKey = keys; this.renderer.shadowMap.needsUpdate = true; }
  }

  float() {
    const c = this.card, d = this.adrift, h = this.holder;
    this.quick = false;
    const p = this.place, middle = [p.x, p.y, p.z, p.yaw, p.pitch, p.roll].map((v) => v.toFixed(5)).join() + this.lookOf(c) + 'afloat', keys = this.keysOf(c);
    if (middle !== this.placeKey) {                    // it floats about another place than before
      this.placeKey = middle;
      this.apply(p);
      this.rig.updateMatrixWorld(true);
      this.stand([c]);
      this.shadow.pair(this.renderer, this.floorY, SWELL * 1.04);
      this.keysKey = '';
      this.apply(p, d);
    }
    this.rig.updateMatrixWorld(true);
    this.shadow.blend(d.y, d.x, d.yaw * D2R);
    c.standing(this.light.key.position, this.floorY);
    if (keys !== this.keysKey) { this.keysKey = keys; this.renderer.shadowMap.needsUpdate = true; } else this.light.carry(h.matrixWorld);
  }

  // what the shadows depend on, as short texts: place and turn, look, parts that move
  placeOf(c) { return c.group.matrixWorld.elements.map((v) => v.toFixed(5)).join() + this.lookOf(c); }
  lookOf(c) { return c.openAmount.toFixed(4) + c.pulled.toFixed(4) + c.palette.now.front.getHex() + c.palette.now.rear.getHex(); }
  keysOf(c) { return Object.values(c.keys).map((v) => v.toFixed(3)).join() + c.slid.toFixed(3) + c.pushed.toFixed(2) + (c.angle % 360).toFixed(1); }

  // floor and lamps for what stands on the stage, and what the floor sees of it
  stand(cards) {
    this.box.makeEmpty();
    for (const c of cards) this.box.union(c.bounds());
    const floor = this.floorAt ?? this.box.min.y - 0.00003;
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
    const fresh = r.shadowMap.needsUpdate;
    r.render(this.scene, this.camera);
    if (fresh) this.light.keep(this.holder.matrixWorld);
    r.setScissorTest(false);
  }

  // a point of a card (card space, metres) on the canvas (CSS px), as it was drawn last
  project(card, p, out = new THREE.Vector3()) {
    const v = this.vp;
    if (!v) return { x: 0, y: 0, z: 0 };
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
export const LABEL_LAYERS = ['front', 'keys', 'pads', 'board', 'battery', 'back'];      // the names at the open view, one for each layer
const REST = 140;                                          // ms without a scroll: the page stands still
const PICTURE = new Set(['privacy', 'inside']);             // areas that nobody can do anything with: their pictures stay
const CALM = 1000 / 30, SLOW = 1000 / 8, HEAVY = 120;      // ms from picture to picture when nobody does anything; a picture that is too dear
const CENTRE = [0.5, 0.485], HALFW = 0.36, HALFH = 0.236;     // the case of the first screen in its frame, shares of the frame's width and height (HALFH: of the width)

export class Stage {
  constructor(api, files, { onLost = null } = {}) {
    this.api = api;
    this.files = files;
    this.onLost = onLost;
    this.slots = api.slots().filter((s) => POSES[s.dataset.stage]);
    this.areas = this.slots.filter((s) => !PICTURE.has(s.dataset.stage));
    this.pin = null; this.pinTop = null; this.looked = -1e9;        // an area that stands still while its section goes by
    this.hero = this.slots.find((s) => s.dataset.stage === 'hero') ?? null;
    this.springs = Object.fromEntries(KEYS.map((k) => [k, { x: 0, v: 0 }]));
    this.ground = { r: { x: 0, v: 0 }, g: { x: 0, v: 0 }, b: { x: 0, v: 0 } };
    this.keys = {};                     // key -> { s: spring, soft: the software has it down, hand: a pointer has, at, shown }
    this.leds = Array.from({ length: 6 }, () => ({ x: 0, v: 0 }));
    // the first screen: body, switch (0 off .. 1 on), wheel (degrees), back light, what the software says
    this.body = new Body();
    this.slider = { x: 1, v: 0 }; this.push = null;
    this.wheel = { x: 0, v: 0 }; this.wheelGoal = 0; this.reel = 0;
    this.glow = { x: 0, v: 0 };
    this.on = true; this.floats = !api.still; this.page = ''; this.own = false; this.point = null;
    this.acted = -1e9; this.scrolled = -1e9; this.played = -1e9; this.lit = -1e9;
    this.hush = { x: 0, v: 0 };         // evening on the page while somebody talks
    this.used = { wheel: -1e9, switch: -1e9 };       // when they moved last: the card shows that side for a moment
    this.touches = [];
    this.chain = null;
    this.raf = 0; this.timer = 0;
    this.last = 0;
    this.drawnAt = -1e9; this.pictures = 0; this.times = []; this.picture = 0; this.water = 1;
    this.paused = document.hidden;
    this.dirty = true;
    this.lastView = '';
    this.snapNext = true;
    this.isLive = false;
    this.failed = false;
    this.ends = new AbortController();  // every listener of this stage
    this.offs = [];
    this.tick = this.tick.bind(this);
    this.wake = this.wake.bind(this);
  }

  async start() {
    const api = this.api, signal = this.ends.signal;
    const host = document.getElementById('stage');
    if (!host) throw new Error('no #stage');
    const canvas = document.createElement('canvas');
    canvas.className = 'stage__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    this.host = host;
    this.canvas = canvas;
    Object.assign(host.style, { position: 'absolute', inset: '0 auto auto 0', height: '100lvh' });
    this.pin = this.areas.find((s) => { for (let e = s; e && !e.matches('.band'); e = e.parentElement) if (getComputedStyle(e).position === 'sticky') return true; return false; }) ?? null;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    // native MSAA while the drawing stays below 4 million pixels (phones, and screens without a high ratio); above that the
    // pixels are fine enough, and four samples each would cost more than the whole card
    const antialias = innerWidth * innerHeight * ratio * ratio <= 4e6;
    // the context is made here, quietly: without WebGL2 the scene fails and the page keeps its posters (main.js)
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias, premultipliedAlpha: true, depth: true, stencil: false, preserveDrawingBuffer: false, powerPreference: 'default' });
    if (!gl) { canvas.remove(); throw new Error('no WebGL2 context'); }
    // Screens without a high ratio get one and a half pixels to theirs, as far as the 4 million go: the grooves and the
    // lettering are finer than one. Not where the processor has to draw.
    let maker = String(gl.getParameter(gl.RENDERER));
    if (/^webkit webgl$/i.test(maker)) maker = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));       // others tell at once
    this.slow = /swiftshader|llvmpipe|softpipe|basic render/i.test(maker);
    api.limit?.(this.slow ? 8 : 30);
    this.dpr = this.slow ? ratio : Math.max(ratio, 1.5);
    this.most = antialias ? 4e6 : 5.2e6;            // pixels of the drawing, at most
    this.studio = new Studio({ canvas, context: gl, pixelRatio: this.dpr, antialias, files: this.files });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.fail('context lost', true); }, { signal });
    this.layout();
    await this.studio.load();
    if (this.failed) return;
    const st = this.studio;
    this.display1 = st.setDisplay(1, api.display.canvas);
    this.offs.push(api.display.on(() => { if (this.display1) this.display1.needsUpdate = true; this.dirty = true; this.wake(); }));
    await this.colour(api.colour(), true);
    if (this.failed) return;
    this.two = new Kindred(this);
    this.labels = this.makeLabels();
    this.keyPlaces();

    // what the software of the card says
    const on = (type, fn) => this.offs.push(api.on(type, fn));
    on('key', ({ key, down, source }) => this.key(key, down, source));
    on('roller', ({ steps = 0 }) => { this.wheelGoal += steps * DETENT; this.lit = this.used.wheel = performance.now(); this.wake(); });
    on('switch', ({ on }) => { this.on = !!on; this.lit = this.used.switch = performance.now(); this.wake(); });
    on('float', ({ on }) => { this.floats = !!on && !api.still; this.wake(); });
    on('os', ({ page, own }) => { this.page = page; this.own = !!own; this.lit = performance.now(); this.wake(); });
    on('lights', () => { this.lit = performance.now(); this.wake(); });
    on('colour', ({ colour }) => this.colour(colour));
    on('display', () => this.two.displays());
    for (const type of ['kindred', 'stage']) on(type, this.wake);
    if (api.model) {
      if (api.model.kin) api.model.kin.driven = true;
      if (api.model.held || api.model.gestureA) this.key('a', true);   // the reader holds A while the card arrives
    }
    const state = api.state?.();
    if (state) { this.on = state.on !== false; this.page = state.page ?? ''; this.own = !!state.own; if (state.page === 'talk') this.key('a', true); }
    if (api.floating) this.floats = !!api.floating() && !api.still;
    this.slider.x = this.on ? 1 : 0;

    addEventListener('scroll', () => { this.scrolled = performance.now(); if (!this.timer) this.wake(); }, { passive: true, signal });
    addEventListener('resize', () => { this.layout(); this.wake(); }, { passive: true, signal });
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; this.last = 0; if (!this.paused) this.wake(); }, { signal });
    for (const s of this.slots) {
      if (s === this.hero) this.touches.push(new Touch(this, s, { sides: true, body: true, signal }));
      else if (s.dataset.stage === 'asks') this.touches.push(new Touch(this, s, { signal }));
    }
    addEventListener('pointermove', (e) => this.pointer(e), { passive: true, signal });
    document.documentElement.addEventListener('pointerleave', () => { this.point = null; this.wake(); }, { signal });

    this.veils();
    await st.warm();
    if (this.failed) return;
    // the open view and Smoke are fetched when the reader comes near them (or chooses Smoke)
    this.prefetch();
    this.wake();
  }

  // ---- geometry ------------------------------------------------------------------------------------------------------
  layout() {
    const bar = document.querySelector('[data-bar]');
    this.barH = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
    const c = this.canvas;
    this.host.style.width = `${document.documentElement.clientWidth}px`;
    c.style.left = '0';
    c.style.top = this.barH + 'px';
    c.style.width = '100%';
    c.style.height = `calc(100lvh - ${this.barH}px)`;
    const h = Math.max(1, c.clientHeight || (innerHeight - this.barH));
    const w = Math.max(1, c.clientWidth || document.documentElement.clientWidth);
    const pr = Math.min(this.dpr, Math.sqrt(this.most / (w * h)));
    if (w === this.cw && h === this.ch && pr === this.cr) return;
    this.studio.renderer.setPixelRatio(pr);
    this.studio.renderer.setSize(w, h, false);
    this.cw = w; this.ch = h; this.cr = pr; this.cx = 0; this.cy = this.barH;
    this.scrolled = -1e9;                    // the picture is gone: drawn again at once
    this.stand();
    if (this.isLive) this.veiled(this.chain ?? []);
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

  // the area with most on screen is current: between two of them both pictures are there, and nothing runs across the page
  measure() {
    const vh = innerHeight, top = this.barH;
    const items = [];
    for (const s of this.areas) {
      const r = s.getBoundingClientRect();
      if (!r.height) continue;
      const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, top));
      items.push({ s, r, vis, pose: s.dataset.stage });
    }
    const chains = items.map((it) => [it]);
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
    if (!pick || bestVis < 0.3 * Math.min(pick[0].r.height, vh - top)) return null;      // a strip at the edge of the window is no stage
    const vis = pick.filter((i) => i.vis > 0);
    const total = vis.reduce((a, i) => a + i.vis, 0);
    const w = vis.map((i) => i.vis / total);
    const view = { x: 0, y: 0, w: 0, h: 0 };
    vis.forEach((i, k) => { view.x += i.r.left * w[k]; view.y += i.r.top * w[k]; view.w += i.r.width * w[k]; view.h += i.r.height * w[k]; });
    // what may be drawn on: the area, or with data-bleed its whole band; cut by the window
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of vis) {
      const c = i.s.hasAttribute('data-bleed') ? (i.s.closest('.band') || i.s).getBoundingClientRect() : i.r;
      x0 = Math.min(x0, c.left); y0 = Math.min(y0, c.top); x1 = Math.max(x1, c.right); y1 = Math.max(y1, c.bottom);
    }
    x0 = Math.max(0, x0); y0 = Math.max(top, y0); x1 = Math.min(this.cw, x1); y1 = Math.min(vh, y1);
    return { id: id(pick), poses: pick.map((i) => i.pose), items: vis, weights: w, view, clip: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
  }

  // the canvas lies in the area it is drawn for, over the window as it stands now: from here on it goes with the page, without us
  place(m) {
    if (!m) return m;
    const { s, r } = m.items[0], h = this.host, at = `translate3d(${-r.left}px, ${-r.top}px, 0)`;
    if (h.parentNode !== s) s.appendChild(h);
    if (this.at !== at) h.style.transform = this.at = at;
    return m;
  }
  // The pinned area stands still while its section goes by: a card that is there goes on, although the page moves
  stands(now) {
    if (!this.pin) return false;
    if (now - this.looked < 80) return this.standing;
    const t = Math.round(this.pin.getBoundingClientRect().top), was = this.pinTop;
    this.looked = now; this.pinTop = t;
    return (this.standing = t === was && t > -innerHeight / 3 && t < innerHeight / 2);
  }

  // the pose of an area, with the state of its section (steps, the open view)
  poseFor(item) {
    const name = item.pose;
    const sec = item.s.closest('[data-section]');
    let p;
    if (name === 'gesture') p = poseOf('gesture', this.api.stage().pose === 'gesture' ? this.api.stage().step : null);
    else p = poseOf(name);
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

  // ---- the card's software ----------------------------------------------------------------------------------------------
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

  async colour(name, instant = false) {
    const cw = this.asked = COLOURWAY[name] || 'cream';
    if (cw === 'smoke' && !this.boarded) { this.board(); await this.boarding; }         // it is seen through the clear shell
    if (this.failed || this.asked !== cw) return;                              // another choice came after it
    await this.studio.card.setColour(cw, { instant });
    if (this.failed || this.asked !== cw) return;
    this.two?.colour(cw);
    this.stale = true;                                                      // the kept picture of the first screen shows the old one
    this.dirty = true;
    this.wake();
  }

  // the board, and the programs of the open view and of the clear shell. When it does not come, the posters stand, and it is asked
  // for again after a while
  board() {
    const { card, renderer, scene, camera } = this.studio;
    if (this.boarding || this.boarded || performance.now() < (this.again ?? 0)) return;
    this.boarding = card.warm(renderer, scene, camera, { board: true }).then(async () => {
      this.boarded = true;
      for (const c of [card, this.studio.card2]) if (c && c.wanted === 'smoke' && c.colour !== 'smoke') await c.setColour('smoke');
      this.dirty = true; this.wake();
    }).catch(() => {
      this.tries = (this.tries ?? 0) + 1; this.again = performance.now() + 8000;
      if (this.tries < 6) setTimeout(() => { if (!this.failed) this.near(); }, 8200);
    }).finally(() => { this.boarding = null; });
  }
  near() {
    if (this.failed) return;
    // nothing is made ready while the page moves
    if (performance.now() - this.scrolled < 400) { clearTimeout(this.later); this.later = setTimeout(() => this.near(), 420); return; }
    if (this.asked === 'smoke') this.board();                                // the board is seen through the clear shell only
    if (this.kinNear) this.two.ensure();
  }
  prefetch() {
    const k = document.querySelector('[data-section="kindred"]');
    const io = k && new IntersectionObserver((l) => { if (l.some((i) => i.isIntersecting)) { io.disconnect(); this.kinNear = true; this.near(); } }, { rootMargin: '200% 0px' });
    io?.observe(k);
    this.offs.push(() => io?.disconnect());
    this.near();
  }

  // While the live card is somewhere else, an area it has not reached yet shows its poster, and a poster shows how the scene ends. So
  // that the finished page is not seen before the word that begins it, the display on that poster is dark until the card is there.
  veils() {
    const gesture = this.slots.find((s) => s.dataset.stage === 'gesture'), st = this.studio, w = st.card.lensWindow;
    if (!gesture || !w) return;
    st.apply(poseOf('gesture')); st.rig.updateMatrixWorld(true); st.frame({ x: 0, y: 0, w: 400, h: 300 });
    // the window of the cover glass, its upper left corner cut, at the depth of the display
    const [cx, cy, hw, hh, r] = w, cut = 0.00229, z = new THREE.Box3().setFromObject(st.card.parts.display).getCenter(new THREE.Vector3()).applyMatrix4(st.card.group.matrixWorld.clone().invert()).z, pts = [[cx - hw, cy + hh - cut], [cx - hw + cut, cy + hh]];
    for (const [sx, sy, a] of [[1, 1, 90], [1, -1, 0], [-1, -1, -90]]) for (let k = 0; k <= 4; k++) { const t = (a - k * 22.5) * D2R; pts.push([cx + sx * (hw - r) + r * Math.cos(t), cy + sy * (hh - r) + r * Math.sin(t)]); }
    const el = this.veil = document.createElement('span');
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, { position: 'absolute', background: '#020203', pointerEvents: 'none', display: 'none', clipPath: `polygon(${pts.map(([x, y]) => { const q = st.project(st.card, { x, y, z }); return `${(q.x / 4).toFixed(2)}% ${(q.y / 3).toFixed(2)}%`; }).join(', ')})` });
    (gesture.querySelector('.slot__frame') || gesture).appendChild(el);
    this.dirty = true;
  }
  // which posters are to be seen while the card stands in `poses`
  veiled(poses) {
    for (const s of this.slots) {
      const name = s.dataset.stage, on = poses.includes(name);
      if (name === 'gesture' && this.veil) {
        if (on) { this.veil.remove(); this.veil = null; continue; }
        const r = s.getBoundingClientRect(), w = Math.min(r.width, r.height * 4 / 3);
        Object.assign(this.veil.style, { display: 'block', left: `${(r.width - w) / 2}px`, top: `${(r.height - w * 0.75) / 2}px`, width: `${w}px`, height: `${w * 0.75}px` });
      }
    }
  }

  // ---- places on the window (touch.js) -------------------------------------------------------------------------------------
  shows(slot) { return this.isLive && !this.failed && !!this.view && !!this.chain?.includes(slot.dataset.stage); }
  // a point of the card (m, card space) in px of the window, as it was drawn last; px for a metre at the card; the reader's eye in card space
  spot([x, y, z]) { const q = this.studio.project(this.studio.card, { x, y, z }), c = this.canvas.getBoundingClientRect(); return [c.left + q.x, c.top + q.y]; }
  scale() { const v = this.view; return Math.min(v.w, v.h * 4 / 3) * this.studio.size / CARD_W; }
  eye() { return this.studio.card.group.worldToLocal(this.studio.camera.position.clone()).normalize(); }
  onCard(x, y, slop) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) { const q = this.spot([i & 1 ? 0.0446 : -0.0446, i & 2 ? 0.0288 : -0.0288, i & 4 ? 0.0055 : -0.0055]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    return x > x0 - slop && x < x1 + slop && y > y0 - slop && y < y1 + slop;
  }
  // a finger touches the case, not a key: it gives way there
  nudge(x, y) {
    if (this.api.still) return;
    const o = this.spot([0, 0, 0.0055]), k = this.scale() * (this.eye().z < 0 ? -1 : 1);
    this.body.tap(clamp((x - o[0]) / k, -0.0446, 0.0446), clamp((o[1] - y) / Math.abs(k), -0.0288, 0.0288));
    this.wake();
  }
  // the arrow near the card: it leans toward it; the software hears that somebody is there
  pointer(e) {
    if (this.failed) return;
    for (const t of this.touches) t.hover(e);
    if (this.dear) return;
    if (e.pointerType === 'touch' || !this.hero || !this.shows(this.hero)) { if (this.point) { this.point = null; this.wake(); } return; }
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
    const r = this.hero.getBoundingClientRect(), w = Math.min(r.width, r.height * 4 / 3);
    return [(px - r.left - r.width / 2 - (CENTRE[0] - 0.5) * w) / (HALFW * w), -(py - r.top - r.height / 2 - (CENTRE[1] - 0.5) * w * 0.75) / (HALFH * w)];
  }
  // the software hears where somebody is: the smiley looks there (y goes down on the display)
  touched(x, y) { this.api.touched?.(clamp(x, -1, 1), clamp(-y, -1, 1)); }

  // the middle of each key in card space, and which way it is pressed
  keyPlaces() {
    const p = this.studio.card.parts, d = p['key-dpad'].userData.rest, at = (n) => [p[n].userData.rest.x, p[n].userData.rest.y];
    this.places = { a: at('key-a'), b: at('key-b'), select: at('key-select'), start: at('key-start'), left: [d.x - 0.008, d.y], right: [d.x + 0.008, d.y], up: [d.x, d.y + 0.008], down: [d.x, d.y - 0.008] };
  }

  // ---- the loop --------------------------------------------------------------------------------------------------------
  // the next picture: at once, or when it is due (a card that only floats)
  wake() {
    if (this.raf || this.paused || this.failed) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = 0; }
    this.raf = requestAnimationFrame(this.tick);
  }
  // the processor draws, and takes long for it: nothing moves but what somebody does (no floating, no leaning to an arrow that passes)
  get dear() { return this.slow && !this.water; }
  // ms from the last picture to the next
  pace(now) {
    if (!this.chain?.includes('hero') || !this.isLive) return 0;
    if (now - this.acted < 900 || this.body.moves || this.touches.some((t) => t.busy)) return 0;
    if (!this.slow) return CALM;
    return this.water ? Math.max(SLOW, this.picture * 1.5) : Math.min(1000, Math.max(250, this.picture * 3));
  }

  tick(now) {
    this.raf = 0;
    if (this.paused || this.failed) return;
    const rest = REST - (now - this.scrolled);
    if (rest > 0) {                                              // the page moves: the card goes with it as it is
      const pinned = !!this.pin && this.m?.items[0].s === this.pin;
      if (!pinned || !this.stands(now)) {
        this.last = 0; this.timer = setTimeout(() => { this.timer = 0; this.wake(); }, pinned ? Math.min(rest + 4, 90) : rest + 4);
        return;
      }
    }
    const wait = this.pace(now) - (now - this.drawnAt);
    if (wait > 4) { this.timer = setTimeout(() => { this.timer = 0; this.wake(); }, wait - 4); return; }
    // springs are exact for any step; a slow frame only makes a longer step (a hidden tab does not count)
    const dt = this.last ? Math.min(0.16, (now - this.last) / 1000) : 1 / 60;
    this.realDt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    let more = false;
    try { more = this.update(dt, now); } catch (e) { this.fail(e); return; }
    if (more) this.wake(); else this.last = 0;
  }

  update(dt, now) {
    const st = this.studio, card = st.card;
    const still = this.api.still;
    let busy = false;
    // pinned and drawn already: nothing of its place has changed
    const m = this.m = now - this.scrolled < REST && this.m?.items[0].s === this.pin ? this.m : this.place(this.measure());
    if (!m) {
      if (this.chain) { if (this.chain.includes('hero')) this.keepPicture(); this.chain = null; st.clear(); this.setLive([]); this.showLabels(null); }
      return false;
    }
    const hero = m.poses.includes('hero');
    // the first screen has gone by: its last picture stays there
    if (this.chain?.includes('hero') && !hero) { this.keepPicture(); this.reel = 0; this.point = null; }
    // a chain that shares no area with the last one: the card is there already, in its pose (no turn across the page)
    const snap = this.snapNext || !this.chain || !m.poses.some((p) => this.chain.includes(p));
    this.snapNext = false;
    this.chain = m.poses;
    // target pose: the poses of the visible areas, weighted by how much of each is visible
    const target = Object.fromEntries(KEYS.map((k) => [k, 0]));
    const gr = new THREE.Color(0, 0, 0), tmp = new THREE.Color();
    let wKindred = 0, wInside = 0, first = target;
    m.items.forEach((it, i) => {
      const p = this.poseFor(it), w = m.weights[i];
      if (snap) first = poseOf(it.pose);
      for (const k of KEYS) target[k] += p[k] * w;
      tmp.set(GROUNDS[p.ground] || GROUNDS.paper);
      gr.r += tmp.r * w; gr.g += tmp.g * w; gr.b += tmp.b * w;
      if (it.pose === 'kindred') wKindred = w;
      if (it.pose === 'inside') wInside = w;
    });
    let pose = {}, moving = false;
    for (const k of KEYS) {
      const s = this.springs[k];
      if (snap || still) { s.x = still ? target[k] : first[k]; s.v = 0; if (s.x !== target[k]) busy = moving = true; } else if (spring(s, target[k], 5.2, dt)) busy = moving = true;
      pose[k] = s.x;
    }
    for (const c of ['r', 'g', 'b']) { const s = this.ground[c]; if (snap) { s.x = gr[c]; s.v = 0; } else if (spring(s, gr[c], 5.2, dt)) busy = true; }
    st.setGround(tmp.setRGB(this.ground.r.x, this.ground.g.x, this.ground.b.x));

    // Kindred: the second card, card 1's approach, both cards' lights and A keys
    const kin = this.two.update(dt, wKindred, m, snap);
    if (kin.busy) busy = moving = true;
    pose.z += kin.dz;

    // keys: down while the software or a pointer has them, and until their whole travel has been in a picture
    const forces = [];
    let keys = false;
    for (const [name, k] of Object.entries(this.keys)) {
      const goal = k.soft || k.hand || !k.shown ? 1 : 0;
      if (spring(k.s, goal, goal ? 55 : 32, dt, 1e-3)) keys = true;
      const v = clamp(k.s.x);
      if (v > 0.97 && !k.shown) { k.shown = true; keys = true; }
      if (name === 'roller') { if (v > 0.01) forces.push([WHEEL.x, WHEEL.y, 'left', v]); continue; }
      if (name in card.keys && Math.abs(card.keys[name] - v) > 1e-4) card.press(name, v);
      if (v > 0.01 && this.places[name]) forces.push([...this.places[name], 'in', v]);
    }
    // switch and wheel: their true travel, with the click of a detent
    const slid = this.slider, on = this.push ?? (hero && !this.on ? 0 : 1);
    if (snap && !hero) { slid.x = on; slid.v = 0; } else if (spring(slid, on, 62, dt, 1e-3)) { keys = true; if (Math.abs(slid.v) > 0.5) forces.push([-0.0446, 0, slid.v > 0 ? 'down' : 'up', clamp(Math.abs(slid.v) / 14)]); }
    if (Math.abs(card.slid - slid.x) > 1e-4) card.slide(slid.x);
    const turn = this.wheel, pressed = clamp(this.keys.roller?.s.x ?? 0);
    if (spring(turn, this.wheelGoal + this.reel * DETENT, 46, dt, 0.02)) { keys = true; if (Math.abs(turn.v) > 40) forces.push([0.0446, 0, turn.v > 0 ? 'up' : 'down', clamp(Math.abs(turn.v) / 1200) * 0.6]); }
    if (Math.abs(card.angle - turn.x) > 0.01 || Math.abs(card.pushed - pressed) > 1e-4) card.dial(turn.x, pressed);
    if (keys) busy = true;

    // the first screen: the card as a body
    let drift = null, floats = false;
    if (hero) {
      const b = this.body, talks = this.page === 'talk' && !this.own;
      const w = Math.min(m.view.w, m.view.h * 4 / 3), narrow = innerWidth < 700;
      if (this.keys.a?.soft && this.page === 'talk' && b.back) b.face();        // who talks wants to see the display
      const plays = narrow && (now - this.played < 1500 || (this.page === 'play' && !this.own && now - this.played < 6000));
      const nearest = narrow ? clamp(0.92 * innerWidth / (2 * HALFW * w), 1, 1.3) : 1.08;
      if (this.slow) this.water = this.picture > (this.water ? HEAVY : HEAVY * 0.75) ? 0 : 1;
      if (!this.touches.some((t) => t.busy)) this.leans = this.point;             // under a pressed key it does not turn away
      const at = this.touches.map((t) => t.at).find(Boolean) ?? (now - this.used.wheel < 1100 ? 'wheel' : now - this.used.switch < 1100 ? 'switch' : ''), side = (at === 'wheel' ? 1 : at === 'switch' ? -1 : 0) * (b.back ? -1 : 1);
      if (!side !== !this.side) busy = true; this.side = side;
      b.step(dt, { floats: this.floats, water: this.water, lean: this.leans, side, forces, near: talks || plays ? 1 : 0, listens: talks, still });
      if (b.moves) busy = moving = true;
      if (b.stirs) busy = true;
      floats = b.afloat;
      pose = b.pose(pose); drift = b.drift;
      pose.size *= 1 + (nearest - 1) * b.near.x;
      // somebody talks to the card and it is evening on the page (is-hushed): the light of the room and the lamp step back with it,
      // the pipes and the display shine
      const hush = document.documentElement.classList.contains('is-hushed') ? 1 : 0;
      if (still) this.hush.x = hush; else if (spring(this.hush, hush, 4.5, dt, 1e-3)) busy = true;
      pose.env *= 1 - 0.52 * this.hush.x; pose.key *= 1 - 0.26 * this.hush.x;
      this.heroPose = pose;
    }
    // the cross of light on the back is on while the back is seen and the card is on
    const glow = hero && this.on && this.body.faced > 96 ? 1 : 0;
    if (snap && !hero) this.glow.x = 0; else if (spring(this.glow, glow, 5, dt, 2e-3)) busy = true;
    if (Math.abs(card.glowAmount - this.glow.x) > 1e-3) card.glow(this.glow.x);
    st.apply(pose, drift);

    // lights of card 1 (Kindred sets its own while it runs)
    const lt = kin.leds || (hero && this.api.leds ? this.api.leds() : this.ledTargets());
    let lights = false;
    for (let i = 0; i < 6; i++) if (spring(this.leds[i], lt[i] || 0, kin.leds ? 30 : 16, dt, 2e-3)) lights = true;
    const nv = this.leds.map((s) => clamp(s.x));
    if (nv.some((v, i) => Math.abs(v - card.leds[i]) > 1e-3)) card.lights(nv);
    if (lights || (hero && now - this.lit < 1600)) busy = true;
    if (!hero && this.api.model?.lights === 'listen') busy = true;   // the level moves with the voice

    if (card.update(dt)) busy = true;
    if (st.card2 && st.card2.update(dt)) busy = true;
    else if (this.stale && !busy && !hero && this.kept) this.keepPicture();       // in its new colour

    // draw when anything changed
    const viewKey = [m.view.x, m.view.y, m.view.w, m.view.h, m.clip.x, m.clip.y, m.clip.w, m.clip.h].map((v) => v.toFixed(1)).join();
    const changed = busy || floats || this.dirty || card.dirty || st.card2?.dirty || st.quick || viewKey !== this.lastView;
    if (changed) {
      const t0 = performance.now();
      this.lastView = viewKey;
      const view = { x: m.view.x - this.cx, y: m.view.y - this.cy, w: m.view.w, h: m.view.h };
      const y0 = Math.max(0, m.clip.y - this.cy), y1 = Math.min(this.ch, m.clip.y + m.clip.h - this.cy);
      const clip = { x: Math.max(0, m.clip.x - this.cx), y: y0, w: m.clip.w, h: Math.max(0, y1 - y0) };
      st.updateShadow(moving);
      st.clear();
      if (clip.h > 0 && clip.w > 0) st.draw(view, clip, this.ch);
      card.dirty = false; if (st.card2) st.card2.dirty = false;
      this.dirty = false;
      this.view = view; this.clip = clip;
      this.drawnAt = now; this.pictures++;
      if (this.slow) this.measureTime(t0);
      this.showLabels(wInside > 0.7 ? { view, clip, m, w: wInside } : null);
      if (!this.isLive) this.goLive();
      this.setLive(m.poses);
    }
    return busy || floats;
  }

  // a software renderer: what a picture costs. One pixel is read back, so that the picture is really done
  measureTime(t0) {
    if (this.pictures > 6 && this.pictures % 12) return;
    this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.pixel ??= new Uint8Array(4));
    if (this.pictures < 3) return;                                              // the first ones make the programs
    this.times.push(performance.now() - t0);
    if (this.times.length > 5) this.times.shift();
    if (this.times.length < 3) return;
    const was = this.picture;
    this.picture = [...this.times].sort((a, b) => a - b)[this.times.length >> 1];
    if (!was || (was > HEAVY) !== (this.picture > HEAVY)) this.api.limit?.(this.picture > HEAVY ? 0 : 8);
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
    if (this.kept) this.kept.style.display = poses.includes('hero') ? 'none' : '';
    this.veiled(poses);
  }

  // The first screen goes out of sight, with whatever stands on its display, turned as it was left: that picture stays in the area
  // in the place of the poster, until the card is there again. Drawn once more, whole, and copied from the canvas in the same task.
  keepPicture() {
    const slot = this.hero, st = this.studio, frame = slot?.querySelector('.slot__frame') || slot;
    if (!slot || !this.heroPose || !this.isLive) return;
    this.stale = false;
    const a = slot.getBoundingClientRect(), b = (slot.closest('.band') || slot).getBoundingClientRect();
    if (!a.width || !a.height) return;
    const x0 = Math.max(0, b.left, a.left - 0.32 * a.width), x1 = Math.min(this.cw, b.right, a.right + 0.12 * a.width);
    const y0 = Math.max(b.top, a.top), h = Math.min(this.ch, Math.min(b.bottom, a.bottom + 0.1 * a.height) - y0), w = x1 - x0;
    if (w < 1 || h < 1) return;
    const keep = [st.place, st.adrift, st.room], p = this.heroPose;
    st.setGround(new THREE.Color(GROUNDS.paper));
    st.apply(p); st.updateShadow(); st.clear();
    st.draw({ x: a.left - x0, y: a.top - y0, w: a.width, h: a.height }, { x: 0, y: 0, w, h }, this.ch);
    const c = this.kept ??= document.createElement('canvas'), k = this.canvas.width / this.cw;
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(this.canvas, 0, 0, c.width, c.height, 0, 0, c.width, c.height);
    c.setAttribute('aria-hidden', 'true');
    const f = frame.getBoundingClientRect(), pc = (v, of) => `${(v / of * 100).toFixed(4)}%`;
    Object.assign(c.style, { position: 'absolute', left: pc(x0 - f.left, f.width), top: pc(y0 - f.top, f.height), width: pc(w, f.width), height: pc(h, f.height), maxWidth: 'none', pointerEvents: 'none' });
    if (!c.parentNode) frame.appendChild(c);
    for (const n of slot.querySelectorAll('.slot__poster')) n.style.visibility = 'hidden';
    if (keep[0]) st.apply(keep[0], keep[1]);
    this.dirty = true;
  }

  // The scene ends: an error, or the browser has taken the context away. The posters are there again at once, whatever was going on;
  // a key that a finger still holds tells the software when it is let go (touch.js), and the software goes on as before.
  fail(e, lost = false) {
    if (this.failed) return;
    this.failed = true;
    console.warn('stage stopped:', e);
    cancelAnimationFrame(this.raf); clearTimeout(this.timer); this.raf = this.timer = 0;
    for (const t of this.touches) t.close();
    this.kept?.remove(); this.kept = null; this.veil?.remove(); this.veil = null;
    for (const s of this.slots) { s.removeAttribute('data-live'); for (const n of s.querySelectorAll('.slot__poster')) n.style.visibility = ''; }
    if (this.api.model?.kin) this.api.model.kin.driven = false;   // without the live card the displays play Kindred alone
    this.canvas?.remove();
    this.labels?.root.remove();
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
    try { this.studio?.dispose(); } catch { /* the context is gone */ }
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

  showLabels(state) {
    const L = this.labels;
    if (!L) return;
    const card = this.studio.card;
    const open = card.openAmount;
    if (!state || open < 0.55 || !card.boardReady) { if (L.on) { L.root.classList.remove('is-on'); L.on = false; } return; }
    L.anchors ??= card.boardReady ? card.corners(LABEL_LAYERS) : null;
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
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
