// Rasterise case artwork with a colour map (same as studio/art/raster.mjs), Playwright from LAUNCH_NODE, browser from CHROME.
//   node raster-art.mjs <jobs.json>
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(path.join(process.env.LAUNCH_NODE, 'x.js'))('playwright');
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
for (const j of jobs) {
  let svg = fs.readFileSync(j.src, 'utf8');
  for (const [a, c] of Object.entries(j.map || {})) svg = svg.replaceAll(a, c);
  const p = await b.newPage({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: 1 });
  await p.setContent(`<style>*{margin:0}body{background:${j.bg || 'transparent'}}svg{display:block;width:${j.w}px;height:${j.h}px}</style>` + svg);
  await p.screenshot({ path: j.out, omitBackground: !j.bg });
  await p.close(); console.log(j.out, j.w, j.h);
}
await b.close();
