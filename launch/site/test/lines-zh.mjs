#!/usr/bin/env node
// Where do the lines of the Chinese page end? Every text of the page, its privacy page, the answers of the list and 404 in 21 widths, from 320 to 2560 px.
//   node test/lines-zh.mjs                all of it            --width=1280,390   these widths only            --page=/zh/   one page
// Wrong is: a line that begins with a mark; a last line of one character; a line that ends inside a phrase, where the style says that phrases stay whole
// (word-break: keep-all; a phrase ends with a mark, a space or U+200B); a text that leaves its place; a page wider than the window.
// What to do about it: put U+200B into the copy where the phrase may be parted, or find a shorter word.
import { start, argv, ok, end } from './browser.mjs';

const WIDTHS = argv.width ? String(argv.width).split(',').map(Number) : [320, 360, 375, 390, 412, 480, 600, 700, 768, 834, 960, 1024, 1100, 1180, 1280, 1366, 1440, 1536, 1680, 1920, 2560];
const LIST = ['check-mail', 'confirmed', 'left', 'link-expired', 'invalid', 'busy', 'error'];
const PAGES = argv.page ? [String(argv.page)] : ['/zh/', '/zh/privacy/', ...LIST.map((s) => `/zh/list/${s}/`), '/404.html'];

const look = () => {
  const HAN = /[\u4e00-\u9fff]/, MARK = /[，。、：；？！）》”…]/, inline = (e) => /^inline(?!-)/.test(getComputedStyle(e).display), out = new Set(), blocks = new Map();
  const host = (e) => { while (inline(e)) e = e.parentElement; return e; };
  for (const t = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); t.nextNode();) {
    const x = t.currentNode, e = x.parentElement;
    if (!HAN.test(x.data) || !e.checkVisibility({ visibilityProperty: true }) || e.closest('.vh, script, style, template')) continue;
    const h = host(e); let unseen = false; for (let u = h; u && !unseen; u = u.parentElement) unseen = u.getBoundingClientRect().width < 4;          // words for the ear only
    if (!unseen) blocks.set(h, [...(blocks.get(h) || []), x]);
  }
  for (const [h, nodes] of blocks) {
    const lines = [[]]; let y = null, x0 = 0, right = 0;
    for (const x of nodes) for (let i = 0; i < x.data.length; i++) {
      const g = document.createRange(); g.setStart(x, i); g.setEnd(x, i + 1);
      const q = [...g.getClientRects()].pop();
      if (q?.width) {          // a new line: further down, and not to the right of the last character
        const at = (q.top + q.bottom) / 2, down = y !== null && Math.abs(at - y) > q.height * 0.55;
        if (down && q.left <= x0) lines.push([]);
        if (y === null || down) y = at;
        x0 = q.left; if (x.data[i].trim()) right = Math.max(right, q.right);
      }
      lines.at(-1).push(x.data[i]);
    }
    const all = lines.map((l) => l.join('').trim()).join(' / ').replaceAll('\u200b', ''), say = (what) => out.add(`${what}: ${all}`);
    const keep = getComputedStyle(h).wordBreak === 'keep-all', bare = (l) => l.join('').replace(/[\s\u200b\u2060]/g, '');
    lines.slice(1).forEach((l, i) => {
      const before = lines[i].at(-1) ?? '', after = bare(l);
      if (/^[，。、：；？！）》”…·]/.test(after)) say('a line begins with a mark');
      if (keep && !MARK.test(before) && !/[\s\u200b]/.test(before) && !/^[“（《]/.test(after)) say('a phrase is broken');
    });
    if (lines.length > 1 && bare(lines.at(-1)).replace(/[，。、：；？！）》”…]/g, '').length <= 1) say('a lonely character');
    if (right > Math.max(h.getBoundingClientRect().right, innerWidth) + 1) say('out of its place');
  }
  const wide = document.documentElement.scrollWidth - innerWidth; if (wide > 0) out.add(`wider than the window by ${wide} px`);
  return { out: [...out], blocks: blocks.size };
};

const site = await start(), c = await site.visitor(1280, { locale: 'zh-CN' });
await c.route(/\.(avif|webp|glb|mp4|mp3)/, (r) => r.abort());          // pictures have their room without their files
let seen = 0;
for (const at of PAGES) {
  const p = await c.newPage(), found = new Map(); await p.goto(`${site.url}${at.slice(1)}?poster`, { waitUntil: 'load' });
  await p.addStyleTag({ content: '* { transition: none !important; animation: none !important; } .is-below { opacity: 1 !important; transform: none !important; }' });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); return document.fonts.ready; });
  for (const w of WIDTHS) {
    await p.setViewportSize({ width: w, height: w < 600 ? 844 : 900 }); await p.waitForTimeout(200);
    const r = await p.evaluate(look); seen += r.blocks; for (const x of r.out) found.set(x, [...(found.get(x) || []), w]);
  }
  ok(!found.size, `${at} in ${WIDTHS.length} widths`, [...found].map(([x, w]) => `\n        ${w.join(', ')} px: ${x}`).join('')); await p.close();
}
ok(seen > 0, `${seen} texts looked at`); await site.close(); end();
