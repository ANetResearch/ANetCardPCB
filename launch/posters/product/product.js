// Series "product": the object itself, rendered from the design data (studio/blender/product_stills.py, tools/plates.py).
// Photographs (A key, cross key, rear) use photo() of ../photo.js unchanged. Plates (exploded view, nine finishes, size, board,
// specification) use the same sheet: photo() builds it, then the picture box is filled by the page with one photograph
// (shot(), lay()) or, on the specification, with cut-outs on paper (cutout(), put()). Captions and leader lines stand on the
// exact points that the renderer reported (img/<name>.json; cut-outs also have a crop box, img/<name>.crop.json).
// In 9:16 a plate on light paper uses the stacked sheet of the other formats, because the dark lower part of photo() is made
// for photographs; the type stays between 13.5 % and 79 % of the height (the safe area of base.css).
// Every page ends with check() (bottom of this file): collisions of words, notices, captions and leader lines are thrown
// as page errors, which render.mjs counts. tools/check.mjs runs the same check on every page without screenshots.
// Source renders: tools/plates_shots.py, plates.py and finish.py; Sage Pebble needs tools/art_extra.py.
// The notice of facts.md word for word in Chinese; in English the full marks and the wording of the compliance note (6.4).
// No line break inside a mark or inside 任天堂 (no-break spaces, word joiners).
const NB = s => s.replaceAll('Game Boy Advance', 'Game\u00a0Boy\u00a0Advance').replaceAll('GBA SP', 'GBA\u00a0SP').replaceAll('任天堂', '任\u2060天\u2060堂').replaceAll(' SP', '\u00a0SP');
const TM = {
  zh: NB('Game Boy Advance 与 GBA SP 是任天堂的商标，此处仅说明按键零件的来源；本产品与任天堂没有关联。'),
  en: NB('Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, named here only to identify the origin of the button parts. ANet Card is not affiliated with, sponsored or endorsed by\u00a0Nintendo.'),
};
const DESIGN = {
  zh: '规格为第四代设计数据（主板 R30，外壳 E4），尚未制作样件。',
  en: 'Design data of the fourth generation (board R30, case E4); no sample has been built yet.',
};
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const L = () => window.P.lang, R = () => window.P.ratio;
const U = () => Math.min(innerWidth, innerHeight) / 100;          // 1u in CSS pixels
const SAFE = () => window.P.ratio === '9x16' ? .135 * innerHeight : 0;   // in 9:16 nothing that matters above 13.5 % of the height
const json = u => fetch(u).then(r => r.json());
const load = src => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('missing ' + src)); i.src = src; });

// Cut-outs, leader lines and captions inside a plate.
function plateCss() {
  const css = document.createElement('style');
  css.textContent = `.plate img { position: absolute; display: block; max-width: none; }
    .plate svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    .cap { position: absolute; width: max-content; font-size: calc(2.05 * var(--u)); line-height: 1.38; letter-spacing: .01em; white-space: nowrap; color: var(--ink); }
    html[data-ratio="9x16"] .cap { font-size: calc(2.4 * var(--u)); }
    html[lang="en"] .cap { letter-spacing: 0; }
    html[lang="zh"] :is(.cap, .row p) { word-break: keep-all; overflow-wrap: anywhere; line-break: strict; }   /* break at punctuation, not inside 马达 */
    .cap b { font-weight: 650; } .cap span { display: block; opacity: .74; }
    .cap.r { text-align: right; } .cap.c { text-align: center; }
    .num { font-feature-settings: "tnum", "case"; }`;
  document.head.append(css);
}

