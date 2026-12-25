// What the two tests of the interface share (ui.mjs, words.mjs): the built page on a server of its own, one browser, the texts of the copy files.
// Nothing leaves this machine: what a page asks of another host, the list service among them, is answered here.
//   DIST=<dir>  another build (default dist/)      CHROME=<path>  the browser (default: the newest headless shell that Playwright has installed)
//   --firefox, --webkit   in one of these instead (npx playwright-core install firefox webkit)
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(process.env.DIST || path.join(ROOT, 'dist'));
export const argv = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)(?:=(.*))?$/); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const ENGINE = argv.webkit ? webkit : argv.firefox ? firefox : chromium;
const CHROME = ENGINE !== chromium ? ENGINE.executablePath() : process.env.CHROME || fs.globSync(path.join(process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache/ms-playwright'), 'chromium_headless_shell-*/*/chrome-headless-shell'))
  .sort((a, b) => +a.match(/shell-(\d+)/)[1] - +b.match(/shell-(\d+)/)[1]).at(-1);
if (!CHROME) { console.error('no browser found: set CHROME, or run npx playwright-core install chromium-headless-shell'); process.exit(1); }
export const WIDTHS = argv.width ? String(argv.width).split(',').map(Number) : [1280, 390];

// One line for each result; the process ends with 1 when one of them failed. --all also shows the figures of what is right
let bad = 0;
export const ok = (yes, what, more = '') => { if (!yes) bad++; console.log(`${yes ? 'ok   ' : 'FAIL '} ${what}${more !== '' && (!yes || argv.all) ? `  (${more})` : ''}`); };
export const end = () => { console.log(bad ? `${bad} failed` : 'all passed'); process.exitCode = bad ? 1 : 0; };

// a text of src/copy/<lang>.json as it reads on the page: without marks, every space an ordinary one
export const plain = (s) => String(s).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '').replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();
const copies = {};
export const copy = (lang, key) => { const t = copies[lang] ??= JSON.parse(fs.readFileSync(path.join(ROOT, `src/copy/${lang}.json`), 'utf8')); return plain(key.split('.').reduce((o, k) => o[k], t)); };
export const built = (lang) => fs.readFileSync(path.join(DIST, lang, 'index.html'), 'utf8');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.json': 'application/json', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.txt': 'text/plain; charset=utf-8' };
// The site as the web server sends it. site.hook({ url, doc }) may answer first with { status, type, body, wait } (doc: the browser opens the page, no script
// fetches it), or with { cut, rest }: the page breaks off before the text "cut" and goes on after "rest" ms; site.list(fields) answers for the list service with { status, json, wait } or { drop: true }; what was sent to it lies in site.seen.
export async function start(args = []) {
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  const site = { hook: null, list: null, seen: [] };
  const server = http.createServer(async (q, r) => {
    const url = decodeURIComponent(q.url.split('?')[0]), a = site.hook?.({ url, doc: q.headers['sec-fetch-dest'] === 'document' });
    if (a?.wait) await pause(a.wait);
    if (a?.status) { r.writeHead(a.status, { 'content-type': a.type || 'text/html; charset=utf-8' }); r.end(a.body ?? ''); return; }
    let f = path.join(DIST, url), size = -1;
    try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); size = f.startsWith(DIST) ? fs.statSync(f).size : -1; } catch { /* 404 */ }
    if (size < 0) { r.writeHead(404); r.end(); return; }
    if (a?.cut) { const h = fs.readFileSync(f, 'utf8'), at = h.indexOf(a.cut); r.writeHead(200, { 'content-type': TYPES['.html'] }); r.write(h.slice(0, at)); await pause(a.rest); r.end(h.slice(at)); return; }
    const m = /bytes=(\d*)-(\d*)/.exec(q.headers.range || ''), from = m?.[1] ? +m[1] : 0, to = m?.[2] ? Math.min(+m[2], size - 1) : size - 1;
    r.writeHead(m ? 206 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes', 'content-length': to - from + 1, ...(m ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}) });
    fs.createReadStream(f, { start: from, end: Math.max(0, to) }).pipe(r);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  site.url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await ENGINE.launch(ENGINE === chromium ? { executablePath: CHROME, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', ...args] }
    : ENGINE === firefox ? { firefoxUserPrefs: { 'media.volume_scale': '0.0', 'media.autoplay.default': 0 } } : {});
  // a visitor with a window of this width, below 500 px with a finger in place of a mouse
  site.visitor = async (width, more = {}) => {
    const c = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 }, ...(width < 500 ? { hasTouch: true, ...(ENGINE === firefox ? {} : { isMobile: true }), deviceScaleFactor: 2 } : {}), ...more });
    await c.route((u) => u.href.startsWith('http') && (!u.href.startsWith(site.url) || u.pathname.includes('/api/list/')), async (route) => {
      const q = route.request();
      if (q.method() !== 'POST') return route.abort();
      const f = Object.fromEntries(new URLSearchParams(q.postData() || '')); site.seen.push(f);
      const a = site.list?.(f) ?? { status: 202, json: { ok: true, state: 'check-mail' } };
      if (a.wait) await pause(a.wait);
      return a.drop ? route.abort('connectionreset') : route.fulfill({ status: a.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(a.json ?? {}) });
    });
    return c;
  };
  site.close = async () => { await browser.close(); server.closeAllConnections(); await new Promise((done) => server.close(done)); };
  return site;
}
