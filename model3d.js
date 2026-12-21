// WebGL board model. Geometry comes from boards/<id>-3d.json (generated from the project file by
// tools/site/model3d.py); copper and silkscreen are drawn from boards/<id>-top.svg and -bottom.svg.
import * as THREE from 'three';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';

const root = document.getElementById('model');
const stage = root.querySelector('.stage3d');
const panel = root.querySelector('.panel');
const tip = document.getElementById('tip');
const REV = root.dataset.rev || 'r15';
const PX_PER_MM = 40;
const MASKS = { black: '#141516', green: '#123A26' };

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) {
    return false;
  }
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function shapeFrom(poly, holes) {
  const s = new THREE.Shape(poly.map(p => new THREE.Vector2(p[0], p[1])));
  (holes || []).forEach(h => s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))));
  return s;
}

async function loadImage(url) {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  return img;
}

async function init() {
  const [data, info] = await Promise.all([
    fetch('boards/' + REV + '-3d.json').then(r => r.json()),
    fetch('boards/' + REV + '.json').then(r => r.json()),
  ]);
  const byDes = {};
  info.parts.forEach(p => { byDes[p.des] = p; });
  const W = data.width, H = data.height, T = data.thickness;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.querySelector('.loading').remove();
  stage.prepend(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', ev => {
    ev.preventDefault();
    console.error('WebGL context lost');
  });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0B0D10');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(-60, -90, 140);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 400 });
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#9fb4ff', 0.6);
  rim.position.set(90, 80, -60);
  scene.add(rim);
  const under = new THREE.DirectionalLight('#ffffff', 1.1);
  under.position.set(-40, -60, -140);
  scene.add(under);
  scene.add(new THREE.HemisphereLight('#ffffff', '#202024', 0.35));

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 3000);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 40;
  controls.maxDistance = 420;
  controls.autoRotateSpeed = 0.7;

  const world = new THREE.Group();
  world.position.set(-W / 2, -H / 2, 0);
  scene.add(world);

  // board: FR-4 core with its edge, and two textured faces
  const boardShape = shapeFrom(data.outline, data.holes);
  const edge = new THREE.MeshStandardMaterial({ color: '#6f6446', roughness: 0.8 });
  const core = new THREE.Mesh(new THREE.ExtrudeGeometry(boardShape, { depth: T, bevelEnabled: false, curveSegments: 6 }),
    [new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.7 }), edge]);
  core.position.z = -T;
  world.add(core);

  const faceGeo = new THREE.ShapeGeometry(boardShape, 6);
  const faces = {};
  const images = {};
  async function faceTexture(name, mask) {
    if (!images[name]) images[name] = await loadImage('boards/' + REV + '-' + name + '.svg');
    const cw = Math.round(W * PX_PER_MM), ch = Math.round(H * PX_PER_MM);
    let tex = faces[name] && faces[name].material.map;
    const canvas = tex ? tex.image : Object.assign(document.createElement('canvas'), { width: cw, height: ch });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(images[name], 0, 0, cw, ch);
    if (!tex) {
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      tex.repeat.set(1 / W, 1 / H);
    }
    tex.needsUpdate = true;
    return tex;
  }
  for (const [name, z, side] of [['top', 0.012, THREE.FrontSide], ['bottom', -T - 0.012, THREE.BackSide]]) {
    const mat = new THREE.MeshStandardMaterial({ map: await faceTexture(name, MASKS.black), roughness: 0.62, metalness: 0.05, side });
    const m = new THREE.Mesh(faceGeo, mat);
    m.position.z = z;
    m.receiveShadow = true;
    faces[name] = m;
    world.add(m);
  }

  // components
  const mats = {};
  function material(color, finish) {
    const k = color + finish;
    if (!mats[k]) {
      const p = { color, roughness: 0.55, metalness: 0.0 };
      if (finish === 'metal') Object.assign(p, { roughness: 0.3, metalness: 0.9 });
      if (finish === 'plastic') Object.assign(p, { roughness: 0.5 });
      if (finish === 'ceramic') Object.assign(p, { roughness: 0.75 });
      mats[k] = new THREE.MeshStandardMaterial(p);
    }
    return mats[k];
  }
  const parts = new THREE.Group();
  const pickables = [];
  world.add(parts);
  function place(mesh, side, z0, z1) {
    // z0..z1 is the height range above the component's own board face
    if (side === 'B') mesh.position.z += -T - z1;
    else mesh.position.z += z0;
  }
  for (const p of data.parts) {
    let mesh;
    if (p.shape === 'disc') {
      const g = new THREE.CylinderGeometry(p.r, p.r, p.h, 48);
      g.rotateX(Math.PI / 2);
      g.translate(p.c[0], p.c[1], p.h / 2);
      mesh = new THREE.Mesh(g, material(p.color, p.finish));
      place(mesh, p.side, 0, p.h);
    } else {
      const g = new THREE.ExtrudeGeometry(shapeFrom(p.poly), { depth: p.h, bevelEnabled: false, curveSegments: 4 });
      mesh = new THREE.Mesh(g, material(p.color, p.finish));
      place(mesh, p.side, 0, p.h);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { des: p.des, side: p.side };
    parts.add(mesh);
    pickables.push(mesh);
    if (p.wheel) {
      const w = p.wheel;
      const g = new THREE.CylinderGeometry(w.r, w.r, w.z1 - w.z0, 64);
      g.rotateX(Math.PI / 2);
      g.translate(w.c[0], w.c[1], (w.z1 - w.z0) / 2);
      const wm = new THREE.Mesh(g, material('#3a3c40', 'plastic'));
      place(wm, p.side, w.z0, w.z1);
      wm.castShadow = true;
      wm.userData = { des: p.des, side: p.side };
      parts.add(wm);
      pickables.push(wm);
    }
  }

  // screen: glass over the module, and the boot image in the active area
  if (data.screen) {
    const lcd = data.parts.find(p => p.screen);
    const xs = lcd.poly.map(q => q[0]), ys = lcd.poly.map(q => q[1]);
    const gw = Math.max(...xs) - Math.min(...xs) - 0.8, gh = Math.max(...ys) - Math.min(...ys) - 0.8;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh),
      new THREE.MeshStandardMaterial({ color: '#050607', roughness: 0.08, metalness: 0.3 }));
    glass.position.set(data.screen.c[0], data.screen.c[1], lcd.h + 0.01);
    parts.add(glass);
    const img = await loadImage('screen-320x172.png');
    const st = new THREE.Texture(img);
    st.colorSpace = THREE.SRGBColorSpace;
    st.needsUpdate = true;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(data.screen.w, data.screen.h),
      new THREE.MeshStandardMaterial({ map: st, emissive: '#ffffff', emissiveMap: st, emissiveIntensity: 0.85, roughness: 0.2 }));
    scr.position.set(data.screen.c[0], data.screen.c[1], lcd.h + 0.02);
    scr.userData = { des: 'LCD1', side: 'T' };
    parts.add(scr);
    pickables.push(scr);
  }

  // illustrative key caps
  const caps = new THREE.Group();
  world.add(caps);
  const capBevel = { bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 4, curveSegments: 24 };
  for (const c of data.caps) {
    const mat = new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.42, metalness: 0.0 });
    let mesh;
    const hgt = c.z1 - c.z0;
    if (c.kind === 'cross') {
      const L = c.size / 2 - 0.5, a = c.arm / 2 - 0.5;
      const pts = [[a, -L], [a, -a], [L, -a], [L, a], [a, a], [a, L], [-a, L], [-a, a], [-L, a], [-L, -a], [-a, -a], [-a, -L]];
      const g = new THREE.ExtrudeGeometry(shapeFrom(pts), Object.assign({ depth: hgt - 1.0 }, capBevel));
      g.translate(c.c[0], c.c[1], c.z0 + 0.5);
      mesh = new THREE.Mesh(g, mat);
    } else if (c.kind === 'round') {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        pts.push(new THREE.Vector2(c.r * Math.cos(t * Math.PI / 2) ** 0.35, hgt - 1.2 + 1.2 * Math.sin(t * Math.PI / 2)));
      }
      pts.unshift(new THREE.Vector2(c.r, 0));
      pts.unshift(new THREE.Vector2(0, 0));
      pts.push(new THREE.Vector2(0, hgt));
      const g = new THREE.LatheGeometry(pts, 64);
      g.rotateX(Math.PI / 2);
      g.translate(c.c[0], c.c[1], c.z0);
      mesh = new THREE.Mesh(g, mat);
    } else {
      const r = c.h / 2, half = c.w / 2 - r, pts = [];
      for (let i = 0; i <= 12; i++) { const t = -Math.PI / 2 + Math.PI * i / 12; pts.push([half + r * Math.cos(t), r * Math.sin(t)]); }
      for (let i = 0; i <= 12; i++) { const t = Math.PI / 2 + Math.PI * i / 12; pts.push([-half + r * Math.cos(t), r * Math.sin(t)]); }
      const g = new THREE.ExtrudeGeometry(shapeFrom(pts), Object.assign({ depth: hgt - 1.0 }, capBevel));
      g.rotateZ(THREE.MathUtils.degToRad(c.angle || 0));
      g.translate(c.c[0], c.c[1], c.z0 + 0.5);
      mesh = new THREE.Mesh(g, mat);
    }
    mesh.castShadow = true;
    mesh.userData = { cap: c };
    caps.add(mesh);
    pickables.push(mesh);
  }

  // illustrative battery and speaker volumes (rear side)
  const vols = new THREE.Group();
  world.add(vols);
  for (const z of data.zones) {
    const g = new THREE.BoxGeometry(z.w, z.hgt, z.h);
    const mat = new THREE.MeshStandardMaterial({
      color: z.kind === 'battery' ? '#aab2bb' : '#33363b', roughness: z.kind === 'battery' ? 0.35 : 0.6,
      metalness: z.kind === 'battery' ? 0.6 : 0.1, transparent: true, opacity: 0.28, depthWrite: false,
    });
    const m = new THREE.Mesh(g, mat);
    m.position.set(z.c[0], z.c[1], z.side === 'B' ? -T - z.h / 2 - 0.05 : z.h / 2);
    m.userData = { zone: z };
    m.renderOrder = 2;
    vols.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g),
      new THREE.LineBasicMaterial({ color: z.kind === 'battery' ? '#c9ced4' : '#9b8afb', transparent: true, opacity: 0.8 }));
    e.position.copy(m.position);
    vols.add(e);
  }

  // views
  const views = {
    iso: [0, -112, 86],
    front: [0, -0.5, 124],
    back: [0, 0.5, -124],
    side: [0, -128, 32],
  };
  let anim = null;
  function goTo(name) {
    const from = camera.position.clone(), to = new THREE.Vector3(...views[name]);
    const t0 = performance.now();
    anim = () => {
      const k = Math.min(1, (performance.now() - t0) / 650);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      camera.position.lerpVectors(from, to, e);
      controls.target.set(0, 0, 0);
      if (k >= 1) anim = null;
    };
  }
  camera.position.set(...views.iso);
  controls.target.set(0, 0, 0);
  controls.autoRotate = root.querySelector('[data-opt=rotate]').checked;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    root.querySelector('[data-opt=rotate]').checked = false;
  });

  root.querySelectorAll('[data-view3d]').forEach(b => b.addEventListener('click', () => {
    root.querySelectorAll('[data-view3d]').forEach(x => x.classList.toggle('on', x === b));
    goTo(b.dataset.view3d);
  }));
  root.querySelectorAll('[data-mask]').forEach(b => b.addEventListener('click', async () => {
    root.querySelectorAll('[data-mask]').forEach(x => x.classList.toggle('on', x === b));
    const col = MASKS[b.dataset.mask];
    await faceTexture('top', col);
    await faceTexture('bottom', col);
    core.material[0].color.set(col);
  }));
  const opts = { parts, caps, vols };
  root.querySelectorAll('[data-opt]').forEach(cb => cb.addEventListener('change', () => {
    if (cb.dataset.opt === 'rotate') controls.autoRotate = cb.checked;
    else opts[cb.dataset.opt].visible = cb.checked;
  }));

  // picking
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hover = null;
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables.filter(o => o.parent.visible), false)[0];
    return hit ? hit.object : null;
  }
  function label(o) {
    if (o.userData.cap) {
      const c = o.userData.cap;
      return '<b>' + esc(c.label || '十字键') + '</b> <span>按键帽（示意） · ' + c.des + '</span>';
    }
    const p = byDes[o.userData.des] || {};
    return '<b>' + esc(o.userData.des) + '</b> <span>' + (o.userData.side === 'B' ? '底层' : '顶层') + '</span><br>' +
      esc(p.mpn || p.device || p.fp || '') + (p.value ? ' <span>· ' + esc(p.value) + '</span>' : '');
  }
  function setHover(o) {
    if (hover === o) return;
    if (hover && hover.userData.baseMat) {
      hover.material.dispose();
      hover.material = hover.userData.baseMat;
      delete hover.userData.baseMat;
    }
    hover = o;
    if (o && o.material && o.material.emissive && !o.userData.cap && o.geometry.type !== 'PlaneGeometry') {
      o.userData.baseMat = o.material;
      o.material = o.material.clone();
      o.material.emissive = new THREE.Color('#E93024');
      o.material.emissiveIntensity = 0.55;
    }
  }
  renderer.domElement.addEventListener('pointermove', ev => {
    if (ev.buttons) { tip.style.display = 'none'; return; }
    const o = pick(ev);
    setHover(o);
    if (!o) { tip.style.display = 'none'; return; }
    tip.innerHTML = label(o);
    tip.style.display = 'block';
    tip.style.left = Math.min(ev.clientX + 14, window.innerWidth - tip.offsetWidth - 8) + 'px';
    tip.style.top = (ev.clientY + 16) + 'px';
  });
  renderer.domElement.addEventListener('pointerleave', () => { setHover(null); tip.style.display = 'none'; });
  let downAt = null;
  renderer.domElement.addEventListener('pointerdown', ev => { downAt = [ev.clientX, ev.clientY]; });
  renderer.domElement.addEventListener('pointerup', ev => {
    if (!downAt || Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 4) return;
    const o = pick(ev);
    if (!o) return;
    if (o.userData.cap) {
      const c = o.userData.cap;
      panel.innerHTML = '<h3>' + esc(c.label || '十字键') + '</h3><div class="sub">按键帽（示意）</div><dl><dt>触点</dt><dd>' + c.des +
        '</dd><dt>高度</dt><dd>' + c.z1.toFixed(1) + ' mm（板面起）</dd></dl><div class="why">外形为示意，高度取自设计手册 R13 的装配模型；采购件尚待实测。</div>';
      return;
    }
    const p = byDes[o.userData.des];
    if (!p) return;
    const part = data.parts.find(q => q.des === p.des) || {};
    panel.innerHTML = '<h3>' + esc(p.des) + '</h3><div class="sub">' + esc(p.value || '') + '</div><dl>' +
      '<dt>型号</dt><dd>' + esc(p.mpn || p.device || '—') + '</dd><dt>封装</dt><dd>' + esc(p.fp) + '</dd>' +
      '<dt>位置</dt><dd>' + p.x.toFixed(2) + ', ' + p.y.toFixed(2) + ' mm</dd><dt>面</dt><dd>' + (p.side === 'B' ? '底层（背面）' : '顶层（正面）') + '</dd>' +
      '<dt>模型高度</dt><dd>' + (part.h ? part.h.toFixed(2) + ' mm' : '—') + '</dd></dl>' +
      '<p class="empty" style="margin-top:12px"><a href="#q=' + encodeURIComponent(p.des) + '" data-goto="' + esc(p.des) + '">在二维查看器中定位</a></p>';
  });
  panel.addEventListener('click', ev => {
    const a = ev.target.closest('[data-goto]');
    if (!a) return;
    ev.preventDefault();
    const s = document.querySelector('#viewer input[type=search]');
    s.value = a.dataset.goto;
    s.dispatchEvent(new Event('input'));
    document.getElementById('viewer').scrollIntoView({ behavior: 'smooth' });
  });

  let size = [0, 0];
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h || (w === size[0] && h === size[1])) return;
    size = [w, h];
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(stage);
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    if (anim) anim();
    controls.update();
    renderer.render(scene, camera);
  });
  root.classList.add('ready');
  root.model3d = { camera, controls, renderer };
}

if (!webglAvailable()) {
  stage.querySelector('.loading').textContent = '当前浏览器不支持 WebGL，请使用下方的二维查看器。';
} else {
  let started = false;
  const io = new IntersectionObserver(es => {
    if (started || !es[0].isIntersecting) return;
    started = true;
    io.disconnect();
    init().catch(err => {
      console.error(err);
      const l = stage.querySelector('.loading');
      if (l) l.textContent = '三维模型载入失败：' + err.message;
    });
  }, { rootMargin: '300px' });
  io.observe(stage);
}
