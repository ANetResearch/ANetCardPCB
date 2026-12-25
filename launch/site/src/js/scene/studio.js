// The studio of the card: renderer, light (light.js), the card or the two cards, the shadow on the floor (floor.js), the framing. The page draws
// with it (stage.js), and tools/posters.mjs makes the pictures of the page with it: so a poster and the live card are the same picture.
//
// Framing: every pose is set in a 4:3 frame, the poster's. In an area of any shape the frame is the largest 4:3 rectangle that fits, centred (the
// poster's object-fit: contain), and the camera sees at least that frame. The picture itself is not cut there: card and shadow run on.
// Ground: the picture is transparent, the studio is the CSS of the band.
import * as THREE from 'three';
import { Card } from './card.js';
import { StudioLight, uncurve } from './light.js';
import { FloorShadow, slab } from './floor.js';
import { HOVER, SWELL } from './body.js';
import { KINDRED_GAP, CARD_H } from './scenes.js';

const D2R = Math.PI / 180;
export const FOV = 22;                       // vertical field of the 4:3 frame, degrees: a long product lens
export const CARD_W = 0.0892;
// the grounds of the page (tokens.css): the Smoke shell lets them through
export const GROUNDS = { paper: '#E8E5E2', greige: '#D9D5D1', lilac: '#C9C3C7', smoke: '#8B8885', night: '#1C1B1F' };
// the page's names of the colourways -> the card's
export const COLOURWAY = { cream: 'cream', obsidian: 'obsidian', gauge: 'gauge', indigo: 'indigo', panel: 'panel', sage: 'sage', sand: 'sand', 'lilac-grey': 'lilac', lemon: 'lemon' };

// Poses. yaw, pitch, roll: the card, degrees (roll in its own plane first, then pitch about x, then yaw about the
// vertical); turn: the table with everything on it, degrees; spin: the whole picture, lamp and floor included, degrees clockwise; el: the camera's elevation, degrees; size: share of the
// frame's width the card's 89.2 mm take; x, y, z: where the card stands (m, to the right, up, and toward the camera); fly: 1, the
// floor stays where the upright card would stand on it, however high it floats, 0, the floor is under its lowest point; tx, ty: where
// the camera looks (m); open: 0 closed .. 1 apart; sd: the microSD card, 0 in its slot .. 1 half pulled out; env, key: the
// light of the room and of the lamp, 1 as in the stills; ground: the band (seen through the Smoke shell); leds: the six lights as on the poster.
const BASE = { yaw: 0, pitch: 0, roll: 0, turn: 0, spin: 0, el: 8, size: 0.7, x: 0, y: 0, z: 0, fly: 0, tx: 0, ty: 0, open: 0, sd: 0, env: 1, key: 1 };
const DARK = [0, 0, 0, 0, 0, 0];
export const POSES = {
  // the first screen, afloat, leaning back a little: the whole front, the switch at the left side, a hint of the wheel at the right
  // one. The case takes 0.14 to 0.86 of the frame's width and 0.17 to 0.80 of its height: the page is laid out by these numbers
  // (tools/frame.mjs finds size, tx and ty for them)
  hero: { ...BASE, yaw: 3, pitch: -3, roll: -1.2, el: 8, size: 0.7046, y: HOVER, fly: 1, tx: 0.0001, ty: HOVER - 0.00115, ground: 'paper', leds: DARK },
  // at the left of the page, so it turns to the right: to the words and to the lamp
  gesture: { ...BASE, yaw: 16, el: 8, size: 0.74, tx: -0.00031, ground: 'paper', leds: DARK },
  // turned so far that the switch at the left side is out of sight; the lamp nearer, for its face looks away from it
  asks: { ...BASE, yaw: -14, el: 6, size: 0.76, env: 1.12, key: 1.34, ground: 'greige', leds: [0, 0, 0, 0, 0, 1] },
  // Kindred: the two cards lie on the table and meet top edge to top edge, across the picture from corner to corner; card 2
  // lies beyond the seam, turned half round, so that the two half faces at the upper edges of the displays make one (scenes.js)
  kindred: { ...BASE, pitch: -90, turn: -42, el: 40, size: 0.56, z: CARD_H / 2 + KINDRED_GAP / 2, ty: -0.004, ground: 'lilac', leds: [0, 0, 0, 0, 0, 0.8] },
  // night: the card on its back, its upper edge to the reader, the microSD card half out
  privacy: { ...BASE, yaw: 22, pitch: -90, roll: 180, el: 27, size: 1.02, tx: -0.012, ty: -0.006, sd: 1, env: 0.62, ground: 'night', leds: DARK },
  // the open view: the layers one above the other
  inside: { ...BASE, yaw: 28, pitch: -90, el: 30, size: 0.5, ty: 0.006, open: 1, ground: 'smoke', leds: DARK },
};
export const KEYS = Object.keys(BASE);
export const poseOf = (name) => ({ ...(POSES[name] ?? POSES.hero) });
// what the names at the open view mean, one for each layer
export const LABEL_LAYERS = ['front', 'keys', 'pads', 'board', 'battery', 'back'];

