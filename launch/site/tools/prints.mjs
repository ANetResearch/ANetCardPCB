// The print of the looks on the live card: one picture for each look that has one, in three inks (red: ink, green: accent, blue: inlay; js/scene/materials.js
// gives them their colours). From the artwork that goes to the UV printer (enclosure/E4/web), without SELECT and START, which stand on every case already
// (print.png). The look "Lilac gray" has grooves in place of a print: here they are a dark and a light line each, in the light of the lamp of the page.
//
//   node tools/prints.mjs [--size=1600]      -> src/assets/models/look-<look>.webp (without loss)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), REPO = path.resolve(SITE, '../..'), WEB = path.join(REPO, 'enclosure/E4/web'), OUT = path.join(SITE, 'src/assets/models');
const size = Number(process.argv.find((a) => a.startsWith('--size='))?.slice(7) || 1600);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prints-'));
const r = spawnSync('python3', [path.join(REPO, 'launch/studio/art/make_art.py'), tmp], { encoding: 'utf8' });          // the front of the look Gauge as the films have it
if (r.status) { console.error(r.stderr); process.exit(1); }
const art = (style) => fs.readFileSync(style === 'gauge' ? path.join(tmp, 'front-gauge-launch.svg') : path.join(WEB, `e4-${style}.svg`), 'utf8');
const inside = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const [, vb] = art('front-trace').match(/viewBox="([^"]+)"/), [, , VW, VH] = vb.split(' ').map(Number);

// SELECT and START: lines of lettering in the ink, under their keys
const lettering = (svg) => svg.replace(/<path fill="#010101" d="M(43\.\d+|50\.\d+) (5[34]\.\d+)[^"]*"\/>/g, '');
const inks = (svg) => svg.replaceAll('#010101', '#f00').replaceAll('#020202', '#0f0').replaceAll('#040404', '#00f').replaceAll('#030303', '#f00');

// the grooves (tools/case/enclosure.py, grooves()): 0.9 mm wide, every 2.4 mm, clear of keys, display and lights
function grooves() {
  const print = art('front-trace').match(/<path fill="#fff" d="([^"]+)"/)[1];                         // the face without its rounded edge, 2.55 mm from the outside
  const pill = (x, y, w, h) => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}"/>`;
  const keep = `<circle cx="17.175" cy="38.262" r="13.6"/><line x1="67.039" y1="45.598" x2="79.07" y2="38.937" stroke="#000" stroke-width="16.8" stroke-linecap="round"/>${pill(50.9, 50.35, 21, 9.6)}`
    + `<rect x="29.5" y="11" width="41.5" height="26.7" rx="6.4"/>${pill(49.55, 38.45, 23, 4.6)}<circle cx="80.6" cy="12.65" r="2.6"/>${pill(77.07, 53.2, 22, 6.6)}`;
  return `<mask id="r" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><path d="${print}" fill="#fff" stroke="#000" stroke-width=".7"/><g fill="#000">${keep}</g></mask>`
    + `<g mask="url(#r)">${Array.from({ length: 37 }, (_, k) => `<rect x="${VW / 2 + (k - 18) * 2.4 - 0.45}" y="0" width=".9" height="${VH}" fill="#fff"/>`).join('')}</g>`;
}
// The lamp of the page stands at the upper left: the walls of a groove there lie in the shade (blue), the ones opposite catch the light (green), its
// ground is a little darker than the face
async function relief(svg, width) {
  const k = 2, { data, info: { width: W, height: H } } = await sharp(Buffer.from(svg), { density: 144, limitInputPixels: 64e6 }).resize({ width: width * k }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const mm = W / VW, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : data[y * W + x]), out = Buffer.alloc(W * H * 3), s = Math.round(0.17 * mm), l = Math.round(0.12 * mm);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = at(x, y); if (!m) continue;
    const shade = Math.max(0, m - Math.min(at(x - s, y), at(x, y - s))), light = Math.max(0, m - at(x + l, y));
    out[(y * W + x) * 3 + 1] = light * 0.55; out[(y * W + x) * 3 + 2] = Math.max(shade, m * 0.13);
  }
  return sharp(out, { raw: { width: W, height: H, channels: 3 } });
}
const LOOKS = {
  obsidian: () => lettering(inside(art('front-trace'))), gauge: () => lettering(inside(art('gauge'))), indigo: () => lettering(inside(art('front-dots'))),
  panel: () => inside(art('field-sp')) + lettering(inside(art('front-panel'))), sage: () => lettering(inside(art('front-split'))), sand: () => lettering(inside(art('front-stripe'))), lilac: grooves,
};
for (const [look, draw] of Object.entries(LOOKS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${Math.round(size * VH / VW)}" viewBox="${vb}"><rect width="100%" height="100%" fill="#000"/>${inks(draw())}</svg>`;
  const f = path.join(OUT, `look-${look}.webp`);
  const drawn = look === 'lilac' ? await relief(svg, size) : sharp(Buffer.from(svg), { density: 72, limitInputPixels: 64e6 });
  await drawn.resize({ width: size }).removeAlpha().webp({ lossless: true, effort: 6 }).toFile(f);
  console.log(look, `${(fs.statSync(f).size / 1024).toFixed(1)} KB`);
}
