// Browser part of typecheck.py:  node typecheck.mjs <pages.json> <found.json>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || process.cwd(), '/'))('playwright');
const [todo, result] = process.argv.slice(2), list = JSON.parse(fs.readFileSync(todo)), found = [];

function measure() {                                                             // runs in the page
  const res = [], W = innerWidth;
  const texts = el => { const t = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) t.push(n); return t; };
  for (const c of document.querySelectorAll('.clip')) {
    const kind = c.classList[1];
    const rows = kind === 'sub' ? c.querySelectorAll('.row') : kind === 'end' ? c.querySelectorAll('h1 .l>span, p.more') : kind === 'big' || kind === 'cap' ? c.querySelectorAll('.l>span') : [c];
    for (const row of rows) {
      const lines = [];
      let y = null;
      for (const n of texts(row)) for (let i = 0; i < n.length; i++) {
        const g = document.createRange(); g.setStart(n, i); g.setEnd(n, i + 1);
        const q = g.getBoundingClientRect(), m = q.top + q.height / 2;
        if (!q.width) continue;
        if (y === null || Math.abs(m - y) > q.height * .45) { lines.push({ t: '', l: q.left, r: q.right }); y = m; }
        const L = lines.at(-1); L.t += n.data[i]; L.l = Math.min(L.l, q.left); L.r = Math.max(L.r, q.right);
      }
      res.push({ kind: 'row', clip: kind, lines: lines.map(l => l.t.trim()), out: lines.some(l => l.l < W * .02 || l.r > W * .98) });
    }
  }
  const end = document.querySelector('.end'), foot = document.querySelector('.foot');
  if (end && foot) res.push({ kind: 'gap', gap: Math.round(foot.getBoundingClientRect().top - [...end.querySelectorAll('p.more, .mark')].at(-1).getBoundingClientRect().bottom) });
  const box = c => { let b = null; for (const n of texts(c)) { const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) { if (!r.width) continue; const h = r.height * .14; b = b ? [Math.min(b[0], r.left), Math.min(b[1], r.top + h), Math.max(b[2], r.right), Math.max(b[3], r.bottom - h)] : [r.left, r.top + h, r.right, r.bottom - h]; } } return b; };
  const cs = [...document.querySelectorAll('.clip')].map(c => ({ c, a: +c.dataset.start, b: +c.dataset.start + +c.dataset.duration, q: box(c) })).filter(x => x.q);
  cs.forEach((x, i) => cs.slice(i + 1).forEach(y => {
    if (Math.min(x.b, y.b) - Math.max(x.a, y.a) < .1) return;
    const dx = Math.max(x.q[0], y.q[0]) - Math.min(x.q[2], y.q[2]), dy = Math.max(x.q[1], y.q[1]) - Math.min(x.q[3], y.q[3]);
    if (dx < 12 && dy < 12) res.push({ kind: 'touch', lines: [x.c.textContent.trim().slice(0, 40), y.c.textContent.trim().slice(0, 40), `${Math.round(dx)} x ${Math.round(dy)} px at ${Math.max(x.a, y.a)} s`] });
  }));
  return res;
}

const b = await chromium.launch({ executablePath: process.env.HYPERFRAMES_BROWSER_PATH || undefined });
await Promise.all([1, 2, 3, 4].map(async () => {
  const p = await b.newPage();
  for (let j; (j = list.shift());) {
    await p.setViewportSize({ width: j.size[0], height: j.size[1] });
    await p.goto('file://' + j.page);
    await p.evaluate(() => document.fonts.ready);
    found.push(...(await p.evaluate(measure)).map(x => ({ id: j.id, ...x })));
  }
}));
await b.close();
fs.writeFileSync(result, JSON.stringify(found));
