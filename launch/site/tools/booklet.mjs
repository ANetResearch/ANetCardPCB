// The pages of the booklet (section "manual"): pictures of the pages in launch/posters/booklet, and what stands on them for readers who do not see them.
//
//   node tools/booklet.mjs [--lang=en,fr,es,zh] [--from=<folder with rendered pages>]
//
// Writes src/assets/img/booklet-<lang>-<1..8>.png (1080 x 1440, a palette is enough for two inks on paper) into src/assets/img/booklet/ and src/copy/booklet.json.
// Rendering needs what launch/posters/render.mjs needs (LAUNCH_NODE, LAUNCH_FONTS, LAUNCH_PIXEL_FONT, CHROME).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), POSTERS = path.join(SITE, '../posters');
const opt = Object.fromEntries(process.argv.slice(2).map((x) => x.replace(/^--/, '').split('=')));
const langs = (opt.lang || 'en,fr,es,zh').split(','), BOOK = 8;
let from = opt.from;
if (!from) {
  from = fs.mkdtempSync(path.join(os.tmpdir(), 'booklet-'));
  const ids = langs.flatMap((l) => Array.from({ length: BOOK }, (_, i) => `p${i + 1}-${l}-3x4`)).join(',');
  const r = spawnSync('node', [path.join(POSTERS, 'render.mjs'), path.join(POSTERS, 'booklet'), from, ids, '--scale=1'], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}
const file = (l, n) => [path.join(from, `p${n}-${l}-3x4.png`), path.join(from, l, `p${n}-${l}-3x4.png`)].find((f) => fs.existsSync(f));
const out = path.join(SITE, 'src/assets/img/booklet');
fs.mkdirSync(out, { recursive: true });
let size = 0;
for (const l of langs) for (let n = 1; n <= BOOK; n++) {
  const to = path.join(out, `booklet-${l}-${n}.png`);
  await sharp(file(l, n)).flatten({ background: '#E9E2D3' }).png({ palette: true, colours: 128, dither: 0, effort: 10, compressionLevel: 9 }).toFile(to);
  size += fs.statSync(to).size;
}
console.log(`${langs.length * BOOK} pages, ${Math.round(size / 1024)} KB`);

// ---- what stands on the pages ------------------------------------------------------------------------------------------------------------------------
const box = vm.createContext({ window: { P: { lang: 'en' } } });
vm.runInContext(`${fs.readFileSync(path.join(POSTERS, 'booklet/text.js'), 'utf8')};window.EDITION = EDITION;`, box);
const words = (E, zh, colon = zh ? '：' : ': ') => {
  const stop = zh ? '。' : '.', gap = zh ? '' : ' ', comma = zh ? '，' : ', ';
  const s = (x) => { const y = String(x).replaceAll('|', zh ? '' : ' ').trim(); return /[.。?？!！:：…]$/.test(y) ? y : y + stop; }, join = (...a) => a.flat(3).filter(Boolean).map(s).join(gap);
  const low = (x) => (/^[\p{Lu}\s]+$/u.test(x) ? x[0] + x.slice(1).toLowerCase() : x);                    // a reader would spell capitals out
  const pair = (a, b) => `${low(a)}${colon}${String(b).replaceAll('|', zh ? '' : ' ')}`;
  return [
    join(E.p1.h, E.p1.sub, low(E.p1.slot), E.p1.read),
    join(E.p2.h, E.p2.parts.map((p) => p.replace(/^([^:：]+?)\s*[:：]\s*/, (_, k) => `${k}${zh ? '（' : ' ('}`).replace(/^(.*[（(].*)$/, (m) => `${m}${zh ? '）' : ')'}`)).join(comma)),
    join(E.p3.h, E.p3.steps.map(([a, b], i) => `${i + 1}${zh ? '，' : ', '}${s(a)}${gap}${s(b)}`), E.p3.tips.map(([a, b]) => pair(a, b))),
    join(E.p4.h, E.p4.lead, E.p4.q, E.p4.tip[1]),
    join(E.p5.h, E.p5.lead, E.p5.out, pair(...E.p5.tip)),
    join(E.p6.h, E.p6.lead, E.p6.tip[1]),
    join(E.p7.h, E.p7.rows.map(([a, b]) => pair(a, b)), pair(...E.p7.tip)),
    join(E.p8.h, E.p8.lead, E.p8.end),
  ];
};
const f = path.join(SITE, 'src/copy/booklet.json'), had = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
for (const l of langs) had[l] = words(box.window.EDITION[l], l === 'zh', l === 'fr' ? '\u00a0: ' : undefined);
fs.writeFileSync(f, JSON.stringify({ note: 'Written by tools/booklet.mjs from launch/posters/booklet/text.js: change the words there.', ...Object.fromEntries(['en', 'fr', 'es', 'zh'].filter((l) => had[l]).map((l) => [l, had[l]])) }, null, 1) + '\n');
