// A small static server for looking at the built page, with byte ranges (films cannot be searched without them).
//     node serve.mjs <out folder> [port]
import zlib from 'node:zlib'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const TYPE = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8', md: 'text/plain; charset=utf-8', srt: 'text/plain; charset=utf-8', txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', mp4: 'video/mp4', m4a: 'audio/mp4', mp3: 'audio/mpeg', flac: 'audio/flac', zip: 'application/zip', pdf: 'application/pdf', ico: 'image/x-icon' };

/** Serves a folder below /ANetCardPCB/launch/, as GitHub Pages does. Resolves to { server, url }. */
export function serve(dir, port = 0) {
  const root = path.resolve(dir), base = '/ANetCardPCB/launch/';
  const server = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]);
    if (!p.startsWith(base)) { r.writeHead(p === '/' ? 302 : 404, p === '/' ? { location: base } : {}); r.end(); return; }
    let f = path.join(root, p.slice(base.length));
    if (!f.startsWith(root)) { r.writeHead(403); r.end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { r.writeHead(404); r.end('404'); return; }
    const size = fs.statSync(f).size, m = /bytes=(\d*)-(\d*)/.exec(q.headers.range || ''), head = { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache' };
    if (/^(text|application\/json|image\/svg)/.test(head['content-type']) && /gzip/.test(q.headers['accept-encoding'] || '')) { const b = zlib.gzipSync(fs.readFileSync(f)); r.writeHead(200, { ...head, 'content-encoding': 'gzip', 'content-length': b.length }); r.end(b); return; }   // as GitHub Pages does
    let a = 0, z = size - 1;
    if (m) { if (m[1]) { a = +m[1]; if (m[2]) z = Math.min(z, +m[2]); } else a = Math.max(0, size - +m[2]); head['content-range'] = `bytes ${a}-${z}/${size}`; }
    r.writeHead(m ? 206 : 200, { ...head, 'content-length': z - a + 1 });
    if (q.method === 'HEAD') { r.end(); return; }
    fs.createReadStream(f, { start: a, end: z }).on('error', () => r.destroy()).pipe(r);
  });
  return new Promise(ok => server.listen(port, '127.0.0.1', () => ok({ server, url: `http://127.0.0.1:${server.address().port}${base}` })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.log('node serve.mjs <out folder> [port]'); process.exit(1); }
  console.log((await serve(process.argv[2], +(process.argv[3] || 8056))).url);
}
