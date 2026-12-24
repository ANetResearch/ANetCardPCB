// Render posters: HTML pages to PNG and JPEG, every language and ratio from one list.
//   node render.mjs <series folder> <out folder> [id,id,...] [--scale=2]
// <series>/posters.json: { "series": "key", "items": [{ "id": "key-song", "page": "song.html", "langs": ["zh","en"], "ratios": ["3x4","9x16"], "title": {"zh": "...", "en": "..."}, "alt": {...} }] }
// A page is opened as /<series>/<page>?lang=zh&ratio=3x4; html gets lang and data-ratio before the first paint and window.P = {lang, ratio}.
// Paths in pages: /base.css, /art/ (studio/art), /fonts.css, /g/ (generated material, LAUNCH_ROOT). window.ready (a promise) is awaited if a page sets it.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), a = process.argv.slice(2).filter(x => !x.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter(x => x.startsWith('--')).map(x => x.slice(2).split('=')));
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || here, 'x.js'))('playwright');
const dir = path.resolve(a[0]), out = path.resolve(a[1]), only = a[2] && new Set(a[2].split(',')), scale = +(opt.scale || 2);
const SIZE = { '3x4': [1080, 1440], '9x16': [1080, 1920], '1x1': [1080, 1080], '16x9': [1920, 1080], '4x5': [1080, 1350], '3x2': [1620, 1080], '2x3': [1080, 1620], '21x9': [2100, 900], 'a3': [1123, 1588] };
const ROOTS = { '/g/': process.env.LAUNCH_ROOT, '/art/': path.join(here, '../studio/art'), '/f/': process.env.LAUNCH_FONTS, '/pixel/': path.dirname(process.env.LAUNCH_PIXEL_FONT || '/none') };
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function fontsCss() {                                             // the @font-face rules of @fontsource-variable with paths of this server
  let s = '';
  for (const n of ['inter', 'noto-sans-sc']) s += fs.readFileSync(path.join(process.env.LAUNCH_FONTS, '@fontsource-variable', n, 'index.css'), 'utf8').replaceAll('./files/', `/f/@fontsource-variable/${n}/files/`).replaceAll('Inter Variable', 'Inter').replaceAll('Noto Sans SC Variable', 'Noto Sans SC');
  for (const n of ['inter']) { const f = path.join(process.env.LAUNCH_FONTS, '@fontsource-variable', n, 'wght-italic.css'); if (fs.existsSync(f)) s += fs.readFileSync(f, 'utf8').replaceAll('./files/', `/f/@fontsource-variable/${n}/files/`).replaceAll('Inter Variable', 'Inter'); }
  return s + `@font-face{font-family:"Fusion Pixel";src:url(/pixel/${path.basename(process.env.LAUNCH_PIXEL_FONT || '')})}`;
}
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/fonts.css') { r.writeHead(200, { 'content-type': 'text/css' }); return r.end(fontsCss()); }
  const k = Object.keys(ROOTS).find(k => u.startsWith(k)), base = k ? ROOTS[k] : here, f = path.join(base || '/none', k ? u.slice(k.length) : u);
  if (!base || !path.resolve(f).startsWith(path.resolve(base)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPE[path.extname(f).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(ok => srv.on('listening', ok));
const list = JSON.parse(fs.readFileSync(path.join(dir, 'posters.json'), 'utf8')), rel = path.relative(here, dir);
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb'] });
fs.mkdirSync(out, { recursive: true }); let bad = 0; const made = [];
for (const it of list.items) for (const lang of it.langs) for (const ratio of it.ratios) {
  const id = `${it.id}-${lang}-${ratio}`; if (only && !only.has(id) && !only.has(it.id)) continue;
  const [w, h] = SIZE[ratio], p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  p.on('pageerror', e => { console.error(id, e.message); bad++; }); p.on('response', r => { if (r.status() >= 400) { console.error(id, 'missing', r.url()); bad++; } });
  await p.addInitScript(([lang, ratio]) => { window.P = { lang, ratio }; const s = () => { document.documentElement.lang = lang; document.documentElement.dataset.ratio = ratio; }; if (document.documentElement) s(); new MutationObserver((m, o) => { if (document.documentElement) { s(); o.disconnect(); } }).observe(document, { childList: true }); }, [lang, ratio]);
  await p.goto(`http://127.0.0.1:${srv.address().port}/${rel}/${it.page}?lang=${lang}&ratio=${ratio}`, { waitUntil: 'networkidle' });
  await p.evaluate(async () => { await document.fonts.ready; if (window.ready) await window.ready; });
  const over = await p.evaluate(() => [...document.querySelectorAll('h1,p,.t,.slot,.mark,.ai')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline'); }).map(e => e.className + ' ' + e.textContent.slice(0, 24)));
  if (over.length) { console.error(id, 'text outside its box:', over.join(' | ')); bad++; }
  await p.screenshot({ path: path.join(out, id + '.png') }); await p.screenshot({ path: path.join(out, id + '.jpg'), type: 'jpeg', quality: 93 });
  made.push({ id, series: list.series, name: it.id, lang, ratio, w: w * scale, h: h * scale, title: it.title?.[lang] || '', alt: it.alt?.[lang] || '' }); console.log(id); await p.close();
}
const idx = path.join(out, 'index.json'), old = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : [];
fs.writeFileSync(idx, JSON.stringify([...old.filter(o => !made.some(m => m.id === o.id)), ...made].sort((x, y) => x.id < y.id ? -1 : 1), null, 1));
await b.close(); srv.close(); process.exitCode = bad ? 1 : 0;
