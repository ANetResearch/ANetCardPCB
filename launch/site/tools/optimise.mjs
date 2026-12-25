// Node stages of the page models. The whole pipeline, from the design data to src/assets/models:
//
//   W=<work dir>  A=<launch assets: case/e4.json + bins, board/board-r<revision>.glb, art/pcb-*.png>
//   blender -b --factory-startup -P tools/export_models.py -- raw --assets $A --out $W   case-raw.glb, parts-raw.glb
//   node tools/optimise.mjs simplify $W                                              case-simple.glb (about 38 k triangles)
//   blender -b --factory-startup -P tools/export_models.py -- bake --out $W            case-baked.glb, ao.pgm
//   node tools/optimise.mjs pack $W $A                                               src/assets/models/case.glb, print.png; inner.glb
//   node tools/optimise.mjs board $W $A                                              src/assets/models/board.glb
//   node tools/optimise.mjs report                                                   sizes, triangles, draw calls
//
// $A may also come from the environment (LAUNCH_ASSETS). The SVG artwork of the case (lettering) is read from
// enclosure/E4/web of this repository (or ENCLOSURE_WEB). Only the wordmark of the rear drawing is used: the rear
// carries the wordmark and the light cross, nothing else.
//
// case.glb is part of the first view: it holds what is seen of the closed card. What only the open view and the Smoke
// shell show (the inside of the shell, battery, speaker, rubber, brass inserts, the board) lies in board.glb. In the closed
// opaque card a dark block (core) stands for the inside: nothing hidden is drawn, and the ports look into the dark.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, meshopt, weld, join, flatten, palette, transformMesh, mergeDocuments, compactPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, '..');
const REPO = path.resolve(SITE, '..', '..');
const OUT = path.join(SITE, 'src', 'assets', 'models');
const WEB = process.env.ENCLOSURE_WEB || path.join(REPO, 'enclosure', 'E4', 'web');
const MM = 0.001;

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// case centre in board millimetres (export_models.py uses the same rule)
function centre(assets) {
  const D = JSON.parse(fs.readFileSync(path.join(assets, 'case', 'e4.json'), 'utf8'));
  const [W, H] = D.data.size, P = D.params;
  return { D, W, H, C: [W / 2, H / 2, (P.front_out + P.rear_out) / 2] };
}

// ---- simplify ------------------------------------------------------------------------------------------------------
// Tolerance per part, in micrometres. Curves that stand large on the page keep more: the edge of a cap, the grooves round
// the keys, the dish of the cross (a facet of 0.01 mm is a quarter of a device pixel in the opening picture at 1920 px).
const TOLERANCE = {
  front: 10, rear: 20, bezel: 8, lens: 8, 'key-dpad': 7, 'key-a': 8, 'key-b': 8, 'key-select': 5, 'key-start': 5, 'ss-base': 20,
  slider: 12, usb: 20, 'usb-tongue': 20, jack: 20, lights: 14, screws: 35, 'sd-card': 0, roller: 0, display: 0, module: 0,
  'front-inner': 30, 'rear-inner': 30, battery: 20, speaker: 20, 'pad-dpad': 25, 'pad-ab': 25, inserts: 30,
};

// the dish of the cross key keeps every ring: seen at a flat angle its shading shows each missing one
const LOCK = { 'key-dpad': (x, y, z) => Math.hypot(x, y) < 0.00262 && z > 0 };

function simplifyPrim(doc, prim, tolerance, lock = null) {
  if (!tolerance) return;
  const pos = prim.getAttribute('POSITION').getArray(), nor = prim.getAttribute('NORMAL')?.getArray();
  const src = new Uint32Array(prim.getIndices().getArray());
  const error = tolerance * 1e-6 / MeshoptSimplifier.getScale(pos, 3);
  // normals as attributes: vertices where the shading turns are kept, so curved caps stay round
  const locked = lock ? Uint8Array.from({ length: pos.length / 3 }, (_, i) => +lock(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])) : null;
  const [dst] = nor
    ? MeshoptSimplifier.simplifyWithAttributes(src, pos, 3, nor, 3, [0.25, 0.25, 0.25], locked, 0, error, [])
    : MeshoptSimplifier.simplify(src, pos, 3, 0, error, []);
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(dst).setBuffer(doc.getRoot().listBuffers()[0]));
  compactPrimitive(prim);
}

// ---- flat faces ----------------------------------------------------------------------------------------------------
const PLANES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [-Math.SQRT1_2, Math.SQRT1_2, 0]];
const FLAT = 8e-6;            // m: what counts as one plane
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const placeKey = (v) => `${Math.round(v[0] / 2e-7)},${Math.round(v[1] / 2e-7)},${Math.round(v[2] / 2e-7)}`;
const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

// the triangles of a part with the large plane (of the case's directions) each lies in; the points of those are moved onto
// the plane exactly: a few thousandths of a millimetre between them would become steps when positions are rounded
function planesOf(P, I) {
  const at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], T = I.length / 3;
  const read = (t) => {
    const v = [0, 1, 2].map((k) => at(I[t * 3 + k])), n = cross(sub(v[1], v[0]), sub(v[2], v[0])), area2 = Math.hypot(...n);
    return { v, n, area2, thin: area2 < 3e-5 * Math.max(...[0, 1, 2].map((k) => Math.hypot(...sub(v[k], v[(k + 1) % 3])))) };
  };
  let tri = Array.from({ length: T }, (_, t) => read(t));
  const found = new Map(), large = [];
  for (const q of tri) {
    if (q.thin) continue;
    const n = PLANES.find((p) => dot(p, q.n) / q.area2 > 0.9999);
    if (!n) continue;
    const off = dot(n, q.v[0]), key = `${PLANES.indexOf(n)}:${Math.round(off / 4e-6)}`, e = found.get(key) ?? { n, off, area2: 0 };
    e.area2 += q.area2; found.set(key, e);
  }
  for (const e of [...found.values()].sort((a, b) => b.area2 - a.area2)) if (e.area2 > 4e-6 && !large.some((l) => l.n === e.n && Math.abs(l.off - e.off) < FLAT)) large.push(e);
  const plane = tri.map((q) => large.find((e) => q.v.every((v) => Math.abs(dot(e.n, v) - e.off) < FLAT) && (q.thin || dot(e.n, q.n) > 0)) ?? null);
  const shift = new Map();
  tri.forEach((q, t) => { if (plane[t]) for (const v of q.v) { const k = placeKey(v); if (!shift.has(k)) shift.set(k, new Set()); shift.get(k).add(plane[t]); } });
  for (let i = 0; i < P.length / 3; i++) { let v = at(i); for (const e of shift.get(placeKey(v)) ?? []) { const d = e.off - dot(e.n, v); v = v.map((c, k) => c + e.n[k] * d); } P.set(v, i * 3); }
  tri = tri.map((_, t) => ({ ...read(t), plane: plane[t] }));
  for (const q of tri) q.k = q.v.map(placeKey);
  return tri;
}

