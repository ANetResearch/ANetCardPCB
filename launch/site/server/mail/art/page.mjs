// The page on the display of the header picture: the smiley and THANK YOU, at the places where the card on the landing page
// shows them after somebody has joined (thanksPage in src/js/os/pages.js). Whoever changes one of the two changes both.
//
//   PIXEL_FONT=fusion-pixel-12px-proportional.ttf node page.mjs thanks.png                      (CHROME=<path> names the browser)
//   PIXEL_FONT=fusion-pixel-12px-proportional-zh_hans.ttf node page.mjs thanks-zh.png zh        the words of the Chinese mail
//
// Drawn with the Screen class of launch/studio/ui, the redraw of the firmware's pages, on the pixel grid of the display
// (320 x 172, written four times as large). The words stand in the pixel face of the studio (Fusion Pixel 12, whole multiples
// only), every letter struck twice, one pixel apart: bold as the machines of eight bits made it. Chinese characters are too dense for that.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const UI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'studio', 'ui');
const [out, lang = 'en'] = process.argv.slice(2);
// words, the foot of the first line, from line to line, struck twice
const PAGE = { en: { words: ['THANK', 'YOU'], at: 82, step: 46, twice: true }, zh: { words: ['谢谢', '加入'], at: 79, step: 52, twice: false } }[lang];
if (!out || !PAGE || !process.env.PIXEL_FONT) throw new Error('usage: PIXEL_FONT=<font file> node page.mjs <out.png> [en | zh]');

const TYPES = { '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(req.url.split('?')[0]).slice(1);
  if (!name) return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><style>@font-face{font-family:Pixel;src:url(pixel.ttf)}</style>');
  const file = name === 'pixel.ttf' ? process.env.PIXEL_FONT : path.join(UI, path.normalize(`/${name}`));
  if (!fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const tab = await browser.newPage();
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  const url = await tab.evaluate(async ({ words, at, step, twice }) => {
    const { Screen, load, W, H, C } = await import('./screens.js');
    await document.fonts.load('12px Pixel', words.join(''));
    const canvas = Object.assign(document.createElement('canvas'), { width: W * 4, height: H * 4 });
    const g = canvas.getContext('2d');
    g.scale(4, 4);
    const S = new Screen(g);
    await load(S, './');

    S.clear();
    S.picture('smiley', 22, 51.366, 76, 76 * 85 / 84);
    g.font = '48px Pixel'; // four times the size of the face
    g.fillStyle = C.fg;
    words.forEach((word, i) => {
      let x = 122;
      for (const letter of word) {
        for (const dx of twice ? [0, 4] : [0]) g.fillText(letter, x + dx, at + i * step);
        x += g.measureText(letter).width + (twice ? 4 : 0);
      }
    });
    return canvas.toDataURL('image/png');
  }, PAGE);
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally {
  await browser.close();
  server.close();
}
