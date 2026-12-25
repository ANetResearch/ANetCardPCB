// The case as a drawing, for the window that has become the card (index.js): SVG in px of the window, from the places of layout.js. The colours are custom
// properties, so that they pass softly from one look to the next (deck.css); what is printed on a look is a layer of its own, drawn anew for this form
// after the artwork of the case (enclosure/E4/web/e4-front-*.svg). Light: a soft lamp at the upper right, as on the page.
//
//   shape(q)          a rounded rectangle whose upper left corner is cut, as a path
//   body(L)           the case with its grooves and its lettering;  lens(L): frame and glass, from the upper left corner of the frame
//   print(L, name)    what a look has printed on it, or ''
//   LOOKS[name]       its colours: shell, frame, cross, ab, ss (SELECT and START), ink, accent, inlay; lite: how much light its edges catch
const look = (shell, frame, cross, ab, ss, ink, accent, inlay = '', lite = 0.55) => ({ shell, frame, cross, ab, ss, ink, accent, inlay, lite });
// measured on the live card, front side (js/scene/materials.js)
export const LOOKS = {
  cream: look('#DAD1C8', '#877C7F', '#343136', '#8D3751', '#8D888A', '#4B484E', '#A92B5C'),
  obsidian: look('#2C2B2C', '#3D3C3F', '#373638', '#D3402A', '#5C5A5D', '#C9CBD0', '#E5512F', '', 0.14),
  gauge: look('#DAD1C8', '#877C7F', '#343136', '#CF6033', '#8D888A', '#4B484E', '#D5582F'),
  indigo: look('#625BA1', '#302F43', '#B1AEBB', '#B5B2BF', '#B3B0BD', '#E9E7F4', '#FFFFFF', '#8A83C0', 0.24),
  panel: look('#DAD1C8', '#877C7F', '#343136', '#8D3751', '#8D888A', '#4B484E', '#B53560', '#C6BDB4'),
  sage: look('#B8BAAB', '#646D57', '#393A32', '#CF6333', '#9B9D88', '#3C4439', '#D9672F', '#828E79', 0.42),
  sand: look('#D3C3B0', '#715844', '#3F362F', '#D06032', '#977E66', '#51443A', '#D8653A', '#B78F66', 0.48),
  'lilac-grey': look('#BFB5B5', '#827A7C', '#343136', '#8D3751', '#8D888A', '#4B484E', '#97285A', '', 0.42),
  lemon: look('#E2B65D', '#D8A745', '#302E2D', '#312E2D', '#D9A847', '#3A321E', '#352E1C', '', 0.4),
};
export const nameOf = (name) => (LOOKS[name] ? name : 'cream');

const n = (v) => String(Math.round(v * 100) / 100);
// a closed path through points with round corners: [[x, y, radius], …], clockwise
export function path(pts) {
  const at = pts.map(([x, y, r = 0], i) => {
    const [ax, ay] = pts.at(i - 1), [bx, by] = pts[(i + 1) % pts.length], la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y);
    const ux = (ax - x) / la, uy = (ay - y) / la, vx = (bx - x) / lb, vy = (by - y) / lb, half = Math.acos(Math.min(1, Math.max(-1, ux * vx + uy * vy))) / 2, t = Math.min(r / Math.tan(half), la / 2, lb / 2);
    return { a: [x + ux * t, y + uy * t], b: [x + vx * t, y + vy * t], r: t * Math.tan(half), out: ux * vy - uy * vx < 0 ? 1 : 0 };
  });
  return at.map((c, i) => `${i ? 'L' : 'M'}${n(c.a[0])} ${n(c.a[1])}${c.r > 0.01 ? `A${n(c.r)} ${n(c.r)} 0 0 ${c.out} ${n(c.b[0])} ${n(c.b[1])}` : ''}`).join('') + 'Z';
}
export const shape = ({ x, y, w, h, r, cut = 0 }, d = 0) => path([...(cut ? [[x + cut + d * 0.414, y - d, r * 1.1 + d], [x + w + d, y - d, r + d], [x + w + d, y + h + d, r + d], [x - d, y + h + d, r + d], [x - d, y + cut + d * 0.414, r * 1.1 + d]]
  : [[x - d, y - d, r + d], [x + w + d, y - d, r + d], [x + w + d, y + h + d, r + d], [x - d, y + h + d, r + d]])]);
