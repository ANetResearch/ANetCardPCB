// Board and components for the WebGL viewers. Geometry comes from boards/<id>-3d.json (generated
// from the project file by tools/site/model3d.py); copper and silkscreen are drawn from
// boards/<id>-top.svg and -bottom.svg.
import * as THREE from './vendor/three/three.module.min.js';

export const MASKS = { black: '#141516', green: '#123A26' };

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function shapeFrom(poly, holes) {
  const s = new THREE.Shape(poly.map(p => new THREE.Vector2(p[0], p[1])));
  (holes || []).forEach(h => s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))));
  return s;
}

export function b64(str, Type) {
  const bin = atob(str);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Type(bytes.buffer);
}

// Merge indexed geometries into one, with one draw group per material index.
export function mergeGeometries(items) {
  items.sort((a, b) => a[1] - b[1]);
  let nv = 0, ni = 0;
  for (const [g] of items) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  const out = new THREE.BufferGeometry();
  let v = 0, i = 0, gStart = 0, gMat = items.length ? items[0][1] : 0;
  for (const [g, m] of items) {
    if (m !== gMat) { out.addGroup(gStart, i - gStart, gMat); gStart = i; gMat = m; }
    pos.set(g.attributes.position.array, v * 3);
    nor.set(g.attributes.normal.array, v * 3);
    const n = g.index ? g.index.count : g.attributes.position.count;
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < n; k++) idx[i + k] = gi[k] + v;
    } else {
      for (let k = 0; k < n; k++) idx[i + k] = k + v;
    }
    v += g.attributes.position.count;
    i += n;
    g.dispose();
  }
  if (i > gStart) out.addGroup(gStart, i - gStart, gMat);
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

export function boxGeometry(b) {
  // [cx, cy, size along the box axis, size across, axis angle (deg), z0, z1, material]
  const g = new THREE.BoxGeometry(b[2], b[3], b[6] - b[5]);
  g.translate(0, 0, (b[5] + b[6]) / 2);
  g.rotateZ(THREE.MathUtils.degToRad(b[4]));
  g.translate(b[0], b[1], 0);
  return g;
}

export function cylGeometry(c, segments) {
  // [cx, cy, r, z0, z1, material]
  const g = new THREE.CylinderGeometry(c[2], c[2], c[4] - c[3], segments || 24);
  g.rotateX(Math.PI / 2);
  g.translate(c[0], c[1], (c[3] + c[4]) / 2);
  return g;
}

export async function loadImage(url) {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  return img;
}

// Adds the board, its components and the display to `world` (board frame, millimetres).
// options: skip (designators to leave out), px (texture resolution, pixels per mm), base (URL prefix)
export async function createBoard(data, rev, world, renderer, options) {
  const { skip = new Set(), px = 40, base = '' } = options || {};
  const W = data.width, H = data.height, T = data.thickness;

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
    if (!images[name]) images[name] = await loadImage(base + 'boards/' + rev + '-' + name + '.svg');
    const cw = Math.round(W * px), ch = Math.round(H * px);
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
      if (finish === 'lens') Object.assign(p, { roughness: 0.15, transparent: true, opacity: 0.82 });
      if (finish === 'rubber') Object.assign(p, { roughness: 0.8, transparent: true, opacity: 0.7 });
      if (finish === 'cap') Object.assign(p, { roughness: 0.38, metalness: 0.0 });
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
    if (skip.has(p.des)) continue;
    let mesh;
    if (p.shape === 'model') {
      // parametric package: boxes and cylinders in world XY, heights above the part's own face
      const items = p.boxes.map(b => [boxGeometry(b), b[7]]).concat((p.cyls || []).map(c => [cylGeometry(c), c[5]]));
      mesh = new THREE.Mesh(mergeGeometries(items), p.mats.map(m => material(m[0], m[1])));
      if (p.side === 'B') {
        mesh.scale.z = -1;
        mesh.position.z = -T;
      }
    } else if (p.shape === 'disc') {
      const g = new THREE.CylinderGeometry(p.r, p.r, p.h, 48);
      g.rotateX(Math.PI / 2);
      g.translate(p.c[0], p.c[1], p.h / 2);
      mesh = new THREE.Mesh(g, material(p.color, p.finish));
      place(mesh, p.side, 0, p.h);
    } else {
      const g = new THREE.ExtrudeGeometry(shapeFrom(p.poly), { depth: p.h, bevelEnabled: false, curveSegments: 4 });
      mesh = new THREE.Mesh(g, material(p.color, p.finish));
      place(mesh, p.side, -(p.sink || 0), p.h - (p.sink || 0))      // sink: depth inside a board cut-out;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { des: p.des, side: p.side };
    parts.add(mesh);
    pickables.push(mesh);
    if (p.lever) {
      const [x0, x1, y0, y1, z0, z1] = p.lever;
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z1 - z0) / 2);
      const lm = new THREE.Mesh(g, material('#1b1c1e', 'plastic'));
      place(lm, p.side, z0, z1);
      lm.userData = { des: p.des, side: p.side };
      parts.add(lm);
      pickables.push(lm);
    }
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
    const img = await loadImage(base + 'screen-320x172.png');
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
  return { core, faces, faceTexture, material, place, parts, pickables };
}
