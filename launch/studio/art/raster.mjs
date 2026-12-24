// Rasterise the case artwork, PCB faces and UI drawings to PNG textures.
import { chromium } from 'playwright';
import fs from 'fs';
const jobs = JSON.parse(fs.readFileSync(process.argv[2]));
const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell' });
for (const j of jobs) {
  let svg = fs.readFileSync(j.src, 'utf8');
  for (const [a, c] of Object.entries(j.map || {})) svg = svg.replaceAll(a, c);
  const p = await b.newPage({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: 1 });
  await p.setContent(`<style>*{margin:0}body{background:${j.bg || 'transparent'}}svg{display:block;width:${j.w}px;height:${j.h}px}</style>` + svg);
  await p.screenshot({ path: j.out, omitBackground: !j.bg });
  await p.close(); console.log(j.out, j.w, j.h);
}
await b.close();
