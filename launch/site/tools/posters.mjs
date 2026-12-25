#!/usr/bin/env node
// Posters of the card, rendered with the live scene's own Studio (src/js/scene/stage.js) in headless Chrome, so that the
// poster under each stage area and the first frame of the live card are the same picture.
//   node tools/posters.mjs                  all posters -> src/assets/img/poster-<pose>.png and .json
//   node tools/posters.mjs hero asks        some of them
//   OUT=<dir>                               another folder (build.mjs reads it with POSTER_DIR=<dir>)
//   CHROME=<path>                           browser binary (default: the newest headless shell of Playwright on this host)
// Drawn at twice the size and reduced. Transparent: the card, and its shadow as black with alpha, for the ground of the band.
// The 4:3 frame of the pose is 1600 x 1200; the picture is as much larger as the shadow and the card need. The sidecar says
// where things are, in shares of the picture (0..1):
//   frame    x0 y0 x1 y1 of the 4:3 frame, when the picture is larger than it
//   display  the corners of the display, clockwise from the top left (two of them for Kindred)
//   window   the window of the cover glass in the display's own picture: x0 y0 x1 y1, corner radius, cut corner
//   parts    where the names of the open view take hold: six points in shares of the 4:3 frame (page.mjs, names)
// The display shows the English pages of the copy (the display on the page is in English).
// Takes half a minute to a minute per poster with the software renderer of a host without GPU.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'src/assets/img'));
const TMP = path.join(ROOT, '.cache/posters');
const UI = path.resolve(ROOT, '../studio/ui');
const CHROME = process.env.CHROME || headlessShell();
function headlessShell() {
  const dir = path.join(os.homedir(), '.cache/ms-playwright');
  const found = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((d) => d.startsWith('chromium_headless_shell-')).sort((a, b) => parseInt(b.split('-')[1], 10) - parseInt(a.split('-')[1], 10))
    .map((d) => path.join(dir, d, 'chrome-headless-shell-linux64/chrome-headless-shell')).filter((f) => fs.existsSync(f));
  return found[0] || chromium.executablePath();
}
const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/copy/en.json'), 'utf8'));

// ---- what each poster shows ---------------------------------------------------------------------------------------
const a = en.asks.demo, g = en.gesture.page, k = en.kindred.screen;
// room round the frame while drawing: [left, top, right, bottom], shares of its width and height; what stays empty is cut off
const PAD = [0.4, 0.08, 0.1, 0.12];
const POSTERS = {
  // the hero's display shows the lock page without its clock: with scripts the clock is drawn over it with the reader's
  // time (no baked time that jumps), and the edge of that drawing falls on black (brief, section 10)
  hero: { display: ['lock', { time: '', face: 'smiley' }] },
  gesture: { display: ['entry', { title: g.title, time: g.meta, line: g.lines.join(' ') }] },
  asks: { display: ['approval', { agent: a.agent, left: a.left, risk: 1, summary: a.summary, options: a.options, focus: 0 }], lights: [0, 0, 0, 0, 0, 1] },
  kindred: { pad: [0.3, 0.1, 0.12, 0.12],
    display: ['near', { title: k.title, code: k.code, ask: k.askSam, keys: k.keys, t: 1 }],
    display2: ['far', { title: k.title, code: k.code, ask: k.askLea, keys: k.keys, t: 1 }],
    lights: [0, 0, 0, 0, 0, 0.8], lights2: [0, 0, 0, 0, 0, 0.8] },
  privacy: { pad: [0.3, 0.08, 0.35, 0.12], display: ['boot', { alpha: 0 }] },
  inside: { pad: [0.6, 0.08, 0.2, 0.36], display: ['boot'] },
};
const want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const names = want.length ? Object.keys(POSTERS).filter((n) => want.includes(n)) : Object.keys(POSTERS);
fs.mkdirSync(OUT, { recursive: true });

// ---- bundle the page ---------------------------------------------------------------------------------------------------
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(path.join(TMP, 'ui/lucide'), { recursive: true });
const ICONS = ['bot', 'mic', 'play', 'bell', 'message-square', 'list-checks', 'battery-medium', 'wifi', 'alarm-clock', 'users', 'audio-lines'];
fs.copyFileSync(path.join(UI, 'screens.js'), path.join(TMP, 'ui/screens.js'));
for (const n of ICONS) fs.copyFileSync(path.join(UI, 'lucide', `${n}.svg`), path.join(TMP, 'ui/lucide', `${n}.svg`));
fs.copyFileSync(path.join(UI, 'smiley.svg'), path.join(TMP, 'ui/smiley.svg'));
fs.copyFileSync(path.join(UI, 'boot.png'), path.join(TMP, 'ui/boot.png'));
fs.writeFileSync(path.join(TMP, 'ui/assets.js'), ICONS.map((n, i) => `import i${i} from './lucide/${n}.svg';`).join('\n')
  + `\nimport smiley from './smiley.svg';\nimport boot from './boot.png';\nexport const icons = {${ICONS.map((n, i) => `'${n}': i${i}`).join(', ')}};\nexport { smiley, boot };\n`);