// Where a pose stands in an area of w x h px: the height (px from its top) of the floor under the middle of the card.
const HALF = [CARD_W / 2, CARD_H / 2, 0.0055];
export function standLine(p, w, h) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.pitch * D2R, p.yaw * D2R, p.roll * D2R, 'YXZ')).elements;
  const low = Math.abs(m[1]) * HALF[0] + Math.abs(m[5]) * HALF[1] + Math.abs(m[9]) * HALF[2];
  const e = p.el * D2R, t = Math.tan(FOV * D2R / 2), d = CARD_W / (2 * t * 4 / 3 * p.size);
  const y = (p.fly ? -CARD_H / 2 : p.y - low) - p.ty;                        // from the point the camera looks at
  return h / 2 - (y * Math.cos(e)) / ((d - y * Math.sin(e)) * t) * Math.min(w, h * 4 / 3) * 3 / 8;
}

// ---- Studio ----------------------------------------------------------------------------------------------------------
export class Studio {
  constructor({ canvas, context = undefined, pixelRatio = 1, antialias = true, files = {}, preserve = false, through = Infinity }) {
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
    this.files = files;
    this.through = through;                           // pixels, at most, of the picture that is seen through the Smoke shell
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 4 / 3, 0.02, 3);
    this.rig = new THREE.Group();
    this.scene.add(this.rig);
    this.holder = new THREE.Group();        // card 1, placed by the pose
    this.rig.add(this.holder);
    this.holder2 = new THREE.Group();       // card 2 (Kindred), placed by second()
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

  // idle: runs a piece of work when there is time (stage.js); without it everything is done at once
  async load(idle = (f) => f()) {
    const card = this.card = new Card({ files: this.files }), made = card.load(idle);
    made.catch(() => {});                                 // it is asked again below
    await idle(() => { this.light = new StudioLight(this.renderer, this.scene); this.room = this.lamp = 1; });
    await idle(() => { this.shadow = new FloorShadow(); this.groundOf = null; this.scene.add(this.shadow.object); });
    await made;
    this.holder.add(card.group);
    this.body1 = this.shadow.add(slab(), card.group);
    return this;
  }

  // The second card is made from the first one's model: nothing is loaded or unpacked again, and both share their geometry on the chip. Each
  // has materials of its own
  loadSecond(colour, idle = undefined) {
    this.secondPromise ??= new Card({ files: this.files, colour, like: this.card }).load(idle).then((c) => {
      this.card2 = c;
      this.holder2.add(c.group);
      this.body2 = this.shadow.add(slab(), c.group);
      this.placeKey = '';
      return c;
    }).catch((e) => { this.secondPromise = null; throw e; });
    return this.secondPromise;
  }
  // where card 2 lies: x beyond the seam (m, to its middle), turned in the table's plane by so many degrees more than the half turn
  second(x, turn = 0) { this.holder2.position.set(0, 0, -x); this.holder2.rotation.set(-90 * D2R, 0, (180 + turn) * D2R, 'YXZ'); }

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
    this.el = p.el; this.spin = p.spin || 0;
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
    // The areas of the live card are 4:3. A browser lays their posters on whole pixels, which draws them wider or higher by a thousandth: so does this
    const r = view.h * 4 / 3 / view.w, k = Math.abs(r - 1) < 0.01 ? r : 1, w = view.w * k;
    const fw = Math.min(w, view.h * 4 / 3), fh = fw * 3 / 4;
    const tanV = Math.tan(FOV * D2R / 2) * view.h / fh;
    const cam = this.camera;
    cam.fov = 2 * Math.atan(tanV) / D2R;
    const e = this.el * D2R;
    cam.position.set(0, Math.sin(e), Math.cos(e)).multiplyScalar(this.distance).add(this.target);
    cam.near = this.distance * 0.25; cam.far = this.distance * 4;
    cam.lookAt(this.target);
    if (this.spin) cam.rotateZ(this.spin * D2R);
    cam.setViewOffset(w, view.h, (clip.x - view.x) * k, clip.y - view.y, clip.w * k, clip.h);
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
    // what is seen through the Smoke shell is blurred by 0.2 mm: it is drawn at half the size, and no larger than `through`
    const pr = r.getPixelRatio(), frame = Math.min(view.w, view.h * 4 / 3), k = pr * (r.transmissionResolutionScale = Math.min(0.5, Math.sqrt(this.through / (clip.w * clip.h * pr * pr))));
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

  dispose() {
    this.card?.dispose(); this.card2?.dispose(); this.shadow?.dispose(); this.light?.dispose();
    this.textures.forEach((t) => t?.dispose());
    this.renderer.dispose();
  }
}