// Flat faces shade flat: where a rounding or a dish meets a plane, the averaged normals lean a few degrees, and long thin
// triangles carry that far into the plane (a star round the dish of the cross, rays beside START): a vertex of a triangle in
// a plane takes the normal of that plane. And the triangles in a plane are drawn anew between the same points, as evenly as
// they can be (Delaunay, by flipping edges): slivers have no sound depth or light in the renderer and show as dark specks.
function trueFlat(prim) {
  const pa = prim.getAttribute('POSITION'), na = prim.getAttribute('NORMAL');
  if (!na) return 0;
  const P = Float32Array.from(pa.getArray()), N = Float32Array.from(na.getArray()), I = Uint32Array.from(prim.getIndices().getArray());
  const tri = planesOf(P, I), own = new Map();          // plane -> place -> a vertex there with the plane's normal
  tri.forEach((q, t) => {
    if (!q.plane) return;
    for (let k = 0; k < 3; k++) { const i = I[t * 3 + k]; if (dot([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], q.plane.n) > 0.92) { N.set(q.plane.n, i * 3); if (!own.has(q.plane)) own.set(q.plane, new Map()); own.get(q.plane).set(q.k[k], i); } }
  });
  let flips = 0;
  for (const [plane, vertex] of own) {
    // coordinates in the plane
    const u = Math.abs(plane.n[2]) > 0.5 ? [plane.n[2], 0, 0] : [-plane.n[1], plane.n[0], 0], w = cross(plane.n, u), xy = new Map();
    const list = [];
    tri.forEach((q, t) => { if (q.plane === plane && q.k.every((k) => vertex.has(k))) { list.push({ t, k: [...q.k] }); q.k.forEach((k, j) => xy.set(k, [dot(q.v[j], u) * 1e3, dot(q.v[j], w) * 1e3])); } });
    const area = (a, b, c) => { const A = xy.get(a), B = xy.get(b), C = xy.get(c); return (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); };
    const edges = new Map(), add = (f) => { for (let e = 0; e < 3; e++) { const k = edgeKey(f.k[e], f.k[(e + 1) % 3]); if (!edges.has(k)) edges.set(k, new Set()); edges.get(k).add(f); } }, take = (f) => { for (let e = 0; e < 3; e++) edges.get(edgeKey(f.k[e], f.k[(e + 1) % 3])).delete(f); };
    list.forEach(add);
    const queue = [...edges.keys()];
    for (let guard = 0; queue.length && guard < 400000; guard++) {
      const key = queue.pop(), pair = [...(edges.get(key) ?? [])];
      if (pair.length !== 2) continue;
      const [a, b] = key.split('|'), [f, g] = pair, c = f.k.find((k) => k !== a && k !== b), d = g.k.find((k) => k !== a && k !== b);
      if (!c || !d || c === d || edges.get(edgeKey(c, d))?.size) continue;
      // the angles at c and d together: more than half a turn -> the other diagonal is the better one
      const A = xy.get(a), B = xy.get(b), ang = (o) => { const O = xy.get(o), p = [A[0] - O[0], A[1] - O[1]], q = [B[0] - O[0], B[1] - O[1]]; return Math.atan2(Math.abs(p[0] * q[1] - p[1] * q[0]), p[0] * q[0] + p[1] * q[1]); };
      if (ang(c) + ang(d) < Math.PI + 1e-6) continue;
      const s = Math.sign(area(c, d, b)) || 1, one = [c, d, b], two = [d, c, a];
      if (area(...one) * s < 1e-9 || area(...two) * s < 1e-9) continue;          // not convex
      take(f); take(g);
      f.k = s > 0 ? one : [d, c, b]; g.k = s > 0 ? two : [c, d, a];
      add(f); add(g); flips++;
      for (const q of [f, g]) for (let e = 0; e < 3; e++) queue.push(edgeKey(q.k[e], q.k[(e + 1) % 3]));
    }
    for (const f of list) for (let k = 0; k < 3; k++) I[f.t * 3 + k] = vertex.get(f.k[k]);
  }
  pa.setArray(P); na.setArray(N); prim.getIndices().setArray(I);
  compactPrimitive(prim);
  return flips;
}

async function simplifyFile(src, dst) {
  const doc = await io.read(src);
  let before = 0, after = 0;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
      const n0 = prim.getIndices().getCount() / 3;
      simplifyPrim(doc, prim, TOLERANCE[node.getName()] ?? 20, LOCK[node.getName()]);
      const flips = /-inner$|^(display|module|roller)$/.test(node.getName()) ? 0 : trueFlat(prim);
      const n1 = prim.getIndices().getCount() / 3;
      before += n0; after += n1;
      console.log(`  ${node.getName().padEnd(12)} ${String(n0).padStart(6)} -> ${String(n1).padStart(6)}  ${flips} edges flipped in flat faces`);
    }
  }
  await doc.transform(prune({ keepAttributes: true, keepExtras: true }));
  await io.write(dst, doc);
  console.log(`${path.basename(dst)}: ${before} -> ${after} triangles`);
}

