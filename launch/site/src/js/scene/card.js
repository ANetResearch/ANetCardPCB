// The card on the page: case.glb (shell, bezel, cover glass, light pipes, screws, keys with their pivots, side roller,
// microSD card, display) with print.png (lettering and the light cross), and on demand board.glb (the R29 board with
// its parts, battery, speaker, rubber pads). open() and setColour('smoke') load the board.
//
//   const card = new Card({ files: { case: '…/case.glb', board: '…/board.glb', print: '…/print.png' } });
//   await card.load(); scene.add(card.group);
//   card.setColour('lilac');            // 'cream' | 'two' | 'lilac' | 'smoke', 0.6 s change driven by update()
//   card.press('a', 1);                 // 'a' 'b' 'select' 'start' 1.0 mm down; 'up' 'down' 'left' 'right' rock the cross
//   card.lights([0, .5, 1, .5, 0, 1]);  // five pipes under the display from left to right, then the status light
//   card.screen(canvasTexture);         // the 320 x 172 display (or a multiple); null = off
//   card.open(0.4);                     // 0 closed .. 1 apart: front, keys, pads, board, battery, back
//   card.glow(1);                       // light cross on the back
//   loop: const busy = card.update(dt); render when busy || card.dirty, then set card.dirty = false.
//   await card.warm(renderer, scene, camera) before the card fades in; card.dispose() at the end.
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
  battery: 'battery', speaker: 'speaker', 'pad-dpad': 'rubber', 'pad-ab': 'rubber', 'sd-card': 'sd', roller: 'roller',
  inserts: 'brass', 'front-inner': 'front', 'rear-inner': 'rear', core: 'core',
};
// layers of the open view, from the front to the back
const LAYER = {
  lens: 'lens', bezel: 'bezel', front: 'front', 'front-inner': 'front', lights: 'front', slider: 'front', inserts: 'front',
  'key-dpad': 'keys', 'key-a': 'keys', 'key-b': 'keys',
  'ss-base': 'pads', 'key-select': 'pads', 'key-start': 'pads', pads: 'pads',
  display: 'board', module: 'board', usb: 'board', 'usb-tongue': 'board', jack: 'board', board: 'board', 'sd-card': 'board', roller: 'board',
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
const OUTSIDE = new Set(['display', 'module', 'usb', 'usb-tongue', 'jack', 'sd-card', 'roller']);
// the microSD card: a millimetre inside the edge when it is in (the case data has it 0.33 mm proud), 8.5 of its 15 mm out when it is
// half pulled out, 12 mm in the open view
const SD_IN = -0.0014, SD_HALF = 0.0085, SD_OUT = 0.012;
const HALF_H = 0.0288;                // half the height of the case
const ROUND = { a: 'key-a', b: 'key-b', select: 'key-select', start: 'key-start' };
const TRAVEL = 0.001;                 // round keys: 1.0 mm down
const TILT = THREE.MathUtils.degToRad(3), DPAD_DROP = 0.00018;   // cross key: rocks 3 degrees about its centre

// The shell comes without its inside (that lies in board.glb), the keys without their undersides: in the lamp's shadow map
// the outer faces stand in for them, moved a little away from the lamp so that they do not shade themselves.
const HOLLOW = new Set(['front', 'rear', 'bezel', 'dpad', 'ab', 'ss', 'clear']);
const shellDepth = new THREE.MeshDepthMaterial({ polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 16 });

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Card {
  constructor({ files = {}, colour = 'cream', anisotropy = 4 } = {}) {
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
    this.anisotropy = anisotropy;
    this.keys = { a: 0, b: 0, select: 0, start: 0, up: 0, down: 0, left: 0, right: 0 };
    this.openAmount = 0;
    this.pulled = 0;
    this.behind = false;
    this.glowAmount = 0;
    this.leds = [0, 0, 0, 0, 0, 0];
    this.dirty = true;
    this.boardPromise = null;
    this.boardReady = false;
    this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    this.blank = new THREE.DataTexture(new Uint8Array([4, 4, 5, 255]), 1, 1);
    this.blank.colorSpace = THREE.SRGBColorSpace;
    this.blank.needsUpdate = true;
  }

  async load() {
    const [gltf, print] = await Promise.all([
      this.loader.loadAsync(this.files.case),
      new THREE.TextureLoader().loadAsync(this.files.print),
    ]);
    print.flipY = false;
    print.colorSpace = THREE.NoColorSpace;
    print.anisotropy = this.anisotropy;
    this.print = print;
    const ex = gltf.scene.userData || {};
    this.extras = ex;
    this.adopt(gltf.scene);
    const decals = ex.print?.decals ?? [];
    for (const m of this.mats.front ?? []) this.setDecals(m, decals.filter((d) => d.face === 'front' || d.face === 'left'));
    for (const m of this.mats.rear ?? []) this.setDecals(m, decals.filter((d) => d.face === 'back'));
    for (const m of [...(this.mats.clear ?? []), ...(this.mats.front ?? [])]) (ex.leds ?? []).forEach((p, i) => m.userData.u.uLedPos.value[i].set(p[0], p[1]));
    for (const m of this.mats.display ?? []) m.map = this.blank;
    this.lensWindow = this.windowOnDisplay(ex.lensWindow);
    const cav = this.cavity();
    if (cav) for (const m of this.mats.front ?? []) m.userData.u.uCavity.value.fromArray(cav);
    const out = this.outline();
    if (out) for (const m of [...(this.mats.front ?? []), ...(this.mats.rear ?? [])]) m.userData.u.uOutline.value.fromArray(out);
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
    this.applyOpen();
    return this;
  }

  // The window of the black print on the cover glass, held to the display picture: the lens drawing's window is 0.17 mm
  // taller than the display, and through that strip the light wall of the case was seen (a bright rim inside the window).
  // [cx, cy, half width, half height, radius] in metres, card space at rest.
  windowOnDisplay(lw) {
    if (!lw) return null;
    const disp = this.parts.display, mesh = disp?.children.find((o) => o.isMesh);
    if (!mesh) return lw;
    mesh.geometry.computeBoundingBox();
    this.group.updateMatrixWorld(true);
    const b = mesh.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().copy(this.group.matrixWorld).invert().multiply(mesh.matrixWorld));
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

  // meshes of a GLB -> materials of the card, pivots for the keys, layers of the open view
  adopt(root) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    const meshes = [];
    root.traverse((o) => { if (o.isMesh) meshes.push(o); });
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
        if (/^pcb-/.test(name) && o.material?.map) this.pcbMaterial(o.material);
        if (o.material && !this.boardMats.includes(o.material)) { o.material.userData.base = o.material.color.clone(); this.boardMats.push(o.material); }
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

  loadBoard() {
    // files.board may be a promise of the URL (the page fetches the name of the board only when it is needed)
    this.boardPromise ??= Promise.resolve(this.files.board).then((url) => this.loader.loadAsync(url)).then((gltf) => {
      this.adopt(gltf.scene);
      this.boardReady = true;
      this.applyPalette();
      this.applyOpen();
      this.dirty = true;
      return this;
    });
    return this.boardPromise;
  }

  // ---- colour --------------------------------------------------------------------------------------------------------
  // 'cream' | 'two' | 'lilac' | 'smoke'; the change takes 0.6 s (update() drives it). Smoke waits for the board.
  async setColour(name, { instant = false } = {}) {
    if (!COLOURWAYS[name]) throw new Error('unknown colourway ' + name);
    this.wanted = name;
    if (COLOURWAYS[name].smoke) await this.loadBoard();
    if (this.wanted !== name) return;
    this.palette.set(name, instant);
    this.applyPalette();
    this.dirty = true;
  }
  get colour() { return this.palette.name; }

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
    // SET_BACK in materials.js: the vents of the upper and the lower side, unless the camera looks into them
    const front = Math.min(1, Math.max(0, at.z / at.length() * 10 - 7.5)), shut = this.openAmount > 0 ? 0 : 0.04;
    const up = shut * (at.y < HALF_H ? 1 : front), low = shut * (at.y > -HALF_H ? 1 : front);
    for (const list of Object.values(this.mats)) for (const m of list) m.userData.u?.uPixel?.value.set(size, up, low);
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
    for (const [k, name] of Object.entries(ROUND)) {
      const o = this.parts[name];
      if (o) o.position.z = o.userData.rest.z - TRAVEL * this.keys[k];
    }
    const d = this.parts['key-dpad'];
    if (d) {
      const { up, down, left, right } = this.keys;
      d.rotation.set((down - up) * TILT, (right - left) * TILT, 0);
      d.position.z = d.userData.rest.z - DPAD_DROP * Math.min(1, Math.max(up, down, left, right));
    }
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
  open(t) {
    this.openAmount = THREE.MathUtils.clamp(+t || 0, 0, 1);
    if (this.openAmount > 0) this.loadBoard();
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
  // advances the colour change; returns true while something is still moving
  update(dt) {
    if (this.palette.step(dt)) { this.applyPalette(); this.dirty = true; return true; }
    return false;
  }

  // compile the programs the card can need (opaque and smoke shell, and with board: true the open view), so that no
  // later change stutters. Without the board option the board is not fetched; it is warmed when it arrives if wanted.
  async warm(renderer, scene, camera, { board = this.boardReady } = {}) {
    const save = { open: this.openAmount, smoke: this.palette.smoke };
    if (board && !this.boardReady) await this.loadBoard();
    if (board) { this.openAmount = 1; this.showBoard(); }
    await renderer.compileAsync(scene, camera);
    this.palette.smoke = 1; this.applyPaletteOnlySmoke();
    await renderer.compileAsync(scene, camera);
    this.palette.smoke = save.smoke; this.openAmount = save.open;
    this.applyPalette(); this.applyOpen();
  }
  applyPaletteOnlySmoke() {
    const p = this.palette.now;
    (this.mats.front ?? []).forEach((m) => applySmoke(m, 1, p.front, { inner: m.userData.inner }));
  }

  dispose() {
    const tex = new Set([this.print, this.blank]);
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
