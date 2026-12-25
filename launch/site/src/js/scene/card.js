// The card on the page: case.glb (shell, bezel, cover glass, light pipes, screws, keys with their pivots, side roller,
// microSD card, display) with print.png (lettering and the light cross), and on demand board.glb (the R30 board with
// its parts, battery, speaker, rubber pads). open() and setColour('smoke') load the board.
//
//   const card = new Card({ files: { case: '…/case.glb', board: '…/board.glb', print: '…/print.png' } });
//   await card.load(); scene.add(card.group);
//   card.setColour('lilac');            // a look of materials.js (COLOURWAYS), 0.6 s change driven by update()
//   card.press('a', 1);                 // 'a' 'b' 'select' 'start' 1.0 mm down; 'up' 'down' 'left' 'right' rock the cross
//   card.slide(1);                      // the power switch at the left side: 0 OFF (up) .. 1 ON (down)
//   card.dial(24, 0);                   // the wheel at the right side: turned by degrees (+ = its rim goes up), pressed in 0..1
//   card.lights([0, .5, 1, .5, 0, 1]);  // five pipes under the display from left to right, then the status light
//   card.screen(canvasTexture);         // the 320 x 172 display (or a multiple); null = off
//   card.open(0.4);                     // 0 closed .. 1 apart: front, keys, pads, board, battery, back
//   card.glow(1);                       // light cross on the back
//   loop: const busy = card.update(dt); render when busy || card.dirty, then set card.dirty = false.
//   new Card({ files, colour, like: card }) is a second one of the same model; card.dispose() at the end.
//
// Frame of card.group: metres, x to the right, y up, z out of the display; origin in the middle of the case box
// (89.2 x 57.6 x 11.0 mm). The card never moves card.group itself: place, turn and scale it from outside.
// The light the materials are made for: light.js; the shadow on the floor: floor.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { COLOURWAYS, Palette, makeMaterial, applySmoke } from './materials.js';

export { COLOURWAYS };