// ---- ambient occlusion: 16-bit PGM from Cycles -> soft 8-bit WebP --------------------------------------------------
function readPGM(file) {
  const b = fs.readFileSync(file);
  const head = b.subarray(0, 40).toString('latin1').match(/^P5\s+(\d+)\s+(\d+)\s+(\d+)\s/);
  const [w, h, max] = [+head[1], +head[2], +head[3]];
  const off = head[0].length, v = new Float32Array(w * h);
  for (let i = 0; i < v.length; i++) v[i] = b.readUInt16BE(off + 2 * i) / max;
  return { w, h, v };
}
function blur({ w, h, v }, sigma) {
  const r = Math.ceil(sigma * 3), k = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-i * i / (2 * sigma * sigma)));
  const s = k.reduce((a, b) => a + b);
  const t = new Float32Array(v.length), o = new Float32Array(v.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let i = -r; i <= r; i++) a += k[i + r] * v[y * w + Math.min(w - 1, Math.max(0, x + i))];
    t[y * w + x] = a / s;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let i = -r; i <= r; i++) a += k[i + r] * t[Math.min(h - 1, Math.max(0, y + i)) * w + x];
    o[y * w + x] = a / s;
  }
  return { w, h, v: o };
}
// texels covered by the UV triangles of the given primitives (the islands of one atlas), grown by one texel
function coverage(prims, w, h) {
  const m = new Uint8Array(w * h);
  for (const p of prims) {
    const uv = p.getAttribute('TEXCOORD_0')?.getArray(), idx = p.getIndices()?.getArray();
    if (!uv || !idx) continue;
    for (let t = 0; t < idx.length; t += 3) {
      const P = [0, 1, 2].map((k) => [uv[idx[t + k] * 2] * w, uv[idx[t + k] * 2 + 1] * h]);
      const d = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]);
      if (Math.abs(d) < 1e-12) continue;
      const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0])) - 1), x1 = Math.min(w - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])) + 1);
      const y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1])) - 1), y1 = Math.min(h - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])) + 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, e = 1.0 / Math.abs(d) * 1.5;      // a texel and a half of slack: edges count
        const l1 = ((P[1][1] - P[2][1]) * (px - P[2][0]) + (P[2][0] - P[1][0]) * (py - P[2][1])) / d;
        const l2 = ((P[2][1] - P[0][1]) * (px - P[2][0]) + (P[0][0] - P[2][0]) * (py - P[2][1])) / d;
        if (l1 >= -e && l2 >= -e && 1 - l1 - l2 >= -e) m[y * w + x] = 1;
      }
    }
  }
  return m;
}
// blur that only mixes covered texels: the islands are 10 texels apart, so no island bleeds into another
function maskedBlur(img, mask, sigma) {
  const vm = { w: img.w, h: img.h, v: img.v.map((v, i) => v * mask[i]) };
  const mm = { w: img.w, h: img.h, v: Float32Array.from(mask) };
  const a = blur(vm, sigma), b = blur(mm, sigma), out = Float32Array.from(img.v);
  for (let i = 0; i < out.length; i++) if (mask[i] && b.v[i] > 1e-4) out[i] = a.v[i] / b.v[i];
  return { w: img.w, h: img.h, v: out };
}
// Push and pull over a pyramid: every texel outside the islands takes the value of the covered texels nearest to it, so
// that neither the encoder nor a filter mixes black into the edges of the islands (dark specks on thin and steep
// triangles). Covered texels keep their values exactly.
function pushPull(img, mask) {
  const levels = [];
  let w = img.w, h = img.h;
  let v = Float32Array.from(img.v, (x, i) => x * mask[i]), m = Float32Array.from(mask);
  levels.push({ w, h, v, m });
  while (w > 1 || h > 1) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1);
    const nv = new Float32Array(W * H), nm = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let sv = 0, sm = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const X = Math.min(w - 1, 2 * x + dx), Y = Math.min(h - 1, 2 * y + dy), k = Y * w + X;
        sv += v[k] * m[k]; sm += m[k];
      }
      nv[y * W + x] = sm > 0 ? sv / sm : 0;
      nm[y * W + x] = Math.min(1, sm);
    }
    w = W; h = H; v = nv; m = nm;
    levels.push({ w, h, v, m });
  }
  // push: from the coarsest level down, uncovered (and partly covered) texels blend in the level above, bilinearly
  for (let l = levels.length - 2; l >= 0; l--) {
    const a = levels[l], b = levels[l + 1];
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const k = y * a.w + x;
      if (a.m[k] >= 1) continue;
      const fx = Math.min(b.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), fy = Math.min(b.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(b.w - 1, x0 + 1), y1 = Math.min(b.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      const up = (b.v[y0 * b.w + x0] * (1 - tx) + b.v[y0 * b.w + x1] * tx) * (1 - ty) + (b.v[y1 * b.w + x0] * (1 - tx) + b.v[y1 * b.w + x1] * tx) * ty;
      a.v[k] = a.m[k] * a.v[k] + (1 - a.m[k]) * up;
      a.m[k] = 1;
    }
  }
  const out = Float32Array.from(img.v);
  for (let i = 0; i < out.length; i++) if (!mask[i]) out[i] = levels[0].v[i];
  return { w: img.w, h: img.h, v: out };
}
// Dark outliers inside the islands: texels much darker than the median of their covered neighbours (5 x 5). The bake
// leaves a few on thin and steep triangles of the bevel (rays that start inside the thin shell); on the page they showed
// as dark specks and dashes along the outer edge and beside the cut corner. Real occlusion is smooth and survives.
function despeckle(img, mask, drop = 0.1) {
  const { w, h, v } = img, out = Float32Array.from(v), nb = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (!mask[k]) continue;
    nb.length = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const j = Y * w + X;
      if (mask[j]) nb.push(v[j]);
    }
    if (nb.length < 6) continue;
    nb.sort((a, b) => a - b);
    const med = nb[nb.length >> 1];
    if (v[k] < med - drop) out[k] = med;
  }
  return { w, h, v: out };
}
async function aoWebP(file, prims, quality = 78) {
  let img = readPGM(file);
  if (prims.length) {
    const mask = coverage(prims, img.w, img.h);
    img = pushPull(maskedBlur(despeckle(despeckle(img, mask), mask), mask, 1.0), mask);
  }
  const g = Buffer.alloc(img.w * img.h);
  for (let i = 0; i < g.length; i++) g[i] = Math.round(255 * Math.min(1, Math.max(0, img.v[i])));
  return sharp(g, { raw: { width: img.w, height: img.h, channels: 1 } }).webp({ quality, smartSubsample: false }).toBuffer();
}

// ---- print atlas: lettering and the light cross as masks (R ink, G accent, B light) -------------------------------
// Each decal: SVG, art box (board mm), what to keep, region of interest in SVG mm, pixels per mm, surface.
function decals(D) {
  const art = D.art, H = D.data.size[1];
  const back = fs.readFileSync(path.join(WEB, 'e4-back.svg'), 'utf8');
  const paths = back.match(/<path [^>]*\/>/g);
  const head = back.match(/^<svg[^>]*>/)[0];
  const wordmark = head + paths[0] + paths[1] + '</svg>';            // "ANet" + "Card"; nothing else of the rear drawing
  const svg = (n) => fs.readFileSync(path.join(WEB, n), 'utf8');
  return [
    { id: 'select-start', svg: svg('e4-front-classic.svg'), box: art['front-classic'], ppm: 48, face: 'front' },
    { id: 'a', svg: svg('e4-ab-sp.svg'), box: art['ab-sp'], roi: [75, 44, 85, 51], ppm: 48, face: 'front' },
    { id: 'b', svg: svg('e4-ab-sp.svg'), box: art['ab-sp'], roi: [65, 51, 74, 57], ppm: 48, face: 'front' },
    { id: 'off-on', svg: svg('e4-side.svg'), box: art.side, ppm: 48, face: 'left', H },
    { id: 'wordmark', svg: wordmark, box: art.back, ppm: 36, face: 'back' },
    { id: 'cross', svg: svg('e4-glow-cross.svg'), box: art['glow-cross'], ppm: 20, face: 'back' },
  ];
}
const CHANNELS = [['#010101', 0], ['#020202', 1], ['#fff', 2], ['#ffffff', 2]];

