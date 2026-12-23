// Enclosure viewer: assembled product, exploded view, assembly sequence, section, wiring and
// process inspection. Data: enclosure/<id>.json, .bin, -scan.bin and artwork (tools/case/web.py);
// the board comes from boards/<rev>-3d.json. Board frame in millimetres, Z towards the user.
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { createBoard, esc, loadImage } from './board3d.js';

const root = document.getElementById('case');
const stage = root.querySelector('.stage3d');
const $ = q => root.querySelector(q);
const $$ = q => [...root.querySelectorAll(q)];
const ID = root.dataset.case, REV = root.dataset.rev;

/* ---- colour, material and finish ---------------------------------------------------------- */
const FINISH = {
  fine: { name: '细咬花', spec: 'PC+ABS 注塑，细咬花', rough: 0.62, bump: 0.42, freq: 5.5, coat: 0 },
  gloss: { name: '高光', spec: 'ABS 注塑，镜面模具', rough: 0.14, bump: 0, freq: 1, coat: 0.6 },
  soft: { name: '类肤涂层', spec: 'PC+ABS 注塑，喷类肤涂层（绝缘）', rough: 0.86, bump: 0.05, freq: 9, coat: 0, sheen: 0.5 },
  clear: { name: '雾面透明', spec: '透明 PC 注塑，内侧雾化', rough: 0.34, bump: 0.10, freq: 6, coat: 0, trans: 0.92 },
  mjf: { name: 'MJF 尼龙', spec: 'PA12 多射流熔融，喷砂染色（样件）', rough: 0.92, bump: 0.85, freq: 3.2, coat: 0 },
};
const PRESETS = [
  { id: 'warm', name: '暖白', finish: 'fine', c: { inlay: '#bdb8b4', front: '#e6ddcc', rear: '#e6ddcc', bezel: '#85838a', dpad: '#34333b', ab: '#97285a', ss: '#8c8b90', ink: '#67646a', accent: '#a92b5c' } },
  { id: 'duo', name: '暖白 / 石墨', finish: 'fine', c: { inlay: '#8f8d92', front: '#e6ddcc', rear: '#6c6b72', bezel: '#85838a', dpad: '#34333b', ab: '#97285a', ss: '#8c8b90', ink: '#67646a', accent: '#a92b5c', inkRear: '#c9c7c4', accentRear: '#e07a9f' } },
  { id: 'mist', name: '雾灰', finish: 'fine', c: { inlay: '#8f8a91', front: '#b7b0b5', rear: '#b7b0b5', bezel: '#7b7980', dpad: '#34333b', ab: '#97285a', ss: '#8c8b90', ink: '#5d5a62', accent: '#97285a' } },
  { id: 'smoke', name: '烟灰透明', finish: 'clear', c: { inlay: '#5b595c', front: '#8a8785', rear: '#8a8785', bezel: '#6d6b70', dpad: '#34333b', ab: '#97285a', ss: '#8c8b90', ink: '#f0efec', accent: '#e76a94' } },
  { id: 'indigo', name: '靛紫', finish: 'fine', c: { inlay: '#6f67b3', front: '#51489a', rear: '#51489a', bezel: '#2f2c4a', dpad: '#a9a6bd', ab: '#a9a6bd', ss: '#a9a6bd', ink: '#d5d2ea', accent: '#ffffff' } },
  { id: 'glacier', name: '冰川透明', finish: 'clear', c: { inlay: '#7fb0cf', front: '#a9cfe6', rear: '#a9cfe6', bezel: '#5f7f98', dpad: '#c9d6de', ab: '#c9d6de', ss: '#c9d6de', ink: '#24485f', accent: '#0f6fa5' } },
  { id: 'lemon', name: '单色黄', finish: 'fine', c: { inlay: '#d99a00', front: '#f2b90f', rear: '#f2b90f', bezel: '#d99f06', dpad: '#2a2a2c', ab: '#2a2a2c', ss: '#f2b90f', ink: '#3a3320', accent: '#3a3320' } },
  { id: 'sage', name: '鼠尾草绿', finish: 'fine', c: { inlay: '#73836f', front: '#a9b5a0', rear: '#a9b5a0', bezel: '#5d6a5b', dpad: '#33382f', ab: '#d9622b', ss: '#8a957f', ink: '#434b40', accent: '#d9622b' } },
  { id: 'sand', name: '砂岩 / 橙', finish: 'fine', c: { inlay: '#b08a63', front: '#d8c4a6', rear: '#d8c4a6', bezel: '#6b5a49', dpad: '#3b332c', ab: '#d9562b', ss: '#8b7a66', ink: '#5b4c3e', accent: '#d9562b' } },
  { id: 'anet', name: '曜黑 / 红', finish: 'soft', c: { inlay: '#34363b', front: '#1d1e21', rear: '#1d1e21', bezel: '#35363b', dpad: '#2b2c30', ab: '#e02c20', ss: '#55565c', ink: '#c9cbd0', accent: '#ee3a2d' } },
];
const SHELLS = new Set(['front', 'rear']);
const STYLE = {
  classic: ['经典', '参考四宫格方案。矩形屏框，按键外围只有浅环线，正面不加文字标识。'],
  cockpit: ['座舱', '整片深色面板容纳屏幕、灯与小键，四处转角统一为 45°。'],
  full: ['全景', '一片深色面板覆盖整个正面，只露出十字键底盘。不能与 GBA 键同时选用。'],
  pebble: ['圆润', '同色细边框，按键落在浅碟形凹面内，无线条装饰。'],
  ribs: ['竖槽', '参考铝制旅行箱。正面满布 0.28 mm 深竖槽，由模具成型，按键与屏幕四周留白。'],
  panel: ['拼色', '与“经典”共用机身。色区与标识以 UV 打印完成，不增加零件。'],
  stripe: ['色带', '参考七十年代电子产品。三条平行色带沿斜边升起，越过屏幕后落向 A 键。UV 打印。'],
  dots: ['网点', '参考漫画半调网点。圆点向右下角逐渐放大。UV 打印。'],
  gauge: ['刻度', '参考博朗的功能主义。细刻度、编号与发丝线，只用一个色点。UV 打印。'],
  trace: ['走线', '把主板的走线与过孔画到正面，由十字键绕过屏幕通向 A 键。UV 打印。'],
  split: ['斜切', '斜线以下为第二种颜色，方向与左上角斜边一致。UV 打印。'],
};
const KEYSET = {
  sp: ['GBA SP', 'A / B 用 GBA SP 原装键，十字键与导电胶用 GBA 原装件，全部为外购件。含键帽最厚。SP 键外形按照片估算，须以实物核对。'],
  slim: ['自制低矮', '自制低键帽，GBA 原装导电胶。含键帽最厚。'],
  agb: ['GBA', '导电胶与键帽均为 GBA 原装件。A / B 处机身局部抬高 3.3 mm。含键帽最厚。'],
};
const SYMBOL = { smile: '笑脸', slash: '斜线', cross: '十字', frame: '边框' };
const NOTCH = { cut: '左上缺角', plain: '四角圆弧' };
const SLOT_NAME = { front: '机身', rear: 'B 面', inlay: 'UV 色区', bezel: '屏幕边框', dpad: '十字键', ab: 'A / B 键', ss: 'SELECT / START' };

const VIEWS = {     // camera direction and distance factor in the upright pose
  hero: [[-0.30, 0.20, 1], 0.80], front: [[0, 0.02, 1], 0.76], back: [[0, 0.02, -1], 0.76], side: [[1, 0.10, 0.06], 0.72], top: [[0, 1, 0.42], 0.74], bottom: [[0, -1, 0.42], 0.74], left: [[-1, 0.10, 0.10], 0.62],
  rear34: [[0.34, 0.24, -1], 0.80], dims: [[-0.62, 0.42, 1], 0.92], explode: [[-1.35, 0.46, 0.86], 1.52], scan: [[-0.75, 0.35, 1], 1.10],
  bench: [[0.35, 0.95, -0.85], 0.98], benchTop: [[-0.35, 0.95, 0.85], 0.98], cutx: [[1, 0.10, 0.12], 0.66], cuty: [[0, 1, 0.24], 0.72],
};

function webgl() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}

const NOISE = `
float eh(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 egrad(vec3 p){
  vec3 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
  float a = eh(i), b = eh(i + vec3(1,0,0)), c = eh(i + vec3(0,1,0)), d = eh(i + vec3(1,1,0));
  float e = eh(i + vec3(0,0,1)), g = eh(i + vec3(1,0,1)), h = eh(i + vec3(0,1,1)), k = eh(i + vec3(1,1,1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = -a + b + c - d + e - g - h + k;
  return du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y);
}`;

