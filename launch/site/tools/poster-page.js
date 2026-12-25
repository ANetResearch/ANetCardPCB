// Page script of tools/posters.mjs: renders one poster with the Studio of the live scene (src/js/scene/stage.js),
// so that a poster and the first frame of the live card are the same picture. window.render(spec) -> { png, quads, frame }.
// The picture is transparent (card and shadow only); spec.pad adds room round the 4:3 frame of the pose.
import * as THREE from 'three';
import { Studio, poseOf, COLOURWAY, GROUNDS, LABEL_LAYERS } from '../src/js/scene/stage.js';
import { KINDRED_GAP, CARD_H } from '../src/js/scene/two.js';
import { createScreen } from '../src/js/screen.js';
import { entryPage } from '../src/js/os/pages.js';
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
}

// spec: { pose, colour, display: [page, opts] , display2: [page, opts], lights: [6], lights2: [6], pr, over: {pose numbers},
// w, h: the 4:3 frame; pad: [left, top, right, bottom], shares of its width and height }
window.render = async (spec) => {
  const fw = spec.w || 1600, fh = spec.h || 1200, [pl, pt, pr, pb] = spec.pad || [0, 0, 0, 0];
  await setup(spec.pr || 2, Math.round(fw * (1 + pl + pr)), Math.round(fh * (1 + pt + pb)));
  const st = studio;
  const card = st.card;
  const cw = COLOURWAY[spec.colour || 'cream'];
  if (cw === 'smoke' || spec.pose === 'inside') await card.loadBoard();
  await card.setColour(cw, { instant: true });
  const p = { ...poseOf(spec.pose), ...(spec.over || {}) };
  if (spec.pose === 'inside' && !(spec.over && 'open' in spec.over)) p.open = 1;
  show(d1, spec.display || ['boot']);
  st.textures[1].needsUpdate = true;
  card.lights(spec.lights || [0, 0, 0, 0, 0, 0]);
  if (spec.pose === 'kindred') {
    const c2 = await st.loadSecond('smoke');
    await c2.loadBoard();
    await c2.setColour('smoke', { instant: true });
    if (!st.textures[2]) st.setDisplay(2, d2.canvas);
    show(d2, spec.display2);
    st.textures[2].needsUpdate = true;
    c2.lights(spec.lights2 || [0, 0, 0, 0, 0, 0]);
    // as two.js leaves them: flat, top edge to top edge, card 2 turned half round beyond the seam
    st.holder2.visible = true;
    st.holder2.position.set(0, 0, -(CARD_H / 2 + KINDRED_GAP / 2));
    st.holder2.rotation.set(-Math.PI / 2, 0, Math.PI, 'YXZ');
    c2.pull(0);
  } else st.holder2.visible = false;
  st.room = -1;
  st.apply(p);
  st.setGround(new THREE.Color(GROUNDS[p.ground]));
  card.update(1); st.card2?.update(1);
  await card.warm(st.renderer, st.scene, st.camera, { board: card.boardReady });
  st.placeKey = '';
  const view = { x: Math.round(fw * pl), y: Math.round(fh * pt), w: fw, h: fh };
  st.updateShadow();
  st.clear();
  st.draw(view, { x: 0, y: 0, w: W, h: H }, H);
  // where the displays are in the picture, 0..1, clockwise from the top left (for the display drawn over the poster)
  const quad = (c) => {
    const disp = c.parts.display;
    const mesh = disp.children.find((o) => o.isMesh) || disp;
    mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().copy(c.group.matrixWorld).invert().multiply(mesh.matrixWorld));
    const z = b.max.z;
    return [[b.min.x, b.max.y], [b.max.x, b.max.y], [b.max.x, b.min.y], [b.min.x, b.min.y]].map(([x, y]) => {
      const q = st.project(c, new THREE.Vector3(x, y, z));
      return [+(q.x / W).toFixed(5), +(q.y / H).toFixed(5)];
    });
  };
  // a display seen from behind has no place in the picture
  const facing = (q) => { let a = 0; for (let i = 0; i < 4; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % 4]; a += x0 * y1 - x1 * y0; } return a > 0; };
  let quads = spec.pose === 'privacy' ? null : spec.pose === 'kindred' ? [quad(card), quad(st.card2)] : quad(card);
  if (quads && !Array.isArray(quads[0][0]) && !facing(quads)) quads = null;
  // the window of the cover glass in the display picture: x0 y0 x1 y1 (0..1 of the canvas), the corner radius and the cut
  // of the upper left corner (shares of the canvas height); the display over a poster is drawn only inside it (main.js)
  const win = (() => {
    const lw = card.lensWindow || card.extras?.lensWindow;
    const disp = card.parts.display, mesh = disp?.children.find((o) => o.isMesh);
    if (!lw || !mesh) return null;
    mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().copy(card.group.matrixWorld).invert().multiply(mesh.matrixWorld));
    const dw = b.max.x - b.min.x, dh = b.max.y - b.min.y;
    const r5 = (v) => +v.toFixed(4);
    return [r5((lw[0] - lw[2] - b.min.x) / dw), r5((b.max.y - (lw[1] + lw[3])) / dh), r5((lw[0] + lw[2] - b.min.x) / dw), r5((b.max.y - (lw[1] - lw[3])) / dh), r5(lw[4] / dh), r5(0.00229 / dh)];
  })();
  const png = st.renderer.domElement.toDataURL('image/png');
  const frame = [view.x / W, view.y / H, (view.x + fw) / W, (view.y + fh) / H].map((v) => +v.toFixed(5));
  // the open view: where the names of its parts take hold, shares of the 4:3 frame
  const at = spec.pose === 'inside' ? card.corners(LABEL_LAYERS) : null;
  const parts = at && LABEL_LAYERS.map((n) => { const q = at[n].clone(); q.z += card.layers[n].position.z; const s = st.project(card, q); return [+((s.x - view.x) / fw).toFixed(4), +((s.y - view.y) / fh).toFixed(4)]; });
  return { png, quads, frame, parts, window: quads ? win : null, calls: st.renderer.info.render.calls, info: { ...st.renderer.info.render, ...st.renderer.info.memory } };
};
window.ready = true;

// A display page alone, 640 x 344 (for pictures that show the card's display): window.screen(page, opts) -> PNG data URL
window.screen = async (page, opts) => {
  await setup(1, 64, 48);
  show(d1, [page, opts]);
  return d1.canvas.toDataURL('image/png');
};
