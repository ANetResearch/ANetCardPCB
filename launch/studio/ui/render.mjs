// Write firmware pages as PNG files. Usage: node render.mjs <jobs.json> <out folder> [scale]
// jobs: [{ "out": "request.png", "page": "approval", ... }]
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { chromium } from 'playwright';
const here = path.dirname(fileURLToPath(import.meta.url)), [jobs, out, k = '4'] = process.argv.slice(2);
const srv = http.createServer((q, r) => { const f = path.join(here, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(here) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise(ok => srv.on('listening', ok));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const p = await b.newPage({ viewport: { width: 320 * k, height: 172 * k } });
p.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
await p.goto(`http://127.0.0.1:${srv.address().port}/stage.html`); await p.waitForFunction('window.loaded'); await p.evaluate(k => window.setup(k), +k);
fs.mkdirSync(out, { recursive: true });
for (const j of JSON.parse(fs.readFileSync(jobs))) {
  const u = await p.evaluate(j => { window.page(j); return document.getElementById('c').toDataURL('image/png'); }, j);
  fs.mkdirSync(path.dirname(path.join(out, j.out)), { recursive: true }); fs.writeFileSync(path.join(out, j.out), Buffer.from(u.split(',')[1], 'base64'));
}
await b.close(); srv.close();
