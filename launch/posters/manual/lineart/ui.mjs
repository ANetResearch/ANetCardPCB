// Firmware pages of the booklet, drawn by studio/ui/screens.js (read only here) into the raw folder of the booklet.
//   source <launch>/env.sh; node lineart/ui.mjs <raw folder>        writes <raw>/ui/<lang>/m-<name>.png (1280 x 688)
// Why the booklet draws its own: the record page right after the start has the focus on Mark (firmware 0.6.2,
// CapturePage::Update sets focus 0); the request pages count down without a jump; the Chinese summary fits one line.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), ui = path.resolve(here, '../../../studio/ui');
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE || here, 'x.js'))('playwright');
const out = path.resolve(process.argv[2] || '/tmp/manual-raw'), K = 4;
const W = {
  zh: { agent: '构建助手', ask: '把测试版本部署到预览环境？', opts: ['拒绝', '允许'], sent: '已提交' },
  en: { agent: 'Build agent', ask: 'Deploy the tested build to the preview site?', opts: ['Deny', 'Allow'], sent: 'Answer sent' },
};
const jobs = [];
for (const [lang, w] of Object.entries(W)) {
  jobs.push({ out: `${lang}/m-rec-start.png`, page: 'capture', lang, time: '00:01', level: .5, parts: 1, marks: 0, speech: 0, focus: 0 });
  const ask = { page: 'approval', lang, agent: w.agent, risk: 1, summary: w.ask, options: w.opts };
  jobs.push({ ...ask, out: `${lang}/m-ask.png`, left: '4:37', focus: 0 });
  jobs.push({ ...ask, out: `${lang}/m-ask-allow.png`, left: '4:35', focus: 1 });
  jobs.push({ ...ask, out: `${lang}/m-ask-sent.png`, left: '4:34', focus: 1, toast: w.sent });
}
const TYPE = { '.js': 'text/javascript', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(ui, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(ui) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(ok => srv.on('listening', ok));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const p = await b.newPage({ viewport: { width: 320 * K, height: 172 * K } });
p.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
await p.goto(`http://127.0.0.1:${srv.address().port}/stage.html`); await p.waitForFunction('window.loaded'); await p.evaluate(k => window.setup(k), K);
for (const j of jobs) {
  const u = await p.evaluate(j => { window.page(j); return document.getElementById('c').toDataURL('image/png'); }, j);
  const f = path.join(out, 'ui', j.out); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
}
console.log('ui pages', jobs.length, '->', path.join(out, 'ui'));
await b.close(); srv.close();