async function maskOf(svgText, ppm, vb) {
  // keep only the elements of one colour: render once per channel and take the coverage
  const W = Math.round(vb[2] * ppm), Hh = Math.round(vb[3] * ppm);
  const out = [];
  for (let c = 0; c < 3; c++) {
    let s = svgText.replace(/width="[\d.]+" height="[\d.]+"/, `width="${W}" height="${Hh}"`);
    for (const [col, ch] of CHANNELS) s = s.replaceAll(`"${col}"`, ch === c ? '"#000000"' : '"none"');
    s = s.replace(/fill="#fffaf0"/g, 'fill="none"');
    const { data } = await sharp(Buffer.from(s)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const a = new Uint8Array(W * Hh);
    for (let i = 0; i < a.length; i++) a[i] = data[i * 4 + 3];
    out.push(a);
  }
  return { W, H: Hh, masks: out };
}

async function printAtlas(D, C) {
  const list = decals(D), crops = [];
  for (const d of list) {
    const vb = d.svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    const { W, H, masks } = await maskOf(d.svg, d.ppm, vb);
    const roi = d.roi ? d.roi.map((v) => Math.round(v * d.ppm)) : [0, 0, W, H];
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = roi[1]; y < Math.min(H, roi[3]); y++) for (let x = roi[0]; x < Math.min(W, roi[2]); x++) {
      if (masks[0][y * W + x] | masks[1][y * W + x] | masks[2][y * W + x]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
    const pad = 6;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, px = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) px[(y * w + x) * 3 + c] = masks[c][(y + y0) * W + x + x0];
    crops.push({ d, w, h, px, svgRect: [x0 / d.ppm, y0 / d.ppm, (x1 + 1) / d.ppm, (y1 + 1) / d.ppm] });
  }
  // shelf packing, widest first
  const AW = 1024, gap = 4;
  let x = 0, y = 0, row = 0;
  for (const c of [...crops].sort((a, b) => b.h - a.h)) {
    if (x + c.w > AW) { x = 0; y += row + gap; row = 0; }
    c.at = [x, y]; x += c.w + gap; row = Math.max(row, c.h);
  }
  const AH = Math.ceil((y + row) / 16) * 16, atlas = Buffer.alloc(AW * AH * 3);
  for (const c of crops) for (let yy = 0; yy < c.h; yy++) c.px.copy(atlas, ((c.at[1] + yy) * AW + c.at[0]) * 3, yy * c.w * 3, (yy + 1) * c.w * 3);
  // affine maps from the object space of the GLB (metres about the case centre) to s, t in 0..1 over each crop
  const out = [];
  for (const c of crops) {
    const { box, face } = c.d, [sx0, sy0, sx1, sy1] = c.svgRect;
    // board mm: x = box.x0 + sx (front) or mirrored (back, seen from behind); y = box.y0 + box.h - sy
    // side (seen from the left): sx = H - y - box.x0 ... as in product.py: x' = H - y, y' = z
    let Ms, Mt, axis;
    const toObj = (coef, off) => { // s = coef . board + off, board = obj/MM + C
      const k = coef.map((v) => v / MM);
      return [k[0], k[1], k[2], off + coef[0] * C[0] + coef[1] * C[1] + coef[2] * C[2]];
    };
    const ds = sx1 - sx0, dt = sy1 - sy0;
    if (face === 'front') { // sx = x - x0;  sy = y0 + h - y
      Ms = toObj([1 / ds, 0, 0], (-box.x0 - sx0) / ds); Mt = toObj([0, -1 / dt, 0], (box.y0 + box.h - sy0) / dt); axis = [0, 0, 1];
    } else if (face === 'back') { // sx = box.w - (x - x0)
      Ms = toObj([-1 / ds, 0, 0], (box.w + box.x0 - sx0) / ds); Mt = toObj([0, -1 / dt, 0], (box.y0 + box.h - sy0) / dt); axis = [0, 0, -1];
    } else { // left side: sx = (H - y) - x0 ; sy = y0 + h - z
      Ms = toObj([0, -1 / ds, 0], (c.d.H - box.x0 - sx0) / ds); Mt = toObj([0, 0, -1 / dt], (box.y0 + box.h - sy0) / dt); axis = [-1, 0, 0];
    }
    out.push({ id: c.d.id, face, axis, s: Ms.map((v) => +v.toPrecision(7)), t: Mt.map((v) => +v.toPrecision(7)),
      rect: [c.at[0] / AW, c.at[1] / AH, (c.at[0] + c.w) / AW, (c.at[1] + c.h) / AH].map((v) => +v.toFixed(6)) });
  }
  const png = await sharp(atlas, { raw: { width: AW, height: AH, channels: 3 } }).png({ palette: true, effort: 10, compressionLevel: 9 }).toBuffer();          // three masks: a palette of 256 is off by 4 of 255 at most
  return { png, layout: { size: [AW, AH], decals: out } };
}

// texture coordinates a hair outside 0..1 keep a primitive from being quantised
function clampUV(doc) {
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const a = p.getAttribute('TEXCOORD_0');
    if (a) a.setArray(Float32Array.from(a.getArray(), (v) => Math.min(1, Math.max(0, v))));
  }
}

