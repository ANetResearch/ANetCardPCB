// WebGL board model. Geometry comes from boards/<id>-3d.json (generated from the project file by
// tools/site/model3d.py); copper and silkscreen are drawn from boards/<id>-top.svg and -bottom.svg.
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { MASKS, b64, createBoard, esc, mergeGeometries, shapeFrom } from './board3d.js';

const root = document.getElementById('model');
const stage = root.querySelector('.stage3d');
const panel = root.querySelector('.panel');
const tip = document.getElementById('tip');
const REV = root.dataset.rev || 'r15';
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) {
    return false;
  }
}

async function init() {
  const [data, info, abCap] = await Promise.all([
    fetch('boards/' + REV + '-3d.json').then(r => r.json()),
    fetch('boards/' + REV + '.json').then(r => r.json()),
    fetch('models/agb-ab-cap.json').then(r => r.json()),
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

  const model = await createBoard(data, REV, world, renderer);
  const { core, faceTexture, material, parts, pickables } = model;

  // official AGB key set: rubber sheets with domes and conductive pills, and the caps
  const rubber = new THREE.Group();
  world.add(rubber);
  for (const r of data.rubber || []) {
    let g;
    if (r.kind === 'sheet') {
      g = new THREE.ExtrudeGeometry(shapeFrom(r.poly, r.holes), { depth: r.z1 - r.z0, bevelEnabled: false, curveSegments: 12 });
      g.translate(0, 0, r.z0);
    } else if (r.kind === 'dome') {
      g = new THREE.CylinderGeometry(r.r * 0.82, r.r, r.z1 - r.z0, 40);
      g.rotateX(Math.PI / 2);
      g.translate(r.c[0], r.c[1], (r.z0 + r.z1) / 2);
    } else {
      g = new THREE.CylinderGeometry(r.r, r.r, r.z1 - r.z0, 32);
      g.rotateX(Math.PI / 2);
      g.translate(r.c[0], r.c[1], (r.z0 + r.z1) / 2);
    }
    const m = new THREE.Mesh(g, material(r.mat[0], r.mat[1]));
    m.castShadow = r.kind !== 'pill';
    m.receiveShadow = true;
    m.userData = { rubber: r };
    rubber.add(m);
    pickables.push(m);
  }

  const caps = new THREE.Group();
  world.add(caps);
  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.BufferAttribute(b64(abCap.position, Float32Array), 3));
  capGeo.setAttribute('normal', new THREE.BufferAttribute(b64(abCap.normal, Int8Array), 3, true));
  capGeo.setIndex(new THREE.BufferAttribute(b64(abCap.index, Uint16Array), 1));
  const capBevel = { bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.45, bevelSegments: 4, curveSegments: 24 };
  for (const c of data.caps) {
    const mat = material(c.color, 'cap');
    let g;
    if (c.kind === 'dpad') {
      const base = new THREE.CylinderGeometry(c.base_r, c.base_r, c.base[1] - c.base[0], 72);
      base.rotateX(Math.PI / 2);
      base.translate(0, 0, (c.base[0] + c.base[1]) / 2);
      const L = c.span / 2 - 0.45, a = c.arm / 2 - 0.45;
      const pts = [[a, -L], [a, -a], [L, -a], [L, a], [a, a], [a, L], [-a, L], [-a, a], [-L, a], [-L, -a], [-a, -a], [-a, -L]];
      const cross = new THREE.ExtrudeGeometry(shapeFrom(pts), Object.assign({ depth: c.z1 - c.base[1] - 0.9 }, capBevel));
      cross.translate(0, 0, c.base[1] + 0.45);
      g = mergeGeometries([[base, 0], [cross, 0]]);
      g.clearGroups();
      g.rotateZ(THREE.MathUtils.degToRad(c.angle || 0));
      g.translate(c.c[0], c.c[1], 0);
    } else if (c.kind === 'mesh') {
      g = capGeo.clone();
      g.rotateZ(THREE.MathUtils.degToRad(c.angle || 0));
      g.translate(c.c[0], c.c[1], c.z0);
    } else {
      const hgt = c.z1 - c.z0, pts = [new THREE.Vector2(0, 0), new THREE.Vector2(c.r, 0)];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        pts.push(new THREE.Vector2(c.r * Math.cos(t * Math.PI / 2) ** 0.35, hgt - 1.0 + 1.0 * Math.sin(t * Math.PI / 2)));
      }
      pts.push(new THREE.Vector2(0, hgt));
      g = new THREE.LatheGeometry(pts, 64);
      g.rotateX(Math.PI / 2);
      g.translate(c.c[0], c.c[1], c.z0);
    }
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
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
  const opts = { parts, caps, rubber, vols };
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
      return '<b>' + esc(c.label || '十字键') + '</b> <span>官方 AGB 按键帽 · ' + c.des + '</span>';
    }
    if (o.userData.rubber) {
      const r = o.userData.rubber;
      const what = { sheet: '导电胶片', dome: '承托凸台', pill: '导电胶粒' }[r.kind];
      return '<b>' + what + '</b> <span>官方 AGB 导电胶 · ' + r.des + (r.net ? ' · ' + esc(r.net) : '') + '</span>';
    }
    const p = byDes[o.userData.des] || {};
    return '<b>' + esc(o.userData.des) + '</b> <span>' + (o.userData.side === 'B' ? '底层' : '顶层') + '</span><br>' +
      esc(p.mpn || p.device || p.fp || '') + (p.value ? ' <span>· ' + esc(p.value) + '</span>' : '');
  }
  function setHover(o) {
    if (hover === o) return;
    if (hover && hover.userData.baseMat) {
      (Array.isArray(hover.material) ? hover.material : [hover.material]).forEach(m => m.dispose());
      hover.material = hover.userData.baseMat;
      delete hover.userData.baseMat;
    }
    hover = o;
    if (o && o.material && !o.userData.cap && !o.userData.rubber && o.geometry.type !== 'PlaneGeometry') {
      o.userData.baseMat = o.material;
      const glow = m => {
        const c = m.clone();
        c.emissive = new THREE.Color('#E93024');
        c.emissiveIntensity = 0.55;
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(glow) : glow(o.material);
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
      panel.innerHTML = '<h3>' + esc(c.label || '十字键') + '</h3><div class="sub">官方 AGB 按键帽</div><dl><dt>触点</dt><dd>' + c.des +
        (c.net ? ' · ' + esc(c.net) : '') + '</dd><dt>帽底</dt><dd>' + c.z0.toFixed(2) + ' mm</dd><dt>顶面</dt><dd>' + c.z1.toFixed(2) +
        ' mm（板面起）</dd><dt>依据</dt><dd>' + esc(c.src || '') + '</dd></dl>' +
        '<div class="why">高度为设计手册的装配假设，未计外壳；采购件到货后以实测为准。</div>';
      return;
    }
    if (o.userData.rubber) {
      const r = o.userData.rubber;
      const what = { sheet: '导电胶片', dome: '承托凸台', pill: '导电胶粒' }[r.kind];
      panel.innerHTML = '<h3>' + what + '</h3><div class="sub">官方 AGB 导电胶 · ' + r.des + '</div><dl>' +
        (r.net ? '<dt>触点</dt><dd>' + esc(r.net) + '</dd>' : '') +
        '<dt>高度</dt><dd>' + r.z0.toFixed(2) + ' – ' + r.z1.toFixed(2) + ' mm（板面起）</dd></dl>' +
        '<div class="why">' + (r.kind === 'sheet' ? '外形取自封装的禁布区（含定位耳），耳孔位置与孔径取自设计手册 R10。' :
          '胶片底距板 0.05、厚 0.65，导电粒静止底高 0.32，承托高 1.80（设计手册 R6）。') + '</div>';
      return;
    }
    const p = byDes[o.userData.des];
    if (!p) return;
    const part = data.parts.find(q => q.des === p.des) || {};
    panel.innerHTML = '<h3>' + esc(p.des) + '</h3><div class="sub">' + esc(p.value || '') + '</div><dl>' +
      '<dt>型号</dt><dd>' + esc(p.mpn || p.device || '—') + '</dd><dt>封装</dt><dd>' + esc(p.fp) + '</dd>' +
      '<dt>位置</dt><dd>' + p.x.toFixed(2) + ', ' + p.y.toFixed(2) + ' mm</dd><dt>面</dt><dd>' + (p.side === 'B' ? '底层（背面）' : '顶层（正面）') + '</dd>' +
      '<dt>三维模型</dt><dd>' + esc(part.pkg || '—') + '</dd>' +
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
  root.model3d = { camera, controls, renderer, scene };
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