await esbuild.build({
  entryPoints: [path.join(ROOT, 'tools/poster-page.js')], bundle: true, format: 'esm', outdir: path.join(TMP, 'out'), publicPath: '/out/',
  loader: { '.glb': 'file', '.png': 'file', '.svg': 'file', '.woff2': 'file' }, logLevel: 'error',
  plugins: [{ name: 'anet', setup(b) {
    b.onResolve({ filter: /^anet:/ }, (r) => ({ path: path.join(TMP, 'ui', r.path === 'anet:screens' ? 'screens.js' : 'assets.js') }));
  } }],
});
const fontCss = fs.readFileSync(path.join(ROOT, 'src/assets/fonts/inter-var.woff2'));
fs.writeFileSync(path.join(TMP, 'inter.woff2'), fontCss);
fs.writeFileSync(path.join(TMP, 'index.html'), `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Inter;src:url(/inter.woff2) format("woff2");font-weight:400 850}
html,body{margin:0;background:transparent}canvas{display:block}</style><script type="module" src="/out/poster-page.js"></script>`);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const f = path.join(TMP, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(TMP) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.on('listening', ok));

// ---- render ------------------------------------------------------------------------------------------------------------
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('page:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
await page.evaluate(() => document.fonts.load('600 17px Inter'));
for (const name of names) {
  const spec = POSTERS[name], t0 = Date.now();
  const res = await page.evaluate((s) => window.render(s), { pose: name, pad: PAD, ...spec, pr: 2 });
  const full = await sharp(Buffer.from(res.png.split(',')[1], 'base64')).metadata();
  const W = full.width / 2, H = full.height / 2;
  const small = await sharp(Buffer.from(res.png.split(',')[1], 'base64')).resize(W, H, { kernel: 'lanczos3' }).raw().toBuffer();
  // The last of the shadow, 1 or 2 of 255, is left out, and what follows meets it gently: on a flat ground even one step along
  // the straight edge of the picture, or of the blocks an encoder makes of it, is seen as a line
  for (let i = 3; i < small.length; i += 4) if (small[i] && small[i] < 24) { const t = small[i] / 24; small[i] = Math.max(0, Math.round(small[i] - 2.6 * (1 - t * t * (3 - 2 * t)))); }
  // the picture: the frame, and what is drawn outside it
  const f = [Math.round(res.frame[0] * W), Math.round(res.frame[1] * H), Math.round(res.frame[2] * W), Math.round(res.frame[3] * H)];
  let [x0, y0, x1, y1] = f;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (small[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; }
  // the shadow must have ended before the edge of the drawing
  let rim = 0;
  for (let y = 0; y < H; y++) rim = Math.max(rim, small[y * W * 4 + 3], small[(y * W + W - 1) * 4 + 3]);
  for (let x = 0; x < W; x++) rim = Math.max(rim, small[((H - 1) * W + x) * 4 + 3], f[1] > 0 ? small[x * 4 + 3] : 0);
  if (rim) console.warn(`poster-${name}: the picture is cut at the edge of the drawing (alpha ${rim}); give it more room (pad)`);
  const w = x1 - x0, h = y1 - y0, r5 = (v) => +v.toFixed(5);
  const out = await sharp(small, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: w, height: h }).png({ compressionLevel: 9 }).toBuffer();
  const move = (q) => q.map(([x, y]) => [r5((x * W - x0) / w), r5((y * H - y0) / h)]);
  const side = {};
  if (w > f[2] - f[0] || h > f[3] - f[1]) side.frame = [r5((f[0] - x0) / w), r5((f[1] - y0) / h), r5((f[2] - x0) / w), r5((f[3] - y0) / h)];
  if (res.quads) { side.display = Array.isArray(res.quads[0][0]) ? res.quads.map(move) : move(res.quads); if (res.window) side.window = res.window; }
  if (res.parts) side.parts = res.parts;
  fs.writeFileSync(path.join(OUT, `poster-${name}.png`), out);
  fs.writeFileSync(path.join(OUT, `poster-${name}.json`), JSON.stringify(side) + '\n');
  console.log(`poster-${name}.png  ${w} x ${h}  ${(out.length / 1024).toFixed(0)} KB  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
await browser.close();
server.close();
