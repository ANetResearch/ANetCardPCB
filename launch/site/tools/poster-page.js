// Page script of tools/posters.mjs: renders one poster with the studio of the live scene (src/js/scene/studio.js), so that a poster and the first
// picture of the live card are the same. window.render(spec) -> { pictures: { name: png }, quads, windows, frame, parts, sd }.
// The pictures are transparent (card and shadow only); spec.pad adds room round the 4:3 frame of the pose.
import * as THREE from 'three';
import { Studio, POSES, poseOf, COLOURWAY, GROUNDS, LABEL_LAYERS } from '../src/js/scene/studio.js';
import { MEET } from '../src/js/scene/scenes.js';
import { createScreen } from '../src/js/screen.js';
import { entryPage } from '../src/js/os/pages.js';
import { speak } from '../src/js/os/strings.js';
import caseUrl from '../src/assets/models/case.glb';
import boardUrl from '../src/assets/models/board.glb';
import printUrl from '../src/assets/models/print.png';

// what a display shows: [page, opts], a page of screens.js; or one of these, which the page draws with its own code (scene/display.js)
const PAGES = {
  entry: (g, s, o) => { s.clear(); entryPage(g, s, { pageOpen: { entry: { own: false, written: true, title: o.title, time: o.time, line: o.line }, typed: 1e9, first: 0, first0: 0, t0: -999, writing: false }, playing: null }, 0); },
  near: (g, s, o) => s.kindred('near', o),
  far: (g, s, o) => s.kindred('far', o),
};
const show = (d, [page, opts = {}]) => (PAGES[page] ? d.paint((g, s) => PAGES[page](g, s, opts), page) : d.draw(page, opts));

let W = 1600, H = 1200;
let studio = null, d1 = null, d2 = null;

async function setup(pr, w = 1600, h = 1200) {
  if (studio) { if (w !== W || h !== H) { W = w; H = h; studio.renderer.setSize(W, H, false); studio.renderer.domElement.style.width = W + 'px'; studio.renderer.domElement.style.height = H + 'px'; } return; }
  W = w; H = h;
  THREE.Cache.enabled = true;
  const canvas = document.createElement('canvas');
  canvas.width = W * pr; canvas.height = H * pr;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  document.body.appendChild(canvas);
  studio = new Studio({ canvas, pixelRatio: pr, antialias: true, files: { case: caseUrl, board: boardUrl, print: printUrl }, preserve: true });
  studio.renderer.setSize(W, H, false);
  await studio.load();
  d1 = await createScreen({ scale: 2 });
  d2 = await createScreen({ scale: 2 });
  studio.setDisplay(1, d1.canvas);
  // the start picture comes a little later than the other signs (screen.js)
  await Promise.all([d1, d2].map((d) => new Promise((ok) => { d.late?.(ok); setTimeout(ok, 2500); })));
}

