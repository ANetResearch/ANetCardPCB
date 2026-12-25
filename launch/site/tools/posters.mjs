#!/usr/bin/env node
// Posters of the card, rendered with the live scene's own studio (src/js/scene/studio.js) in headless Chrome, so that the
// poster in each stage area and the first picture of the live card are the same.
//   node tools/posters.mjs                  all posters -> src/assets/img/poster-<pose>.png and .json
//   node tools/posters.mjs hero asks        some of them
//   --lang=zh                               the display speaks the language of src/copy/zh.json -> poster-<pose>-zh.png and .json; only
//                                           poses whose display has words
//   --places                                only the sidecars: the pictures stay as they are
//   OUT=<dir>                               another folder (build.mjs reads it with POSTER_DIR=<dir>)
//   CHROME=<path>                           browser binary (default: the newest headless shell of Playwright on this host)
// Drawn at twice the size and reduced. Transparent: the card, and its shadow as black with alpha, for the ground of the band.
// The 4:3 frame of the pose is 1600 x 1200; the picture is as much larger as the shadow and the card need. The sidecar says
// where things are, in shares of the picture (0..1):
//   frame    x0 y0 x1 y1 of the 4:3 frame, when the picture is larger than it
//   display  the corners of the display, clockwise from the top left (two of them for Kindred)
//   window   the window of the cover glass in the display's own picture, as this camera sees it: x0 y0 x1 y1, corner radius, cut corner (two of
//            them for Kindred)
//   parts    where the names of the open view take hold: six points in shares of the 4:3 frame (page.mjs, names)
//   sd       the microSD card, shares of the 4:3 frame: clip, the shape in which it is seen (outside of the case, and along the edge that its shadow
//            has in the end), and way, how far it has come out of its slot
// Some posters also come apart, into pictures of the same size that lie over each other and make the whole:
//   poster-inside-back, -board, -front      the open view: the back with the shadow on the floor, the board, the front with the keys
//   poster-privacy, poster-privacy-sd       the first one without the microSD card (the picture of the whole is poster-privacy-whole, for small pages
//                                           and for comparison: it is not on the page)
// Takes half a minute to some minutes per poster with the software renderer of a host without GPU.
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
const flag = (n) => { const a = process.argv.find((x) => x === `--${n}` || x.startsWith(`--${n}=`)); return a && (a.split('=')[1] ?? true); };
const LANG = flag('lang') || 'en', END = LANG === 'en' ? '' : `-${LANG}`;
const words = JSON.parse(fs.readFileSync(path.join(ROOT, `src/copy/${LANG}.json`), 'utf8')), said = words.display ?? words;

// ---- what each poster shows ---------------------------------------------------------------------------------------
const a = said.asks.demo ?? said.asks, g = said.gesture?.page ?? said.page, k = said.kindred.screen ?? said.kindred;
// room round the frame while drawing: [left, top, right, bottom], shares of its width and height; what stays empty is cut off
const PAD = [0.4, 0.08, 0.1, 0.12];
const lang = LANG === 'zh' ? 'zh' : 'en';
const POSTERS = {
  // the hero's display shows the lock page without its clock: with scripts the clock is drawn over it with the reader's
  // time (no baked time that jumps), and the edge of that drawing falls on black (brief, section 10)
  hero: { display: ['lock', { time: '', face: 'smiley' }] },
  gesture: { words: true, display: ['entry', { title: g.title, time: g.meta, line: g.lines.join(lang === 'zh' ? '' : ' ') }] },
  asks: { words: true, display: ['approval', { lang, agent: a.agent, left: a.left, risk: 1, summary: a.summary, options: a.options, focus: 0 }] },
  kindred: { words: true, pad: [0.3, 0.1, 0.12, 0.12],
    display: ['near', { title: k.title, code: k.code, ask: k.askSam, keys: k.keys, t: 1 }],
    display2: ['far', { title: k.title, code: k.code, ask: k.askLea, keys: k.keys, t: 1 }] },
  privacy: { pad: [0.3, 0.08, 0.35, 0.12], display: ['boot', { alpha: 0 }], sd: true },
  inside: { pad: [0.6, 0.08, 0.2, 0.36], display: ['boot'], layers: { back: ['screws', 'back', 'battery'], board: ['board', 'pads'], front: ['keys', 'front', 'bezel', 'lens'] } },
};
const want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const names = Object.keys(POSTERS).filter((n) => (!want.length || want.includes(n)) && (LANG === 'en' || POSTERS[n].words));
fs.mkdirSync(OUT, { recursive: true });

