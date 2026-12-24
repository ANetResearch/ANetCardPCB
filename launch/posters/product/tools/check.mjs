// Layout check of a poster series without screenshots: every item, language and ratio is opened as render.mjs opens it,
// window.layout (product.js check()) and page errors are printed.   node check.mjs [id,id,...] [--all]
// Prints one line per page: gap above the foot in u, smallest caption and table type in u, and every error.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), series = path.resolve(here, '..'), posters = path.resolve(series, '..');
const args = process.argv.slice(2), only = args.find(a => !a.startsWith('--')), all = args.includes('--all');
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE, 'x.js'))('playwright');
const SIZE = { '3x4': [1080, 1440], '9x16': [1080, 1920], '1x1': [1080, 1080], '16x9': [1920, 1080], '4x5': [1080, 1350] };
const ROOTS = { '/g/': process.env.LAUNCH_ROOT, '/art/': path.join(posters, '../studio/art'), '/f/': process.env.LAUNCH_FONTS, '/pixel/': path.dirname(process.env.LAUNCH_PIXEL_FONT || '/none') };
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function fontsCss() {
  let s = '';
  for (const n of ['inter', 'noto-sans-sc']) s += fs.readFileSync(path.join(process.env.LAUNCH_FONTS, '@fontsource-variable', n, 'index.css'), 'utf8').replaceAll('./files/', `/f/@fontsource-variable/${n}/files/`).replaceAll('Inter Variable', 'Inter').replaceAll('Noto Sans SC Variable', 'Noto Sans SC');
  return s + `@font-face{font-family:"Fusion Pixel";src:url(/pixel/${path.basename(process.env.LAUNCH_PIXEL_FONT || '')})}`;
}
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/fonts.css') { r.writeHead(200, { 'content-type': 'text/css' }); return r.end(fontsCss()); }
  const k = Object.keys(ROOTS).find(k => u.startsWith(k)), base = k ? ROOTS[k] : posters, f = path.join(base || '/none', k ? u.slice(k.length) : u);
  if (!base || !path.resolve(f).startsWith(path.resolve(base)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPE[path.extname(f).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(ok => srv.on('listening', ok));
const list = JSON.parse(fs.readFileSync(path.join(series, 'posters.json'), 'utf8')), sel = only && new Set(only.split(','));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--font-render-hinting=none'] });
let bad = 0;
for (const it of list.items) for (const lang of it.langs) for (const ratio of it.ratios) {
  const id = `${it.id}-${lang}-${ratio}`; if (sel && !sel.has(id) && !sel.has(it.id)) continue;
  const p = await b.newPage({ viewport: { width: SIZE[ratio][0], height: SIZE[ratio][1] } }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400) errs.push('missing ' + r.url()); });
  await p.addInitScript(([lang, ratio]) => { window.P = { lang, ratio }; const s = () => { document.documentElement.lang = lang; document.documentElement.dataset.ratio = ratio; }; if (document.documentElement) s(); new MutationObserver((m, o) => { if (document.documentElement) { s(); o.disconnect(); } }).observe(document, { childList: true }); }, [lang, ratio]);
  await p.goto(`http://127.0.0.1:${srv.address().port}/${path.basename(series)}/${it.page}?lang=${lang}&ratio=${ratio}`, { waitUntil: 'load' });
  await p.evaluate(async () => { await document.fonts.ready; if (window.ready) await window.ready; await new Promise(r => setTimeout(r, 0)); });
  const m = await p.evaluate(() => window.layout || null);
  const e = [...new Set(errs)];
  if (e.length || !m) bad++;
  if (e.length || all || !m) console.log(id.padEnd(28), m ? `gap ${m.gap ?? '-'}u cap ${m.capMin ?? '-'} row ${m.rowMin ?? '-'}` : 'NO CHECK', e.length ? '\n   ' + e.join('\n   ') : '');
  await p.close();
}
console.log(bad ? `${bad} pages with problems` : 'all pages pass');
await b.close(); srv.close(); process.exitCode = bad ? 1 : 0;