// The sheet. o as for photo(); extra: tm (trademark notice), design (state of the design data), plate (light picture box filled by the page),
// split ({ratio: share of the height for the picture box} for the stacked sheet), ground (colour of the plate).
function sheet(o) {
  const lang = L(), ratio = R(), plate = !!o.plate, tall = ratio === '9x16' && plate;
  const css = document.createElement('style');
  css.textContent = `html[data-ratio="9x16"] .stack { --split: ${o.split?.['9x16'] ?? 60}%; }
    html[data-ratio="9x16"] .stack .words { padding: calc(5 * var(--u)) calc(6.2 * var(--u)) 5.4vh; }
    html[data-ratio="9x16"] .stack h1 { font-size: calc(${lang === 'zh' ? 8.4 : 8.0} * var(--u)); }
    html[data-ratio="9x16"] .stack .lead { font-size: calc(3.4 * var(--u)); }
    ${Object.entries(o.split || {}).filter(([r]) => r !== '9x16').map(([r, v]) => `html[data-ratio="${r}"] .poster.stack { --split: ${v}%; }`).join('\n')}
    .plate { position: absolute; inset: 0; background: ${o.ground || 'var(--shell)'}; }
    .foot:has(.tm) { flex-wrap: wrap; row-gap: calc(1.3 * var(--u)); }
    .foot:has(.tm) > .note:not(.tm) { flex: 1 1 0; min-width: 0; }
    .foot .note.tm { flex: 0 0 100%; max-width: none; text-align: left; }
    .beside .foot:has(.tm) > .note { flex: none; }                   /* in 16:9 the foot is a column: mark, notice, notice of the marks */
    ${o.css || ''}`;
  document.head.append(css);
  plateCss();
  const q = { fine: true, ...o, note: o.note || 'render', ai: false };       // fine: the finer sheet of the photographic series, see photo.js
  for (const k of ['zh', 'en']) if (o[k]) q[k] = { ...o[k], h: NB(o[k].hr?.[ratio] ?? o[k].h), l: NB(o[k].lr?.[ratio] ?? o[k].l ?? '') };   // per-format line breaks; marks never broken
  if (plate) q.pic = { wide: BLANK, tall: BLANK };
  if (tall) window.P.ratio = '3x4';                                  // build the stacked sheet in 9:16
  try { photo(q); } finally { window.P.ratio = ratio; }
  const note = document.querySelector('.note');
  const sp = lang === 'en' ? ' ' : '';
  if (o.design) note.textContent += sp + DESIGN[lang];
  if (o.tm) {                                                        // the notice of the marks: a legal line across the foot, below mark and notice
    const tm = document.createElement('p');
    tm.className = 'note tm'; tm.textContent = TM[lang];
    note.parentElement.append(tm);
  }
  const box = document.querySelector('.photo');
  if (plate) { const p = document.createElement('div'); p.className = 'plate'; box.querySelector('.pic').replaceWith(p); return p; }   // the page calls check() when it has drawn the plate
  window.ready = document.fonts.ready.then(() => check(o.check));
  return box;
}

// SVG layer for leader lines inside a plate.
function svg(plate) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  plate.append(s);
  return {
    line(x1, y1, x2, y2, o = {}) {
      const l = document.createElementNS(s.namespaceURI, 'polyline');
      const pts = o.via ? [[x1, y1], ...o.via, [x2, y2]] : [[x1, y1], [x2, y2]];
      l.setAttribute('points', pts.map(p => p.join(',')).join(' '));
      l.setAttribute('fill', 'none'); l.setAttribute('stroke', o.color || 'var(--ink)'); l.setAttribute('stroke-width', o.w || .13 * U());
      s.append(l);
      if (o.dot !== false) this.dot(x1, y1, o);
      return l;
    },
    dot(x, y, o = {}) {
      const c = document.createElementNS(s.namespaceURI, 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', o.r || .42 * U()); c.setAttribute('fill', o.color || 'var(--ink)');
      s.append(c);
    },
    tick(x, y, dx, dy, o = {}) { this.line(x - dx, y - dy, x + dx, y + dy, { ...o, dot: false }); },
  };
}

// A cut-out at a scale (CSS px per source px) with its top left corner at x, y in the plate; returns a mapper of render points.
function put(plate, src, img, crop, x, y, k) {
  const el = document.createElement('img');
  el.src = src; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = img.naturalWidth * k + 'px';
  plate.append(el);
  return p => [x + (p[0] - crop.x) * k, y + (p[1] - crop.y) * k];
}

