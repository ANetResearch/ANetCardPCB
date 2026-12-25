// The conformity marks on the back of the page's card: one more decal in case.glb and print.png.
//
//   node tools/marks.mjs [folder with case.glb and print.png, default src/assets/models]
//
// The drawing is launch/studio/art/marks.svg (studio/art/marks.py), in the frame of the back drawing of the case. It is
// not in enclosure/E4, because units built from the published files do not carry these marks. Runs after the "pack" stage
// of optimise.mjs, and again whenever the drawing changes: a row that is already there is replaced.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(process.argv[2] || path.join(HERE, '..', 'src', 'assets', 'models'));
const SVG = fs.readFileSync(process.env.MARKS_SVG || path.join(HERE, '..', '..', 'studio', 'art', 'marks.svg'), 'utf8');
const PPM = 36, PAD = 6, MM = 0.001;                 // as fine as the wordmark

// ---- the JSON part of the GLB; the binary part stays as it is ------------------------------------------------------
const file = path.join(DIR, 'case.glb'), glb = fs.readFileSync(file);
if (glb.readUInt32LE(0) !== 0x46546c67 || glb.readUInt32LE(16) !== 0x4e4f534a) throw new Error('case.glb is not a binary glTF');
const jl = glb.readUInt32LE(12), json = JSON.parse(glb.subarray(20, 20 + jl).toString('utf8')), rest = glb.subarray(20 + jl);
const extras = json.scenes[json.scene ?? 0].extras, print = extras.print, C = extras.centre_mm;

// ---- the atlas without an earlier row of marks ---------------------------------------------------------------------
const old = await sharp(path.join(DIR, 'print.png')).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = old.info.width, H0 = old.info.height, before = print.decals.find((d) => d.id === 'marks');
const H = before ? Math.round(before.rect[1] * H0) - 2 : H0;
const decals = print.decals.filter((d) => d.id !== 'marks');

// ---- the marks as coverage ---------------------------------------------------------------------------------------------
const [, , vw, vh] = SVG.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
const w = Math.round(vw * PPM), h = Math.round(vh * PPM);
const { data } = await sharp(Buffer.from(SVG.replace(/width="[\d.]+" height="[\d.]+"/, `width="${w}" height="${h}"`))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
let x0 = w, y0 = h, x1 = -1, y1 = -1;
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
x0 -= PAD; y0 -= PAD; x1 += PAD; y1 += PAD;
const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
if (cw > W) throw new Error(`the marks are ${cw} px wide, the atlas ${W}`);

const NH = Math.ceil((H + 2 + ch) / 16) * 16, px = Buffer.alloc(W * NH * 3);
old.data.copy(px, 0, 0, W * Math.min(H, H0) * 3);
for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) px[((H + 2 + y) * W + x) * 3] = data[((y + y0) * w + x + x0) * 4 + 3];

// ---- the places: the older ones move with the new height; the new one is seen from behind (x is mirrored) ------------
for (const d of decals) d.rect = d.rect.map((v, i) => (i % 2 ? +(v * H0 / NH).toFixed(6) : v));
const box = { x0: -1.8, y0: -1.8, w: vw, h: vh }, sx = x0 / PPM, sy = y0 / PPM, ds = cw / PPM, dt = ch / PPM;
const s = [-1 / ds / MM, 0, 0, (box.w + box.x0 - sx - C[0]) / ds], t = [0, -1 / dt / MM, 0, (box.y0 + box.h - sy - C[1]) / dt];
decals.push({ id: 'marks', face: 'back', axis: [0, 0, -1], s: s.map((v) => +v.toPrecision(7)), t: t.map((v) => +v.toPrecision(7)),
  rect: [0, (H + 2) / NH, cw / W, (H + 2 + ch) / NH].map((v) => +v.toFixed(6)) });
extras.print = { ...print, size: [W, NH], decals };

let body = Buffer.from(JSON.stringify(json), 'utf8');
body = Buffer.concat([body, Buffer.alloc((4 - body.length % 4) % 4, 0x20)]);
const head = Buffer.alloc(20);
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + body.length + rest.length, 8);
head.writeUInt32LE(body.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
fs.writeFileSync(file, Buffer.concat([head, body, rest]));
fs.writeFileSync(path.join(DIR, 'print.png'), await sharp(px, { raw: { width: W, height: NH, channels: 3 } }).png({ palette: true, effort: 10, compressionLevel: 9 }).toBuffer());
console.log(`marks: ${cw} x ${ch} px in an atlas of ${W} x ${NH}, ${decals.length} decals`);
