// Where the rows of type stand at given times:  node boxes.cjs <page folder of type_page.py> <time,time,...>
// Prints JSON: {"<time>": [{"kind": class of the clip, "text", "box": [x0, y0, x1, y1]}, ...]}; build.py compares the boxes with
// the picture (card, faces, margins). Needs CHROME (or HYPERFRAMES_BROWSER_PATH) and LAUNCH_NODE, as film/bin/capture.cjs.
'use strict';
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const dir = path.resolve(process.argv[2]), times = process.argv[3].split(',');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.woff2': 'font/woff2', '.css': 'text/css' };
(async () => {
  const { chromium } = require(require.resolve('playwright', { paths: [process.env.LAUNCH_NODE || dir] }));
  const srv = http.createServer((q, r) => {
    const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(dir + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => srv.on('listening', ok));
  const b = await chromium.launch({ executablePath: process.env.HYPERFRAMES_BROWSER_PATH || process.env.CHROME || undefined, args: ['--font-render-hinting=none', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const p = await b.newPage();
    await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`, { waitUntil: 'load' });
    const m = await p.evaluate(() => { const d = document.querySelector('[data-composition-id]').dataset; return { width: +d.width, height: +d.height }; });
    await p.setViewportSize(m);
    const out = await p.evaluate(async (times) => {
      await Promise.all([...document.fonts].map((f) => f.load())); await document.fonts.ready;
      const res = {};
      for (const t of times) {
        window.__timelines.main.seek(+t, false); res[t] = [];
        for (const c of document.querySelectorAll('.clip')) {
          const a = +c.dataset.start; if (+t < a - 1e-6 || +t >= a + +c.dataset.duration - 1e-6) continue;
          for (const e of [...(c.matches('.l') ? [c] : []), ...c.querySelectorAll('.l, .tag')]) {
            const w = document.createRange(); w.selectNodeContents(e);
            const rows = e.matches('.tag, .aside') ? [e.getBoundingClientRect()] : [...w.getClientRects()].filter((q) => q.width > 1);
            const seen = [];
            for (const q of rows) { const s = seen.find((x) => Math.abs(x[1] - q.top) < 4); if (s) { s[0] = Math.min(s[0], q.left); s[2] = Math.max(s[2], q.right); } else seen.push([q.left, q.top, q.right, q.bottom]); }
            for (const s of seen) res[t].push({ kind: c.className.replace('clip ', '').replace(' l', '') + (e.matches('.tag') ? ' tag' : e.matches('.title') ? ' title' : ''), text: e.textContent.trim(), box: s.map((v) => Math.round(v * 10) / 10) });
          }
        }
      }
      return res;
    }, times);
    console.log(JSON.stringify(out));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error('boxes:', e.message); process.exit(1); });
