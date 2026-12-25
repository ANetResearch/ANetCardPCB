// Display pages of the card for "Small things count.":  node display.mjs <jobs.json> <out folder> [scale]
// The pages are those of ../../ui/screens.js, as render.mjs beside it draws them. Two things are added for this film:
//   "bare": true   leaves out the row of small words at the foot of a page ("Release to send", "Summarized", "A Send to phone"):
//                  the film exists in three languages, and at the end only the entry itself is to be read
//   a line break in the summary is a line break on the page, in Latin text too
//   "dot": false   the red dot of the recording page in its dark half: the firmware lets it blink, 0.6 s on and 0.6 s off (card.cc)
// Needs CHROME and playwright from LAUNCH_NODE, as render.mjs.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const ui = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'ui'), [jobs, out, k = '4'] = process.argv.slice(2);
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || process.cwd(), 'x.js'))('playwright');
const STAGE = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Inter;src:url(fonts/Inter.ttf);font-weight:100 900}
@font-face{font-family:Inter;src:url(fonts/Inter-Italic.ttf);font-weight:100 900;font-style:italic}*{margin:0}body{background:#000}canvas{display:block}</style><canvas id="c"></canvas><script type="module">
import { Screen, load, W, H } from './screens.js';
class Page extends Screen {
  wrap(f, w, s) { return s.split('\\n').flatMap((q) => super.wrap(f, w, q)); }
  text(f, x, y, ...rest) { return this.bare && f === 'small' && y === 150 ? x : super.text(f, x, y, ...rest); }
  capture(o) {
    super.capture(o);
    if (o.dot === false) { const x = (W - this.width('clock', o.time)) / 2 - 8; this.g.fillStyle = '#000'; this.g.fillRect(x - 7, 53, 14, 14); }
  }
}
const c = document.getElementById('c'); let S;
window.setup = async k => { c.width = W * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); S = new Page(g); await load(S); };
window.page = o => { S.bare = !!o.bare; S[o.page](o); return c.toDataURL('image/png'); };
window.loaded = true;
</script>`;
const TYPE = { '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => {
  const n = decodeURIComponent(q.url.split('?')[0]), f = path.join(ui, n);
  if (n === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(STAGE); }
  if (!f.startsWith(ui) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.on('listening', ok));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const p = await b.newPage({ viewport: { width: 320 * k, height: 172 * k } });
  p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.loaded'); await p.evaluate((v) => window.setup(v), +k);
  const list = JSON.parse(fs.readFileSync(jobs));
  for (const j of list) {
    const u = await p.evaluate((o) => window.page(o), j), f = path.join(out, j.out);
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(list.length, 'pages');
} finally { await b.close(); srv.close(); }
