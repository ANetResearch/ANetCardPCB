#!/usr/bin/env node
// The two icons with a fixed address, for programs that do not read the SVG: src/assets/icons/favicon.ico (16, 32, 48 px) and
// src/assets/icons/apple-touch-icon.png (180 px). build.mjs lays them into the root of the site. Made again only when the sign changes:
//   node tools/icons.mjs [--look=<file.png>]        --look: a large picture of all of them, to judge the pixels
// The sign is that of the SVG (template/parts.mjs, mark): the smile in its speech bubble. The small ones are drawn pixel by pixel, each size for itself;
// the large one is the SVG on its black ground, up to the edges and without round corners: the telephone cuts them itself.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { mark } from '../src/template/parts.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'src/assets/icons');
const look = process.argv.find((a) => a.startsWith('--look='))?.slice(7);
// . nothing  R the red of the bubble  K its inside  W white  g white line of the net, quieter  r a red corner, half there
const INK = { '.': [0, 0, 0, 0], R: [233, 48, 36, 255], K: [10, 9, 11, 255], W: [255, 255, 255, 255], g: [168, 162, 163, 255], r: [233, 48, 36, 128] };

const S16 = `
.rRRRRRRRRRRRRr.
rRKKKKKKKKKKKKRr
RKKKKKKKKKKKKKKR
RKKKKKKKKKKKKKKR
RKKKWWKKKKWWKKKR
RKKKWWKKKKWWKKKR
RKKKKKKKKKKKKKKR
RKKKKKKKKKKKKKKR
RKKWKKKKKKKKWKKR
RKKKWKKKKKKWKKKR
RKKKKWWWWWWKKKKR
rRKKKKKKKKKKKKRr
.rRRRRRRKKRRRRr.
.......RRRR.....
........RR......
................`;

const grid = (text) => text.trim().split('\n');
// a larger sign: the bubble, the net of the sign with its corners, the face; everything on whole pixels
function draw(n, { line, node, eye, nodes, wires, eyes, smile, pen, tail }) {
  const a = Array.from({ length: n }, () => Array(n).fill('.')), put = (x, y, c) => { if (a[y]?.[x] !== undefined) a[y][x] = c; };
  const box = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j, c); };
  const foot = tail.y, cut = (x, y, r, w, h) => { const dx = Math.max(r - x - 0.5, x + 0.5 - (w - r), 0), dy = Math.max(r - y - 0.5, y + 0.5 - (h - r), 0); return Math.hypot(dx, dy) - r; };
  for (let y = 0; y < foot; y++) for (let x = 0; x < n; x++) { const d = cut(x, y, tail.r, n, foot); if (d < -0.25) put(x, y, d < -line + 0.25 ? 'K' : 'R'); else if (d < 0.35) put(x, y, 'r'); }
  for (let k = 0; k < tail.h; k++) { const x0 = tail.x + k, x1 = tail.x + tail.w - 1 - k; for (let x = x0; x <= x1; x++) put(x, foot - line + k, x - x0 < line || x1 - x < line ? 'R' : 'K'); }
  for (const [x, y, w, h] of wires) box(x, y, w, h, 'g');
  for (const [x, y, c = 'R'] of nodes) box(x, y, node, node, c);
  for (const [x, y] of eyes) box(x, y, eye[0], eye[1], 'W');
  for (const [x, y] of smile) box(x, y, pen[0], pen[1], 'W');
  return a.map((r) => r.join(''));
}
const S32 = draw(32, {
  line: 2, node: 3, eye: [3, 3], pen: [2, 2], tail: { x: 17, y: 28, w: 8, h: 4, r: 5 },
  nodes: [[5, 5], [13, 5], [24, 5], [13, 11], [21, 11], [5, 15]], wires: [[8, 6, 5, 1], [6, 8, 1, 7], [14, 8, 1, 3], [16, 12, 5, 1], [24, 12, 1, 1], [25, 8, 1, 5], [22, 14, 1, 4]],
  eyes: [[10, 15], [17, 15]], smile: [[8, 19], [9, 20], [10, 21], [11, 21], [12, 22], [13, 22], [14, 22], [15, 22], [16, 22], [17, 21], [18, 21], [19, 20], [20, 19]],
});
const S48 = draw(48, {
  line: 2, node: 4, eye: [4, 4], pen: [2, 2], tail: { x: 26, y: 43, w: 10, h: 5, r: 7 },
  nodes: [[7, 7], [19, 7], [38, 7], [19, 16], [31, 16], [7, 24], [31, 34, 'W']], wires: [[11, 8, 8, 2], [8, 11, 2, 13], [20, 11, 2, 5], [23, 17, 8, 2], [35, 17, 4, 2], [39, 11, 2, 8], [32, 20, 2, 14]],
  eyes: [[15, 24], [23, 24]], smile: [[11, 31], [12, 32], [13, 33], [14, 34], [15, 34], [16, 35], [17, 35], [18, 36], [19, 36], [20, 36], [21, 36], [22, 35], [23, 35], [24, 34], [25, 34], [26, 33], [27, 32], [28, 31]],
});
const sizes = [grid(S16), S32, S48];
const rgba = (g) => Buffer.from(g.flatMap((row) => [...row].flatMap((c) => INK[c])));

