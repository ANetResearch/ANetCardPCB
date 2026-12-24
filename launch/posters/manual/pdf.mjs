// The booklet as a PDF in A6 pages (105 x 148 mm), one file per language. Chromium embeds the fonts: Fusion Pixel as
// TrueType, the variable fonts Inter and Noto Sans SC as Type 3 outlines (vector, text stays extractable).
// pdfjoin.py then sets every page box to exactly A6.
//   node manual/pdf.mjs <out folder> [zh,en]
// Pages are the same HTML as the posters, laid out for ratio "a6"; every size is relative, so the type keeps its proportions.
// Writes <out>/manual-<lang>-a6.pdf (eight pages) and checks the pages for text that does not fit.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || here, 'x.js'))('playwright');
const out = path.resolve(process.argv[2] || '.'), langs = (process.argv[3] || 'zh,en').split(',');
const ROOTS = { '/g/': process.env.LAUNCH_ROOT, '/art/': path.join(root, '../studio/art'), '/f/': process.env.LAUNCH_FONTS, '/pixel/': path.dirname(process.env.LAUNCH_PIXEL_FONT || '/none') };
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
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
const W = 105 / 25.4 * 96, H = 148 / 25.4 * 96;                     // A6 in CSS px
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--font-render-hinting=none', '--force-color-profile=srgb'] });
fs.mkdirSync(out, { recursive: true }); let bad = 0;
for (const lang of langs) {
  const parts = [];
  for (let n = 1; n <= 8; n++) {
    const p = await b.newPage({ viewport: { width: Math.round(W), height: Math.round(H) } });
    p.on('pageerror', e => { console.error(lang, n, e.message); bad++; }); p.on('response', r => { if (r.status() >= 400) { console.error(lang, n, 'missing', r.url()); bad++; } });
    await p.addInitScript(([lang]) => { window.P = { lang, ratio: 'a6' }; const s = () => { document.documentElement.lang = lang; document.documentElement.dataset.ratio = 'a6'; }; if (document.documentElement) s(); new MutationObserver((m, o) => { if (document.documentElement) { s(); o.disconnect(); } }).observe(document, { childList: true }); }, [lang]);
    await p.emulateMedia({ media: 'screen' });
    await p.goto(`http://127.0.0.1:${srv.address().port}/manual/p${n}.html?lang=${lang}&ratio=a6`, { waitUntil: 'networkidle' });
    await p.evaluate(async () => { await document.fonts.ready; if (window.ready) await window.ready; });
    await p.waitForTimeout(150);
    const f = path.join(out, `.p${n}-${lang}.pdf`);
    await p.pdf({ path: f, width: '105mm', height: '148mm', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, pageRanges: '1' });
    parts.push(f); await p.close();
  }
  fs.writeFileSync(path.join(out, `.parts-${lang}.json`), JSON.stringify(parts));
  console.log('pdf parts', lang, parts.length);
}
await b.close(); srv.close(); process.exitCode = bad ? 1 : 0;