// What slivers are left in the flat faces (long triangles thinner than 0.03 mm, at the rim of holes and grooves) have places
// in the atlas that are accidents. Each takes the normal of its plane and the texture coordinates of the island beside it.
function settleSlivers(prim) {
  const pa = prim.getAttribute('POSITION'), na = prim.getAttribute('NORMAL'), ua = prim.getAttribute('TEXCOORD_0');
  if (!na) return 0;
  const P = Float32Array.from(pa.getArray()), N = na.getArray(), U = ua?.getArray(), I = Uint32Array.from(prim.getIndices().getArray());
  const tri = planesOf(P, I);
  // neighbours over the edges (by position)
  const edges = new Map();
  tri.forEach((q, t) => { for (let e = 0; e < 3; e++) { const k = edgeKey(q.k[e], q.k[(e + 1) % 3]); if (!edges.has(k)) edges.set(k, []); edges.get(k).push(t); } });
  const beside = tri.map((q, t) => [0, 1, 2].flatMap((e) => edges.get(edgeKey(q.k[e], q.k[(e + 1) % 3])).filter((o) => o !== t)));
  // from the sound triangles outwards, the largest neighbour first
  tri.forEach((q, t) => { q.map = q.plane && !q.thin && dot(q.plane.n, q.n) > 0 ? t : -1; });
  for (let again = true; again;) {
    again = false;
    tri.forEach((q, t) => {
      if (!q.plane || !q.thin || q.map >= 0) return;
      const best = beside[t].filter((o) => tri[o].plane === q.plane && tri[o].map >= 0).sort((a, b) => tri[tri[b].map].area2 - tri[tri[a].map].area2)[0];
      if (best !== undefined) { q.next = tri[best].map; again = true; }
    });
    for (const q of tri) if (q.next !== undefined) { q.map = q.next; delete q.next; }
  }
  const byPos = new Map(), pos = [...P], nor = [...N], uv = U ? [...U] : null;
  tri.forEach((q, t) => { if (!q.thin) for (let k = 0; k < 3; k++) { if (!byPos.has(q.k[k])) byPos.set(q.k[k], new Set()); byPos.get(q.k[k]).add(I[t * 3 + k]); } });
  let count = 0;
  tri.forEach((q, t) => {
    if (!q.thin || q.map < 0) return;
    count++;
    const g = tri[q.map], gi = [0, 1, 2].map((k) => I[q.map * 3 + k]), e1 = sub(g.v[1], g.v[0]), e2 = sub(g.v[2], g.v[0]), nn = dot(g.n, g.n);
    for (let k = 0; k < 3; k++) {
      const w = sub(q.v[k], g.v[0]), b = dot(cross(w, e2), g.n) / nn, c = dot(cross(e1, w), g.n) / nn;
      const st = uv ? [0, 1].map((j) => uv[gi[0] * 2 + j] * (1 - b - c) + uv[gi[1] * 2 + j] * b + uv[gi[2] * 2 + j] * c) : null;
      const same = [...(byPos.get(q.k[k]) ?? [])].find((i) => dot(q.plane.n, [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]) > 0.9999 && (!st || Math.hypot(uv[i * 2] - st[0], uv[i * 2 + 1] - st[1]) < 5e-4));
      if (same !== undefined) { I[t * 3 + k] = same; continue; }
      const i = pos.length / 3;
      pos.push(...q.v[k]); nor.push(...q.plane.n); if (uv) uv.push(...st);
      if (!byPos.has(q.k[k])) byPos.set(q.k[k], new Set());
      byPos.get(q.k[k]).add(i); I[t * 3 + k] = i;
    }
  });
  pa.setArray(Float32Array.from(pos)); na.setArray(Float32Array.from(nor)); if (uv) ua.setArray(Float32Array.from(uv));
  prim.getIndices().setArray(I);
  compactPrimitive(prim);
  return count;
}

// The closed card has a dark core: a plain black body inside it stands for all that could be glimpsed through gaps, slots
// and vents. What of the shell lies wholly within it goes to the parts that only the open view and Smoke show. (Walls that
// are hidden and seen edge-on cost time, and a renderer with coarse depth lets them through the face as dark specks.)
const CORE = { x: 0.0419, y: 0.0261, z0: -0.00405, z1: 0.0031, cut: 0.0146 };       // half width and height, back, front, cut corner (m)
const inCore = (v, top) => Math.abs(v[0]) < CORE.x && Math.abs(v[1]) < CORE.y && v[2] > CORE.z0 && v[2] < top && v[1] - v[0] < CORE.x + CORE.y - CORE.cut;
function splitCore(prim, top, seen) {
  const P = prim.getAttribute('POSITION').getArray(), I = prim.getIndices().getArray(), out = [], core = [];
  // corners of what is seen: a small triangle that no picture has hit stays when it touches something that is seen
  const spot = (i) => `${Math.round(P[i * 3] * 1e6)},${Math.round(P[i * 3 + 1] * 1e6)},${Math.round(P[i * 3 + 2] * 1e6)}`, by = new Set();
  for (let t = 0; t < I.length; t += 3) if (seen[t / 3]) for (let k = 0; k < 3; k++) by.add(spot(I[t + k]));
  for (let t = 0; t < I.length; t += 3) {
    const v = [0, 1, 2].map((k) => [0, 1, 2].map((c) => P[I[t + k] * 3 + c]));
    const alone = !seen[t / 3] && ![0, 1, 2].some((k) => by.has(spot(I[t + k])));
    const hidden = v.every((q) => inCore(q, top)) || (!seen[t / 3] && v.every((q) => below(q) > (alone ? 0.00012 : 0.0006)));
    (hidden ? core : out).push(I[t], I[t + 1], I[t + 2]);
  }
  return { out: new Uint32Array(out), core: new Uint32Array(core) };
}
function coreMesh(doc) {
  const { x, y, z0, z1, cut } = CORE, o = [[-x + cut, y], [-x, y - cut], [-x, -y], [x, -y], [x, y]], pos = [], idx = [];
  for (const z of [z0, z1]) for (const q of o) pos.push(...q, z);
  for (let i = 1; i < 4; i++) { idx.push(5, 5 + i, 6 + i); idx.push(0, i + 1, i); }
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; idx.push(i, j, 5 + i, j, 5 + j, 5 + i); }
  const buf = doc.getRoot().listBuffers()[0], acc = (a, type) => doc.createAccessor().setArray(a).setType(type).setBuffer(buf);
  const prim = doc.createPrimitive().setAttribute('POSITION', acc(new Float32Array(pos), 'VEC3')).setIndices(acc(new Uint16Array(idx), 'SCALAR'));
  return doc.createNode('core').setMesh(doc.createMesh('core').addPrimitive(prim));
}