// The web fonts load when a letter is first needed. Captions are measured, so their letters have to be there before: set them once
// unseen, wait, take them away again. Without this, widths come from the fallback font and leader lines run into the text.
async function letters(plate, ...html) {
  const d = document.createElement('div');
  d.className = 'cap'; d.style.visibility = 'hidden'; d.innerHTML = html.join('');
  plate.append(d);
  void d.offsetWidth;
  await document.fonts.ready;
  d.remove();
}

function cap(plate, html, x, y, align = 'l', anchor = 'top') {
  const d = document.createElement('div');
  d.className = 'cap t ' + align; d.innerHTML = html;
  plate.append(d);
  const r = d.getBoundingClientRect();
  d.style.left = (align === 'r' ? x - r.width : align === 'c' ? x - r.width / 2 : x) + 'px';
  d.style.top = (anchor === 'mid' ? y - r.height / 2 : anchor === 'bottom' ? y - r.height : y) + 'px';
  return d;
}

// A photograph that fills the plate, with its render data. The file may be smaller than the render: f = file px per render px.
async function shot(name) {
  const [img, info] = await Promise.all([load(`img/${name}.jpg`), json(`img/${name}.json`)]);
  return { name, img, info, f: img.naturalWidth / info.width, src: `img/${name}.jpg` };
}
// Lay it into the plate at k CSS px per render px, the render point p at q of the plate; returns a mapper of render points.
function lay(plate, s, k, p, q) {
  const x = q[0] - p[0] * k, y = q[1] - p[1] * k, w = s.info.width * k, h = s.info.height * k;
  if (x > .5 || y > .5 || x + w < plate.clientWidth - .5 || y + h < plate.clientHeight - .5) throw new Error(`${s.name} does not fill the plate: ${[x, y, x + w - plate.clientWidth, y + h - plate.clientHeight].map(v => v.toFixed(0))}`);
  const el = document.createElement('img');
  el.src = s.src; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px';
  plate.append(el);
  return r => [x + r[0] * k, y + r[1] * k];
}
// Corners of an outline: left, top, width, height in render px.
function frame(o) { const xs = o.map(p => p[0]), ys = o.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; }

// Fetch a cut-out with its render data and crop box.
async function cutout(name) {
  const [img, info, crop] = await Promise.all([load(`img/${name}.webp`), json(`img/${name}.json`), json(`img/${name}.crop.json`)]);
  return { name, img, info, crop, src: `img/${name}.webp` };
}