const circle = (x, y, r, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"${more}/>`;
// the groove round A and B: everything within r of the line from B to A
const pill = (L, r) => { const { a, b } = L, d = Math.hypot(a.x - b.x, a.y - b.y), nx = (a.y - b.y) / d * r, ny = (b.x - a.x) / d * r; return `M${n(b.x + nx)} ${n(b.y + ny)}L${n(a.x + nx)} ${n(a.y + ny)}A${n(r)} ${n(r)} 0 0 1 ${n(a.x - nx)} ${n(a.y - ny)}L${n(b.x - nx)} ${n(b.y - ny)}A${n(r)} ${n(r)} 0 0 1 ${n(b.x + nx)} ${n(b.y + ny)}Z`; };
// a fine groove: its wall in the shade, and beside it the one that catches the light
const groove = (d, s) => `<path d="${d}" class="deck__lit" transform="translate(${n(-0.7 * s)} ${n(0.9 * s)})"/><path d="${d}" class="deck__cut"/>`;
const ring = (q) => `M${n(q.x - q.ring)} ${n(q.y)}a${q.ring} ${q.ring} 0 0 1 ${2 * q.ring} 0a${q.ring} ${q.ring} 0 0 1 ${-2 * q.ring} 0Z`;
// lettering as on the case: Inter, black, slanted
const words = (text, x, y, size, more = '') => `<text transform="translate(${n(x)} ${n(y)}) skewX(-9)" font-size="${n(size)}"${more}>${text}</text>`;
const LAMP = '<linearGradient id="dk-sun" x1=".78" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#1c1014" stop-opacity="0"/><stop offset="1" stop-color="#1c1014" stop-opacity=".12"/></linearGradient>';

export function body(L) {
  const { box, s, a, b, select, start, w, h } = L, d = shape(box), edge = (cls, width) => `<path d="${d}" class="${cls}" stroke-width="${n(width * s)}"/>`;
  return `<svg class="deck__case" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs>${LAMP}<clipPath id="dk-in"><path d="${d}"/></clipPath>`
    + '<linearGradient id="dk-rim" x1=".8" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="dk-dim" x1=".8" y1="0" x2=".2" y2="1"><stop offset=".5" stop-color="#1c1014" stop-opacity="0"/><stop offset="1" stop-color="#1c1014"/></linearGradient></defs>'
    // the shadow on the ground, the case, the round of its edge
    + `<g class="deck__shadow">${[11, 9, 7, 5, 3, 1.5].map((v) => `<path d="${d}" stroke-width="${n(v)}" transform="translate(-1.5 2)"/>`).join('')}</g><path d="${d}" class="deck__shell"/><path d="${d}" fill="url(#dk-sun)"/>`
    + `<g clip-path="url(#dk-in)" class="deck__round">${[17, 15, 13, 11, 9, 7, 5, 3].map((v) => edge('deck__hi', v) + edge('deck__lo', v)).join('')}</g>`
    + '<g data-print></g>'
    + groove(ring(L.cross), s) + groove(pill(L, L.pill), s) + groove(ring(select), s) + groove(ring(start), s)
    + `<g class="deck__ink">${words('A', a.x + a.r * 0.1, a.y + L.pill + 18 * s, 18 * s)}${words('B', b.x + b.r * 0.1, b.y + L.pill + 18 * s, 18 * s)}<g text-anchor="middle">${words('SELECT', select.x - 1, select.y + select.ring + 13 * s, 10.5 * s)}${words('START', start.x - 1, start.y + start.ring + 13 * s, 10.5 * s)}</g></g>`
    + '</svg>';
}

export function lens(L) {
  const { frame, glass, lit, s } = L, m = 6, at = (q) => ({ ...q, x: q.x - frame.x + m, y: q.y - frame.y + m }), f = shape(at(frame)), g = shape(at(glass));
  return `<svg width="${frame.w + 2 * m}" height="${frame.h + 2 * m}" style="margin:-${m}px" aria-hidden="true"><defs><linearGradient id="dk-frame" x1=".8" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".4" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>`
    + '<linearGradient id="dk-glass" x1=".85" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#4a474c"/><stop offset=".3" stop-color="#1c1b1d"/><stop offset="1" stop-color="#121113"/></linearGradient></defs>'
    + `<g class="deck__shadow">${[9, 7.5, 6, 4.5, 3, 1.5].map((v) => `<path d="${f}" stroke-width="${v}" transform="translate(-1.5 2)"/>`).join('')}</g><path d="${f}" class="deck__frame"/><path d="${f}" fill="url(#dk-frame)"/><path d="${f}" class="deck__cut"/>`
    + `<path d="${shape(at(glass), 1.4)}" fill="#0c0b0d"/><path d="${g}" fill="url(#dk-glass)"/><path d="${shape(at(lit), 0.75)}" fill="#020203"/></svg>`;
}

// ---- the prints --------------------------------------------------------------------------------------------------------------------------------
// The arch of the case: a line that rises, bends by 45 degrees, runs across and comes down again, d px inside of the outermost one. Sideways it runs over
// the display as on the card, upright over SELECT and START, where a low window has no room for it (then: null). thick: of all its lines together;
// open: it goes on to the edge of the case and does not turn down
function arch(L, d, thick, open) {
  const { box, s, cross, a, b, select, pill: p } = L, up = L.form === 'tall', bend = d * 0.414, right = box.x + box.w, over = Math.max(select.y - 40 * s - thick, cross.y + cross.ring + 5 * s, b.y + p + 27 * s);
  if (up && over + thick > select.y - select.ring - 4 * s) return null;
  const top = up ? over : box.y + 7 * s, x0 = up ? box.x + 17 * s : box.x + 15 * s, x1 = right - (up ? 17 : 32) * s, leg = up ? 34 * s : box.cut - 1 * s;
  const l = open ? [[box.x - 40, top + leg + x0 - box.x + 40 + bend]] : [[x0 + d, up ? box.y + box.h - 16 * s : cross.y - cross.ring - 13 * s], [x0 + d, top + leg + bend]];
  const r = open ? [[right + 40, top + leg + right - x1 + 40 + bend]] : [[x1 - d, top + leg + bend], [x1 - d, up ? box.y + box.h - 16 * s : a.y - p - 12 * s]];
  return [...l, [x0 + leg + bend, top + d], [x1 - leg - bend, top + d], ...r];
}
const line = (pts, cls, width) => `<path d="M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}" class="${cls}" stroke-width="${n(width)}"/>`;
const PRINTS = {
  // conductors, the third of them in red, with a pad at each end
  obsidian(L) {
    const { s, box } = L, up = L.form === 'tall', pitch = (up ? 5 : 3.6) * s, x = box.x + box.w, y = box.y + box.h;
    return [0, 1, 2, 3, 4].map((i) => {
      const cls = i === 1 ? 'deck__line deck__line--accent' : 'deck__line', back = i % 2 ? 9 * s : 0, all = arch(L, i * pitch, 4 * pitch);
      // no room for the arch: they come out of the two lower corners and lean in
      const d = 15 * s + i * pitch, h = 62 * s - i * pitch * 1.42, l = (15 + (i % 2) * 7) * s, runs = all ? [all] : [1, -1].map((v) => { const at = v > 0 ? box.x : x; return [[at + v * d, y + 9], [at + v * d, y - h], [at + v * (d + l), y - h - l]]; });
      if (all) { all[0][1] -= back; all.at(-1)[1] -= back; }
      return runs.map((p) => line(p, cls, (i === 1 ? 2 : 1.25) * s) + (all ? [p[0], p.at(-1)] : [p.at(-1)]).map((q) => circle(q[0], q[1] + (all ? 2 : -1.4) * s, 2 * s, ` class="${cls} deck__pad" stroke-width="${n(1.1 * s)}"`)).join('')).join('');
    }).join('');
  },
  // three stripes; where the arch has no room, over the two lower corners
  sand(L) {
    const { s, box } = L, x = box.x + box.w, y = box.y + box.h;
    return ['', ' deck__line--accent', ' deck__line--inlay'].map((c, i) => {
      const p = arch(L, i * 11 * s, 26 * s, true), leg = (88 - i * 15.5) * s;
      return (p ? [p] : [[[box.x - 9, y - leg - 9], [box.x + leg + 9, y + 9]], [[x + 9, y - leg - 9], [x - leg - 9, y + 9]]]).map((q) => line(q, `deck__line${c}`, 7.5 * s)).join('');
    }).join('');
  },
  // the lower right corner in the darker tone, and a line beside it
  sage(L) {
    const { box, s, a, b } = L, x = box.x + box.w, y = box.y + box.h, k = L.form === 'tall' ? Math.max(x + y - 148 * s, L.start.x + L.start.y + L.start.ring + 62 * s) : (a.x + a.y + b.x + b.y) / 2 + 4 * s, q = k - 13 * s;
    return `<path d="M${n(x + 9)} ${n(k - x - 9)}V${n(y + 9)}H${n(k - y - 9)}Z" class="deck__field"/>${line([[x + 9, q - x - 9], [q - y - 9, y + 9]], 'deck__line deck__line--accent', 4 * s)}`;
  },
  panel(L) {
    const { box, s, cross, select, start } = L, x = box.x + box.w - 18 * s, y = box.y + box.h - 14 * s, r = select.ring + 5 * s;
    return `<g class="deck__field" data-over>${circle(cross.x, cross.y, cross.ring)}<path d="${pill(L, L.pill)}"/>${start.x - select.x < 120 * s ? `<path d="M${n(select.x)} ${n(select.y - r)}H${n(start.x)}a${n(r)} ${n(r)} 0 0 1 0 ${n(2 * r)}H${n(select.x)}a${n(r)} ${n(r)} 0 0 1 0 ${n(-2 * r)}Z"/>` : ''}</g>`
      + `<g class="deck__field--accent">${[0, 1, 2].map((i) => `<path d="M${n(x - (30 - i * 9) * s)} ${n(y)}l${n(10 * s)} ${n(-10 * s)}h${n(4.6 * s)}l${n(-10 * s)} ${n(10 * s)}Z"/>`).join('')}</g>`;
  },
  gauge(L) {
    const { box, s, cross, lamps, status, a, pill: p } = L, up = L.form === 'tall', tick = (i) => { const t = i * Math.PI / 30, r = cross.ring + (up ? 5 : 2.6) * s, q = r + (i % 5 ? 3 : up ? 6.5 : 5) * s; return `M${n(cross.x + r * Math.sin(t))} ${n(cross.y - r * Math.cos(t))}L${n(cross.x + q * Math.sin(t))} ${n(cross.y - q * Math.cos(t))}`; };
    const wide = up || L.frame.x - box.x > 150;
    return `<path d="${Array.from({ length: 60 }, (_, i) => tick(i)).join('')}" class="deck__line" stroke-width="${n(1.1 * s)}"/><g class="deck__ink" text-anchor="middle">${lamps.map((q, i) => words(i + 1, q.x, q.y + q.s / 2 + 9.5 * s, 8 * s)).join('')}</g>`
      + (wide ? `<g class="deck__ink" text-anchor="end">${words('POWER', status.x - status.s, status.y + 3 * s, 8.5 * s)}</g>` : '') + circle(a.x + p * 0.72, a.y - p * 1.02, 3.6 * s, ' class="deck__field--accent"');
  },
  // dots that grow towards the lower right corner
  indigo(L) {
    const { box, s } = L, q = 8.4 * s, sizes = Array.from({ length: 9 }, () => []);
    for (let j = 0, y = box.y + 12 * s; y < box.y + box.h - 9 * s; y += q * 0.866, j++) for (let x = box.x + 11 * s + (j % 2) * q / 2; x < box.x + box.w - 9 * s; x += q) {
      const u = (x - box.x) / box.w, v = (y - box.y) / box.h, k = Math.round(8 * Math.min(1, Math.max(0, (L.form === 'tall' ? u * 0.62 + v * 0.95 - 0.72 : u * 1.05 + v * 0.5 - 0.72) * 1.75)));
      if (k) sizes[k].push(`M${Math.round(x)} ${Math.round(y)}h0`);                    // a line without length, with round ends: a dot
    }
    return sizes.map((d, k) => (d.length ? `<path d="${d.join('')}" class="deck__dots" stroke-width="${n(q * 0.8 * k / 8 + 0.4)}"/>` : '')).join('');
  },
  // fine grooves in the case itself
  'lilac-grey'(L) {
    const { box, s } = L, q = 12.5 * s, m = Math.floor((box.w / 2 - 12 * s) / q), up = box.y + 12 * s, down = box.y + box.h - 12 * s, xs = Array.from({ length: 2 * m + 1 }, (_, i) => box.x + box.w / 2 + (i - m) * q);
    const v = (dx) => xs.map((x) => `M${n(x + dx)} ${n(Math.max(up, box.y + box.x + box.cut + 12 * s - x))}V${n(down)}`).join('');
    return `<path d="${v(-1.5 * s)}" class="deck__cut" stroke-width="${n(1.5 * s)}"/><path d="${v(1.2 * s)}" class="deck__lit" stroke-width="${n(1.5 * s)}"/>`;
  },
};
// the name of the card, as the looks have it: in the lower left corner, or beside the way out
const NAMED = { obsidian: 1, gauge: 0, indigo: 0, panel: 1, sage: 1, sand: 1 };
export function print(L, name) {
  const draw = PRINTS[name], { box, s, cross, a, select, start, frame, lamps, status } = L;
  if (!draw) return '';
  const up = L.form === 'tall', g = 5 * s, wrap = (q, d) => `M${n(q.x)} ${n(q.y - d)}a${n(d)} ${n(d)} 0 1 1 0 ${n(2 * d)}a${n(d)} ${n(d)} 0 1 1 0 ${n(-2 * d)}Z`, size = (up ? 17 : 15) * s;
  // nothing is printed on the edge of the case, on the grooves of the keys and what is in them, nor on lights and lettering
  const row = (l) => `M${n(l[0].x - l[0].s - 3 * s)} ${n(l[0].y - l[0].s)}H${n(l.at(-1).x + l[0].s + 3 * s)}V${n(l[0].y + l[0].s)}H${n(l[0].x - l[0].s - 3 * s)}Z`;
  const free = name === 'sand' || name === 'obsidian' || name === 'sage' || name === 'indigo' || name === 'lilac-grey';
  const keep = free ? `<g fill="#000"><path d="${wrap(cross, cross.ring + g)}${pill(L, L.pill + g)}${wrap(select, select.ring + g)}${wrap(start, start.ring + g)}${shape(frame, 5 * s)}${row(lamps)}${row([status])}"/>`
    + `${name === 'indigo' || name === 'lilac-grey' ? `<path d="${[select, start].map((q) => `M${n(q.x - 26 * s)} ${n(q.y)}h${n(52 * s)}v${n(q.ring + 18 * s)}h${n(-52 * s)}Z`).join('')}${[a, L.b].map((q) => wrap({ x: q.x + q.r * 0.1 + 6 * s, y: q.y + L.pill + 12 * s }, 12 * s)).join('')}"/>` : ''}</g>` : '';
  const x = up ? box.x + box.cut + 16 * s : box.x + 20 * s, y = up ? box.y + 30 * s : box.y + box.h - 15 * s, tag = name in NAMED && (up || L.select.x > box.x + 124 * s)
    ? `<g class="deck__ink">${words(`ANet<tspan class="${NAMED[name] ? 'deck__field--accent' : ''}">Card</tspan>`, x, y, size)}</g>` : '';
  return `<mask id="dk-keep" maskUnits="userSpaceOnUse" x="0" y="0" width="${L.w}" height="${L.h}"><path d="${shape({ ...box, x: box.x + 6 * s, y: box.y + 6 * s, w: box.w - 12 * s, h: box.h - 12 * s, r: box.r - 5 * s, cut: box.cut - 3.5 * s })}" fill="#fff"/>${keep}</mask><g mask="url(#dk-keep)">${draw(L)}</g>${tag}`;
}