// What the page's cameras see of the closed card: every part is drawn into a depth buffer from the directions of the poses
// (stage.js, POSES) and those round them; walls of the shell below its surface that no picture shows go inside, too.
// yaw, pitch, roll: the card, degrees; turn: the table; el: height of the camera; d: its distance (m); z: place of the card.
function* views() {
  for (let yaw = -19; yaw <= 25; yaw += 4) for (const el of [4, 8, 12]) yield { yaw, pitch: 0, roll: 0, turn: 0, el, d: 0.215, z: 0 };
  // the first screen: the hand turns the card all the way round, and tips it a little
  for (let yaw = -180; yaw < 180; yaw += 10) for (const pitch of [-12, 0, 11]) yield { yaw, pitch, roll: 0, turn: 0, el: 8, d: 0.235, z: 0 };
  for (const da of [-5, 0, 5]) for (const de of [-4, 0, 4]) {
    for (const [roll, z] of [[0, 0.029], [180, -0.029], [187, -0.05], [194, -0.1]]) yield { yaw: 0, pitch: -90, roll, turn: -42 + da, el: 40 + de, d: 0.307, z };      // Kindred, card 1 and card 2
    yield { yaw: 22 + da, pitch: -90, roll: 180, turn: 0, el: 27 + de, d: 0.169, z: 0 };         // privacy
    yield { yaw: 28 + da, pitch: -90, roll: 0, turn: 0, el: 30 + de, d: 0.3, z: 0 };              // the open view before it opens
  }
}
function camera({ yaw, pitch, roll, turn, el, d, z }) {              // its place in card space
  const r = (a) => a * Math.PI / 180, rot = (v, i, j, a) => { const [c, s] = [Math.cos(a), Math.sin(a)], o = [...v]; o[i] = c * v[i] - s * v[j]; o[j] = s * v[i] + c * v[j]; return o; };
  let v = [0, Math.sin(r(el)) * d, Math.cos(r(el)) * d];
  v = rot(v, 2, 0, -r(turn)); v[2] -= z;                              // rotations undone: about y (z to x), x (y to z), z (x to y)
  return rot(rot(rot(v, 2, 0, -r(yaw)), 1, 2, -r(pitch)), 0, 1, -r(roll));
}
function seenFaces(doc, names) {
  const parts = [], N = 1500, px = N / 0.118;
  for (const n of doc.getRoot().listNodes()) {
    if (!n.getMesh() || /-inner$|^(lens|sd-card)$/.test(n.getName())) continue;       // the glass is clear, the microSD card comes out
    const m = n.getWorldMatrix();
    for (const p of n.getMesh().listPrimitives()) {
      const q = p.getAttribute('POSITION').getArray(), P = new Float64Array(q.length), I = p.getIndices().getArray();
      for (let i = 0; i < q.length; i += 3) for (let k = 0; k < 3; k++) P[i + k] = m[k] * q[i] + m[4 + k] * q[i + 1] + m[8 + k] * q[i + 2] + m[12 + k];
      parts.push({ name: n.getName(), P, I, seen: names.includes(n.getName()) ? new Uint8Array(I.length / 3) : null });
    }
  }
  const depth = new Float32Array(N * N), id = new Int32Array(N * N), first = [];
  let count = 0; for (const p of parts) { first.push(count); count += p.I.length / 3; }
  for (const v of views()) {
    const c = camera(v), l = Math.hypot(...c), w = c.map((q) => q / l), up = Math.abs(w[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    const u = cross(up, w), ul = Math.hypot(...u); for (let k = 0; k < 3; k++) u[k] /= ul;
    const t = cross(w, u);
    depth.fill(Infinity); id.fill(-1);
    parts.forEach(({ P, I }, n) => {
      const S = new Float64Array(P.length);
      for (let i = 0; i < P.length; i += 3) {
        const e = [P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2]], z = -dot(e, w), k = l / z * px;
        S[i] = dot(e, u) * k + N / 2; S[i + 1] = N / 2 - dot(e, t) * k; S[i + 2] = -1 / z;       // 1/z is linear in the picture
      }
      for (let f = 0; f < I.length; f += 3) {
        const a = I[f] * 3, b = I[f + 1] * 3, g = I[f + 2] * 3, area = (S[b] - S[a]) * (S[g + 1] - S[a + 1]) - (S[b + 1] - S[a + 1]) * (S[g] - S[a]);
        if (area >= 0) continue;                                     // seen from behind (y runs down)
        const x0 = Math.max(0, Math.ceil(Math.min(S[a], S[b], S[g]) - 0.5)), x1 = Math.min(N - 1, Math.floor(Math.max(S[a], S[b], S[g]) - 0.5));
        const y0 = Math.max(0, Math.ceil(Math.min(S[a + 1], S[b + 1], S[g + 1]) - 0.5)), y1 = Math.min(N - 1, Math.floor(Math.max(S[a + 1], S[b + 1], S[g + 1]) - 0.5));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const X = x + 0.5, Y = y + 0.5;
          const wa = ((S[g] - S[b]) * (Y - S[b + 1]) - (S[g + 1] - S[b + 1]) * (X - S[b])) / area, wb = ((S[a] - S[g]) * (Y - S[g + 1]) - (S[a + 1] - S[g + 1]) * (X - S[g])) / area, wg = 1 - wa - wb;
          if (wa < 0 || wb < 0 || wg < 0) continue;
          const z = wa * S[a + 2] + wb * S[b + 2] + wg * S[g + 2], o = y * N + x;
          if (z < depth[o]) { depth[o] = z; id[o] = first[n] + f / 3; }
        }
      }
    });
    parts.forEach(({ seen }, n) => { if (seen) for (let o = 0; o < id.length; o++) { const f = id[o] - first[n]; if (f >= 0 && f < seen.length) seen[f] = 1; } });
  }
  return Object.fromEntries(parts.filter((p) => p.seen).map((p) => [p.name, p.seen]));
}
// depth of a point below the outer surface of the shell, m
const OUTLINE = { x: 0.044585, y: 0.028773, z: 0.0055, r: 0.006, cut: 0.01109 };
function below(v) {
  const o = OUTLINE, qx = Math.abs(v[0]) - (o.x - o.r), qy = Math.abs(v[1]) - (o.y - o.r);
  const side = Math.max(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - o.r, (v[1] - o.y - (v[0] + o.x - o.cut)) * Math.SQRT1_2);
  return Math.min(-side, o.z - Math.abs(v[2]));
}

// bits of the quantised attributes: 12 bits over the 89 mm case is 0.022 mm, below a device pixel at any page scale
const QUANT = { position: 12, normal: 8, texcoord: 12 };