// Moulded grain: the normal is disturbed by noise fixed to the part, faded out below one pixel.
function grain(mat, bump, freq) {
  mat.userData.grain = { bump: { value: bump }, freq: { value: freq } };
  mat.onBeforeCompile = sh => {
    sh.uniforms.gBump = mat.userData.grain.bump;
    sh.uniforms.gFreq = mat.userData.grain.freq;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nuniform float gBump;\nuniform float gFreq;' + NOISE)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (gBump > 0.001) {
        vec3 q = vObj * gFreq;
        float px = max(length(fwidth(q)), 1e-4);
        float k = gBump * clamp(1.4 - px, 0., 1.);
        vec3 g = egrad(q) + 0.5 * egrad(q * 2.1 + 7.);
        g -= normal * dot(g, normal);
        normal = normalize(normal - k * 0.22 * g);
      }`);
  };
  mat.customProgramCacheKey = () => 'grain';
  return mat;
}

function lum(hex) {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

async function init() {
  const get = (u, t) => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r[t](); });
  const [D, bin, bdata, info] = await Promise.all([
    get(`enclosure/${ID}.json`, 'json'), get(`enclosure/${ID}.bin`, 'arrayBuffer'), get(`boards/${REV}-3d.json`, 'json'), get(`boards/${REV}.json`, 'json')]);
  const P = D.params, [W, H] = D.data.size;
  /* configuration: some parts exist once per style, key set or light symbol */
  const start = new URLSearchParams(location.hash.slice(1));
  const pickOf = (k, list) => list.includes(start.get(k)) ? start.get(k) : list[0];
  const C = { style: pickOf('style', D.styles), keys: pickOf('keys', D.keysets), symbol: pickOf('symbol', Object.keys(D.symbols)), notch: pickOf('notch', D.notches) };
  const same = (k, id) => k === 'style' ? (D.same[id] || {})[C.style] || C.style : C[k];       // printed styles share the solids of another style
  const plated = () => D.plated.includes(C.style);
  const fileOf = id => { const n = D.varies[id] ? id + '@' + D.varies[id].map(k => same(k, id)).join('-') : id; return D.meshes[n] ? n : null; };
  const has = id => id === 'board' || !!fileOf(id);
  const solid = id => D.solids[fileOf(id)] || {};
  const abTop = () => ({ agb: P.agb_ab_top, slim: P.ab_top, sp: P.cap_rest + P.sp_ab.h })[C.keys];
  const own = {};       // files of the parts that depend on the configuration
  const loadOwn = () => Promise.all(Object.keys(D.varies).map(fileOf).filter(f => f && !own[f]).map(async f => { own[f] = await get(`enclosure/${ID}-${f.replace('@', '-')}.bin`, 'arrayBuffer'); }));
  await loadOwn();
  const byDes = Object.fromEntries(info.parts.map(p => [p.des, p]));

  /* renderer and studio */
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.80;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  stage.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  function backdrop(light) {
    const c = Object.assign(document.createElement('canvas'), { width: 32, height: 512 }), g = c.getContext('2d');
    const f = g.createLinearGradient(0, 0, 0, 512);
    (light ? [[0, '#cfcac7'], [0.6, '#dcd8d4'], [1, '#c4bebb']] : [[0, '#15171b'], [0.55, '#1b1e23'], [1, '#0c0d10']]).forEach(([k, v]) => f.addColorStop(k, v));
    g.fillStyle = f;
    g.fillRect(0, 0, 32, 512);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (scene.background) scene.background.dispose();
    scene.background = t;
    scene.environmentIntensity = light ? 0.55 : 0.5;
    stage.classList.toggle('light', light);
  }
  const key = new THREE.DirectionalLight('#fff6ec', 1.9);
  key.position.set(-95, 135, 62);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 420 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.05;
  key.shadow.radius = 5;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#eef2ff', 0.55);
  fill.position.set(40, 30, 150);
  scene.add(fill);
  const back = new THREE.DirectionalLight('#ffffff', 1.5);
  back.position.set(60, 70, -120);
  scene.add(back);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShadowMaterial({ opacity: 0.26 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new THREE.PerspectiveCamera(26, 1, 1, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 60;
  controls.maxDistance = 620;

  const rig = new THREE.Group();          // pose of the product: upright or face down on the bench
  const world = new THREE.Group();        // board frame, centred
  const midZ = (P.front_out + P.rear_out) / 2;
  world.position.set(-W / 2, -H / 2, -midZ);
  rig.add(world);
  scene.add(rig);

  /* meshes */
  const groups = {}, meta = {}, meshes = {};
  D.parts.forEach(p => {
    const g = new THREE.Group();
    g.userData.part = p.id;
    groups[p.id] = g;
    meta[p.id] = p;
    world.add(g);
  });
  function meshGeometry(buf, e) {
    const q = new Int16Array(buf, e.p, e.v * 3), pos = new Float32Array(e.v * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = e.lo[i % 3] + (q[i] + 32767) * e.s[i % 3];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, e.n, e.v * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(e.w === 2 ? new Uint16Array(buf, e.x, e.i) : new Uint32Array(buf, e.x, e.i), 1));
    return g;
  }
  const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  let clipping = false;
  const capMats = [];
  const std = o => new THREE.MeshStandardMaterial(o);
  const FIX = {
    foam: () => std({ color: '#2a2b2e', roughness: 0.95 }), rubber: () => std({ color: '#77757c', roughness: 0.85 }),
    clear: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, transparent: true, opacity: 0.55 }),
    lens: () => new THREE.MeshPhysicalMaterial({ color: '#0b0c0e', roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.16, specularIntensity: 1, depthWrite: false }),
    metal: () => std({ color: '#c9ccd1', roughness: 0.3, metalness: 0.95 }), black: () => std({ color: '#1a1b1d', roughness: 0.5 }),
    screw: () => std({ color: '#3a3c41', roughness: 0.38, metalness: 0.6 }), battery: () => std({ color: '#c3c8ce', roughness: 0.38, metalness: 0.75 }),
    ferrite: () => std({ color: '#2b2622', roughness: 0.7 }), copper: () => std({ color: '#c77b43', roughness: 0.35, metalness: 0.9 }),
    speaker: () => std({ color: '#26282b', roughness: 0.55 }), brass: () => std({ color: '#c9a04e', roughness: 0.35, metalness: 0.95 }),
    silicone: () => std({ color: '#7d8a94', roughness: 0.8 }), filament: () => std({ color: '#f1d9a2', roughness: 0.5 }), plug: () => std({ color: '#ece5d3', roughness: 0.55 }),
  };
  // section colours identify the parts and do not follow the chosen finish
  const CAPCOL = { front: '#c9745a', rear: '#7d86bd', bezel: '#b59a4e', dpad: '#5f6168', ab: '#a03a68', foam: '#55575c', rubber: '#99979d', ss: '#99979d', clear: '#cfe0ea', lens: '#41505c', metal: '#8d9096', black: '#3a3c40', screw: '#8d9096', battery: '#7f93a8', ferrite: '#5b4a3e', copper: '#c77b43', speaker: '#565a61', plug: '#cbbf9f', brass: '#d9a93e', silicone: '#9aa7b1', filament: '#ffd27a' };
  const cmf = {};       // slot -> material
  ['front', 'rear', 'bezel', 'dpad', 'ab', 'ss'].forEach(s => { cmf[s] = grain(new THREE.MeshPhysicalMaterial({ color: '#cccccc' }), 0.3, 5); });
  const pick = [];
  const geoCache = {}, empty = new THREE.BufferGeometry();
  empty.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
  function geometryOf(id) {
    const f = fileOf(id);
    if (!f) return empty;
    return geoCache[f] || (geoCache[f] = meshGeometry(own[f] || bin, D.meshes[f]));
  }
  const caps = {};
  for (const p of D.parts) {
    if (p.id === 'board') continue;
    const geo = geometryOf(p.id);
    const mat = cmf[p.slot] || (FIX[p.slot] || FIX.black)();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = !['lens', 'clear'].includes(p.slot);
    m.receiveShadow = true;
    m.userData = { part: p.id, base: mat };
    if (p.slot === 'lens') m.renderOrder = 6;
    groups[p.id].add(m);
    meshes[p.id] = m;
    pick.push(m);
    // section fill: seen from inside the cut, the back faces stand for the cut material
    const cm = new THREE.MeshBasicMaterial({ color: CAPCOL[p.slot] || '#cccccc', side: THREE.BackSide });
    const c = new THREE.Mesh(geo, cm);
    c.visible = false;
    c.renderOrder = 1;
    groups[p.id].add(c);
    caps[p.id] = c;
    capMats.push(cm);
  }

  /* board */
  const board = new THREE.Group();
  groups.board.add(board);
  const B = await createBoard(bdata, REV, board, renderer, { skip: new Set(['USB1', 'J2']), px: 30 });
  B.pickables.forEach(o => { o.userData.part = 'board'; pick.push(o); });
  B.core.userData = { part: 'board' };
  pick.push(B.core);
  const boardCaps = [];
  [B.core, ...B.pickables].forEach(o => {
    if (o.geometry.type === 'PlaneGeometry') return;
    const cm = new THREE.MeshBasicMaterial({ color: o === B.core ? '#b59d5c' : '#4a4d53', side: THREE.BackSide });
    const c = new THREE.Mesh(o.geometry, cm);
    c.position.copy(o.position);
    c.scale.copy(o.scale);
    if (o.scale.z < 0) cm.side = THREE.BackSide;
    c.visible = false;
    o.parent.add(c);
    boardCaps.push(c);
    capMats.push(cm);
  });

  /* printed artwork; the drawing follows the configuration */
  const svgText = {};
  const drawing = k => svgText[k] || (svgText[k] = get(`enclosure/${ID}-${k}.svg`, 'text'));
  const PLACE = {       // part, drawing, plane
    front: { on: 'front', key: () => 'front-' + C.style, z: () => P.front_out + 0.012 },
    field: { on: 'front', key: () => C.style === 'panel' ? 'field-' + C.keys : null, z: () => P.front_out + 0.008 },
    letters: { on: 'front', key: () => C.style === 'full' ? null : 'ab-' + C.keys, z: () => P.front_out + 0.012 },
    plate: { on: 'lens', key: () => plated() ? 'plate-' + C.style : null, z: () => P.front_out + 0.212 },
    lens: { on: 'lens', key: () => 'lens-' + same('style', 'lens') + '-' + C.notch, z: () => plated() ? P.front_out - 0.36 : 2.80 + P.tape - 0.02 },
    back: { on: 'rear', key: () => 'back', back: true, z: () => P.rear_out - 0.012 },
    glow: { on: 'rear', key: () => 'glow-' + C.symbol, back: true, z: () => P.rear_out - 0.016 },
    side: { on: 'front', key: () => 'side', side: true },
  };
  const decals = {};
  let turn = 0;
  async function decal(slot, ink, accent) {
    const pl = PLACE[slot], k = pl.key(), my = ++turn;
    let d = decals[slot];
    if (d) d.want = my; else d = decals[slot] = { want: my };
    if (!k) { if (d.mesh) d.mesh.visible = false; d.off = true; dirty = true; return; }
    const a = D.art[k];
    const t = (await drawing(k)).replaceAll('#010101', ink).replaceAll('#020202', accent).replaceAll('#030303', '#e9e7e2').replaceAll('#040404', S.colors.inlay);
    const url = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    const img = await loadImage(url);
    URL.revokeObjectURL(url);
    if (d.want !== my) return;          // a later choice is already on its way
    const pxmm = slot === 'side' ? 40 : 30;
    if (d.key !== k) {
      if (d.mesh) { d.mesh.removeFromParent(); d.mesh.geometry.dispose(); d.mesh.material.dispose(); d.tex.dispose(); }
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(a.w * pxmm), height: Math.round(a.h * pxmm) });
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const over = { map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: slot === 'lens' };
      const mat = slot === 'glow' ? new THREE.MeshBasicMaterial({ ...over, toneMapped: false }) : new THREE.MeshStandardMaterial({ ...over, roughness: 0.6 });
      if (slot === 'lens') { mat.alphaTest = 0.5; mat.transparent = false; mat.roughness = 0.35; mat.side = THREE.DoubleSide; }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.h), mat);
      if (pl.side) {        // seen from the left: right is -Y, up is +Z
        m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)));
        m.position.set(-P.gap - P.wall - 0.004, H - a.x0 - a.w / 2, a.y0 + a.h / 2);
      } else if (pl.back) {
        m.rotation.y = Math.PI;
        m.position.set(W - a.x0 - a.w / 2, a.y0 + a.h / 2, pl.z());
      } else m.position.set(a.x0 + a.w / 2, a.y0 + a.h / 2, pl.z());
      m.renderOrder = slot === 'lens' ? 2 : slot === 'plate' ? 7 : slot === 'glow' ? 5 : slot === 'field' ? 3 : 4;
      groups[pl.on].add(m);
      Object.assign(d, { key: k, mesh: m, canvas, tex });
    }
    d.off = false;
    d.mesh.material.clippingPlanes = clipping ? [clipPlane] : null;     // the drawing can arrive after the mode is set
    d.mesh.visible = decalOn(slot);
    const g = d.canvas.getContext('2d'), w = d.canvas.width, h = d.canvas.height;
    g.clearRect(0, 0, w, h);
    if (slot === 'glow' && S.lights) {
      // halo on the surface, then the bright line
      g.globalAlpha = 0.5; g.filter = `blur(${1.6 * pxmm}px)`; g.drawImage(img, 0, 0, w, h);
      g.globalAlpha = 0.75; g.filter = `blur(${0.45 * pxmm}px)`; g.drawImage(img, 0, 0, w, h);
      g.filter = 'none'; g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffb765'; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }
    g.drawImage(img, 0, 0, w, h);
    if (slot === 'glow') d.mesh.material.color.set(S.lights ? '#fff3d8' : '#d8d5cd');
    d.tex.needsUpdate = true;
    dirty = true;
  }
  const decalOn = slot => {
    const m = S.mode;
    if (decals[slot] && decals[slot].off) return false;
    if (slot === 'lens') return m !== 'wiring';
    return m !== 'wiring' && !(m === 'inspect' && scanReady());
  };

  /* lights of the front: ends of the light pipes */
  const glow = new THREE.Group();
  groups['pipes-row'].add(glow);
  // bright core, darker rim: the end face of a light pipe
  const pipeTex = color => {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 4, 32, 32, 44);
    f.addColorStop(0, '#ffffff'); f.addColorStop(0.5, color); f.addColorStop(1, '#' + new THREE.Color(color).multiplyScalar(0.80).getHexString());
    g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const halo = () => {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 6, 32, 32, 32);
    f.addColorStop(0, 'rgba(255,255,255,.55)'); f.addColorStop(0.45, 'rgba(255,255,255,.16)'); f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
    h.position.z = 0.004;
    h.renderOrder = 8;
    return h;
  };
  const pipeLight = (k, color, parent) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: pipeTex(color), toneMapped: false }));
    m.position.set(D.data[k][0], D.data[k][1], P.front_out + 0.02);
    m.renderOrder = 7;
    m.add(halo());
    parent.add(m);
    return m;
  };
  const WHITE = '#fbfcff';
  ['LED7', 'LED6', 'LED5', 'LED4', 'LED3'].forEach(k => pipeLight(k, WHITE, glow));
  const st = pipeLight('LED1', WHITE, groups['pipe-status']);

  /* wiring */
  const wires = {};
  const wireGroup = new THREE.Group();
  world.add(wireGroup);
  for (const h of D.harness) {
    const g = new THREE.Group();
    g.userData.harness = h.id;
    for (const w of h.wires) {
      const curve = new THREE.CatmullRomCurve3(w.pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, h.od / 2, 12), std({ color: w.color, roughness: 0.45 }));
      m.castShadow = true;
      m.userData = { harness: h.id };
      g.add(m);
      pick.push(m);
    }
    wires[h.id] = g;
    wireGroup.add(g);
  }

  /* ---- state ------------------------------------------------------------------------------ */
  const S = { mode: 'product', explode: 0, step: 0, t: 0, playing: false, axis: 'x', cut: 0.5, flip: false, inspect: 'wall', harness: null, sel: null,
    hidden: new Set(), solo: null, preset: 'warm', finish: 'fine', colors: { ...PRESETS[0].c }, lights: true, light: true };
  const scanReady = () => !!scan && Object.keys(D.varies).length > 0 && SCAN.some(k => scan[fileOf(k)]);
  let dirty = true;
  const offs = Object.fromEntries(D.parts.map(p => [p.id, new THREE.Vector3()]));

  /* materials */
  function applyCMF() {
    const f = FINISH[S.finish];
    for (const [slot, m] of Object.entries(cmf)) {
      const sh = SHELLS.has(slot), key_ = slot === 'ab' ? FINISH.gloss : slot === 'ss' ? FINISH.soft : slot === 'bezel' && S.finish !== 'gloss' ? FINISH.fine : FINISH.fine;
      const q = sh ? f : key_;
      // the slim frame of the pebble style takes the colour of the body
      const from = slot === 'bezel' && C.style === 'pebble' ? 'front' : slot;
      m.color.set(S.colors[from]);
      m.roughness = q.rough;
      m.metalness = 0;
      m.clearcoat = q.coat || 0;
      m.clearcoatRoughness = 0.08;
      m.sheen = q.sheen || 0;
      m.sheenRoughness = 0.5;
      m.sheenColor.set('#ffffff').multiplyScalar(0.25);
      m.transmission = q.trans || 0;
      m.thickness = q.trans ? 1.2 : 0;
      m.ior = 1.5;
      m.attenuationColor.set(S.colors[from]);
      m.attenuationDistance = q.trans ? 2.2 : Infinity;
      if (q.trans) m.color.set(S.colors[from]).lerp(new THREE.Color('#ffffff'), 0.25);
      m.userData.grain.bump.value = q.bump;
      m.userData.grain.freq.value = q.freq;
      m.needsUpdate = true;
    }
    const auto = c => lum(c) > 0.32 ? '#5c5960' : '#d8d6d2';
    const cf = S.colors;
    const front = cf.ink || auto(cf.front), rear = cf.inkRear || (cf.rear === cf.front ? cf.ink : null) || auto(cf.rear), acc = cf.accentRear || cf.accent;
    S.prints = Promise.all([['front', front, cf.accent], ['letters', front, cf.accent], ['field', front, cf.accent], ['plate', front, cf.accent], ['lens', front, cf.accent], ['side', front, cf.accent], ['back', rear, acc], ['glow', rear, acc]].map(([k, a, b]) => decal(k, a, b)));
    for (const [k, v] of Object.entries(C)) $$(`[data-pick=${k}] button`).forEach(b => b.classList.toggle('on', b.dataset.v === v));
    const low = plated() ? -0.40 : 0;
    [...glow.children, st].forEach(q => { q.position.z = P.front_out + 0.02 + low; });
    $('.style-note').textContent = STYLE[C.style][1] + KEYSET[C.keys][1].replace('含键帽最厚。', `含键帽厚 ${(abTop() - P.rear_out).toFixed(1)} mm。`);
    $$('[data-preset]').forEach(b => b.classList.toggle('on', b.dataset.preset === S.preset));
    $$('[data-finish]').forEach(b => b.classList.toggle('on', b.dataset.finish === S.finish));
    $$('[data-color]').forEach(i => { i.value = S.colors[i.dataset.color]; });
    $('.cmf-spec').textContent = '机身与 B 面：' + f.spec + '。按键：ABS，十字键细咬花，A / B 高光。';
    dirty = true;
  }

  const ghost = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.4, depthWrite: false });
  let scan = null;
  const scanMats = {};
  const SCAN = ['front', 'rear', 'dpad', 'cap-a'];
  async function loadScan() {
    scan = scan || {};
    const want = SCAN.map(fileOf).filter(f => f && !scan[f]);
    if (!want.length) return scan;
    note('正在载入壁厚与拔模数据');
    await Promise.all(want.map(async f => {
      const k = f.split('@')[0], e = D.scan[f];
      const buf = await get(`enclosure/${ID}-scan-${f.replace('@', '-')}.bin`, 'arrayBuffer');
      const q = new Int16Array(buf, e.p, e.t * 9), pos = new Float32Array(e.t * 9), w = new Uint8Array(buf, e.w, e.t);
      for (let i = 0; i < pos.length; i++) pos[i] = e.lo[i % 3] + (q[i] + 32767) * e.s[i % 3];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.computeVertexNormals();
      const nor = g.attributes.normal.array;
      const cw = new Float32Array(e.t * 9), cd = new Float32Array(e.t * 9), c = new THREE.Color();
      for (let i = 0; i < e.t; i++) {
        wallColor(w[i] * 0.02, c);
        const d = draftColor(Math.asin(Math.min(1, Math.abs(nor[i * 9 + 2]))) * 57.2958);
        for (let j = 0; j < 3; j++) { c.toArray(cw, i * 9 + j * 3); d.toArray(cd, i * 9 + j * 3); }
      }
      g.userData = { wall: cw, draft: cd };
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cw), 3));
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
      m.visible = false;
      m.userData = { part: k, scan: w };
      if (scan[f]) return;
      groups[k].add(m);
      pick.push(m);
      scan[f] = m;
    }));
    note('');
    return scan;
  }
  const WALL = [[0.4, '#b3261e'], [0.8, '#f08a3c'], [1.0, '#f2d34f'], [1.2, '#4fb477'], [1.6, '#3f8fd0'], [2.4, '#3a4ea3'], [4, '#2b2f63']].map(([v, c]) => [v, new THREE.Color(c)]);
  function wallColor(v, out) {
    if (v <= WALL[0][0]) return out.copy(WALL[0][1]);
    for (let i = 1; i < WALL.length; i++) if (v <= WALL[i][0]) return out.copy(WALL[i - 1][1]).lerp(WALL[i][1], (v - WALL[i - 1][0]) / (WALL[i][0] - WALL[i - 1][0]));
    return out.copy(WALL[WALL.length - 1][1]);
  }
  const DRAFT = [['#e2703a', '小于 0.2°'], ['#f2d34f', '0.2° 至 0.9°'], ['#4fb477', '0.9° 至 5°'], ['#8f959d', '大于 5°，不需要拔模']];
  const dc = DRAFT.map(d => new THREE.Color(d[0]));
  const draftColor = a => a < 0.2 ? dc[0] : a < 0.9 ? dc[1] : a < 5 ? dc[2] : dc[3];

  /* visibility and material swaps for the current mode */
  function refresh() {
    const m = S.mode, insp = m === 'inspect' && scanReady();
    const wiring = m === 'wiring';
    for (const p of D.parts) {
      const g = groups[p.id];
      let vis = has(p.id) && !S.hidden.has(p.id) && (!S.solo || S.solo === p.id);
      if (m === 'steps') vis = stepState(p.id) >= 0 && vis;
      if (m === 'inspect') vis = SCAN.includes(p.id) && (S.solo ? S.solo === p.id : true) && !S.hidden.has(p.id);
      if (p.id === 'tf-card' && m === 'product') vis = false;
      g.visible = vis;
      const mesh = meshes[p.id];
      if (mesh) {
        const gh = wiring && ['front', 'rear', 'bezel', 'lens', 'battery', 'speaker', 'dpad', 'cap-a', 'cap-b', 'rubber-dpad', 'rubber-ab', 'rubber-ss', 'speaker-foam', 'coil-ferrite', 'filament'].includes(p.id);
        mesh.material = gh ? ghost : mesh.userData.base;
        mesh.castShadow = !gh && !['lens', 'clear'].includes(p.slot);
        mesh.visible = !(insp && scan[fileOf(p.id)]);
      }
      for (const [f, q] of Object.entries(scan || {})) if (q.userData.part === p.id) q.visible = insp && f === fileOf(p.id);
      const q = insp && scan[fileOf(p.id)];
      if (q) {
        q.geometry.attributes.color.array.set(q.geometry.userData[S.inspect === 'draft' ? 'draft' : 'wall']);
        q.geometry.attributes.color.needsUpdate = true;
      }
    }
    for (const [k, d] of Object.entries(decals)) if (d.mesh) d.mesh.visible = decalOn(k);
    for (const h of D.harness) {
      const g = wires[h.id];
      let v = ['wiring', 'explode', 'section'].includes(m) || (m === 'product' && S.finish === 'clear');
      if (m === 'explode') v = S.explode < 0.02 && S.finish === 'clear';
      if (m === 'steps') v = wireStep(h.id);
      if (S.solo) v = false;
      g.visible = v;
      g.children.forEach(w => {
        w.material.transparent = wiring && S.harness && S.harness !== h.id;
        w.material.opacity = w.material.transparent ? 0.18 : 1;
        w.material.emissive.set(wiring && S.harness === h.id ? w.material.color : '#000000');
        w.material.emissiveIntensity = 0.45;
      });
    }
    glow.visible = st.visible = S.lights && !['inspect', 'wiring', 'section'].includes(m) && (m !== 'steps' || S.t > D.steps.length - 0.6);
    // section
    clipping = m === 'section';
    const cp = clipping ? [clipPlane] : null;
    world.traverse(o => {
      if (!o.material) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(q => {
        if (q.clippingPlanes !== cp && !(q.clippingPlanes == null && cp == null)) { q.clippingPlanes = cp; q.clipShadows = !!cp; q.needsUpdate = true; }
      });
    });
    Object.values(caps).forEach(c => { c.visible = clipping; });
    boardCaps.forEach(c => { c.visible = clipping; });
    setSelection();
    dirty = true;
  }

  /* selection outline: a tint, removed with the material copy */
  let tinted = [];
  function setSelection() {
    tinted.forEach(([o, m]) => { o.material.dispose && o.material !== m && o.material.dispose(); o.material = m; });
    tinted = [];
    $$('.tree [data-part]').forEach(r => r.classList.toggle('sel', r.dataset.part === S.sel));
    if (!S.sel || S.mode === 'inspect' || !meshes[S.sel]) return;
    const o = meshes[S.sel];
    if (o.material === ghost) return;
    const c = o.material.clone();
    if (o.material.userData.grain) { grain(c, o.material.userData.grain.bump.value, o.material.userData.grain.freq.value); }
    c.emissive = new THREE.Color('#e93024');
    c.emissiveIntensity = 0.22;
    tinted.push([o, o.material]);
    o.material = c;
  }

  /* ---- assembly sequence --------------------------------------------------------------------- */
  const N = D.steps.length;
  const sched = {};           // part -> { step index, start, end } in step units
  D.steps.forEach((s, i) => {
    const n = s.moves.length, w = 0.78 / n;
    s.moves.forEach((mv, k) => mv.parts.forEach(p => { sched[p] = { i, a: i + 0.08 + k * w, b: i + 0.08 + (k + 1) * w, mv }; }));
  });
  const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  function stepState(id) {
    const q = sched[id];
    if (!q) return 1;
    return S.t < q.a - 0.001 ? -1 : Math.min(1, (S.t - q.a) / (q.b - q.a));
  }
  function wireStep(id) {
    const i = D.steps.findIndex(s => (s.harness || []).includes(id));
    if (i < 0) return false;
    if (id === 'cob') return S.t >= sched.rear.b;
    const plug = D.harness.find(h => h.id === id).plug;
    return S.t >= (plug && id !== 'speaker' ? i + 0.86 : plug ? sched[plug].b : sched.board.b);
  }
  const v3 = (a, k) => new THREE.Vector3(a[0], a[1], a[2]).multiplyScalar(k);
  // the board enters tilted with the wheel first, is pushed to that side and laid flat (same way points as the fit check)
  const qa = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0);
  function hingeOffset(id, h, k, out) {
    const w = h.way, max = w[w.length - 1][0];
    const lift = 46 * (1 - ease(Math.min(1, k / 0.35))), slide = h.slide * (1 - ease(Math.max(0, Math.min(1, (k - 0.35) / 0.25))));
    const deg = max * (1 - ease(Math.max(0, (k - 0.6) / 0.4))), a = deg / 57.29578;
    let i = 1;
    while (i < w.length - 1 && w[i][0] < deg) i++;
    const sh = w[i - 1][1] + (w[i][1] - w[i - 1][1]) * (deg - w[i - 1][0]) / (w[i][0] - w[i - 1][0]);
    qa.setFromAxisAngle(yAxis, -a);
    out.set(-h.x, 0, -h.z).applyQuaternion(qa).add(new THREE.Vector3(h.x + sh - slide * Math.cos(a), 0, h.z - slide * Math.sin(a) - lift));
    groups[id].quaternion.copy(qa);
    return out;
  }
  function stepOffset(id, out) {
    const q = sched[id], k = stepState(id);
    out.set(0, 0, 0);
    if (!q || k >= 1 || k < 0) return out;
    const { dir, travel, hinge } = q.mv;
    if (hinge) return hingeOffset(id, hinge, k, out);
    if (travel) {
      if (k < 0.55) return out.copy(v3(dir, -travel)).add(new THREE.Vector3(0, 0, -36 * (1 - ease(k / 0.55))));
      return out.copy(v3(dir, -travel * (1 - ease((k - 0.55) / 0.45))));
    }
    return out.copy(v3(dir, -58 * (1 - ease(k))));
  }

  /* ---- poses and camera ------------------------------------------------------------------------ */
  const Q = {
    up: new THREE.Quaternion(), down: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
    face: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)),
  };
  let pose = 'up', camGoal = null;
  function setView(name, instant) {
    const [d, f] = VIEWS[name];
    const asp = stage.clientWidth / Math.max(1, stage.clientHeight);
    const base = 232 * f * Math.max(1, 1.62 / asp);
    camGoal = new THREE.Vector3(...d).normalize().multiplyScalar(base);
    if (instant) { camera.position.copy(camGoal); camGoal = null; controls.target.set(0, 0, 0); }
    $$('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === name));
    dirty = true;
  }
  controls.addEventListener('start', () => { camGoal = null; });
  controls.addEventListener('change', () => { dirty = true; });

  const cutView = () => ({ x: 'cutx', y: 'cuty', z: 'front' })[S.axis];
  function setMode(m) {
    S.mode = m;
    S.playing = false;
    if (m !== 'steps') pose = 'up';
    $$('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    $$('[data-for]').forEach(e => { e.hidden = !e.dataset.for.split(' ').includes(m); });
    if (m === 'product') { S.explodeGoal = 0; setView('hero'); }
    if (m === 'explode') { S.explodeGoal = +$('[data-range=explode]').value / 100; setView('explode'); }
    if (m === 'section') { S.explodeGoal = 0; setCut(); setView(cutView()); }
    if (m === 'wiring') { S.explodeGoal = 0; setView('rear34'); }
    if (m === 'inspect') { S.explodeGoal = 0.55; setView('scan'); loadScan().then(refresh); legend(); }
    if (m === 'steps') { S.explodeGoal = 0; if (S.t >= N || S.t < 0.05) S.t = 0.9; stepUI(true); }
    refresh();
    panelFor();
    hash();
  }

  /* section plane */
  function setCut() {
    const r = { x: [-P.gap - P.wall - 1, W + 4], y: [-3, H + 3], z: [P.rear_out - 0.2, P.front_out + 2] }[S.axis];
    const v = r[0] + (r[1] - r[0]) * S.cut;
    const o = { x: v - W / 2, y: v - H / 2, z: v - midZ }[S.axis];
    const n = { x: [-1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] }[S.axis], s = S.flip ? -1 : 1;
    clipPlane.normal.set(n[0] * s, n[1] * s, n[2] * s);
    clipPlane.constant = o * s;
    $('.cutval').textContent = S.axis.toUpperCase() + ' = ' + v.toFixed(1) + ' mm';
    dirty = true;
  }

  /* ---- panel -------------------------------------------------------------------------------------- */
  const info_ = $('.case-info');
  const dl = rows => '<dl>' + rows.filter(r => r[1]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('') + '</dl>';
  function partPanel(id, des) {
    const p = meta[id];
    if (des && byDes[des]) {
      const c = byDes[des];
      return `<h3>${esc(des)}</h3><div class="sub">${esc(c.value || c.mpn || '')}</div>` + dl([['型号', esc(c.mpn || c.device)], ['封装', esc(c.fp)], ['所在面', c.side === 'B' ? '背面' : '正面'], ['位置', `${c.x.toFixed(2)}, ${c.y.toFixed(2)} mm`], ['所属', '主板组件']]);
    }
    const q = solid(id), w = q.wall;
    return `<h3>${esc(p.name)}</h3><div class="sub">${esc(p.group)}</div>` + dl([
      ['材料', SHELLS.has(p.slot) ? esc(FINISH[S.finish].spec) : esc(p.material)], ['工艺', esc(p.process)],
      ['尺寸', q.size && q.size.map(v => v.toFixed(2)).join(' × ') + ' mm'], ['Z 范围', q.z && `${q.z[0].toFixed(2)} 至 ${q.z[1].toFixed(2)} mm`],
      ['质量', q.mass && `约 ${q.mass.toFixed(2)} g`], ['壁厚中位数', w && w.median.toFixed(2) + ' mm'], ['安装步骤', sched[id] && `第 ${sched[id].i + 1} 步`]]) +
      (p.note ? `<div class="why">${esc(p.note)}</div>` : '') +
      `<div class="acts"><button data-act="solo">${S.solo === id ? '取消单独显示' : '单独显示'}</button><button data-act="hide">${S.hidden.has(id) ? '显示' : '隐藏'}</button></div>`;
  }
  function harnessPanel() {
    const rows = D.harness.map(h => {
      const ws = D.wires.filter(w => w.harness === h.id);
      return `<button class="hrow${S.harness === h.id ? ' on' : ''}" data-harness="${h.id}"><b>${esc(h.name)}</b><span>${esc(h.socket)} · ${esc(h.awg)}</span>` +
        h.wires.map((w, i) => `<i><em style="background:${w.color}"></em>${w.pin} 脚 ${esc(w.name)}<u>${(h.slack ? '下料 ' : '') + (ws[i] ? ws[i].cut.toFixed(0) : '—') + ' mm'}</u></i>`).join('') +
        (S.harness === h.id ? `<small>${esc(h.note)}</small>` : '') + '</button>';
    }).join('');
    return `<h3>线束</h3><div class="sub">单击条目突出显示。下料长度含两端余量，首件核定。</div><div class="hlist">${rows}</div>`;
  }
  function sectionPanel() {
    const L = [['A / B 键帽顶', abTop()], ...(C.keys === 'agb' ? [['A / B 抬高面', P.agb_island[1]]] : []), ['A 面外表面', P.front_out], ['A 面内表面', P.front_in], ['屏幕模组顶', 2.10], ['板面（零位）', 0], ['主板背面', -1.6],
      ['电池表面', -1.6 - P.battery_tape - P.battery[2]], ['插座表面', -5.17], ['B 面内表面', P.rear_in], ['滚轮下缘', -5.60], ['灯丝下缘', P.filament.z - P.filament.d / 2], ['B 面外表面', P.rear_out]].sort((a, b) => b[1] - a[1]);
    return `<h3>厚度叠层</h3><div class="sub">机身 ${(P.front_out - P.rear_out).toFixed(1)} mm，含键帽 ${(abTop() - P.rear_out).toFixed(1)} mm。以主板正面为零位。</div>` + '<table class="stack">' + L.map(([a, b]) => `<tr><td>${a}</td><td>${b > 0 ? '+' : ''}${b.toFixed(2)}</td></tr>`).join('') + '</table>';
  }
  function inspectPanel() {
    return S.inspect === 'wall'
      ? '<h3>壁厚</h3><div class="sub">由表面沿法线向内测得，单位 mm。</div>' + SCAN.map(k => [k, solid(k).wall]).map(([k, w]) => `<div class="wrow"><b>${esc(meta[k].name)}</b><span>中位数 ${w.median.toFixed(2)}</span><span>5% 分位 ${w.p5.toFixed(2)}</span></div>`).join('') +
        '<div class="why">外观面以 1.20 mm 为主。B 面为 1.50 mm，电池处减薄到 1.05 mm，灯丝线槽处为 0.43 mm 透光层。大于 2.0 mm 的区域为螺丝柱与壁面交汇处，量产前需减胶。</div>'
      : '<h3>拔模</h3><div class="sub">侧面与出模方向（Z）的夹角。</div>' + '<div class="why">机身外侧壁单向拔模 0.5°，内壁、螺丝柱为 0.25° 至 0.5°。机身为一体件，四侧开口需要侧抽芯；橙色面为开口侧面、支撑筋与按键孔，开模前由模具厂确定拔模量。</div>';
  }
  function panelFor() {
    let h;
    if (S.mode === 'wiring') h = harnessPanel();
    else if (S.sel) h = partPanel(S.sel, S.des);
    else if (S.mode === 'section') h = sectionPanel();
    else if (S.mode === 'inspect') h = inspectPanel();
    else if (S.mode === 'steps') h = stepPanel();
    else h = `<h3>外壳 ${ID.toUpperCase()}</h3><div class="sub">配套 ${REV.toUpperCase()} 主板</div>` + dl([['外形', `${(W + 3.6).toFixed(1)} × ${(H + 3.6).toFixed(1)} mm`], ['机身厚度', (P.front_out - P.rear_out).toFixed(1) + ' mm'], ['含键帽', (abTop() - P.rear_out).toFixed(1) + ' mm'], ['灯丝', D.symbols[C.symbol].length <= 111 ? '110 mm 规格' : '190 mm 规格'],
      ['壳体质量', `约 ${(solid('front').mass + solid('rear').mass).toFixed(1)} g`], ['固定', 'M2 × 8 螺丝与铜螺母各 4 只']]) + '<p class="empty" style="margin-top:12px">单击模型或下方清单中的零件查看材料与工艺。</p>';
    info_.innerHTML = h;
  }
  function select(id, des) {
    S.sel = id;
    S.des = des || null;
    setSelection();
    panelFor();
    dirty = true;
  }

  /* parts tree */
  const tree = $('.tree');
  const byGroup = {};
  D.parts.forEach(p => { (byGroup[p.group] = byGroup[p.group] || []).push(p); });
  tree.innerHTML = Object.entries(byGroup).map(([g, ps]) => `<div class="tg"><h4>${esc(g)}</h4>` + ps.map(p => `<div data-part="${p.id}"><input type="checkbox" checked aria-label="显示 ${esc(p.name)}"><button>${esc(p.name)}</button></div>`).join('') + '</div>').join('');
  tree.addEventListener('click', ev => {
    const r = ev.target.closest('[data-part]');
    if (!r) return;
    if (ev.target.matches('input')) { S.hidden[ev.target.checked ? 'delete' : 'add'](r.dataset.part); refresh(); return; }
    select(S.sel === r.dataset.part ? null : r.dataset.part);
  });
  info_.addEventListener('click', ev => {
    const h = ev.target.closest('[data-harness]'), a = ev.target.closest('[data-act]');
    if (h) { S.harness = S.harness === h.dataset.harness ? null : h.dataset.harness; refresh(); panelFor(); }
    if (a) {
      if (a.dataset.act === 'solo') S.solo = S.solo === S.sel ? null : S.sel;
      else if (S.hidden.has(S.sel)) S.hidden.delete(S.sel); else S.hidden.add(S.sel);
      $$('.tree [data-part]').forEach(r => { r.querySelector('input').checked = !S.hidden.has(r.dataset.part); });
      refresh();
      panelFor();
    }
  });

  /* sequence UI */
  const list = $('.steplist');
  list.innerHTML = D.steps.map((s, i) => `<button data-step="${i}"><i>${i + 1}</i>${esc(s.title)}</button>`).join('');
  const cur = () => Math.max(0, Math.min(N - 1, Math.floor(S.t - 1e-6)));
  const count = a => [...new Set(a)].map(n => { const k = a.filter(x => x === n).length; return k > 1 ? n + '，' + k + ' 件' : n; }).join('、');
  function stepPanel() {
    const s = D.steps[cur()];
    return `<h3>${esc(s.title)}</h3><div class="sub">第 ${s.id} 步，共 ${N} 步</div><p>${esc(s.text)}</p><div class="why"><b>检查项</b><br>${esc(s.check)}</div>` +
      '<dl style="margin-top:14px"><dt>零件</dt><dd>' + count(s.moves.flatMap(m => m.parts).filter(has).map(p => esc(meta[p].name))) + '</dd></dl>';
  }
  let lastStep = -1;
  function stepUI(force) {
    const c = cur();
    $('[data-range=step]').value = Math.round(S.t * 100);
    $('.stepval').textContent = `${c + 1} / ${N}`;
    $('[data-act2=play]').textContent = S.playing ? '暂停' : '播放';
    if (c === lastStep && !force) return;
    lastStep = c;
    list.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', i === c); b.classList.toggle('done', i < c); });
    const b = list.children[c];
    list.scrollTo({ left: b.offsetLeft - list.clientWidth / 2 + b.offsetWidth / 2, top: b.offsetTop - list.clientHeight / 2, behavior: 'smooth' });
    const v = D.steps[c].view;
    pose = v === 'front' ? 'face' : v === 'iso' ? 'up' : 'down';
    setView(v === 'front' ? 'benchTop' : v === 'iso' ? 'hero' : 'bench');
    S.sel = null;
    panelFor();
    hash();
  }
  function goStep(t) { S.t = Math.max(0.02, Math.min(N, t)); stepUI(); refresh(); }
  list.addEventListener('click', ev => {
    const b = ev.target.closest('[data-step]');
    if (b) { S.playing = true; S.stopAt = +b.dataset.step + 0.92; goStep(+b.dataset.step + 0.03); stepUI(true); }
  });
  $$('[data-act2]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.act2;
    if (a === 'play') { S.playing = !S.playing; S.stopAt = null; if (S.t >= N - 0.05) S.t = 0.02; }
    if (a === 'prev') { S.playing = false; goStep(cur() - 1 + 0.92); }
    if (a === 'next') { S.playing = true; const n = Math.min(N - 1, S.t % 1 < 0.9 && !S.playing ? cur() : cur() + 1); S.stopAt = n + 0.92; goStep(n + 0.03); }
    stepUI(true);
  }));

  /* controls */
  $$('[data-mode]').forEach(b => b.addEventListener('click', () => { S.sel = null; S.solo = null; setMode(b.dataset.mode); if (M.on) setMeasure(true); }));
  $$('[data-view]').forEach(b => b.addEventListener('click', () => { if (S.mode !== 'steps') pose = 'up'; setView(b.dataset.view); }));
  $('[data-range=explode]').addEventListener('input', ev => { S.explodeGoal = ev.target.value / 100; dirty = true; });
  $('[data-range=step]').addEventListener('input', ev => { S.playing = false; goStep(ev.target.value / 100); });
  $('[data-range=cut]').addEventListener('input', ev => { S.cut = ev.target.value / 100; setCut(); });
  $$('[data-axis]').forEach(b => b.addEventListener('click', () => {
    S.axis = b.dataset.axis;
    $$('[data-axis]').forEach(x => x.classList.toggle('on', x === b));
    setCut();
    setView(cutView());
  }));
  $('[data-opt=flip]').addEventListener('change', ev => { S.flip = ev.target.checked; setCut(); });
  $('[data-opt=lights]').addEventListener('change', ev => { S.lights = ev.target.checked; applyCMF(); refresh(); });
  $('[data-opt=studio]').addEventListener('change', ev => { backdrop(ev.target.checked); floor.material.opacity = ev.target.checked ? 0.26 : 0.5; dirty = true; });
  $('[data-opt=labels]').addEventListener('change', () => { dirty = true; });
  $$('[data-inspect]').forEach(b => b.addEventListener('click', () => {
    S.inspect = b.dataset.inspect;
    $$('[data-inspect]').forEach(x => x.classList.toggle('on', x === b));
    legend();
    refresh();
    panelFor();
  }));
  function legend() {
    $('.scale').innerHTML = S.inspect === 'wall'
      ? '<span class="bar" style="background:linear-gradient(90deg,' + WALL.slice(0, 6).map(w => '#' + w[1].getHexString()).join(',') + ')"></span>' + '<span class="ticks">' + WALL.slice(0, 6).map(w => `<i>${w[0].toFixed(1)}</i>`).join('') + '</span>'
      : DRAFT.map(d => `<span class="chip"><i style="background:${d[0]}"></i>${d[1]}</span>`).join('');
  }
  $('.presets').innerHTML = PRESETS.map(p => `<button data-preset="${p.id}" title="${p.name}"><i style="background:linear-gradient(135deg,${p.c.front} 0 50%,${p.c.rear} 50% 100%)"></i><em style="background:${p.c.ab}"></em>${p.name}</button>`).join('');
  const choice = (k, o) => { $(`[data-pick=${k}]`).innerHTML = Object.entries(o).map(([v, n]) => `<button data-v="${v}">${Array.isArray(n) ? n[0] : n}</button>`).join(''); };
  choice('style', STYLE);
  choice('keys', KEYSET);
  choice('symbol', SYMBOL);
  choice('notch', NOTCH);
  // cards of the page that show a style with its colours
  document.querySelectorAll('[data-look]').forEach(e => e.addEventListener('click', ev => {
    ev.preventDefault();
    const l = new URLSearchParams(e.dataset.look), p = PRESETS.find(q => q.id === l.get('cmf'));
    if (p) Object.assign(S, { preset: p.id, finish: p.finish, colors: { ...p.c } });
    if (S.mode !== 'product') setMode('product'); else setView('hero');
    configure('style', l.get('style'));
    root.scrollIntoView({ behavior: 'smooth' });
  }));
  $$('[data-pick]').forEach(e => e.addEventListener('click', ev => { const b = ev.target.closest('[data-v]'); if (b) configure(e.dataset.pick, b.dataset.v); }));
  async function configure(k, v) {
    C[k] = v;
    if (C.style === 'full' && C.keys === 'agb') C[k === 'style' ? 'keys' : 'style'] = k === 'style' ? D.keysets[0] : D.styles[0];     // no such solid
    await loadOwn();        // geometry is taken from C, so a later choice stays consistent
    for (const id of Object.keys(D.varies)) {
      meshes[id].geometry = caps[id].geometry = geometryOf(id);
    }
    if (S.sel && !has(S.sel)) S.sel = null;
    applyCMF();
    if (k === 'symbol' && ['product', 'section'].includes(S.mode)) setView('rear34');
    $$('.tree [data-part]').forEach(r => { r.hidden = !has(r.dataset.part); });
    if (S.mode === 'inspect') loadScan().then(refresh);
    refresh(); panelFor(); hash();
    if (M.on) setMeasure(true);
  }
  $('.finishes').innerHTML = Object.entries(FINISH).map(([k, f]) => `<button data-finish="${k}">${f.name}</button>`).join('');
  $('.colors').innerHTML = Object.entries(SLOT_NAME).map(([k, n]) => `<label><input type="color" data-color="${k}">${n}</label>`).join('');
  $$('[data-preset]').forEach(b => b.addEventListener('click', () => {
    const p = PRESETS.find(q => q.id === b.dataset.preset);
    Object.assign(S, { preset: p.id, finish: p.finish, colors: { ...p.c } });
    applyCMF(); refresh(); panelFor(); hash();
  }));
  $$('[data-finish]').forEach(b => b.addEventListener('click', () => { S.finish = b.dataset.finish; applyCMF(); refresh(); panelFor(); hash(); }));
  $$('[data-color]').forEach(i => i.addEventListener('input', () => {
    S.colors[i.dataset.color] = i.value;
    S.preset = '';
    if (i.dataset.color === 'front') S.colors.ink = null;
    if (i.dataset.color === 'rear') { S.colors.inkRear = null; S.colors.accentRear = null; }
    applyCMF();
  }));
  $('[data-act3=full]').addEventListener('click', () => { document.fullscreenElement ? document.exitFullscreen() : root.querySelector('.case-view').requestFullscreen(); });

  /* picking */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tip = document.getElementById('tip');
  function hit(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const on = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    const hits = ray.intersectObjects(pick.filter(o => on(o) && o.material !== ghost), false);
    return hits.find(h => !clipping || clipPlane.distanceToPoint(h.point) >= 0) || null;
  }
  renderer.domElement.addEventListener('pointermove', ev => {
    if (ev.buttons || ev.pointerType === 'touch') { tip.style.display = 'none'; return; }
    const h = hit(ev);
    if (M.on && M.tool !== 'size') { M.hover = h ? snapPoint(h, ev) : null; tip.style.display = 'none'; dirty = true; return; }
    if (!h) { tip.style.display = 'none'; return; }
    const u = h.object.userData;
    let t;
    if (u.harness) t = `<b>${esc(D.harness.find(q => q.id === u.harness).name)}</b>`;
    else if (u.scan && S.inspect === 'wall') t = `<b>${esc(meta[u.part].name)}</b> <span>壁厚 ${(u.scan[h.faceIndex] * 0.02).toFixed(2)} mm</span>`;
    else t = `<b>${esc(u.des || meta[u.part].name)}</b>` + (u.des && byDes[u.des] ? ` <span>${esc(byDes[u.des].mpn || byDes[u.des].device || '')}</span>` : '');
    tip.innerHTML = t;
    tip.style.display = 'block';
    tip.style.left = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px';
    tip.style.top = (ev.clientY + 16) + 'px';
  });
  renderer.domElement.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
  let down = null;
  renderer.domElement.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
  renderer.domElement.addEventListener('pointerup', ev => {
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 5) return;
    const h = hit(ev);
    if (M.on) { measureAt(h, ev); return; }
    if (h && h.object.userData.harness) { if (S.mode === 'wiring') { S.harness = h.object.userData.harness; refresh(); panelFor(); } return; }
    select(h ? h.object.userData.part : null, h && h.object.userData.des);
  });

  /* ---- measuring ---------------------------------------------------------------------------------------
     Points are kept in the frame of their part, which is the board frame, so that a distance between two parts is
     the one in the assembled state, whatever the exploded view shows. */
  const M = { on: false, tool: 'size', snap: true, pts: [], hover: null, target: null, thick: null };
  const box = $('.measure'), msvg = $('.measure-svg');
  const groupOf = o => { for (let q = o; q; q = q.parent) if (q.userData.part && groups[q.userData.part] === q) return q; return world; };
  function toPart(o, v) { const g = groupOf(o); return { g, p: g.worldToLocal(v.clone()) }; }
  function screenOf(v) {
    const r = renderer.domElement, q = v.clone().project(camera);
    return [(q.x + 1) / 2 * r.clientWidth, (1 - q.y) / 2 * r.clientHeight];
  }
  function snapPoint(h, ev) {
    const o = h.object, r = renderer.domElement.getBoundingClientRect();
    let v = h.point, near = false;
    if (M.snap && h.face) {
      const at = o.geometry.attributes.position, m = [ev.clientX - r.left, ev.clientY - r.top];
      let best = 11;
      for (const i of [h.face.a, h.face.b, h.face.c]) {
        const q = new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld), s = screenOf(q), d = Math.hypot(s[0] - m[0], s[1] - m[1]);
        if (d < best && !(clipping && clipPlane.distanceToPoint(q) < 0)) { best = d; v = q; near = true; }
      }
    }
    const a = toPart(o, v);
    // normal in the frame of the part
    const n = h.face ? h.face.normal.clone().transformDirection(o.matrixWorld).transformDirection(a.g.matrixWorld.clone().invert()) : null;
    return { ...a, n, near, o };
  }
  // distances at which a ray in the part frame leaves or enters a mesh
  function crossings(o, g, from, dir) {
    const geo = o.geometry, at = geo.attributes.position, ix = geo.index, n = ix ? ix.count : at.count, out = [];
    const mat = g.matrixWorld.clone().invert().multiply(o.matrixWorld), ray3 = new THREE.Ray(from, dir), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i < n; i += 3) {
      const [i0, i1, i2] = ix ? [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)] : [i, i + 1, i + 2];
      a.fromBufferAttribute(at, i0).applyMatrix4(mat); b.fromBufferAttribute(at, i1).applyMatrix4(mat); c.fromBufferAttribute(at, i2).applyMatrix4(mat);
      if (ray3.intersectTriangle(a, b, c, false, t)) out.push(t.distanceTo(from));
    }
    return out;
  }
  function measureAt(h, ev) {
    dirty = true;
    if (M.tool === 'size') {
      M.target = h && h.object.userData.part ? { part: h.object.userData.part, des: h.object.userData.des, o: h.object } : null;
      return measureText();
    }
    if (!h) return;
    const p = snapPoint(h, ev);
    if (M.tool === 'dist') {
      if (M.pts.length === 2) M.pts = [];
      M.pts.push(p);
      return measureText();
    }
    // thickness: straight into the material from the point that was hit, without snapping
    const q = toPart(h.object, h.point), n = p.n.clone().negate(), from = q.p.clone().addScaledVector(n, 0.004);
    const own_ = crossings(h.object, q.g, from, n).filter(d => d > 0.01).sort((a, b) => a - b);
    let far = 0;
    pick.forEach(o => {
      if (!o.visible || !o.userData.part || !groups[o.userData.part].visible || o.material === ghost || o.userData.part === 'tf-card') return;
      crossings(o, groups[o.userData.part], from, n).forEach(d => { far = Math.max(far, d); });
    });
    M.thick = { g: q.g, p: q.p, n, t: own_.length ? own_[0] + 0.004 : null, all: far ? far + 0.004 : null, part: h.object.userData.part };
    measureText();
  }
  function bounds() {
    scene.updateMatrixWorld(true);
    const b = new THREE.Box3(), t = M.target;
    if (t) {
      const g = groups[t.part];
      if (t.des || t.part === 'board') { const m = g.matrixWorld.clone().invert().multiply(t.o.matrixWorld); t.o.geometry.computeBoundingBox(); b.copy(t.o.geometry.boundingBox).applyMatrix4(m); }
      else { const e = geometryOf(t.part); e.computeBoundingBox(); b.copy(e.boundingBox); }
      return { b, g, name: t.des || meta[t.part].name };
    }
    D.parts.forEach(p => {
      if (!groups[p.id].visible || p.id === 'tf-card') return;
      if (p.id === 'board') {
        const inv = groups.board.matrixWorld.clone().invert();
        [B.core, ...B.pickables].forEach(o => { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); });
      } else { const e = geometryOf(p.id); if (e !== empty) { e.computeBoundingBox(); b.union(e.boundingBox); } }
    });
    return { b, g: world, name: '全部可见零件' };
  }
  const mm = v => v.toFixed(2) + ' mm';
  function measureText() {
    let h;
    if (M.tool === 'size') {
      const { b, name } = bounds(), s = b.getSize(new THREE.Vector3());
      h = dl([['对象', esc(name)], ['宽度 X', mm(s.x)], ['高度 Y', mm(s.y)], ['厚度 Z', mm(s.z)]]) +
        (M.target ? '' : dl([['仅机身', `${(W + 2 * (P.gap + P.wall)).toFixed(1)} × ${(H + 2 * (P.gap + P.wall)).toFixed(1)} × ${(P.front_out - P.rear_out).toFixed(1)} mm`]])) + '<p>单击零件测量单个零件，单击空白处测量整机。整机数值含键帽、滚轮与拨钮。</p>';
    } else if (M.tool === 'dist') {
      const [a, b] = M.pts;
      if (b) {
        const d = b.p.clone().sub(a.p), par = a.n && b.n && Math.abs(a.n.dot(b.n)) > 0.995;
        h = dl([['直线距离', mm(d.length())], ['ΔX', mm(Math.abs(d.x))], ['ΔY', mm(Math.abs(d.y))], ['ΔZ', mm(Math.abs(d.z))], ['平行面间距', par && mm(Math.abs(d.dot(a.n)))]]);
      } else h = `<p>${a ? '单击第二个点。' : '单击第一个点。'}</p>`;
      h += '<p>不同零件之间按装配位置计算，与爆炸图展开程度无关。</p>';
    } else {
      const t = M.thick;
      h = t ? dl([['零件', esc(meta[t.part].name)], ['材料厚度', t.t ? mm(t.t) : '未闭合'], ['贯穿整机', t.all && mm(t.all)]]) : '<p>单击表面，沿该处法线向内测量。</p>';
    }
    $('.measure-out').innerHTML = h;
    $$('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === M.tool));
    $('.measure-snap').hidden = M.tool !== 'dist';
  }
  function setMeasure(on, tool) {
    M.on = on;
    if (tool) M.tool = tool;
    Object.assign(M, { pts: [], hover: null, thick: null, target: null });
    if (on && S.playing) { S.playing = false; stepUI(true); }
    box.hidden = !on;
    offset();
    msvg.style.display = on ? '' : 'none';
    $('[data-act3=measure]').classList.toggle('on', on);
    renderer.domElement.style.cursor = on ? 'crosshair' : '';
    if (on && M.tool === 'size' && S.mode === 'product' && tool) setView('dims');
    if (on) { S.sel = null; setSelection(); panelFor(); measureText(); }
    dirty = true;
  }
  $('[data-act3=measure]').addEventListener('click', () => setMeasure(!M.on, M.tool));
  $$('[data-tool]').forEach(b => b.addEventListener('click', () => setMeasure(true, b.dataset.tool)));
  $('[data-act3=measure-clear]').addEventListener('click', () => setMeasure(true));
  $('[data-act3=measure-close]').addEventListener('click', () => setMeasure(false));
  $('[data-opt=snap]').addEventListener('change', ev => { M.snap = ev.target.checked; });
  addEventListener('keydown', ev => { if (ev.key === 'Escape' && M.on) setMeasure(false); });
  // the panel covers the right side of the picture: the product moves to the free part
  function offset() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (M.on && w > 700) camera.setViewOffset(w, h, 124, 0, w, h); else if (M.on) camera.setViewOffset(w, h, 0, h * 0.17, w, h); else camera.clearViewOffset();
    dirty = true;
  }
  function drawMeasure() {
    if (!M.on) return;
    let s = '';
    const at = (g, p) => screenOf(g.localToWorld(p.clone()));
    const f1 = v => v.toFixed(1);
    const tag = (x, y, t) => { const w = t.length * 7.2 + 14; s += `<g transform="translate(${f1(x)} ${f1(y)})"><rect x="${-w / 2}" y="-11" width="${w}" height="22" rx="5"/><text y="4.5">${t}</text></g>`; };
    const dim = (g, a, b, t, ticks) => {
      const p = at(g, a), q = at(g, b), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L < 9) return;
      const nx = -(q[1] - p[1]) / L * 6, ny = (q[0] - p[0]) / L * 6;
      s += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}"/>`;
      [p, q].forEach(c => { s += ticks ? `<path d="M${f1(c[0] - nx)} ${f1(c[1] - ny)}l${f1(2 * nx)} ${f1(2 * ny)}"/>` : `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="4"/>`; });
      const k = ticks ? 18 / 6 : 0;           // beside the line, on the outer side of the object
      const c = at(g, M.mid || a), side = ((p[0] + q[0]) / 2 - c[0]) * nx + ((p[1] + q[1]) / 2 - c[1]) * ny < 0 ? -1 : 1;
      tag((p[0] + q[0]) / 2 + side * nx * k, (p[1] + q[1]) / 2 + side * ny * k, t);
    };
    M.mid = null;
    if (M.tool === 'size') {
      const { b, g } = bounds(), lo = b.min, hi = b.max, V = (x, y, z) => new THREE.Vector3(x, y, z), e = 3.2;
      M.mid = b.getCenter(new THREE.Vector3());
      const c = [V(lo.x, lo.y, lo.z), V(hi.x, lo.y, lo.z), V(hi.x, hi.y, lo.z), V(lo.x, hi.y, lo.z), V(lo.x, lo.y, hi.z), V(hi.x, lo.y, hi.z), V(hi.x, hi.y, hi.z), V(lo.x, hi.y, hi.z)].map(p => at(g, p));
      s += '<g class="cage">' + [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].map(([i, j]) => `<path d="M${f1(c[i][0])} ${f1(c[i][1])}L${f1(c[j][0])} ${f1(c[j][1])}"/>`).join('') + '</g>';
      // dimension lines on the edges that face the viewer
      const eye = g.worldToLocal(camera.position.clone()), x = eye.x > M.mid.x ? hi.x : lo.x, z = eye.z > M.mid.z ? hi.z : lo.z, sx = x === hi.x ? e : -e;
      dim(g, V(lo.x, lo.y - e, z), V(hi.x, lo.y - e, z), mm(hi.x - lo.x), 1);
      dim(g, V(x + sx, lo.y, z), V(x + sx, hi.y, z), mm(hi.y - lo.y), 1);
      const far = (a, b) => { const p = at(g, a), q = at(g, b); return Math.hypot(q[0] - p[0], q[1] - p[1]); };
      const edge = [[lo.x - 1, lo.y - e], [hi.x + 1, lo.y - e], [lo.x - 1, hi.y + e], [hi.x + 1, hi.y + e]].map(([u, v]) => [V(u, v, lo.z), V(u, v, hi.z)]).sort((a, b) => far(...b) - far(...a))[0];
      dim(g, edge[0], edge[1], mm(hi.z - lo.z), 1);
    }
    const dot = (p, c) => { const q = at(p.g, p.p); s += `<circle class="${c}" cx="${f1(q[0])}" cy="${f1(q[1])}" r="${p.near ? 6 : 4}"/>`; };
    if (M.tool === 'dist') {
      const [a, b] = M.pts;
      M.pts.forEach(p => dot(p, ''));
      if (b) {
        const p = at(a.g, a.p), q = at(b.g, b.p);
        s += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}"/>`;
        tag((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 18, mm(a.p.distanceTo(b.p)));
      }
    }
    if (M.tool === 'thick' && M.thick) {
      const t = M.thick, q = at(t.g, t.p);
      if (t.t) { const e = at(t.g, t.p.clone().addScaledVector(t.n, t.t)); s += `<path d="M${f1(q[0])} ${f1(q[1])}L${f1(e[0])} ${f1(e[1])}"/><circle cx="${f1(e[0])}" cy="${f1(e[1])}" r="3"/>`; }
      s += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="4"/>`;
      tag(q[0], q[1] - 22, t.t ? mm(t.t) : '未闭合');
    }
    if (M.hover && M.tool !== 'size') dot(M.hover, 'hover');
    msvg.setAttribute('viewBox', `0 0 ${stage.clientWidth} ${stage.clientHeight}`);
    msvg.innerHTML = s;
  }

  /* labels of the exploded view */
  const lab = $('.labels'), svg = lab.querySelector('svg');
  // name -> [row, fraction of the width, fraction of the height] of the anchor on the part
  const LAB = { rear: [0, .4, 1], speaker: [0, .5, 1], 'speaker-foam': [0, .8, 1], board: [0, .55, 1], front: [0, .8, 1], 'pipe-status': [0, .5, 1], bezel: [0, .8, 1], lens: [0, .8, 1],
    'screw-3': [1, .5, 0], filament: [1, .5, 0], battery: [1, .05, 0], 'rubber-dpad': [1, .3, 0], 'insert-3': [1, .5, .5], slider: [1, .5, 0], dpad: [1, .5, 0], 'cap-b': [1, .5, 0], 'pipes-row': [1, .5, 0] };
  const LABELS = Object.keys(LAB);
  const els = Object.fromEntries(LABELS.map(k => { const e = document.createElement('span'); e.textContent = meta[k].name.replace(/（.*）/, ''); lab.append(e); return [k, e]; }));
  const anchor = {};
  LABELS.forEach(k => {
    const [, fx, fy] = LAB[k], m = D.meshes[k] || D.meshes[Object.keys(D.meshes).find(n => n.startsWith(k + '@'))];
    anchor[k] = m ? new THREE.Vector3(m.lo[0] + 65534 * m.s[0] * fx, m.lo[1] + 65534 * m.s[1] * fy, m.lo[2] + 65534 * m.s[2] * 0.5) : new THREE.Vector3(W * fx, H * fy, -0.8);
  });
  function labels() {
    const on = S.mode === 'explode' && S.explode > 0.35 && $('[data-opt=labels]').checked && stage.clientWidth > 620;
    lab.hidden = !on;
    if (!on) return;
    const w = stage.clientWidth, h = stage.clientHeight, v = new THREE.Vector3(), pts = [];
    for (const k of LABELS) {
      const vis = groups[k].visible;
      els[k].hidden = !vis;
      if (!vis) continue;
      v.copy(anchor[k]).add(offs[k]);
      world.localToWorld(v).project(camera);
      pts.push({ k, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h });
    }
    pts.sort((a, b) => a.x - b.x);
    const rows = [0, 1].map(j => pts.filter(p => LAB[p.k][0] === j));
    let s = '';
    rows.forEach((r, j) => {
      let px = -1e9;
      r.forEach(p => {
        const ew = els[p.k].offsetWidth;
        p.lx = Math.max(p.x - ew / 2, px + 10);
        px = p.lx + ew;
      });
      const over = px - (w - 10);
      if (over > 0) { let lim = w - 10; for (let i = r.length - 1; i >= 0; i--) { const ew = els[r[i].k].offsetWidth; r[i].lx = Math.min(r[i].lx, lim - ew); lim = r[i].lx - 10; } }
      r.forEach(p => {
        const y = j ? h - 92 : 58, ew = els[p.k].offsetWidth;
        els[p.k].style.transform = `translate(${Math.max(8, p.lx).toFixed(1)}px,${y}px)`;
        const lx = Math.max(8, p.lx) + ew / 2, ly = j ? y - 2 : y + 22;
        s += `<path d="M${lx.toFixed(1)} ${ly}L${p.x.toFixed(1)} ${p.y.toFixed(1)}"/><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.2"/>`;
      });
    });
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = s;
  }

  function note(t) { const e = $('.stage-note'); e.textContent = t; e.hidden = !t; }
  function hash() {
    const h = '#' + new URLSearchParams({ view: S.mode, ...(C.style !== D.styles[0] ? { style: C.style } : {}), ...(C.keys !== D.keysets[0] ? { keys: C.keys } : {}), ...(C.symbol !== Object.keys(D.symbols)[0] ? { symbol: C.symbol } : {}), ...(C.notch !== D.notches[0] ? { notch: C.notch } : {}), ...(S.preset ? { cmf: S.preset } : {}), ...(S.mode === 'steps' ? { step: cur() + 1 } : {}) });
    if (root.dataset.nohash == null) history.replaceState(null, '', h);
  }

  /* ---- loop ----------------------------------------------------------------------------------------- */
  let size = [0, 0];
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h || (w === size[0] && h === size[1])) return;
    size = [w, h];
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    offset();
    dirty = true;
  }
  new ResizeObserver(resize).observe(stage);
  let visible = true, last = performance.now();
  new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; dirty = true; }).observe(stage);
  const tmp = new THREE.Vector3(), box3 = new THREE.Vector3();
  function tick(now) {
    const dt = Math.min(0.12, (now - last) / 1000);
    last = now;
    if (!visible) return;
    if (S.playing && S.mode === 'steps') {
      S.t += dt * 0.42;
      if (S.stopAt != null && S.t >= S.stopAt) { S.t = S.stopAt; S.playing = false; S.stopAt = null; }
      if (S.t >= N) { S.t = N; S.playing = false; }
      stepUI();
      refresh();
    }
    const g = S.explodeGoal || 0;
    if (Math.abs(g - S.explode) > 1e-4) {
      const was = S.explode;
      S.explode += (g - S.explode) * Math.min(1, dt * 6);
      if (Math.abs(g - S.explode) < 5e-4) S.explode = g;
      if ((was < 0.02) !== (S.explode < 0.02)) refresh();
      dirty = true;
    }
    if (rig.quaternion.angleTo(Q[pose]) > 1e-3) { rig.quaternion.slerp(Q[pose], Math.min(1, dt * 6)); dirty = true; }
    if (camGoal) {
      // move on the sphere so the product stays framed
      const r = camera.position.length(), k = Math.min(1, dt * 5);
      const a = camera.position.clone().normalize().lerp(camGoal.clone().normalize(), k).normalize();
      camera.position.copy(a.multiplyScalar(r + (camGoal.length() - r) * k));
      controls.target.lerp(new THREE.Vector3(), k);
      if (camera.position.distanceTo(camGoal) < 0.3) camGoal = null;
      dirty = true;
    }
    controls.update();
    if (!dirty) return;
    dirty = false;
    for (const p of D.parts) {
      const o = offs[p.id];
      groups[p.id].quaternion.identity();
      if (S.mode === 'steps') stepOffset(p.id, o);
      else o.set(p.explode[0], p.explode[1], p.explode[2]).multiplyScalar(S.explode);
      groups[p.id].position.copy(o);
    }
    // the ground touches the product in the upright and in the bench pose
    const inst = S.mode === 'steps';
    floor.visible = !['explode', 'inspect', 'section', 'wiring'].includes(S.mode) || S.explode < 0.01 && S.mode === 'explode';
    floor.position.y = pose === 'up' ? -H / 2 - 1.82 : -(abTop() - midZ) - 0.05;
    if (inst && pose === 'face') floor.position.y = -(abTop() - midZ) - 14;
    key.target.position.set(0, 0, 0);
    renderer.render(scene, camera);
    labels();
    drawMeasure();
  }

  /* start */
  backdrop(true);
  const q = new URLSearchParams(location.hash.slice(1));
  const p0 = PRESETS.find(p => p.id === q.get('cmf'));
  if (p0) Object.assign(S, { preset: p0.id, finish: p0.finish, colors: { ...p0.c } });
  $$('.tree [data-part]').forEach(r => { r.hidden = !has(r.dataset.part); });
  applyCMF();
  legend();
  resize();
  if (q.get('step')) S.t = Math.max(1, Math.min(N, +q.get('step'))) - 0.08;
  setMode(['product', 'explode', 'steps', 'section', 'wiring', 'inspect'].includes(q.get('view')) ? q.get('view') : 'product');
  setView(S.mode === 'product' ? 'hero' : S.mode === 'explode' ? 'explode' : S.mode === 'inspect' ? 'scan' : S.mode === 'wiring' ? 'rear34' : S.mode === 'section' ? cutView() : 'bench', true);
  if (['size', 'dist', 'thick'].includes(q.get('measure'))) setMeasure(true, q.get('measure'));
  await S.prints;
  $('.loading').remove();
  renderer.setAnimationLoop(tick);
  root.classList.add('ready');
  root.viewer = { S, C, M, setMeasure, setAnimation: t => goStep(t), configure, camera, controls, renderer, scene, setMode, setView, goStep, setCut, THREE, touch: () => { dirty = true; } };
}

if (!webgl()) $('.loading').textContent = '当前浏览器不支持 WebGL 2，无法显示三维外壳。文件可在下方下载。';
else init().catch(err => { console.error(err); const l = $('.loading'); if (l) l.textContent = '三维外壳载入失败：' + err.message; });
