// Front end for "hyperframes render <project> --format png-sequence -o <folder>": captures only the pictures that change.
//
// A type layer (type.py) stands still for most of a film. This program opens the same page in the same browser with the same
// flags as HyperFrames, seeks the same paused GSAP timeline to every picture, compares the state of the visible clips with the
// one before, and links the file of the last capture when nothing changed. A film of 45 s needs about 60 captures instead of
// 1080. Every other command goes to the real program, the next "hyperframes" in PATH.
//
// Needs: HYPERFRAMES_BROWSER_PATH or CHROME (chrome-headless-shell), LAUNCH_NODE (folder with node_modules/playwright).
// To use it, put this folder before the real program in PATH.
'use strict';
const fs = require('node:fs'), http = require('node:http'), path = require('node:path'), { spawnSync } = require('node:child_process');
const argv = process.argv.slice(2), at = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };

function real() {
  const here = fs.realpathSync(__dirname);
  for (const d of (process.env.PATH || '').split(path.delimiter)) {
    const f = path.join(d, 'hyperframes');
    if (d && fs.existsSync(f) && fs.realpathSync(d) !== here) process.exit(spawnSync(f, argv, { stdio: 'inherit' }).status ?? 1);
  }
  console.error('hyperframes: the real program is not in PATH'); process.exit(127);
}
if (argv[0] !== 'render' || at('--format') !== 'png-sequence' || !at('-o') || !argv[1] || argv[1].startsWith('-')) real();

const dir = path.resolve(argv[1]), out = path.resolve(at('-o'));
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png', '.css': 'text/css' };
const FLAGS = ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb', '--force-device-scale-factor=1', '--disable-gpu', '--disable-gpu-compositing', '--hide-scrollbars', '--no-sandbox', '--disable-dev-shm-usage'];

(async () => {
  const { chromium } = require(require.resolve('playwright', { paths: [process.env.LAUNCH_NODE || dir] }));
  const srv = http.createServer((q, r) => {
    const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(dir + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => srv.on('listening', ok));
  const b = await chromium.launch({ executablePath: process.env.HYPERFRAMES_BROWSER_PATH || process.env.CHROME || undefined, args: FLAGS });
  try {
    const p = await b.newPage(), url = `http://127.0.0.1:${srv.address().port}/index.html`, bad = [];
    p.on('pageerror', (e) => bad.push(e.message)); p.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) bad.push('missing ' + r.url()); });
    await p.goto(url, { waitUntil: 'load' });
    const m = await p.evaluate(() => { const d = document.querySelector('[data-composition-id]').dataset; return { w: +d.width, h: +d.height, s: +d.duration, fps: +(d.fps || 24) }; });
    await p.setViewportSize({ width: m.w, height: m.h });
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.fonts].map((f) => f.load().catch(() => 0)));
      await Promise.all([...document.images].map((i) => i.decode().catch(() => 0)));
      const clips = [...document.querySelectorAll('.clip')].map((e) => ({ e, a: +e.dataset.start, b: +e.dataset.start + +e.dataset.duration }));
      const tl = window.__timelines.main;
      window.__at = (t) => {                                                  // the state of the page at the time t, as text
        tl.seek(t, false); let s = '';
        for (const c of clips) {
          const on = t >= c.a - 1e-6 && t < c.b - 1e-6;
          c.e.style.visibility = on ? 'visible' : 'hidden';
          if (on) { s += '#' + c.e.id + (c.e.getAttribute('style') || ''); for (const x of c.e.querySelectorAll('[style]')) s += '|' + x.getAttribute('style'); }
        }
        return s;
      };
      await document.fonts.ready;
    });
    if (bad.length) throw new Error(bad.join('; '));
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    const settle = () => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    fs.mkdirSync(out, { recursive: true });
    const n = Math.round(m.s * m.fps), seen = new Map(); let shots = 0;
    for (let i = 0; i < n; i++) {
      const state = await p.evaluate((t) => window.__at(t), i / m.fps), f = path.join(out, `frame_${String(i + 1).padStart(6, '0')}.png`);
      if (seen.has(state)) { fs.linkSync(seen.get(state), f); continue; }
      await settle();
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: true, optimizeForSpeed: false, clip: { x: 0, y: 0, width: m.w, height: m.h, scale: 1 } });
      fs.writeFileSync(f, Buffer.from(data, 'base64')); shots++;
      if (seen.size > 400) seen.delete(seen.keys().next().value);
      seen.set(state, f);
    }
    if (!argv.includes('--quiet')) console.log(`${n} pictures, ${shots} captured`);
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error('hyperframes (changes only):', e.message); process.exit(1); });
