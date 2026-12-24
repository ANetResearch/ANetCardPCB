// Writes the life cards of a language at their own size (228 x 272), drawn by maker.js, for films and print.
//   node faces.mjs <out folder>        needs a server for launch/ at http://127.0.0.1:$PORT and Playwright (NODE_PATH or LAUNCH_NODE)
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), out = process.argv[2];
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || here, 'x.js'))('playwright');
const type = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><title>faces</title>'); }
  const f = path.join(root, u); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise(ok => srv.on('listening', ok));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }), p = await b.newPage();
p.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
fs.mkdirSync(out, { recursive: true });
const all = await p.evaluate(async () => {
  const m = await import('/page/maker/maker.js'), { CARDS } = await import('/posters/cards/cards.js').catch(() => ({ CARDS: null })), o = [];
  for (const lang of ['zh', 'en']) for (const [i, c] of CARDS[lang].entries()) {
    const s = { lang, no: String(i + 1).padStart(2, '0'), style: 'cart', ...c };
    await m.fonts(s.title, s.date, s.line); o.push([`${lang}-${c.scene}.png`, m.draw(s, await m.sceneImage(c.scene)).toDataURL('image/png')]);
  }
  return o;
});
for (const [n, u] of all) fs.writeFileSync(path.join(out, n), Buffer.from(u.split(',')[1], 'base64'));
console.log(all.length, 'cards');
await b.close(); srv.close();
