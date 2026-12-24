// Checks the posters of the series "cards" the way render.mjs draws them (scale 2): the label of generated content measured
// on its glyphs (生 in Chinese, the word AI-generated in English) against 5 % of the short side, and the guard of cards.js (no text
// over a card or over other text, nothing outside the sheet). Ends within a few minutes.
//   node check.mjs [id-lang-ratio ...]        default: one page of every layout in both languages
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), posters = path.resolve(here, '../..');
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || here, 'x.js'))('playwright');
const SIZE = { '3x4': [1080, 1440], '9x16': [1080, 1920], '1x1': [1080, 1080], '16x9': [1920, 1080], '4x5': [1080, 1350] };
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const ROOTS = { '/art/': path.join(posters, '../studio/art'), '/f/': process.env.LAUNCH_FONTS, '/pixel/': path.dirname(process.env.LAUNCH_PIXEL_FONT || '/none') };
function fontsCss() {
  let s = '';
  for (const n of ['inter', 'noto-sans-sc']) s += fs.readFileSync(path.join(process.env.LAUNCH_FONTS, '@fontsource-variable', n, 'index.css'), 'utf8').replaceAll('./files/', `/f/@fontsource-variable/${n}/files/`).replaceAll('Inter Variable', 'Inter').replaceAll('Noto Sans SC Variable', 'Noto Sans SC');
  return s + `@font-face{font-family:"Fusion Pixel";src:url(/pixel/${path.basename(process.env.LAUNCH_PIXEL_FONT || '')})}`;
}
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/fonts.css') { r.writeHead(200, { 'content-type': 'text/css' }); return r.end(fontsCss()); }
  const k = Object.keys(ROOTS).find(k => u.startsWith(k)), base = k ? ROOTS[k] : posters, f = path.join(base, k ? u.slice(k.length) : u);
  if (!path.resolve(f).startsWith(path.resolve(base)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(ok => srv.on('listening', ok));
const ids = process.argv.slice(2).length ? process.argv.slice(2)
  : ['cards-01-zh-3x4', 'cards-05-en-3x4', 'cards-10-zh-4x5', 'cards-08-en-9x16', 'cards-all-zh-1x1', 'cards-all-en-1x1', 'cards-all-en-16x9', 'cards-all-zh-3x4', 'cards-all-en-3x4', 'cards-table-zh-3x4', 'cards-table-en-1x1', 'cards-table-en-3x4', 'cards-table-zh-9x16', 'cards-table-en-9x16'];
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--font-render-hinting=none', '--force-color-profile=srgb'] });
let bad = 0;
for (const id of ids) {
  const m = id.match(/^(cards-(?:all|table|\d\d))-(zh|en)-(\w+)$/), [, name, lang, ratio] = m, [w, h] = SIZE[ratio];
  const page = { 'cards-all': 'all.html', 'cards-table': 'table.html' }[name] || `card.html#${name.slice(6)}`;
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(([lang, ratio]) => { window.P = { lang, ratio }; const s = () => { document.documentElement.lang = lang; document.documentElement.dataset.ratio = ratio; }; if (document.documentElement) s(); new MutationObserver((m, o) => { if (document.documentElement) { s(); o.disconnect(); } }).observe(document, { childList: true }); }, [lang, ratio]);
  await p.goto(`http://127.0.0.1:${srv.address().port}/cards/${page}?lang=${lang}&ratio=${ratio}`, { waitUntil: 'networkidle' });
  const guard = await p.evaluate(async () => { await document.fonts.ready; try { await window.ready; return ''; } catch (e) { return e.message; } });
  // on the photograph the label is light: measured in black on white, without the picture
  if (name === 'cards-table') await p.addStyleTag({ content: '.poster, .photo { background: #fff !important; } .pic, .shade { display: none; } .ai { color: #000 !important; text-shadow: none !important; }' });
  // the label, measured as in all series (brief/direction.md, section 8): in Chinese the character 生 (生 and 成 stand under each other on a
  // single card), in English the whole word from the top of the d to the foot of the g, across the line; on a single card the word is upright,
  // so its columns are counted instead of its rows
  const q = await p.evaluate(lang => {
    const a = document.querySelector('.ai'), up = a.classList.contains('up'), zh = lang === 'zh', t = zh && up ? a.children[1].firstChild : a.firstChild, s = t.textContent, i = zh ? s.indexOf('生') : 0;
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, zh ? i + 1 : s.length); const b = (zh && up ? a.children[1] : r).getBoundingClientRect();      // one character of a column: its own box, not the taller line
    return { what: zh ? '生' : s, x: b.left, y: b.top, width: b.width, height: b.height, turned: up && !zh };
  }, lang);
  const res = [], buf = await p.screenshot({ clip: { x: q.x, y: q.y, width: q.width, height: q.height } });
  const px = await p.evaluate(async ([b64, turned]) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let lo = 1e9, hi = -1;
    for (let y = 0; y < c.height; y++) for (let k = 0; k < c.width; k++) { const o = 4 * (y * c.width + k); if (.3 * d[o] + .59 * d[o + 1] + .11 * d[o + 2] < 145) { const v = turned ? k : y; lo = Math.min(lo, v); hi = Math.max(hi, v); } }
    return hi - lo + 1;
  }, [buf.toString('base64'), q.turned]);
  const share = px / (Math.min(w, h) * 2) * 100;
  res.push(`${q.what} ${px} px = ${share.toFixed(2)} %`);
  if (share < 5) { bad++; res.push('BELOW 5 %'); }
  if (guard) { bad++; res.push('GUARD: ' + guard); }
  if (errors.length) { bad++; res.push('ERRORS: ' + errors.join(' | ')); }
  console.log(id, '|', res.join(' | '));
  await p.close();
}
await b.close(); srv.close();
process.exitCode = bad ? 1 : 0;