// ---- pack the case -------------------------------------------------------------------------------------------------
async function pack(work, assets) {
  const { D, C } = centre(assets);
  const doc = await io.read(path.join(work, 'case-baked.glb'));
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const n of doc.getRoot().listNodes()) if (n.getMesh() && !/-inner$|^(display|module|roller)$/.test(n.getName())) for (const p of n.getMesh().listPrimitives()) {
    const c = settleSlivers(p);
    if (c) console.log(`  ${n.getName().padEnd(12)} ${c} slivers in flat faces settled`);
  }
  // the shell's part of the core goes to the inside; both nodes keep the vertices of the whole until they are packed
  // the encoder of the side wheel: its base only, the wheel itself turns and is made in card.js (18 teeth; the board model has a plain disc)
  for (const n of doc.getRoot().listNodes()) if (n.getName() === 'roller') for (const p of n.getMesh().listPrimitives()) {
    const P = p.getAttribute('POSITION').getArray(), I = p.getIndices().getArray(), m = n.getWorldMatrix(), z = (i) => m[2] * P[i * 3] + m[6] * P[i * 3 + 1] + m[10] * P[i * 3 + 2] + m[14], keep = [];
    for (let t = 0; t < I.length; t += 3) if (Math.max(z(I[t]), z(I[t + 1]), z(I[t + 2])) > -0.0019) keep.push(I[t], I[t + 1], I[t + 2]);
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)).setBuffer(doc.getRoot().listBuffers()[0]));
    compactPrimitive(p);
  }
  const block = coreMesh(doc);                          // stands in the way, too
  doc.getRoot().listScenes()[0].addChild(block);
  const seen = seenFaces(doc, ['front', 'rear']);
  for (const name of ['front', 'rear']) {
    const nodes = doc.getRoot().listNodes(), a = nodes.find((n) => n.getName() === name), prim = a?.getMesh().listPrimitives()[0];
    if (!prim) continue;
    // of the front also the posts and collars that hang below its face
    const { out, core } = splitCore(prim, name === 'front' ? 0.00468 : CORE.z1, seen[name]), buf = doc.getRoot().listBuffers()[0], half = prim.clone();
    half.setIndices(doc.createAccessor().setType('SCALAR').setArray(core).setBuffer(buf));
    prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(out).setBuffer(buf));
    compactPrimitive(half); compactPrimitive(prim);
    const node = doc.createNode(`${name}-core`).setMesh(doc.createMesh(`${name}-core`).addPrimitive(half)).setMatrix(a.getMatrix()).setExtras(a.getExtras());
    (a.getParentNode() ?? doc.getRoot().listScenes()[0]).addChild(node);
    console.log(`  ${name.padEnd(12)} ${out.length / 3} triangles outside, ${core.length / 3} in the core`);
  }
  // the map of the occlusion: only what is left of the parts in this file counts
  for (const tex of doc.getRoot().listTextures()) {
    const n = tex.getName() || path.basename(tex.getURI(), path.extname(tex.getURI()));
    const pgm = path.join(work, n + '.pgm');
    if (!fs.existsSync(pgm)) { console.warn('no AO source for texture', n); continue; }
    const prims = doc.getRoot().listNodes().filter((q) => q.getMesh() && !/-(inner|core)$/.test(q.getName())).flatMap((q) => q.getMesh().listPrimitives()).filter((p) => p.getMaterial()?.getOcclusionTexture() === tex);
    tex.setImage(await aoWebP(pgm, prims)).setMimeType('image/webp').setURI(n + '.webp');
  }
  // the inside of the shell: board.glb takes it (board stage)
  const inside = await io.readBinary(await io.writeBinary(doc));
  for (const [d, drop] of [[inside, (n) => !/-(inner|core)$/.test(n)], [doc, (n) => /-(inner|core)$/.test(n)]]) for (const n of d.getRoot().listNodes()) if (n.getMesh() && drop(n.getName())) n.dispose();
  for (const m of inside.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setMaterial(null);
  await inside.transform(prune());
  await io.write(path.join(work, 'inner.glb'), inside);
  const { png, layout } = await printAtlas(D, C);
  fs.writeFileSync(path.join(OUT, 'print.png'), png);
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  // light pipes, left to right along the row under the display, then the status light at the upper right
  const leds = ['LED7', 'LED6', 'LED5', 'LED4', 'LED3', 'LED1'].map((k) => D.data[k].map((v, i) => +((v - C[i]) * MM).toFixed(6)));
  // window of the black print on the cover glass: the inner contour of the lens drawing (rounded rectangle)
  const lens = fs.readFileSync(path.join(WEB, 'e4-lens-classic-cut.svg'), 'utf8');
  const inner = lens.match(/ d="([^"]+)"/)[1].split(/(?=M)/)[1].match(/-?\d*\.?\d+/g).map(Number);
  const xs = inner.filter((_, i) => i % 2 === 0), ys = inner.filter((_, i) => i % 2 === 1), lb = D.art['lens-classic-cut'];
  const wx0 = lb.x0 + Math.min(...xs), wx1 = lb.x0 + Math.max(...xs), wy0 = lb.y0 + lb.h - Math.max(...ys), wy1 = lb.y0 + lb.h - Math.min(...ys);
  const outerR = 3.4, border = Math.min(...xs);
  const lensWindow = [((wx0 + wx1) / 2 - C[0]) * MM, ((wy0 + wy1) / 2 - C[1]) * MM, (wx1 - wx0) / 2 * MM, (wy1 - wy0) / 2 * MM, (outerR - border) * MM].map((v) => +v.toFixed(6));
  scene.setName('card').setExtras({ ...scene.getExtras(), units: 'm', centre_mm: C, print: layout, leds, lensWindow,
    source: 'enclosure/E4' });
  clampUV(doc);
  await doc.transform(dedup(), prune({ keepExtras: true, keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: QUANT.position, quantizeNormal: QUANT.normal, quantizeTexcoord: QUANT.texcoord }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(path.join(OUT, 'case.glb'), doc);
  console.log('wrote case.glb and print.png', layout.size.join('x'));
}

// ---- board ---------------------------------------------------------------------------------------------------------
async function board(work, assets) {
  const { W, H, C } = centre(assets);
  const raw = fs.readdirSync(path.join(assets, 'board')).filter((f) => /^board-r\d+\.glb$/.test(f)).sort().at(-1);          // the newest revision
  const doc = await io.read(path.join(assets, 'board', raw));
  const root = doc.getRoot();
  // the display of the page lives in case.glb: drop the module glass and the screen of the board export
  // the side roller is in case.glb (it is seen from outside)
  for (const n of root.listNodes()) if (/^(screen|part-glass|part-SW3)/.test(n.getName())) n.dispose();
  // millimetres of the board frame -> metres about the case centre, baked into the vertices
  const toCard = (m) => {
    const s = MM, o = [-C[0] * MM, -C[1] * MM, -C[2] * MM];
    return [m[0] * s, m[1] * s, m[2] * s, 0, m[4] * s, m[5] * s, m[6] * s, 0, m[8] * s, m[9] * s, m[10] * s, 0,
      m[12] * s + o[0], m[13] * s + o[1], m[14] * s + o[2], 1];
  };
  const seen = new Set();
  for (const n of root.listNodes()) {
    let mesh = n.getMesh();
    if (!mesh) continue;
    if (seen.has(mesh)) { mesh = mesh.clone(); n.setMesh(mesh); }
    seen.add(mesh);
    transformMesh(mesh, toCard(n.getWorldMatrix()));
  }
  for (const n of root.listNodes()) n.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  // PCB faces: planar UV over the board outline and the drawing of the copper, mask and silkscreen
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const face of ['top', 'bottom']) {
    const n = root.listNodes().find((x) => x.getName() === 'pcb-' + face);
    if (!n) continue;
    // 1536 px over 85.6 mm (18 px/mm) for the top, which the open view shows; the bottom is seen only from below
    const img = await sharp(path.join(assets, 'art', `pcb-${face}.png`)).resize(face === 'top' ? 1536 : 1024).webp({ quality: face === 'top' ? 80 : 74 }).toBuffer();
    const tex = doc.createTexture('pcb-' + face).setImage(img).setMimeType('image/webp').setURI(`pcb-${face}.webp`);
    const mat = doc.createMaterial('pcb-' + face).setBaseColorTexture(tex).setRoughnessFactor(0.42).setMetallicFactor(0);
    for (const prim of n.getMesh().listPrimitives()) {
      const p = prim.getAttribute('POSITION').getArray(), uv = new Float32Array(p.length / 3 * 2);
      for (let i = 0; i < p.length / 3; i++) {
        const x = p[i * 3] / MM + C[0], y = p[i * 3 + 1] / MM + C[1];
        uv[i * 2] = face === 'top' ? x / W : 1 - x / W;   // the bottom drawing is seen from below (mirrored)
        uv[i * 2 + 1] = 1 - y / H;
      }
      prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(uv).setBuffer(root.listBuffers()[0]));
      prim.setMaterial(mat);
    }
  }
  // the hidden parts of the case that the open view shows: battery, speaker, rubber pads
  const parts = await io.read(path.join(work, 'parts-raw.glb'));
  for (const n of parts.getRoot().listNodes()) {
    const mesh = n.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) simplifyPrim(parts, prim, TOLERANCE[n.getName()] ?? 20);
    if (n.getTranslation().some((v) => v)) { transformMesh(mesh, n.getMatrix()); n.setTranslation([0, 0, 0]); }
  }
  mergeDocuments(doc, parts);
  const inner = await io.read(path.join(work, 'inner.glb'));
  for (const n of inner.getRoot().listNodes()) {
    const mesh = n.getMesh();
    if (!mesh) continue;
    transformMesh(mesh, n.getWorldMatrix());
    for (const p of mesh.listPrimitives()) p.setAttribute('TEXCOORD_0', null);
  }
  for (const n of inner.getRoot().listNodes()) n.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  // what lay in the core of the closed card joins the ribs and posts
  for (const name of ['front', 'rear']) {
    const [a, b] = ['inner', 'core'].map((k) => inner.getRoot().listNodes().find((n) => n.getName() === `${name}-${k}`));
    if (!a || !b) continue;
    const [p, q] = [a, b].map((n) => n.getMesh().listPrimitives()[0]), count = p.getAttribute('POSITION').getCount(), both = (g) => Float32Array.from([...g(p).getArray(), ...g(q).getArray()]);
    const index = Uint32Array.from([...p.getIndices().getArray(), ...Array.from(q.getIndices().getArray(), (i) => i + count)]);
    for (const k of ['POSITION', 'NORMAL']) p.getAttribute(k).setArray(both((r) => r.getAttribute(k)));
    p.getIndices().setArray(index);
    b.dispose();
  }
  mergeDocuments(doc, inner);
  const [buf0, ...rest] = root.listBuffers();
  for (const a of root.listAccessors()) a.setBuffer(buf0);
  for (const b of rest) b.dispose();
  // one scene; the parts of the board lose their names so that join() merges them by material (a few draw calls),
  // the parts that move on their own in the open view keep theirs
  const scenes = root.listScenes(), sc = scenes[0];
  for (const s of scenes.slice(1)) { for (const c of s.listChildren()) sc.addChild(c); s.dispose(); }
  const keep = new Set(['pad-dpad', 'pad-ab', 'battery', 'speaker', 'inserts', 'front-inner', 'rear-inner', 'pcb-top', 'pcb-bottom']);
  for (const n of root.listNodes()) if (!keep.has(n.getName())) { n.setName(''); n.getMesh()?.setName(''); }
  await doc.transform(dedup(), palette({ min: 2 }), flatten(), join({ keepNamed: true }));
  // the parts of the board are boxes and the board is flat: without normals (three shades them flat) the corners of a
  // box weld into one vertex instead of three, which takes two thirds of the vertices away
  for (const n of root.listNodes()) {
    if (keep.has(n.getName()) && !/^pcb-/.test(n.getName())) continue;
    for (const p of n.getMesh()?.listPrimitives() ?? []) p.setAttribute('NORMAL', null);
  }
  await doc.transform(weld());
  const group = (name, test) => {
    const g = doc.createNode(name);
    for (const c of sc.listChildren()) if (c !== g && test(c.getName())) { sc.removeChild(c); g.addChild(c); }
    sc.addChild(g);
  };
  group('board', (n) => !n || /^pcb-/.test(n));
  group('pads', (n) => /^pad-/.test(n));
  for (const [i, c] of sc.listChildren().find((x) => x.getName() === 'board').listChildren().entries()) if (!c.getName()) c.setName('board-' + i);
  sc.setName('board').setExtras({ units: 'm', centre_mm: C, source: `board ${raw.slice(6, -4).toUpperCase()} and enclosure/E4` });
  clampUV(doc);
  await doc.transform(prune({ keepExtras: true, keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(path.join(OUT, 'board.glb'), doc);
  console.log('wrote board.glb');
}

// ---- report --------------------------------------------------------------------------------------------------------
async function report() {
  for (const f of fs.readdirSync(OUT).filter((f) => /\.(glb|png|webp)$/.test(f))) {
    const b = fs.readFileSync(path.join(OUT, f));
    const gz = zlib.gzipSync(b, { level: 9 }).length;
    const br = zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
    let extra = '';
    if (f.endsWith('.glb')) {
      const d = await io.readBinary(new Uint8Array(b));
      let tris = 0, prims = 0;
      const per = [];
      for (const n of d.getRoot().listNodes()) {
        const m = n.getMesh(); if (!m) continue;
        let t = 0;
        for (const p of m.listPrimitives()) { prims++; t += p.getIndices().getCount() / 3; }
        tris += t; per.push(`${n.getName()} ${t}`);
      }
      const tex = d.getRoot().listTextures().map((t) => `${t.getName()} ${t.getSize()?.join('x')} ${t.getImage().length}B`);
      extra = `  triangles ${tris}  primitives ${prims}  textures [${tex.join(', ')}]\n    ${per.join(', ')}`;
    }
    console.log(`${f.padEnd(12)} raw ${String(b.length).padStart(8)}  gzip ${String(gz).padStart(8)}  brotli ${String(br).padStart(8)}${extra}`);
  }
}

const [cmd, a1, a2 = process.env.LAUNCH_ASSETS] = process.argv.slice(2);
if ((cmd === 'pack' || cmd === 'board') && !a2) { console.error('the launch assets are missing: third argument or LAUNCH_ASSETS'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
if (cmd === 'simplify') await simplifyFile(path.join(a1, 'case-raw.glb'), path.join(a1, 'case-simple.glb'));
else if (cmd === 'pack') await pack(a1, a2);
else if (cmd === 'board') await board(a1, a2);
else if (cmd === 'report') await report();
else { console.log('usage: node tools/optimise.mjs simplify|pack|board <work> [assets] | report'); process.exit(1); }
