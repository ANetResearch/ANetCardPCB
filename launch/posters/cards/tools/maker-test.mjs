// Test of the life card maker in phone and desktop browsers: typing, keyboard choice of scene, colour and style, long and
// overlong text, characters outside the font, both exports and the picture shown after saving. Writes screenshots and the
// exported PNG files, and fails on errors, requests outside the page, storage, a page wider than the screen or a preview
// that is not drawn at a whole enlargement.
//   node maker-test.mjs <maker folder> <out folder> [--firefox]       (LAUNCH_NODE: folder with playwright; CHROME: browser)
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { createRequire } from 'node:module';
const pw = createRequire(path.join(process.env.LAUNCH_NODE, 'x.js'))('playwright');
const [dir, out] = process.argv.slice(2).filter(a => !a.startsWith('--')).map(p => path.resolve(p));
const firefox = process.argv.includes('--firefox');
fs.mkdirSync(out, { recursive: true });
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const seen = [];
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dir, u === '/' ? 'index.html' : u);
  seen.push(u);
  if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(ok => srv.on('listening', ok));
const base = `http://127.0.0.1:${srv.address().port}`;
const b = firefox ? await pw.firefox.launch() : await pw.chromium.launch({ executablePath: process.env.CHROME || undefined });
let bad = 0;
const fail = (...m) => { console.error('FAIL', ...m); bad++; };
const pngText = buf => { const t = {}; let o = 8; while (o < buf.length) { const n = buf.readUInt32BE(o), ty = buf.toString('latin1', o + 4, o + 8); if (ty === 'tEXt') { const d = buf.subarray(o + 8, o + 8 + n), z = d.indexOf(0); t[d.toString('latin1', 0, z)] = d.toString('latin1', z + 1); } o += 12 + n; } return t; };
const DEV = firefox ? [
  { name: 'ff-narrow', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
  { name: 'ff-desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
] : [
  { name: 'phone360', viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
];

for (const dev of DEV) {
  const ctx = await b.newContext({ ...dev, acceptDownloads: true }), p = await ctx.newPage(), errors = [], outside = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  p.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) outside.push(r.url()); });
  await p.goto(base + '/index.html', { waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  const W = dev.viewport.width;
  const wide = () => p.evaluate(w => [document.documentElement.scrollWidth, Math.round(visualViewport.width), innerWidth, w], W);
  let ws = await wide();
  if (ws[0] > W || ws[1] !== W) fail(dev.name, 'page wider than the screen', ws);
  await p.screenshot({ path: path.join(out, `${dev.name}-zh-start.png`), fullPage: true });
  await p.screenshot({ path: path.join(out, `${dev.name}-zh-top.png`) });
  const root = p.locator('life-card-maker');
  // keyboard: focus the checked scene, move with the arrow keys, then type into the fields
  await root.locator('input[name="scene"]:checked').focus();
  for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowRight');
  const scene = await root.locator('input[name="scene"]:checked').getAttribute('value');
  await root.locator('input[name="title"]').fill('外婆的红烧肉');
  await root.locator('input[name="date"]').fill('1996 年的冬天');
  await root.locator('textarea[name="line"]').fill('锅一响，我就踩着小板凳凑过去。第一块，总是我的。');
  await root.locator('label.color:has(input[value="wine"])').click();
  await p.waitForTimeout(300);
  const count = await root.locator('.count[data-for="line"]').textContent();
  if (!/还能写 \d+ 个字/.test(count)) fail(dev.name, 'counter', count);
  // scroll to the colours: on a phone the preview stays at the top of the screen
  await root.locator('fieldset.colors').scrollIntoViewIfNeeded();
  await p.waitForTimeout(200);
  const stage = await root.evaluate(el => { const r = el.shadowRoot.querySelector('.stage').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; });
  if (dev.name.startsWith('phone') && (stage[0] < -1 || stage[0] > 1)) fail(dev.name, 'preview does not stay at the top', stage);
  await p.screenshot({ path: path.join(out, `${dev.name}-zh-typed.png`) });
  // a long title at the large size and a line of three lines: the title is set small, nothing is cut
  await root.locator('input[name="title"]').fill('外婆家门口那棵大槐树下的夏天');
  await root.locator('textarea[name="line"]').fill('每天吃完午饭，我们就搬着竹床去树底下躺着，外婆摇着蒲扇讲故事，讲着讲着她自己先睡着了。');
  await p.waitForTimeout(400);
  let hint = await root.locator('.hint').textContent();
  if (!/为了放下这句话/.test(hint) || /省略号/.test(hint)) fail(dev.name, 'small title for the line', hint);
  const warn = await root.locator('.warn[data-warn="line"]').textContent();
  if (!/为了放下这句话/.test(warn)) fail(dev.name, 'notice beside the line field', warn);
  await p.screenshot({ path: path.join(out, `${dev.name}-zh-long.png`) });
  // overlong title, a character outside the font (emoji), a rare character in the second font file
  await root.locator('input[name="title"]').fill('这是一个特别特别特别长的标题，长到放不下了');
  await root.locator('textarea[name="line"]').fill('我们和喆喆在𬱖江边上吃了一碗面🍜，然后一直走，走到天黑，走到路灯都亮了，妈妈在楼下喊我们回家吃饭。');
  await root.locator('label.style:has(input[value="night"])').click();
  for (let i = 0; i < 30; i++) { hint = await root.locator('.hint').textContent(); if (/□/.test(hint)) break; await p.waitForTimeout(200); }   // the second font file loads first
  if (!/小字/.test(hint) || !/□/.test(hint)) fail(dev.name, 'hint', hint);
  const len = await root.locator('textarea[name="line"]').inputValue();
  if (len.length > 48) fail(dev.name, 'maxlength of the line', len.length);
  await p.screenshot({ path: path.join(out, `${dev.name}-zh-rare.png`) });
  // exports, and the picture shown after saving
  await root.locator('label.style:has(input[value="cart"])').click();
  await root.locator('input[name="title"]').fill('外婆的红烧肉');
  await root.locator('textarea[name="line"]').fill('锅一响，我就踩着小板凳凑过去。第一块，总是我的。');
  for (const ratio of ['3x4', '9x16']) {
    const [dl] = await Promise.all([p.waitForEvent('download'), root.locator(`button[data-ratio="${ratio}"]`).click()]);
    const f = path.join(out, `${dev.name}-zh-${ratio}.png`); await dl.saveAs(f);
    const buf = fs.readFileSync(f), w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), t = pngText(buf);
    if (w !== 1080 || h !== (ratio === '3x4' ? 1440 : 1920)) fail(dev.name, ratio, 'size', w, h);
    const rec = t.AIGC && JSON.parse(t.AIGC).AIGC;
    if (!rec || rec.Label !== '1' || !/^[0-9a-f-]{36}$/.test(rec.ProduceID)) fail(dev.name, ratio, 'AIGC record', t.AIGC);
    await p.waitForTimeout(300);
    const shown = await root.evaluate(el => { const i = el.shadowRoot.querySelector('.result img'), f = el.shadowRoot.querySelector('.result'); return [f.hidden, i.naturalWidth, i.naturalHeight, i.src.slice(0, 22), el.shadowRoot.querySelector('.result figcaption').textContent]; });
    if (shown[0] || shown[1] !== 1080 || !shown[3].startsWith('data:image/png')) fail(dev.name, ratio, 'picture after saving', shown);
    console.log(dev.name, ratio, w, 'x', h, Math.round(buf.length / 1024), 'KB', 'scene', scene, '|', shown[4]);
  }
  await p.screenshot({ path: path.join(out, `${dev.name}-zh-saved.png`) });
  ws = await wide();
  if (ws[0] > W || ws[1] !== W) fail(dev.name, 'page wider than the screen after saving', ws);
  // English
  await p.locator('nav button[data-lang="en"]').click();
  await p.waitForTimeout(600);
  ws = await wide();
  if (ws[0] > W || ws[1] !== W) fail(dev.name, 'page wider than the screen in English', ws);
  await p.screenshot({ path: path.join(out, `${dev.name}-en-start.png`), fullPage: dev.name.startsWith('phone') });
  await root.locator('input[name="title"]').fill('Grandad’s allotment');
  await root.locator('textarea[name="line"]').fill('He let me eat the peas straight from the pod and pretended not to see. Every Saturday in July.');
  await root.locator('label.style:has(input[value="print"])').click();
  await root.locator('label.color:has(input[value="moss"])').click();
  await p.waitForTimeout(400);
  hint = await root.locator('.hint').textContent();
  if (/ellipsis/.test(hint)) fail(dev.name, 'English line within maxlength was cut', hint);
  const [dl] = await Promise.all([p.waitForEvent('download'), root.locator('button[data-ratio="3x4"]').click()]);
  await dl.saveAs(path.join(out, `${dev.name}-en-3x4.png`));
  const [dl2] = await Promise.all([p.waitForEvent('download'), root.locator('button[data-ratio="9x16"]').click()]);
  await dl2.saveAs(path.join(out, `${dev.name}-en-9x16.png`));
  await p.screenshot({ path: path.join(out, `${dev.name}-en-typed.png`) });
  // wide letters run out of room: the line is cut and the maker says so beside the field
  await root.locator('textarea[name="line"]').fill('W'.repeat(96));
  await p.waitForTimeout(300);
  const w2 = await root.locator('.warn[data-warn="line"]').textContent();
  if (!/ellipsis/.test(w2)) fail(dev.name, 'cut line without notice', w2);
  // nothing stored, nothing requested outside, no errors
  const stored = await p.evaluate(() => [document.cookie, localStorage.length, sessionStorage.length]);
  if (stored[0] || stored[1] || stored[2]) fail(dev.name, 'storage', stored);
  if (outside.length) fail(dev.name, 'requests outside', outside);
  if (errors.length) fail(dev.name, 'errors', errors);
  // the preview is drawn at a whole enlargement in device pixels and fits the screen
  const k = await root.evaluate(el => { const c = el.shadowRoot.querySelector('canvas'), r = c.getBoundingClientRect(); return [c.width / 228, c.height / 272, parseFloat(c.style.width) * devicePixelRatio / c.width, Math.round(r.right)]; });
  if (k[0] !== Math.round(k[0]) || k[0] !== k[1] || Math.abs(k[2] - 1) > .001) fail(dev.name, 'preview scale', k);
  if (k[3] > W) fail(dev.name, 'preview wider than the screen', k);
  console.log(dev.name, 'preview x', k[0], 'errors', errors.length);
  await ctx.close();
}
const fontsLoaded = seen.filter(u => u.includes('woff2'));
console.log('font files requested:', [...new Set(fontsLoaded)].join(' '));
await b.close(); srv.close();
process.exitCode = bad ? 1 : 0;