// ICO: one picture after the other, each as a bitmap from the last row to the first, with 32 bits and the old mask after it: every program reads it
function ico(pictures) {
  const head = Buffer.alloc(6 + 16 * pictures.length), bodies = [];
  head.writeUInt16LE(1, 2); head.writeUInt16LE(pictures.length, 4);
  let at = head.length;
  pictures.forEach((g, i) => {
    const n = g.length, px = rgba(g), row = Math.ceil(n / 32) * 4, b = Buffer.alloc(40 + n * n * 4 + row * n);
    b.writeUInt32LE(40, 0); b.writeInt32LE(n, 4); b.writeInt32LE(2 * n, 8); b.writeUInt16LE(1, 12); b.writeUInt16LE(32, 14); b.writeUInt32LE(n * n * 4 + row * n, 20);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const s = (y * n + x) * 4, d = 40 + ((n - 1 - y) * n + x) * 4;
      b[d] = px[s + 2]; b[d + 1] = px[s + 1]; b[d + 2] = px[s]; b[d + 3] = px[s + 3];
      if (!px[s + 3]) b[40 + n * n * 4 + (n - 1 - y) * row + (x >> 3)] |= 0x80 >> (x & 7);
    }
    const e = 6 + 16 * i;
    head[e] = n; head[e + 1] = n; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(b.length, e + 8); head.writeUInt32LE(at, e + 12);
    at += b.length; bodies.push(b);
  });
  return Buffer.concat([head, ...bodies]);
}

for (const g of sizes) if (g.some((r) => r.length !== g.length)) throw new Error(`an icon is not square: ${g.length}`);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'favicon.ico'), ico(sizes));
const SIDE = 180, SIGN = 134;
const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIGN * 4}" height="${SIGN * 4}"${mark('').slice(4).replace(' class=""', '').replace(' aria-hidden="true" focusable="false"', '')}`);
const sign = await sharp(svg).resize(SIGN, SIGN, { fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
const touch = await sharp({ create: { width: SIDE, height: SIDE, channels: 3, background: '#000000' } })
  .composite([{ input: sign.data, left: Math.round((SIDE - sign.info.width) / 2), top: Math.round((SIDE - sign.info.height) / 2) + 2 }]).removeAlpha().png({ compressionLevel: 9 }).toBuffer();
fs.writeFileSync(path.join(OUT, 'apple-touch-icon.png'), touch);
if (look) {
  const big = await Promise.all(sizes.map((g) => sharp(rgba(g), { raw: { width: g.length, height: g.length, channels: 4 } }).resize(384, 384, { kernel: 'nearest' }).png().toBuffer()));
  const small = await Promise.all(sizes.map((g) => sharp(rgba(g), { raw: { width: g.length, height: g.length, channels: 4 } }).png().toBuffer()));
  await sharp({ create: { width: 1700, height: 500, channels: 3, background: '#E8E5E2' } })
    .composite([...big.map((input, i) => ({ input, left: 20 + i * 404, top: 20 })), ...small.map((input, i) => ({ input, left: 20 + i * 80, top: 430 })), { input: touch, left: 1300, top: 20 }]).png().toFile(look);
}
console.log(`favicon.ico ${fs.statSync(path.join(OUT, 'favicon.ico')).size} bytes, apple-touch-icon.png ${touch.length} bytes`);
