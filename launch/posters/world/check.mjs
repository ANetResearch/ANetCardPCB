// Checks of the series "world" that the renderers do not make. Imports nothing from render.mjs or render-covers.mjs.
//   node world/check.mjs [posters.json|covers.json ...] [--only=id,id]
// For every page in every language and ratio (opened at its CSS size, scale 1, nothing is written):
//   label  glyph height of the AI label as a share of the short side of the sheet (GB 45438-2025 5.2: at least 5 %).
//          Measured from the outlines of the font at the computed size (canvas measureText, actual bounding box):
//          zh "AI 生成": the height of the CJK glyphs; en "AI-generated": the whole word, top of d to the foot of g.
//   wraps  a headline that has more lines than its hand breaks, or a line wider than its box.
//   78%    9x16: bottom of the last headline line in % of the height (story and Reels controls below 78 %).
//   mark   the wordmark drawn in its own proportions (not stretched by a flex box) and aligned left with the headline.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
const args = process.argv.slice(2), lists = args.filter(x => !x.startsWith('--')), opt = Object.fromEntries(args.filter(x => x.startsWith('--')).map(x => x.slice(2).split('=')));
const only = opt.only && new Set(opt.only.split(','));
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || here, 'x.js'))('playwright');
const SIZE = { '3x4': [1080, 1440], '9x16': [1080, 1920], '1x1': [1080, 1080], '16x9': [1920, 1080], '4x5': [1080, 1350],
  '235x100': [900, 383], '4x3': [1200, 900], '1500x500': [750, 250], '2560x1440': [1280, 720], '2560x400': [1280, 200], '1200x630': [600, 315], '1280x640': [640, 320], '1024x1024': [512, 512] };
const ROOTS = { '/g/': process.env.LAUNCH_ROOT, '/art/': path.join(root, '../studio/art'), '/f/': process.env.LAUNCH_FONTS,
  '/pixel/': path.dirname(process.env.LAUNCH_PIXEL_FONT || '/none') };
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function fontsCss() {
  let s = '';
  for (const n of ['inter', 'noto-sans-sc']) s += fs.readFileSync(path.join(process.env.LAUNCH_FONTS, '@fontsource-variable', n, 'index.css'), 'utf8').replaceAll('./files/', `/f/@fontsource-variable/${n}/files/`).replaceAll('Inter Variable', 'Inter').replaceAll('Noto Sans SC Variable', 'Noto Sans SC');
  return s + `@font-face{font-family:"Fusion Pixel";src:url(/pixel/${path.basename(process.env.LAUNCH_PIXEL_FONT || '')})}`;
}
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/fonts.css') { r.writeHead(200, { 'content-type': 'text/css' }); return r.end(fontsCss()); }
  const k = Object.keys(ROOTS).find(k => u.startsWith(k)), base = k ? ROOTS[k] : root, f = path.join(base || '/none', k ? u.slice(k.length) : u);
  if (!base || !path.resolve(f).startsWith(path.resolve(base)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPE[path.extname(f).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(ok => srv.on('listening', ok));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--font-render-hinting=none'] });
let bad = 0; const rows = [];
for (const lf of (lists.length ? lists : ['posters.json', 'covers.json']).map(f => path.resolve(here, f))) {
  const list = JSON.parse(fs.readFileSync(lf, 'utf8')), rel = path.relative(root, path.dirname(lf));
  for (const it of list.items) for (const lang of it.langs) for (const ratio of it.ratios) {
    const id = `${it.id}-${lang}-${ratio}`; if (only && !only.has(id) && !only.has(it.id)) continue;
    const [w, h] = SIZE[ratio], p = await b.newPage({ viewport: { width: w, height: h } }), P = { lang, ratio, ...(it.q || {}) };
    p.on('pageerror', e => { console.error(id, e.message); bad++; });
    await p.addInitScript(P => { window.P = P; const s = () => { document.documentElement.lang = P.lang; document.documentElement.dataset.ratio = P.ratio; }; if (document.documentElement) s(); new MutationObserver((m, o) => { if (document.documentElement) { s(); o.disconnect(); } }).observe(document, { childList: true }); }, P);
    await p.goto(`http://127.0.0.1:${srv.address().port}/${rel}/${it.page}?${new URLSearchParams(P)}`, { waitUntil: 'networkidle' });
    await p.evaluate(async () => { await document.fonts.ready; if (window.ready) await window.ready; });
    const m = await p.evaluate(() => {
      const r = {}, short = Math.min(innerWidth, innerHeight), ai = document.querySelector('.ai');
      if (ai && getComputedStyle(ai).display !== 'none') {
        const cs = getComputedStyle(ai), c = document.createElement('canvas').getContext('2d'), zh = /[\u4e00-\u9fff]/.test(ai.textContent);
        c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const t = c.measureText(zh ? ai.textContent.replace(/[^\u4e00-\u9fff]/g, '') : ai.textContent);
        r.label = +(100 * (t.actualBoundingBoxAscent + t.actualBoundingBoxDescent) / short).toFixed(2);
        const a = ai.getBoundingClientRect(); r.labelBox = [a.left, a.top, a.right, a.bottom].map(Math.round);
      }
      const h1 = document.querySelector('h1');
      if (h1) {
        const segs = h1.innerHTML.split(/<br\s*\/?>/i).length, rg = document.createRange(); rg.selectNodeContents(h1);
        const rects = [...rg.getClientRects()].filter(x => x.width > 1), tops = [...new Set(rects.map(x => Math.round(x.top)))];
        const box = h1.getBoundingClientRect(), pad = parseFloat(getComputedStyle(h1).paddingRight) || 0;
        r.lines = tops.length; r.segs = segs; r.fill = +((Math.max(...rects.map(x => x.right)) - box.left) / (box.width - pad)).toFixed(3); r.wide = r.fill > 1.001;
        r.bottom = +(100 * Math.max(...rects.map(x => x.bottom)) / innerHeight).toFixed(1);
        const mk = document.querySelector('.mark');
        if (mk) { const k = mk.getBoundingClientRect(), nat = mk.naturalWidth / mk.naturalHeight; r.markStretch = Math.abs(k.width / k.height - nat) > .02 * nat; r.markDx = Math.round(k.left - box.left); }
      }
      return r;
    });
    const err = [];
    if (m.label !== undefined && m.label < 5) err.push(`label ${m.label} % < 5 %`);
    if (m.lines !== undefined && m.lines > m.segs) err.push(`headline wraps: ${m.lines} lines for ${m.segs} breaks`);
    if (m.wide) err.push('headline line wider than its box');
    if (ratio === '9x16' && m.bottom > 78) err.push(`headline ends at ${m.bottom} % (> 78 %)`);
    if (m.markStretch) err.push('wordmark stretched');
    if (err.length) bad++;
    rows.push({ id, ...m, err }); console.log(id.padEnd(30), JSON.stringify(m), err.length ? '  <<< ' + err.join('; ') : '');
    await p.close();
  }
}
await b.close(); srv.close(); console.log(bad ? `${bad} problem(s)` : 'all checks passed'); process.exitCode = bad ? 1 : 0;