// ---- bundle the page ---------------------------------------------------------------------------------------------------
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(path.join(TMP, 'ui'), { recursive: true });
const ICONS = ['bot', 'mic', 'play', 'bell', 'message-square', 'list-checks', 'battery-medium', 'wifi', 'alarm-clock', 'users', 'audio-lines'];
fs.copyFileSync(path.join(UI, 'screens.js'), path.join(TMP, 'ui/screens.js'));
fs.copyFileSync(path.join(UI, 'boot.png'), path.join(TMP, 'ui/boot.png'));
// the signs as build.mjs hands them to screen.js: white, at eight times their size, inside the script
const sign = (f) => 'data:image/svg+xml,' + encodeURIComponent(fs.readFileSync(path.join(UI, f), 'utf8').replaceAll('currentColor', '#fff').replace(/(width|height)="24"/g, '$1="192"'));
fs.writeFileSync(path.join(TMP, 'ui/assets.js'), `import boot from './boot.png';\nexport const icons = ${JSON.stringify(Object.fromEntries(ICONS.map((n) => [n, sign(`lucide/${n}.svg`)])))};\nexport const smiley = ${JSON.stringify(sign('smiley.svg'))};\nexport { boot };\n`);
await esbuild.build({
  entryPoints: [path.join(ROOT, 'tools/poster-page.js')], bundle: true, format: 'esm', outdir: path.join(TMP, 'out'), publicPath: '/out/',
  loader: { '.glb': 'file', '.png': 'file', '.svg': 'file', '.woff2': 'file' }, logLevel: 'error',
  plugins: [{ name: 'anet', setup(b) {
    b.onResolve({ filter: /^anet:/ }, (r) => ({ path: path.join(TMP, 'ui', r.path === 'anet:screens' ? 'screens.js' : 'assets.js') }));
  } }],
});
// the faces of the display: Inter, and for the Chinese page the cut of Noto Sans SC (styles/zh.css)
const FACES = [['Inter', 'inter-var', '400 850'], ...(LANG === 'zh' ? [['Han Display', 'han-400', '400'], ['Han Display', 'han-700', '700']] : [])];
for (const [, f] of FACES) fs.copyFileSync(path.join(ROOT, `src/assets/fonts/${f}.woff2`), path.join(TMP, `${f}.woff2`));
fs.writeFileSync(path.join(TMP, 'index.html'), `<!doctype html><meta charset="utf-8"><style>${FACES.map(([n, f, w]) => `@font-face{font-family:"${n}";src:url(/${f}.woff2) format("woff2");font-weight:${w}}`).join('')}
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
page.setDefaultTimeout(0);
page.on('pageerror', (e) => console.error('page:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
await page.evaluate(async (zh) => { await document.fonts.load('600 17px Inter'); if (zh) { await Promise.all(['400', '700'].map((w) => document.fonts.load(`${w} 17px "Han Display"`, '一'))); await window.speakChinese(); } }, LANG === 'zh');
// The last of the shadow, 1 or 2 of 255, is left out, and what follows meets it gently: on a flat ground even one step along the straight edge of the
// picture, or of the blocks an encoder makes of it, is seen as a line
const soften = (px) => { for (let i = 3; i < px.length; i += 4) if (px[i] && px[i] < 24) { const t = px[i] / 24; px[i] = Math.max(0, Math.round(px[i] - 2.6 * (1 - t * t * (3 - 2 * t)))); } return px; };
// What lies over `without` (RGBA) so that the two together are `whole`. Where mask is, the thing itself; elsewhere its shadow: as clear as it can be, in the
// dark colour that is left then, for the shadow of the lamp on the case is warm. tint: that colour, for the places where the shadow is too thin to tell
function over(whole, without, mask) {
  const out = Buffer.alloc(whole.length), thin = [], tint = [0, 0, 0]; let deep = 0;
  for (let i = 0; i < whole.length; i += 4) {
    const m = mask[i + 3] / 255, A = whole[i + 3] / 255, B = without[i + 3] / 255, a = [0, 1, 2].map((c) => whole[i + c] * A), b = [0, 1, 2].map((c) => without[i + c] * B);
    const same = Math.abs(a[0] + a[1] + a[2] - b[0] - b[1] - b[2]) < 6 && Math.abs(A - B) < 0.008;
    // how much light the shadow leaves: from the colours on the case, from the alpha of the floor's own shadow beside it
    const left = same ? 1 : B > 0.5 ? Math.min(...a.map((v, c) => (b[c] > 0 ? v / b[c] : 1))) : (1 - A) / Math.max(1e-3, 1 - B);
    const n = Math.round(255 * (m + (1 - m) * (1 - Math.min(1, Math.max(0, left))))), alpha = n / 255;
    out[i + 3] = n;
    if (!n || (B <= 0.5 && !m)) continue;
    if (!m && alpha < 0.12) { thin.push(i); continue; }
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(Math.min(255, Math.max(0, (a[c] - (1 - alpha) * b[c]) / alpha)));
    if (!m) { deep += alpha; for (let c = 0; c < 3; c++) tint[c] += out[i + c] * alpha; }
  }
  for (const i of thin) for (let c = 0; c < 3; c++) out[i + c] = deep ? Math.round(tint[c] / deep) : 0;
  return out;
}
const PLACES = !!flag('places');
for (const name of names) {
  const spec = POSTERS[name], t0 = Date.now(), res = await page.evaluate((s) => window.render(s), { pose: name, pad: PAD, ...spec, pr: 2 });
  const raw = async (url) => { const b = Buffer.from(url.split(',')[1], 'base64'), m = await sharp(b).metadata(); return { W: m.width / 2, H: m.height / 2, px: await sharp(b).resize(m.width / 2, m.height / 2, { kernel: 'lanczos3' }).raw().toBuffer() }; };
  const { W, H, px: whole } = await raw(res.pictures['']), layers = {};
  soften(whole);
  for (const n of Object.keys(spec.layers ?? {})) layers[n] = soften((await raw(res.pictures[n])).px);
  let base = whole;
  if (spec.sd) { const mask = (await raw(res.pictures['~mask'])).px, without = soften((await raw(res.pictures['~without'])).px); layers.sd = soften(over(whole, without, mask)); layers.whole = whole; base = without; }
  // the picture: the frame, and what is drawn outside it
  const f = [Math.round(res.frame[0] * W), Math.round(res.frame[1] * H), Math.round(res.frame[2] * W), Math.round(res.frame[3] * H)];
  let [x0, y0, x1, y1] = f;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (whole[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; }
  // the shadow must have ended before the edge of the drawing
  let rim = 0;
  for (let y = 0; y < H; y++) rim = Math.max(rim, whole[y * W * 4 + 3], whole[(y * W + W - 1) * 4 + 3]);
  for (let x = 0; x < W; x++) rim = Math.max(rim, whole[((H - 1) * W + x) * 4 + 3], f[1] > 0 ? whole[x * 4 + 3] : 0);
  if (rim) console.warn(`poster-${name}: the picture is cut at the edge of the drawing (alpha ${rim}); give it more room (pad)`);
  const w = x1 - x0, h = y1 - y0, r5 = (v) => +v.toFixed(5), r4 = (v) => +v.toFixed(4);
  const move = (q) => q.map(([x, y]) => [r5((x * W - x0) / w), r5((y * H - y0) / h)]), one = (l) => (l.length > 1 ? l : l[0]);
  const side = {};
  if (w > f[2] - f[0] || h > f[3] - f[1]) side.frame = [r5((f[0] - x0) / w), r5((f[1] - y0) / h), r5((f[2] - x0) / w), r5((f[3] - y0) / h)];
  if (res.quads) { side.display = one(res.quads.map(move)); side.window = one(res.windows); }
  if (res.parts) side.parts = res.parts;
  if (res.sd) {
    // The slot is a slit in a hollow of the case. The microSD card is seen from the lip of the slit outward: a strip as wide as the card, with some room
    // at the sides for its shadow, and as long as it ever gets. near: where its upper face meets the wall of the case, far: its outer end
    const { near, far } = res.sd, [p, q] = [near[3], near[2]], way = [far[3][0] - p[0], far[3][1] - p[1]], go = (a, b) => [p[0] + (q[0] - p[0]) * a + way[0] * b, p[1] + (q[1] - p[1]) * a + way[1] * b];
    const mask = (await raw(res.pictures['~mask'])).px, lip = [];
    for (let a = 0.1; a < 0.91; a += 0.02) for (let b = -0.8; b < 0.5; b += 0.003) {
      const [u, v] = go(a, b), i = (Math.round(f[1] + v * (f[3] - f[1])) * W + Math.round(f[0] + u * (f[2] - f[0]))) * 4;
      if (mask[i + 3] > 200 && Math.max(...[0, 1, 2].map((c) => Math.abs(whole[i + c] - base[i + c]))) > 14) { lip.push([a, b]); break; }
    }
    // the line through most of them
    const mid = lip.map((l) => l[1]).sort((x, y) => x - y)[lip.length >> 1], good = lip.filter((l) => Math.abs(l[1] - mid) < 0.04), n = good.length, sum = (g) => good.reduce((t, l) => t + g(l), 0) / n;
    const ma = sum((l) => l[0]), mb = sum((l) => l[1]), k = sum((l) => (l[0] - ma) * (l[1] - mb)) / sum((l) => (l[0] - ma) ** 2), at = (a, more = 0) => go(a, mb + k * (a - ma) + more).map(r4);
    console.log(`the lip of the slot: ${n} of ${lip.length} places on one line, ${mb.toFixed(3)} of the way, slope ${k.toFixed(3)}`);
    // The strip is as wide as the card; at the side of the shadow it follows the edge that the shadow has in the end, for on its way the card's shadow
    // grows out of the slot and does not come along with the card. Places in it: a across, b from the lip outward
    const layer = layers.sd, fw = f[2] - f[0], fh = f[3] - f[1], ex = [q[0] - p[0], q[1] - p[1]], det = ex[0] * way[1] - ex[1] * way[0], STEP = 0.05, wide = [], all = [];
    let a0 = 0, most = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (layer[(y * W + x) * 4 + 3] > 2) {
      const u = (x + 0.5 - f[0]) / fw - p[0], v = (y + 0.5 - f[1]) / fh - p[1], a = (u * way[1] - v * way[0]) / det, b = (ex[0] * v - ex[1] * u) / det - (mb + k * (a - ma)), i = Math.floor(b / STEP);
      if (b <= 0) continue;
      a0 = Math.min(a0, a); most = Math.max(most, b); wide[i] = Math.max(wide[i] ?? 0, a); all.push([a, b]);
    }
    const hull = [], left = (o, m, n) => (m[1] - o[1]) * (n[0] - o[0]) - (m[0] - o[0]) * (n[1] - o[1]);
    for (const c of wide.flatMap((a, i) => [[a + 0.02, i * STEP], [a + 0.02, (i + 1) * STEP]])) { while (hull.length > 1 && left(hull.at(-2), hull.at(-1), c) >= 0) hull.pop(); hull.push(c); }
    const end = most + 0.4, shape = [[a0 - 0.03, 0], ...hull, [hull.at(-1)[0], end], [a0 - 0.03, end]];
    const inside = (a, b) => { let odd = false; for (let i = 0, n = shape.length - 1; i < shape.length; n = i++) { const [xa, xb] = shape[i], [ya, yb] = shape[n]; if (xb > b !== yb > b && a < (ya - xa) * (b - xb) / (yb - xb) + xa) odd = !odd; } return odd; };
    // how far it is pushed in until nothing of it is seen
    let into = 1; while (into < 2 && all.some(([a, b]) => b > into && inside(a, b - into))) into += 0.01;
    console.log(`the microSD card: ${shape.length} corners, ${most.toFixed(2)} of its way with its shadow, hidden when it is pushed in by ${into.toFixed(2)}`);
    side.sd = { clip: shape.map(([a, b]) => at(a, b)), way: way.map((v) => r4(v * into)) };
  }
  fs.writeFileSync(path.join(OUT, `poster-${name}${END}.json`), JSON.stringify(side) + '\n');
  const write = async (px, n) => {
    const out = await sharp(px, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: w, height: h }).png({ compressionLevel: 9 }).toBuffer();
    fs.writeFileSync(path.join(OUT, `poster-${name}${n && `-${n}`}${END}.png`), out);
    console.log(`poster-${name}${n && `-${n}`}${END}.png  ${w} x ${h}  ${(out.length / 1024).toFixed(0)} KB`);
  };
  if (!PLACES) { await write(base, ''); for (const [n, px] of Object.entries(layers)) await write(px, n); }
  console.log(`poster-${name}${END}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
await browser.close();
server.close();