// ---- layout check ------------------------------------------------------------------------------------------------
// Runs when a page is drawn. render.mjs tests text only against the sheet; this tests the parts against each other:
// the last line of words keeps 3u from the wordmark and the notices, type of 9:16 stays between 13.5 % and 79 % of the
// height, captions overlap neither each other nor the slot, no leader line crosses a caption, captions stay inside their picture box, and no
// caption or table text is smaller than the minimum. A failure is thrown as a page error, which render.mjs counts.
function lines(el) {
  const r = document.createRange();
  r.selectNodeContents(el);
  return [...r.getClientRects()].filter(b => b.width > .5 && b.height > .5);
}
function box(el) {
  const L = lines(el);
  if (!L.length) return el.getBoundingClientRect();
  return { left: Math.min(...L.map(b => b.left)), top: Math.min(...L.map(b => b.top)), right: Math.max(...L.map(b => b.right)), bottom: Math.max(...L.map(b => b.bottom)) };
}
function hits(p, q, r, m = 1) {                                     // segment p-q against rectangle r shrunk by m (Liang-Barsky)
  let t0 = 0, t1 = 1;
  const dx = q[0] - p[0], dy = q[1] - p[1];
  for (const [a, b] of [[-dx, p[0] - (r.left + m)], [dx, (r.right - m) - p[0]], [-dy, p[1] - (r.top + m)], [dy, (r.bottom - m) - p[1]]]) {
    if (a === 0) { if (b < 0) return false; continue; }
    const t = b / a;
    if (a < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}
function check(o = {}) {
  const u = U(), H = innerHeight, ratio = R(), errs = [], m = { ratio };
  const foot = document.querySelector('.foot');
  if (foot) {
    const fr = foot.getBoundingClientRect();
    const top = Math.min(...[...foot.querySelectorAll('.mark')].map(e => e.getBoundingClientRect().top), ...[...foot.querySelectorAll('.note')].flatMap(e => lines(e).map(b => b.top)));
    let low = -1e9, who = '';
    for (const e of document.querySelectorAll('h1, .lead, .row p, .row b, .sub, .words .slot')) {
      if (foot.contains(e)) continue;
      for (const b of lines(e)) if (b.right > fr.left && b.left < fr.right && b.top < top && b.bottom > low) { low = b.bottom; who = e.textContent.slice(0, 18); }
    }
    m.gap = +((top - low) / u).toFixed(2);
    if (m.gap < (o.gap ?? 3)) errs.push(`words ${m.gap}u above the foot ("${who}")`);
  }
  if (ratio === '9x16') for (const e of document.querySelectorAll('h1, .lead, .slot, .row, .sub')) {
    if (foot && foot.contains(e)) continue;
    const b = box(e);
    if (b.top < .135 * H - 1 || b.bottom > .79 * H + 1) errs.push(`9:16 zone: "${e.textContent.slice(0, 16)}" at ${(b.top / H * 100).toFixed(1)}-${(b.bottom / H * 100).toFixed(1)} %`);
  }
  const caps = [...document.querySelectorAll('.cap')].map(e => [e, box(e)]);
  for (let i = 0; i < caps.length; i++) for (let j = i + 1; j < caps.length; j++) {
    const a = caps[i][1], b = caps[j][1];
    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) errs.push(`captions overlap: "${caps[i][0].textContent.slice(0, 14)}" / "${caps[j][0].textContent.slice(0, 14)}"`);
  }
  const slot = document.querySelector('.slot')?.getBoundingClientRect();
  if (slot) for (const [e, r] of caps) if (r.left < slot.right && r.right > slot.left && r.top < slot.bottom && r.bottom > slot.top - .5 * u) errs.push(`caption under the slot: "${e.textContent.slice(0, 16)}"`);
  for (const pl of document.querySelectorAll('.plate svg polyline')) {
    const s = pl.ownerSVGElement.getBoundingClientRect();
    const p = pl.getAttribute('points').trim().split(/\s+/).map(v => v.split(',').map(Number)).map(([x, y]) => [x + s.left, y + s.top]);
    for (let k = 1; k < p.length; k++) for (const [e, r] of caps) if (hits(p[k - 1], p[k], r)) errs.push(`line through caption "${e.textContent.slice(0, 16)}"`);
  }
  for (const [e, r] of caps) {
    const ph = e.closest('.photo, .draw'), b = ph && ph.getBoundingClientRect(), c = 8 * u;
    if (b && (r.left < b.left + u || r.right > b.right - u || r.top < b.top + u || r.bottom > b.bottom - u || (r.left - b.left) + (r.top - b.top) < c + u)) errs.push(`caption outside its picture: "${e.textContent.slice(0, 16)}"`);
    const f = parseFloat(getComputedStyle(e).fontSize) / u;
    if (f < (ratio === '9x16' ? 2.3 : 1.9) - .01) errs.push(`caption ${f.toFixed(2)}u: "${e.textContent.slice(0, 16)}"`);
  }
  m.capMin = caps.length ? +Math.min(...caps.map(([e]) => parseFloat(getComputedStyle(e).fontSize) / u)).toFixed(2) : null;
  const rows = [...document.querySelectorAll('.row p')];
  if (rows.length) {
    m.rowMin = +Math.min(...rows.map(e => parseFloat(getComputedStyle(e).fontSize) / u)).toFixed(2);
    if (m.rowMin < (ratio === '9x16' ? 2.6 : 1.95) - .01) errs.push(`table text ${m.rowMin}u`);
  }
  m.errs = errs;
  window.layout = m;
  if (errs.length) setTimeout(() => { throw new Error('layout: ' + errs.join('; ')); });
  return m;
}