const SLOT = {
  front: 'front', rear: 'rear', bezel: 'bezel', lens: 'lens', 'key-dpad': 'dpad', 'key-a': 'ab', 'key-b': 'ab',
  'key-select': 'ss', 'key-start': 'ss', 'ss-base': 'ss', slider: 'slider', lights: 'clear', screws: 'screw', usb: 'metal',
  'usb-tongue': 'black', jack: 'black', display: 'display', module: 'module',
  battery: 'battery', speaker: 'speaker', 'pad-dpad': 'rubber', 'pad-ab': 'rubber', 'sd-card': 'sd', roller: 'roller', wheel: 'roller',
  inserts: 'brass', 'front-inner': 'front', 'rear-inner': 'rear', core: 'core',
};
// layers of the open view, from the front to the back
const LAYER = {
  lens: 'lens', bezel: 'bezel', front: 'front', 'front-inner': 'front', lights: 'front', slider: 'front', inserts: 'front',
  'key-dpad': 'keys', 'key-a': 'keys', 'key-b': 'keys',
  'ss-base': 'pads', 'key-select': 'pads', 'key-start': 'pads', pads: 'pads',
  display: 'board', module: 'board', usb: 'board', 'usb-tongue': 'board', jack: 'board', board: 'board', 'sd-card': 'board', roller: 'board', wheel: 'board',
  battery: 'battery', speaker: 'battery', rear: 'back', 'rear-inner': 'back', core: 'back', screws: 'screws',
};
// distance along z at open(1), metres, and the share of t before the layer starts to move. The outer layers lead, so
// nothing passes through anything. Clear gaps at open(1): lens-bezel 4 mm, bezel-front 5, front-keys 10 (the shell
// covers the keys, so the gap must let a camera from above see them), keys-pads 9, pads-board 7, board-battery 7,
// battery-back 7, back-screws 6
const OPEN = {
  lens: [0.0515, 0], bezel: [0.046, 0], front: [0.040, 0], keys: [0.0165, 0.14], pads: [0.0075, 0.26], board: [0, 0],
  battery: [-0.011, 0.16], back: [-0.022, 0.06], screws: [-0.038, 0],
};
// parts of the board layer that are seen with the case closed
const OUTSIDE = new Set(['display', 'module', 'usb', 'usb-tongue', 'jack', 'sd-card', 'roller', 'wheel']);
// the microSD card: a millimetre inside the edge when it is in (the case data has it 0.33 mm proud), 8.5 of its 15 mm out when it is
// half pulled out, 12 mm in the open view
const SD_IN = -0.0014, SD_HALF = 0.0085, SD_OUT = 0.012;
const HALF_D = 0.0055;                // half the depth of the case
const ROUND = { a: 'key-a', b: 'key-b', select: 'key-select', start: 'key-start' };
const TRAVEL = 0.001;                 // round keys: 1.0 mm down
const TILT = THREE.MathUtils.degToRad(3), DPAD_DROP = 0.00018;   // cross key: rocks 3 degrees about its centre
// The power switch: one cap that slides 1.5 mm along the left side (docs/topics/enclosure.rst); the design data have it at its
// upper end, OFF. The wheel at the right side: the dial of the encoder SIQ-02FVS3, 2 mm thick, its axis through the case from
// front to back, 15 detents of 24 degrees, 0.5 mm of push toward the middle of the case; 18 teeth, 20 degrees apart, so every
// detent is seen. Place and radius from the board (geometry.json, data.roller), teeth and travel from the maker's drawing.
export const SLIDE = 0.0015, DETENT = 24, PUSH = 0.0005;
export const WHEEL = { x: 0.038947, y: 0.00147, z: -0.003, r: 0.0072, half: 0.001 };
function wheelGeometry({ r, half } = WHEEL) {
  const D = Math.PI / 180, pts = [], c = 0.00027;                      // c: the chamfer of both edges
  for (let i = 0; i < 18; i++) {
    const a = i * 20, k = 1.47e-3, m = r * Math.cos(7.6 * D) + Math.sqrt(k * k - (r * Math.sin(7.6 * D)) ** 2);      // the hollow: an arc about m
    for (const t of [-2.4, 2.4]) pts.push([(a + t) * D, r]);
    for (let j = 1; j < 6; j++) { const w = -0.71 + 1.42 * j / 6, x = m - k * Math.cos(w), y = k * Math.sin(w); pts.push([(a + 10) * D + Math.atan2(y, x), Math.hypot(x, y)]); }
  }
  const n = pts.length, rings = [[-half, -c], [-half + c, 0], [half - c, 0], [half, -c]], pos = [], idx = [];
  for (const [z, d] of rings) for (const [a, l] of pts) pos.push((l + d) * Math.cos(a), (l + d) * Math.sin(a), z);
  pos.push(0, 0, -half, 0, 0, half);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (let q = 0; q < 3; q++) idx.push(q * n + i, q * n + j, (q + 1) * n + i, q * n + j, (q + 1) * n + j, (q + 1) * n + i);
    idx.push(4 * n, j, i, 4 * n + 1, 3 * n + i, 3 * n + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose();       // moulded, with clear edges
  return flat;
}

// The shell comes without its inside (that lies in board.glb), the keys without their undersides: in the lamp's shadow map
// the outer faces stand in for them, moved a little away from the lamp so that they do not shade themselves.
const HOLLOW = new Set(['front', 'rear', 'bezel', 'dpad', 'ab', 'ss', 'clear']);
const shellDepth = new THREE.MeshDepthMaterial({ polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 16 });

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// One part of the board finds its colours by a second set of coordinates, and its first one is not used: with one set it has the same program as
// the other parts
function oneSet(scene) {
  scene.traverse(({ geometry: g, material: m }) => {
    if (!g?.attributes.uv1 || m.map?.channel !== 1) return;
    g.setAttribute('uv', g.attributes.uv1); g.deleteAttribute('uv1');
    for (const k of ['map', 'roughnessMap', 'metalnessMap']) if (m[k]) m[k].channel = 0;
  });
  return scene;
}

export class Card {
  // like: another card, whose model is used again
  constructor({ files = {}, colour = 'cream', anisotropy = 4, like = null } = {}) {
    const base = new URL('assets/models/', document.baseURI);
    this.files = { case: new URL('case.glb', base).href, board: new URL('board.glb', base).href, print: new URL('print.png', base).href, ...files };
    this.group = new THREE.Group();
    this.group.name = 'card';
    this.model = new THREE.Group();
    this.group.add(this.model);
    this.layers = {};
    for (const k of Object.keys(OPEN)) { const g = new THREE.Group(); g.name = 'layer-' + k; this.layers[k] = g; this.model.add(g); }
    this.parts = {};
    this.mats = {};                   // slot -> [materials]
    this.boardMats = [];
    this.palette = new Palette(colour);
    this.wanted = colour;
    this.art = { want: null, shown: null, on: 0, next: null, tex: null };          // the print of the look (paint)
    this.anisotropy = anisotropy;
    this.like = like;
    this.keys = { a: 0, b: 0, select: 0, start: 0, up: 0, down: 0, left: 0, right: 0 };
    this.openAmount = 0;
    this.pulled = 0;
    this.slid = 1;                    // the power switch: 0 OFF .. 1 ON
    this.angle = 0; this.pushed = 0;  // the wheel
    this.behind = false;
    this.glowAmount = 0;
    this.leds = [0, 0, 0, 0, 0, 0];
    this.dirty = true;
    this.boardPromise = null;
    this.boardReady = false;
    this.loader = like?.loader ?? new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    this.blank = new THREE.DataTexture(new Uint8Array([4, 4, 5, 255]), 1, 1);
    this.blank.colorSpace = THREE.SRGBColorSpace;
    this.blank.needsUpdate = true;
  }

  // The model: read from the files once and kept as it was in them (source), then made into this card, in pieces that are done when there is
  // time (idle(f): runs f and tells when it has; stage.js). The parts of a second card are the same geometry with materials of their own.
  async load(idle = (f) => f()) {
    const src = this.source = this.like?.source ?? await this.read();
    this.print = src.print;
    this.extras = src.extras;
    await this.adopt(src.scene.clone(true), idle);
    await idle(() => this.finish(src));
    return this;
  }
  async read() {
    const [gltf, print] = await Promise.all([this.loader.loadAsync(this.files.case), new THREE.TextureLoader().loadAsync(this.files.print)]);
    print.flipY = false;
    print.colorSpace = THREE.NoColorSpace;
    print.anisotropy = this.anisotropy;
    return { scene: gltf.scene, print, extras: gltf.scene.userData || {}, board: null, made: null };
  }
  finish(src) {
    const ex = src.extras;
    this.addWheel();
    const decals = ex.print?.decals ?? [];
    for (const m of this.mats.front ?? []) this.setDecals(m, decals.filter((d) => d.face === 'front' || d.face === 'left'));
    for (const m of this.mats.rear ?? []) this.setDecals(m, decals.filter((d) => d.face === 'back'));
    for (const m of [...(this.mats.clear ?? []), ...(this.mats.front ?? [])]) (ex.leds ?? []).forEach((p, i) => m.userData.u.uLedPos.value[i].set(p[0], p[1]));
    for (const m of this.mats.display ?? []) m.map = this.blank;
    // what is measured on the model, once for all cards: the window of the glass, the display behind it, the room under the glass, the outline
    const made = src.made ??= { pane: this.displayPane(), window: this.windowOnDisplay(ex.lensWindow), cavity: this.cavity(), outline: this.outline() }, { window: win, cavity: cav, outline: out } = made;
    this.pane = made.pane; this.lensWindow = win;
    if (cav) for (const m of this.mats.front ?? []) m.userData.u.uCavity.value.fromArray(cav);
    if (out) { for (const m of [...(this.mats.front ?? []), ...(this.mats.rear ?? [])]) m.userData.u.uOutline.value.fromArray(out); this.insides(out); }
    // the arrow on the microSD card: in the middle of what is seen of it when it is half out
    const sd = this.parts['sd-card']?.children.find((o) => o.isMesh);
    if (sd) { sd.geometry.computeBoundingBox(); const b = sd.geometry.boundingBox.clone().applyMatrix4(sd.material.userData.u.uRest.value); sd.material.userData.u.uMark.value.set((b.min.x + b.max.x) / 2, b.max.y - 0.0052); }
    // the grooves in the face lie round the keys
    const at = (n) => this.parts[n]?.userData.rest;
    for (const m of this.mats.front ?? []) {
      const u = m.userData.u;
      if (at('key-dpad')) u.uRing.value.set(at('key-dpad').x, at('key-dpad').y, 0.0123, 0.0003);
      if (at('key-a') && at('key-b')) u.uField.value.set(at('key-a').x, at('key-a').y, at('key-b').x, at('key-b').y);
    }
    for (const m of this.mats.lens ?? []) if (this.lensWindow) { m.userData.u.uWin.value.fromArray(this.lensWindow); m.userData.u.uWinR.value = this.lensWindow[4]; }
    this.applyPalette();
    this.applyKeys();
    this.applySides();
    this.applyOpen();
  }

  // the wheel is made here, from the drawing of the encoder: it is a disc with teeth, no mesh has to be loaded for it
  addWheel() {
    const o = new THREE.Mesh(wheelGeometry(), makeMaterial('roller')), h = new THREE.Object3D();
    o.castShadow = o.receiveShadow = true;
    h.name = 'wheel'; h.position.set(WHEEL.x, WHEEL.y, WHEEL.z); h.userData.rest = h.position.clone(); h.add(o);
    (this.mats.roller ??= []).push(o.material);
    this.layers.board.add(h); this.parts.wheel = h;
  }

  // a part in card space at rest
  boxOf(name) {
    const mesh = this.parts[name]?.children.find((o) => o.isMesh);
    if (!mesh) return null;
    mesh.geometry.computeBoundingBox();
    this.group.updateMatrixWorld(true);
    return mesh.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().copy(this.group.matrixWorld).invert().multiply(mesh.matrixWorld));
  }
  // the picture of the display: x0, y0 its lower left, x1, y1 its upper right corner, z its height; top: the face of the glass over it
  displayPane() { const b = this.boxOf('display'), g = this.boxOf('lens'); return b && { x0: b.min.x, y0: b.min.y, x1: b.max.x, y1: b.max.y, z: b.max.z, top: g?.max.z ?? b.max.z }; }

  // The window of the black print on the cover glass, held to the display picture: the lens drawing's window is 0.17 mm
  // taller than the display, and through that strip the light wall of the case was seen (a bright rim inside the window).
  // [cx, cy, half width, half height, radius] in metres, card space at rest.
  windowOnDisplay(lw) {
    if (!lw) return null;
    const b = this.boxOf('display');
    if (!b) return lw;
    const inset = 0.00004;
    const x0 = Math.max(lw[0] - lw[2], b.min.x + inset), x1 = Math.min(lw[0] + lw[2], b.max.x - inset);
    const y0 = Math.max(lw[1] - lw[3], b.min.y + inset), y1 = Math.min(lw[1] + lw[3], b.max.y - inset);
    if (x1 <= x0 || y1 <= y0) return lw;
    return [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, lw[4]];
  }

  // the card's outline in card space at rest [cx, cy, half width, half height] (the front shell's extent)
  outline() {
    const front = this.parts.front;
    if (!front) return null;
    const box = new THREE.Box3();
    this.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    front.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); } });
    if (box.isEmpty()) return null;
    return [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.max.x - box.min.x) / 2, (box.max.y - box.min.y) / 2];
  }

  // Which corners of a part lie inside the closed case, 0..1 (aDeep; SET_BACK in materials.js): half a millimetre or more from its
  // surface, whose edges are rounded; for a camera before the card (x) and one behind it (y). Grooves and holes begin at the surface
  // of the side that is seen; of the other side only what really looks outward is outside, not the walls that end there (the seam of
  // the shells, the holes of the screws). Not for the parts that reach out: keys, lights, glass, switch, wheel
  insides([cx, cy, w, h]) {
    const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), share = (d) => Math.min(255, Math.max(0, (d - 0.00042) / 0.00013 * 255));
    for (const name of ['front', 'rear', 'usb', 'usb-tongue', 'jack', 'roller', 'ss-base', 'screws', 'sd-card']) this.parts[name]?.traverse((o) => {
      if (!o.isMesh || o.geometry.attributes.aDeep) return;
      const p = o.geometry.attributes.position, q = o.geometry.attributes.normal, d = new Uint8Array(p.count * 2), rest = o.material.userData.u.uRest.value;
      nm.getNormalMatrix(rest);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(rest); n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize();
        // from the outline, and which way it looks there: corners of 6 mm, one corner cut
        const x = v.x - cx, y = v.y - cy, qx = Math.abs(x) - w + 0.006, qy = Math.abs(y) - h + 0.006, mx = Math.max(qx, 0), my = Math.max(qy, 0), l = Math.hypot(mx, my);
        const cut = (y - h - x - w + 0.01109) * Math.SQRT1_2, round = l + Math.min(Math.max(qx, qy), 0) - 0.006, side = -Math.max(round, cut);
        const out = (cut > round ? (n.y - n.x) * Math.SQRT1_2 : l > 0 ? (n.x * Math.sign(x) * mx + n.y * Math.sign(y) * my) / l : qx > qy ? n.x * Math.sign(x) : n.y * Math.sign(y));
        // from the rounded surface towards one face, and whether the corner looks the way the surface does
        const from = (face, r, nz) => { const a = r - side, b = r - face; if (a > 0 && b > 0) { const k = Math.hypot(a, b); return [r - k, (out * a + nz * b) / k]; } return side < face ? [side, out] : [face, nz]; };
        const [front, looksF] = from(HALF_D - v.z, 0.0022, n.z), [rear, looksR] = from(HALF_D + v.z, 0.0016, -n.z);
        d[i * 2] = share(looksR > 0.75 ? Math.min(front, rear) : front); d[i * 2 + 1] = share(looksF > 0.75 ? Math.min(front, rear) : rear);
      }
      o.geometry.setAttribute('aDeep', new THREE.BufferAttribute(d, 2, true));
    });
  }

  // the outline of the cover glass in card space at rest [cx, cy, half width, half height]: below it the shell is in the dark
  cavity() {
    const lens = this.parts.lens;
    if (!lens) return null;
    const box = new THREE.Box3();
    this.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    lens.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); } });
    if (box.isEmpty()) return null;
    return [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.max.x - box.min.x) / 2, (box.max.y - box.min.y) / 2];
  }

  // where the names of the open view take hold: a point on each layer, card space at rest (add the layer's position). The near right
  // corner of its top: the open card lies on its back, its lower edge toward the reader, so that corner of every layer is seen between the gaps
  corners(names) {
    const out = {}, box = new THREE.Box3(), inv = new THREE.Matrix4();
    this.group.updateMatrixWorld(true);
    inv.copy(this.group.matrixWorld).invert();
    for (const name of names) {
      const g = this.layers[name];
      if (!g) continue;
      box.makeEmpty();
      const z0 = g.position.z;
      g.position.z = 0; g.updateMatrixWorld(true);
      g.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); } });
      g.position.z = z0; g.updateMatrixWorld(true);
      if (!box.isEmpty()) out[name] = new THREE.Vector3(box.max.x - (box.max.x - box.min.x) * 0.1, box.min.y + (box.max.y - box.min.y) * 0.12, box.max.z);
    }
    return out;
  }

  // meshes of a GLB -> materials of the card, pivots for the keys, layers of the open view
  async adopt(root, idle = (f) => f()) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), meshes = [];
    root.traverse((o) => { if (o.isMesh) meshes.push(o); });
    const half = Math.ceil(meshes.length / 2);
    await idle(() => this.take(meshes.slice(0, half), inv));
    await idle(() => this.take(meshes.slice(half), inv));
  }
  take(meshes, inv) {
    for (const o of meshes) {
      const name = o.name.replace(/_\d+$/, '');
      const slot = SLOT[name] ?? null;              // parts of the board keep the materials of their GLB
      const rest = inv.clone().multiply(o.matrixWorld);
      if (slot) {
        const old = o.material;
        const m = makeMaterial(slot);
        // the occlusion map is read without mip levels: its islands are magnified on the page, and smaller levels would
        // mix the space between the islands into thin and steep triangles (dark specks at the edges)
        if (old?.aoMap) {
          const ao = old.aoMap;
          if (ao.minFilter !== THREE.LinearFilter || ao.generateMipmaps) { ao.minFilter = THREE.LinearFilter; ao.generateMipmaps = false; ao.needsUpdate = true; }
          ao.anisotropy = 1;
          ao.format = THREE.RedFormat;                    // one channel is read: a quarter of the memory
          m.aoMap = ao;
        }
        if (m.userData.u) m.userData.u.uRest.value.copy(rest);
        old?.dispose();
        o.material = m;
        o.castShadow = !['lens', 'display', 'module', 'core'].includes(slot);      // the glass lets the lamp through
        o.receiveShadow = slot !== 'display';
        if (HOLLOW.has(slot)) { m.shadowSide = THREE.FrontSide; o.customDepthMaterial = shellDepth; }
        m.userData.inner = /-inner$/.test(name);
        (this.mats[slot] ??= []).push(m);
      } else {
        const own = this.own ??= new Map();
        let m = own.get(o.material);
        if (!m) { own.set(o.material, m = o.material.clone()); m.userData = { base: m.color.clone() }; this.boardMats.push(m); }
        if (/^pcb-/.test(name) && m.map && !m.userData.dim) this.pcbMaterial(m);
        o.material = m;
        o.castShadow = o.receiveShadow = true;
      }
      // place under its layer, keeping the pose; keys get a pivot object at the point they move about
      const pivot = (o.userData.pivot ?? o.parent?.userData?.pivot);
      const layerName = LAYER[name] ?? LAYER[o.parent?.name] ?? 'board';
      const holder = new THREE.Object3D();
      holder.name = name;
      if (pivot) holder.position.fromArray(pivot);
      this.layers[layerName].add(holder);
      holder.updateMatrix();
      o.matrix.copy(holder.matrix.clone().invert().multiply(rest));   // layers only translate: the rest pose is kept
      o.matrix.decompose(o.position, o.quaternion, o.scale);
      holder.add(o);
      holder.userData.rest = holder.position.clone();
      this.parts[name] = holder;
    }
  }

  // where the card stands: place of the key light and height of the floor (world, m; stage.js, when something has moved)
  standing(key, floor) {
    const d = this.group.worldToLocal(key.clone()).normalize();
    for (const m of this.mats.front ?? []) m.userData.u.uKeyDir.value.copy(d);
    for (const m of [...(this.mats.front ?? []), ...(this.mats.rear ?? [])]) m.userData.u.uFloorY.value = floor;
  }

  setDecals(m, list) {
    const u = m.userData.u;
    u.uPrint.value = this.print;
    u.uDecalN.value = Math.min(list.length, 4);
    list.slice(0, 4).forEach((d, i) => {
      u.uDecalS.value[i].fromArray(d.s); u.uDecalT.value[i].fromArray(d.t);
      u.uDecalR.value[i].fromArray(d.rect); u.uDecalA.value[i].fromArray(d.axis);
    });
  }

  // the board drawing: black mask, gold pads (metallic where the drawing is gold), white print
  pcbMaterial(m) {
    m.map.anisotropy = this.anisotropy;
    m.roughness = 0.42; m.metalness = 0;
    const dim = m.userData.dim = { value: 0 };           // 1 behind the closed Smoke shell: the white print hardly shows there
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDim = dim;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDim;')
        .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= 1.0 - 0.85 * uDim * smoothstep(0.1, 0.4, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float pcbGold = clamp((diffuseColor.r - diffuseColor.b - 0.06) * 7.0, 0.0, 1.0);
        metalnessFactor = pcbGold; roughnessFactor = mix(0.45, 0.3, pcbGold);`);
    };
    m.customProgramCacheKey = () => 'pcb';
    m.needsUpdate = true;
  }

  // the board, for the open view and the clear shell: read once for all cards
  loadBoard(idle = (f) => f()) {
    // files.board may be a promise of the URL (the page fetches the name of the board only when it is needed)
    const src = this.source;
    src.board ??= Promise.resolve(this.files.board).then((url) => this.loader.loadAsync(url)).then((gltf) => oneSet(gltf.scene));
    this.boardPromise ??= src.board.then((scene) => this.adopt(scene.clone(true), idle)).then(() => {
      this.boardReady = true;
      this.applyPalette();
      this.applyOpen();
      this.dirty = true;
      return this;
    }).catch((e) => { this.boardPromise = src.board = null; throw e; });               // the next call asks again
    return this.boardPromise;
  }

  // ---- colour --------------------------------------------------------------------------------------------------------
  // One of COLOURWAYS (materials.js); the change takes 0.6 s (update() drives it). Smoke waits for the board, which is seen
  // through it; if it does not come, the case is of the same grey, but not clear. The last choice counts.
  async setColour(name, { instant = false } = {}) {
    if (!COLOURWAYS[name]) throw new Error('unknown colourway ' + name);
    this.wanted = name;
    const clear = !COLOURWAYS[name].smoke || this.boardReady || await this.loadBoard().then(() => true, () => false);
    if (this.wanted !== name) return;
    this.palette.set(clear ? name : 'shut', instant);
    this.printed = this.paint(COLOURWAYS[name]);
    this.applyPalette();
    this.dirty = true;
    if (!instant) return;
    await this.printed;                                    // nobody waits for it: with its print at once
    while (this.wanted === name && this.fade(1));
  }
  get colour() { return this.palette.name; }
  get changing() { return this.palette.t < 1 || this.fading; }

  // The print of a look lies on the whole face (materials.js, `art`): its picture is fetched when the look is chosen (files.look), the one before fades,
  // and it comes when it is there. Without it the card has the colours of the look alone. The promise: it is there, or it does not come.
  paint(cw) {
    const a = this.art, key = this.files.look && cw.art || null;
    if (a.want === key) return this.printed;
    a.want = key; a.next?.dispose(); a.next = null;
    if (!key || a.shown === key) return null;
    return Promise.resolve(this.files.look(key)).then((url) => new THREE.TextureLoader().loadAsync(url)).then((t) => {
      if (a.want !== key) { t.dispose(); return; }
      t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = this.anisotropy;
      t.userData.inks = [cw.ink, cw.edge ?? cw.accent, cw.inlay];
      a.next = t;
      this.dirty = true;
    }, () => { if (a.want === key) a.want = null; });
  }
  get fading() { const a = this.art; return a.shown === a.want ? !!a.shown && a.on < 1 : !!a.shown || !!a.next; }
  fade(dt) {
    const a = this.art;
    if (!this.fading) return false;
    if (a.shown === a.want) a.on = Math.min(1, a.on + dt / 0.4);
    else if (a.shown) { a.on = Math.max(0, a.on - dt / 0.2); if (!a.on) { a.tex?.dispose(); a.tex = a.shown = null; } }
    else { a.tex = a.next; a.shown = a.want; a.next = null; }
    for (const m of this.mats.front ?? []) {
      const u = m.userData.u;
      u.uArt.value = a.tex; u.uArtOn.value = a.tex ? a.on * a.on * (3 - 2 * a.on) : 0;
      a.tex?.userData.inks.forEach((c, i) => u.uArtInk.value[i].set(c));
    }
    return true;
  }

  applyPalette() {
    const p = this.palette.now, s = this.palette.smoke;
    const each = (slot, f) => (this.mats[slot] ?? []).forEach(f);
    each('front', (m) => { applySmoke(m, s, p.front, { inner: m.userData.inner }); m.userData.u.uWalls.value.copy(p.walls); m.userData.u.uInk.value.copy(p.ink); m.userData.u.uAccent.value.copy(p.accent); });
    each('rear', (m) => { applySmoke(m, s, p.rear, { rear: true, inner: m.userData.inner }); m.userData.u.uInk.value.copy(p.inkRear); m.userData.u.uAccent.value.copy(p.accentRear); m.userData.u.uCross.value.copy(p.cross); });
    // the Smoke shell lets the lamp through to the board
    this.parts.front?.traverse((o) => { if (o.isMesh) o.castShadow = s < 0.5; });
    this.letLight();
    each('clear', (m) => m.userData.u.uWalls.value.copy(p.front).multiplyScalar(1 - 0.6 * s));          // the shell at the corners of the windows
    each('bezel', (m) => m.color.copy(p.bezel));
    each('dpad', (m) => m.color.copy(p.dpad));
    each('slider', (m) => m.color.copy(p.dpad));
    each('ab', (m) => m.color.copy(p.ab));
    each('ss', (m) => m.color.copy(p.ss));
    this.showBoard();
  }

  // light falls on the inside through the Smoke shell, and when the card is open
  letLight() {
    const o = Math.min(1, this.openAmount * 6), v = Math.max(this.palette.smoke, o);
    for (const slot of ['front', 'rear', 'bezel', 'dpad', 'ab', 'ss']) for (const m of this.mats[slot] ?? []) { m.userData.u.uSee.value = v; m.userData.u.uOpen.value = o; }
    // behind the closed Smoke shell the board gets less light than in the open
    const dim = this.palette.smoke * (1 - o);
    for (const m of this.boardMats) { m.color.copy(m.userData.base).multiplyScalar(1 - 0.3 * dim); if (m.userData.dim) m.userData.dim.value = dim; }
  }

  // blur behind the Smoke shell: 0.2 mm, whatever the size of the picture. width: of the buffer the shell reads, px;
  // pixels: of that buffer in a metre of the card
  blur(width, pixels) {
    const v = Math.max(0, Math.log2(0.0002 * pixels)) / Math.log2(width) / 0.56;
    for (const m of this.mats.front ?? []) m.userData.u.uBlur.value = v;
  }

  // what the shaders and the choice of parts take from the camera; size: of a pixel of the picture at the card, metres
  seen(camera, size) {
    const at = this.group.worldToLocal(camera.position.clone()), behind = at.z < 0;
    // SET_BACK in materials.js; the microSD card is not inside when it is pulled
    const back = this.openAmount > 0 || this.palette.smoke > 0 ? 0 : 0.04;
    const middle = this.group.getWorldPosition(new THREE.Vector3()).applyMatrix4(camera.matrixWorldInverse).z;
    for (const [slot, list] of Object.entries(this.mats)) for (const m of list) m.userData.u?.uPixel?.value.set(size, slot === 'sd' && this.pulled > 0 ? 0 : back, behind ? 1 : 0, middle);
    // the heads of the screws are seen only by a camera behind the card
    if (behind !== this.behind) { this.behind = behind; this.showBoard(); }
  }

  // the inside is drawn only when it can be seen: open, or through the smoke shell (then without the parts that the
  // board hides, which saves draw calls in the transmission pass)
  showBoard() {
    const open = this.openAmount > 0, inside = open || this.palette.smoke > 0;
    for (const [name, o] of Object.entries(this.parts)) {
      const layer = LAYER[name] ?? 'board';
      if (layer === 'board' && !OUTSIDE.has(name)) o.visible = inside;
      if (layer === 'battery' || /^(pad-|board|inserts)|-inner$/.test(name)) o.visible = inside;
      if (layer === 'battery' || name === 'pcb-bottom' || name === 'front-inner') o.visible = open;
      if (name === 'core') o.visible = !inside;           // the dark inside of the closed card
      if (name === 'screws') o.visible = inside || this.behind;
    }
  }

  // ---- keys, lights, display, back light -------------------------------------------------------------------------------
  // key: 'a' | 'b' | 'select' | 'start' | 'up' | 'down' | 'left' | 'right'; amount 0..1 (1 = fully down)
  press(key, amount = 1) {
    const k = String(key).toLowerCase();
    if (!(k in this.keys)) throw new Error('unknown key ' + key);
    this.keys[k] = THREE.MathUtils.clamp(+amount || 0, 0, 1);
    this.applyKeys();
    this.dirty = true;
  }

  applyKeys() {
    // sink: how deep a key stands below its place, for its shading: depth at its middle, and what is added across and along
    const sink = (o, z, x = 0, y = 0) => o.children.forEach((m) => { const u = m.material?.userData.u; if (u) u.uSink.value.set(z - x * o.userData.rest.x - y * o.userData.rest.y, x, y); });
    for (const [k, name] of Object.entries(ROUND)) {
      const o = this.parts[name], d = TRAVEL * this.keys[k];
      if (o) { o.position.z = o.userData.rest.z - d; sink(o, d); }
    }
    const d = this.parts['key-dpad'];
    if (d) {
      const { up, down, left, right } = this.keys, a = (down - up) * TILT, b = (right - left) * TILT, z = DPAD_DROP * Math.min(1, Math.max(up, down, left, right));
      d.rotation.set(a, b, 0);
      d.position.z = d.userData.rest.z - z;
      sink(d, z, b, -a);
    }
  }

  // ---- the two sides ---------------------------------------------------------------------------------------------------
  slide(v) { this.slid = THREE.MathUtils.clamp(+v || 0, 0, 1); this.applySides(); this.dirty = true; }
  dial(degrees, pushed = this.pushed) { this.angle = +degrees || 0; this.pushed = THREE.MathUtils.clamp(+pushed || 0, 0, 1); this.applySides(); this.dirty = true; }
  applySides() {
    const s = this.parts.slider, w = this.parts.wheel;
    if (s) s.position.y = s.userData.rest.y - SLIDE * this.slid;
    if (w) { w.rotation.z = this.angle * Math.PI / 180; w.position.x = w.userData.rest.x - PUSH * this.pushed; }
  }

  // six lights 0..1: the five light pipes under the display from left to right, then the status light (upper right)
  lights(values) {
    for (let i = 0; i < 6; i++) this.leds[i] = THREE.MathUtils.clamp(+(values?.[i] ?? 0) || 0, 0, 1);
    for (const m of [...(this.mats.clear ?? []), ...(this.mats.front ?? [])]) m.userData.u.uLed.value = this.leds.slice();
    this.dirty = true;
  }

  // light cross on the back (COB filament), 0..1, warm white
  glow(amount) {
    this.glowAmount = THREE.MathUtils.clamp(+amount || 0, 0, 1);
    for (const m of this.mats.rear ?? []) m.userData.u.uGlow.value = this.glowAmount;
    this.dirty = true;
  }

  // a CanvasTexture of the 320 x 172 display (any multiple, drawn upright as usual; the card sets flipY = false, the
  // convention of glTF texture coordinates); null switches the display off
  screen(texture) {
    if (texture) {
      texture.flipY = false;                        // glTF texture coordinates
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = this.anisotropy;
    }
    for (const m of this.mats.display ?? []) { m.map = texture || this.blank; }
    this.dirty = true;
  }

  // ---- open view: 0 closed .. 1 apart in the order front, keys, pads, board, battery, back ---------------------------
  // without the board the case stays shut (stage.js fetches it in time)
  open(t) {
    this.openAmount = this.boardReady ? THREE.MathUtils.clamp(+t || 0, 0, 1) : 0;
    this.applyOpen();
    this.dirty = true;
  }

  applyOpen() {
    const t = this.openAmount;
    for (const [k, [dz, delay]] of Object.entries(OPEN)) {
      const p = ease(THREE.MathUtils.clamp((t - delay) / (1 - delay), 0, 1));
      this.layers[k].position.z = dz * p;
    }
    this.placeSd();
    this.frameDisplay();
    this.letLight();
    this.showBoard();
  }

  // The black frame of the display module ends below the bezel. Behind the closed Smoke shell the board showed past it when
  // the glass was seen at an angle: there the frame reaches as far as the bezel does. In the open view it has its true size.
  frameDisplay() {
    const o = this.parts.module, mesh = o?.children[0];
    if (!mesh) return;
    const k = 1 - Math.min(1, this.openAmount * 6), b = (this.moduleBox ??= (() => { mesh.geometry.computeBoundingBox(); mesh.updateMatrix(); return mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrix); })());
    const sx = 1 + 0.05 * k, sy = 1 + 0.18 * k;
    o.scale.set(sx, sy, 1);
    o.position.set((b.min.x + b.max.x) / 2 * (1 - sx) + 0.0006 * k, (b.min.y + b.max.y) / 2 * (1 - sy), o.userData.rest.z);
  }

  // the microSD card: 0 in its slot .. 1 half pulled out
  pull(amount) {
    const v = THREE.MathUtils.clamp(+amount || 0, 0, 1);
    if (Math.abs(v - this.pulled) < 1e-4 && (v !== 0 || this.pulled === 0)) return;
    this.pulled = v;
    this.placeSd();
    this.dirty = true;
  }
  placeSd() {
    const sd = this.parts['sd-card'];
    if (!sd) return;
    const open = ease(THREE.MathUtils.clamp((this.openAmount - 0.5) / 0.5, 0, 1));
    sd.position.y = sd.userData.rest.y + Math.max(SD_IN + (SD_HALF - SD_IN) * this.pulled, SD_IN + (SD_OUT - SD_IN) * open);
  }

  // what the card takes up in the world, from its outer dimensions and how far the open view has come (cheap: no vertices)
  bounds(out = new THREE.Box3()) {
    this.group.updateWorldMatrix(true, false);
    const front = this.layers.lens.position.z, back = this.layers.screws.position.z;
    out.min.set(-0.0446, -0.02879, -0.0055 + back); out.max.set(0.0446, 0.02879, 0.0074 + front);
    return out.applyMatrix4(this.group.matrixWorld);
  }

  // ---- loop ------------------------------------------------------------------------------------------------------------
  // advances the change of colours and of the print; returns true while something is still moving
  update(dt) {
    const colours = this.palette.step(dt), print = this.fade(dt);
    if (colours) this.applyPalette();
    if (colours || print) this.dirty = true;
    return colours || print;
  }

  // f() while the shell is clear, as Smoke has it, or while it is not: so its programs can be asked for before anybody sees it (stage.js)
  shell(clear, f) {
    const p = this.palette.now, as = (s) => (this.mats.front ?? []).forEach((m) => applySmoke(m, s, p.front, { inner: m.userData.inner }));
    as(clear ? 1 : 0);
    try { return f(); } finally { as(this.palette.smoke); }
  }

  dispose() {
    const tex = new Set([this.print, this.blank, this.art.tex, this.art.next]);
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const v of Object.values(o.material)) if (v?.isTexture) tex.add(v);   // GLB maps, AO, palettes, screen
      o.material.dispose();
    });
    for (const t of tex) t?.dispose?.();
    this.group.removeFromParent();
    this.parts = {}; this.mats = {};
  }
}
