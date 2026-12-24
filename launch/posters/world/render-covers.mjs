// Channel covers of the series "world": sizes that render.mjs does not have, one renderer of its own (imports nothing from it).
//   node world/render-covers.mjs <list.json> <out folder> [id,id,...] [--scale=2]
// <list.json>: { "series": "world", "items": [{ "id": "thumb-save", "page": "thumb.html", "q": {"k": "save"}, "langs": ["zh","en"], "ratios": ["16x9"], "title": {...}, "alt": {...} }] }
// A page is opened as /world/<page>?lang=..&ratio=..&k=..; html gets lang and data-ratio before the first paint and window.P = {lang, ratio, ...q}.
// SIZE gives the CSS size of the sheet; a third number fixes the device scale, so that a platform size comes out exactly (X header 1500 x 500,
// YouTube banner 2560 x 1440, Bilibili header 2560 x 400, link preview 1200 x 630, GitHub preview 1280 x 640, avatar 1024 x 1024). The others follow --scale (2 for the final set).
// Paths in pages: as in render.mjs (/base.css, /photo.js, /art/, /fonts.css, /g/); pictures of this folder as /world/... (see the head of covers.js).
// Results are added to <out>/index.json in the form render.mjs writes. Elements with data-lines="n" are checked to wrap into at most n lines.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here), a = process.argv.slice(2).filter(x => !x.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter(x => x.startsWith('--')).map(x => x.slice(2).split('=')));
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || here, 'x.js'))('playwright');
const listFile = path.resolve(a[0]), out = path.resolve(a[1]), only = a[2] && new Set(a[2].split(',')), scale = +(opt.scale || 2);
const SIZE = { '16x9': [1920, 1080], '3x4': [1080, 1440], '1x1': [1080, 1080], '235x100': [900, 383], '4x3': [1200, 900],
  '1500x500': [750, 250, 2], '2560x1440': [1280, 720, 2], '2560x400': [1280, 200, 2], '1200x630': [600, 315, 2], '1280x640': [640, 320, 2], '1024x1024': [512, 512, 2] };
const ROOTS = { '/g/': process.env.LAUNCH_ROOT, '/art/': path.join(root, '../studio/art'), '/f/': process.env.LAUNCH_FONTS,
  '/pixel/': path.dirname(process.env.LAUNCH_PIXEL_FONT || '/none') };
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function fontsCss() {
  let s = '';
  for (const n of ['inter', 'noto-sans-sc']) s += fs.readFileSync(path.join(process.env.LAUNCH_FONTS, '@fontsource-variable', n, 'index.css'), 'utf8').replaceAll('./files/', `/f/@fontsource-variable/${n}/files/`).replaceAll('Inter Variable', 'Inter').replaceAll('Noto Sans SC Variable', 'Noto Sans SC');
  const it = path.join(process.env.LAUNCH_FONTS, '@fontsource-variable', 'inter', 'wght-italic.css');
  if (fs.existsSync(it)) s += fs.readFileSync(it, 'utf8').replaceAll('./files/', '/f/@fontsource-variable/inter/files/').replaceAll('Inter Variable', 'Inter');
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
const list = JSON.parse(fs.readFileSync(listFile, 'utf8')), rel = path.relative(root, path.dirname(listFile));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb'] });
fs.mkdirSync(out, { recursive: true }); let bad = 0; const made = [];
for (const it of list.items) for (const lang of it.langs) for (const ratio of it.ratios) {
  const id = `${it.id}-${lang}-${ratio}`; if (only && !only.has(id) && !only.has(it.id)) continue;
  const [w, h, fixed] = SIZE[ratio], dsf = fixed || scale, p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
  p.on('pageerror', e => { console.error(id, e.message); bad++; }); p.on('response', r => { if (r.status() >= 400) { console.error(id, 'missing', r.url()); bad++; } });
  const P = { lang, ratio, ...(it.q || {}) };
  await p.addInitScript(P => { window.P = P; const s = () => { document.documentElement.lang = P.lang; document.documentElement.dataset.ratio = P.ratio; }; if (document.documentElement) s(); new MutationObserver((m, o) => { if (document.documentElement) { s(); o.disconnect(); } }).observe(document, { childList: true }); }, P);
  await p.goto(`http://127.0.0.1:${srv.address().port}/${rel}/${it.page}?${new URLSearchParams(P)}`, { waitUntil: 'networkidle' });
  await p.evaluate(async () => { await document.fonts.ready; if (window.ready) await window.ready; });
  const over = await p.evaluate(() => [...document.querySelectorAll('h1,p,.t,.slot,.mark,.ai')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline'); }).map(e => e.className + ' ' + e.textContent.slice(0, 24))
    .concat([...document.querySelectorAll('[data-lines]')].filter(e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)) > +e.dataset.lines).map(e => 'more lines than ' + e.dataset.lines + ': ' + e.textContent.slice(0, 24))));
  if (over.length) { console.error(id, 'text outside its box:', over.join(' | ')); bad++; }
  await p.screenshot({ path: path.join(out, id + '.png') }); await p.screenshot({ path: path.join(out, id + '.jpg'), type: 'jpeg', quality: 92 });
  made.push({ id, series: list.series, name: it.id, lang, ratio, w: w * dsf, h: h * dsf, title: it.title?.[lang] || '', alt: it.alt?.[lang] || '' }); console.log(id); await p.close();
}
const idx = path.join(out, 'index.json'), old = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : [];
fs.writeFileSync(idx, JSON.stringify([...old.filter(o => !made.some(m => m.id === o.id)), ...made].sort((x, y) => x.id < y.id ? -1 : 1), null, 1));
await b.close(); srv.close(); process.exitCode = bad ? 1 : 0;