// spec: { pose, colour, display: [page, opts] , display2: [page, opts], pr, over: {pose numbers}, w, h: the 4:3 frame; pad: [left, top, right,
// bottom], shares of its width and height; layers: { name: layers of the card (card.js, LAYER) }, sd: true }
window.render = async (spec) => {
  const fw = spec.w || 1600, fh = spec.h || 1200, [pl, pt, pr, pb] = spec.pad || [0, 0, 0, 0];
  await setup(spec.pr || 2, Math.round(fw * (1 + pl + pr)), Math.round(fh * (1 + pt + pb)));
  const st = studio, card = st.card, cw = COLOURWAY[spec.colour || 'cream'], leds = POSES[spec.pose].leds, two = spec.pose === 'kindred';
  if (cw === 'smoke' || spec.pose === 'inside') await card.loadBoard();
  await card.setColour(cw, { instant: true });
  const p = { ...poseOf(spec.pose), ...(spec.over || {}) };
  show(d1, spec.display || ['boot']);
  st.textures[1].needsUpdate = true;
  card.lights(leds);
  if (two) {
    const c2 = await st.loadSecond('smoke');
    await c2.loadBoard();
    await c2.setColour('smoke', { instant: true });
    if (!st.textures[2]) st.setDisplay(2, d2.canvas);
    show(d2, spec.display2);
    st.textures[2].needsUpdate = true;
    c2.lights(leds);
    st.second(MEET);                                   // flat, upper edge to upper edge, as the scene begins and ends
  }
  st.holder2.visible = two;
  st.room = -1;
  st.apply(p);
  st.setGround(new THREE.Color(GROUNDS[p.ground]));
  card.update(1); st.card2?.update(1);
  st.placeKey = '';
  const view = { x: Math.round(fw * pl), y: Math.round(fh * pt), w: fw, h: fh }, all = { x: 0, y: 0, w: W, h: H };
  const take = () => { st.clear(); st.draw(view, all, H); return st.renderer.domElement.toDataURL('image/png'); };
  st.updateShadow();
  const pictures = { '': take() };

  // The picture in layers. Every layer keeps the shadows that fall on it: the lamp's map has been drawn with all of them, and is not drawn again; the
  // shadow on the floor belongs to the lowest
  if (spec.layers) {
    const groups = Object.entries(card.layers), names = Object.keys(spec.layers), floor = st.shadow.object;
    names.forEach((name) => {
      for (const [k, g] of groups) g.visible = spec.layers[name].includes(k);
      floor.visible = name === names[0];
      pictures[name] = take();
    });
    for (const [, g] of groups) g.visible = true;
    floor.visible = true;
  }

  const r5 = (v) => +v.toFixed(5), inFrame = (q) => [+((q.x - view.x) / fw).toFixed(4), +((q.y - view.y) / fh).toFixed(4)];
  // The microSD card alone. mask: where it is, without anything before or behind it; without: the picture as if it was not there, nor its shadow
  let sd = null;
  if (spec.sd) {
    const part = card.parts['sd-card'], floor = st.shadow.object, others = Object.values(card.parts).filter((o) => o !== part), seen = others.map((o) => o.visible);
    others.forEach((o) => { o.visible = false; }); floor.visible = false;
    pictures['~mask'] = take();
    others.forEach((o, i) => { o.visible = seen[i]; }); floor.visible = true;
    part.visible = false;
    st.placeKey = st.keysKey = ''; st.updateShadow();
    pictures['~without'] = take();
    part.visible = true;
    // where it comes out: the line in which its upper face meets the wall of the case, and the way it goes, from inside its slot to where it is
    const mesh = part.children.find((o) => o.isMesh), box = new THREE.Box3(), inv = card.group.matrixWorld.clone().invert(), out = card.lensWindow && 0.057575 / 2;
    mesh.geometry.computeBoundingBox(); card.group.updateMatrixWorld(true);
    box.copy(mesh.geometry.boundingBox).applyMatrix4(inv.multiply(mesh.matrixWorld));
    const at = (x, y, z) => inFrame(st.project(card, new THREE.Vector3(x, y, z)));
    sd = { box: [box.min.toArray(), box.max.toArray()], wall: out, near: [at(box.min.x, out, box.min.z), at(box.max.x, out, box.min.z), at(box.max.x, out, box.max.z), at(box.min.x, out, box.max.z)], far: [at(box.min.x, box.max.y, box.min.z), at(box.max.x, box.max.y, box.min.z), at(box.max.x, box.max.y, box.max.z), at(box.min.x, box.max.y, box.max.z)] };
  }

  // Where the displays are in the picture, 0..1, clockwise from the upper left corner (for the display drawn over the poster), and the window of the
  // cover glass in the display's own picture: x0 y0 x1 y1 (0..1 of its canvas), the corner radius and the cut of the upper left corner (shares of
  // its height). The print round the window is on the face of the glass, a little above the display: what is seen through it depends on where the
  // camera stands. The display over a poster is drawn only inside it (flat.js)
  const cards = two ? [card, st.card2] : [card], faces = cards.every((c) => c.group.worldToLocal(st.camera.position.clone()).z > c.pane.z) && spec.pose !== 'privacy';
  const quads = cards.map((c) => { const { x0, y0, x1, y1, z } = c.pane; return [[x0, y1], [x1, y1], [x1, y0], [x0, y0]].map(([x, y]) => { const q = st.project(c, { x, y, z }); return [r5(q.x / W), r5(q.y / H)]; }); });
  const windows = cards.map((c) => {
    const { x0, y0, x1, y1, z, top } = c.pane, [cx, cy, hw, hh, r] = c.lensWindow, eye = c.group.worldToLocal(st.camera.position.clone()), k = (eye.z - z) / (eye.z - top), w = x1 - x0, h = y1 - y0;
    const X = (x) => +((eye.x + (x - eye.x) * k - x0) / w).toFixed(4), Y = (y) => +((y1 - eye.y - (y - eye.y) * k) / h).toFixed(4);
    return [X(cx - hw), Y(cy + hh), X(cx + hw), Y(cy - hh), +(r * k / h).toFixed(4), +(0.002 * k / h).toFixed(4)];
  });
  const frame = [view.x / W, view.y / H, (view.x + fw) / W, (view.y + fh) / H].map(r5);
  // the open view: where the names of its parts take hold, shares of the 4:3 frame
  const at = spec.pose === 'inside' ? card.corners(LABEL_LAYERS) : null;
  const parts = at && LABEL_LAYERS.map((n) => { const q = at[n].clone(); q.z += card.layers[n].position.z; return inFrame(st.project(card, q)); });
  return { pictures, quads: faces ? quads : null, windows: faces ? windows : null, frame, parts, sd };
};
window.speakChinese = async () => speak((await import('../src/js/os/strings-zh.js')).default);
window.ready = true;

// A display page alone, 640 x 344 (for pictures that show the card's display): window.screen(page, opts) -> PNG data URL
window.screen = async (page, opts) => {
  await setup(1, 64, 48);
  show(d1, [page, opts]);
  return d1.canvas.toDataURL('image/png');
};
