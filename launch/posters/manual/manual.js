// Instruction booklet, eight pages. Every drawing is line art of the exact model (lineart/), placed by board coordinates of
// the design data, so that each callout points at the real part. Pages: p1.html ... p8.html call page(n).
const ART = '/manual/art/';
const { lang: L, ratio: R } = window.P, ZH = L === 'zh';
// Chinese type: a closing quotation mark with a stop behind it takes half its width; the font has no such pair, so ” 。 would show a hole.
const pairs = v => typeof v === 'string' ? v.replace(/”(?=[。，、；：])/g, '<span style="margin-right:-.5em">”</span>')
  : Array.isArray(v) ? v.map(pairs) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, w]) => [k, pairs(w)])) : v;
const T = ZH ? pairs(TEXT.zh) : TEXT.en;
const J = {};
const el = (tag, cls, html, style) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (style) e.style.cssText = style; return e; };
const br = s => s.replaceAll('|', '<br>');
const U = () => Math.min(innerWidth, innerHeight) / 100;
const MASKS = new Set();                               // mask pictures in use: preloaded and decoded before the page counts as ready
async function settle() {                              // window.ready resolves only when every picture and mask is decoded
  const fail = what => () => { throw new Error('picture not loaded: ' + what); };
  await Promise.all([...[...document.images].map(i => i.decode().catch(fail(i.src))),
    ...[...MASKS].map(u => { const i = new Image(); i.src = u; return i.decode().catch(fail(u)); })]);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
}
async function need(...names) { await Promise.all(names.filter(n => !J[n]).map(async n => { J[n] = await (await fetch(ART + n + '.json')).json(); })); }

// ---- geometry ------------------------------------------------------------------------------------------------------
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function proj(j, p) {                                   // board mm -> picture px of an orthographic view
  const d = [p[0] - j.origin[0], p[1] - j.origin[1], (p[2] ?? j.origin[2]) - j.origin[2]];
  return [j.size[0] / 2 + j.px_per_mm * dot3(d, j.right), j.size[1] / 2 - j.px_per_mm * dot3(d, j.up)];
}
const point = (j, p) => typeof p === 'string' ? j.points[p] : proj(j, p);
const LIT = [48.375, 32.25, 32.35, 17.39];               // lit area of the display: centre and size, board mm
function rounded(pts, rad) {                            // closed polygon with rounded corners, as an SVG path
  const n = pts.length, sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = v => Math.hypot(v[0], v[1]);
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], va = sub(a, p), vb = sub(b, p);
    const r = Math.min(rad[i], len(va) / 2, len(vb) / 2), p1 = [p[0] + va[0] / len(va) * r, p[1] + va[1] / len(va) * r], p2 = [p[0] + vb[0] / len(vb) * r, p[1] + vb[1] / len(vb) * r];
    d += `${i ? 'L' : 'M'}${p1[0].toFixed(2)} ${p1[1].toFixed(2)}Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d + 'Z';
}

// ---- drawings ------------------------------------------------------------------------------------------------------
// items: [{v: view, at: [x, y] sheet mm of the picture centre, crop: [x0, y0, x1, y1] board points or 'bbox', tint: {group: class}, ui: picture, persp: name}]
class Dwg {
  constructor(items, opt = {}) { this.items = items.map(it => ({ at: [0, 0], ...it })); this.opt = { pad: 2, ax: .5, ay: .5, ...opt }; this.marks = []; this.extra = []; }
  item(v) { return this.items.find(i => (i.name || i.v) === v); }
  sm(it, uv) { const j = J[it.v], k = j.px_per_mm; return [it.at[0] + (uv[0] - j.size[0] / 2) / k, it.at[1] + (uv[1] - j.size[1] / 2) / k]; }
  P(v, p) { const it = this.item(v); return this.sm(it, point(J[it.v], p)); }
  rect(it) {                                          // sheet mm rectangle of what is shown of an item
    const j = J[it.v];
    if (Array.isArray(it.crop)) { const a = this.sm(it, point(j, it.crop[0])), b = this.sm(it, point(j, it.crop[1])); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; }
    const bb = j.bbox || [0, 0, ...j.size], a = this.sm(it, [bb[0], bb[1]]), b = this.sm(it, [bb[2], bb[3]]);
    return [a[0], a[1], b[0], b[1]];
  }
  extent() {
    let e = [1e9, 1e9, -1e9, -1e9];
    for (const r of [...this.items.map(it => this.rect(it)), ...this.extra]) e = [Math.min(e[0], r[0]), Math.min(e[1], r[1]), Math.max(e[2], r[2]), Math.max(e[3], r[3])];
    const p = this.opt.pad; return [e[0] - p, e[1] - p - (this.opt.padT || 0), e[2] + p, e[3] + p];
  }
  // a callout: number n at sheet mm `to` (or offset {d: [dx, dy]} from the first point), leaders to every point [view, p]
  mark(n, pts, to, opt = {}) { this.marks.push({ n, pts, to, opt }); if (!opt.inside) this.extra.push(this._at(pts, to).concat(this._at(pts, to)).map((v, i) => v + (i < 2 ? -2.6 : 2.6))); return this; }
  _at(pts, to) { if (Array.isArray(to)) return to; const a = this.P(...pts[0]); return [a[0] + to.d[0], a[1] + to.d[1]]; }
  mount(box) {
    const W = box.clientWidth, H = box.clientHeight, [x0, y0, x1, y1] = this.extent();
    const s = this.s = Math.min(W / (x1 - x0), H / (y1 - y0), this.opt.max || 1e9), w = (x1 - x0) * s, h = (y1 - y0) * s;
    const d = this.node = el('div', 'dwg', '', `width:${w}px;height:${h}px;left:${(W - w) * this.opt.ax}px;top:${(H - h) * this.opt.ay}px;${this.opt.clip ? 'overflow:hidden;' : ''}`);
    const C = this.C = q => [(q[0] - x0) * s, (q[1] - y0) * s];
    for (const it of this.items) {
      const j = J[it.v], k = j.px_per_mm, iw = j.size[0] / k * s, ih = j.size[1] / k * s;
      let [l, t] = C(this.sm(it, [0, 0])), host = d;
      if (it.clip) {                                   // only the crop of this picture is shown; callouts stay free
        const r = this.rect(it), a = C([r[0], r[1]]), b = C([r[2], r[3]]);
        host = el('div', '', '', `left:${a[0]}px;top:${a[1]}px;width:${b[0] - a[0]}px;height:${b[1] - a[1]}px;overflow:hidden`); d.append(host);
        l -= a[0]; t -= a[1];
      }
      const rect = `position:absolute;left:${l}px;top:${t}px;width:${iw}px;height:${ih}px;`;
      for (const [g, cls] of Object.entries(it.tint || {})) {
        if (R === 'a6') { const im = el('img', '', null, rect); im.src = `${ART}${it.v}-m-${g}-${{ 'solid-wine': 'w100', 'scr wine t50': 'w50' }[cls] || 'k20'}.png`; host.append(im); continue; }   // print: flat tints, no masks
        const mu = `${ART}${it.v}-m-${g}.png`; MASKS.add(mu);
        host.append(el('div', 'mk ' + cls, '', rect + `-webkit-mask-image:url(${mu});mask-image:url(${mu})`));
      }
      if (it.ui) this.screen(host, it, it.ui);
      if (it.persp) { const im = el('img', '', null, rect); im.src = `${ART}${it.persp}-screen.png`; host.append(im); }
      const img = el('img', 'lines', null, rect); img.src = `${ART}${it.v}-lines.png`; host.append(img);
      for (const f of it.after || []) f(d, this, it);
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', w); svg.setAttribute('height', h); svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible';
    const lw = (.2 * U()).toFixed(2), rd = .42 * U(), rc = 1.9 * U();
    for (const m of this.marks) {
      const c = C(this._at(m.pts, m.to));
      for (const [v, p] of m.pts) {
        const a = C(this.P(v, p)), dx = c[0] - a[0], dy = c[1] - a[1], dl = Math.hypot(dx, dy) || 1, e = [c[0] - dx / dl * rc, c[1] - dy / dl * rc];
        if (dl > rc) svg.insertAdjacentHTML('beforeend', `<line x1="${a[0]}" y1="${a[1]}" x2="${e[0]}" y2="${e[1]}" stroke="#17181B" stroke-width="${lw}"/>`);
        svg.insertAdjacentHTML('beforeend', `<circle cx="${a[0]}" cy="${a[1]}" r="${rd}" fill="#17181B"/>`);
      }
      const cn = el('span', 'cn', String(m.n), `left:${c[0]}px;top:${c[1]}px;transform:translate(-50%,-50%)`); d.append(cn);
      if (m.opt.label) { const lb = el('span', 'lbl', m.opt.label, `top:${c[1]}px;transform:translateY(-50%);${m.opt.side === 'l' ? `right:${w - c[0] + rc + .8 * U()}px` : `left:${c[0] + rc + .8 * U()}px`}`); d.append(lb); }
    }
    d.append(svg);
    box.append(d);
    return this;
  }
  screen(d, it, ui) {                                 // firmware page in the window of an orthographic front view
    const op = J.symbols.opening, z = 3.9, o = it.clip ? (() => { const r = this.rect(it); return this.C([r[0], r[1]]); })() : [0, 0];
    const P = q => { const c = this.C(this.P(it.name || it.v, [q[0], q[1], z])); return [c[0] - o[0], c[1] - o[1]]; };
    const pts = op[0].map(P), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), l = Math.min(...xs), t = Math.min(...ys), r = Math.max(...xs), b = Math.max(...ys);
    const path = rounded(pts.map(p => [p[0] - l, p[1] - t]), op[1].map(v => v * this.s));
    const box = el('div', 'solid-ink', '', `position:absolute;left:${l}px;top:${t}px;width:${r - l}px;height:${b - t}px;clip-path:path('${path}')`);
    const a = P([LIT[0] - LIT[2] / 2, LIT[1] + LIT[3] / 2]), c = P([LIT[0] + LIT[2] / 2, LIT[1] - LIT[3] / 2]);
    const img = el('img', '', null, `position:absolute;left:${a[0] - l}px;top:${a[1] - t}px;width:${c[0] - a[0]}px;height:${c[1] - a[1]}px`); img.src = ART + ui; box.append(img);
    d.append(box);
  }
}
// third-angle sheet: front in the middle, the four edges around it, gap in mm
function sheet(gap, views = ['top', 'bottom', 'left', 'right'], tint = {}) {
  const k = v => J[v].px_per_mm, bb = v => J[v].bbox, cx = v => J[v].size[0] / 2, cy = v => J[v].size[1] / 2;
  const f = { top: (bb('front')[1] - cy('front')) / k('front'), bottom: (bb('front')[3] - cy('front')) / k('front'), left: (bb('front')[0] - cx('front')) / k('front'), right: (bb('front')[2] - cx('front')) / k('front') };
  const items = [{ v: 'front', tint: tint.front, ui: tint.ui }];
  if (views.includes('top')) items.push({ v: 'top', at: [0, f.top - gap - (bb('top')[3] - cy('top')) / k('top')] });
  if (views.includes('bottom')) items.push({ v: 'bottom', at: [0, f.bottom + gap - (bb('bottom')[1] - cy('bottom')) / k('bottom')] });
  if (views.includes('left')) items.push({ v: 'left', at: [f.left - gap - (bb('left')[2] - cx('left')) / k('left'), 0] });
  if (views.includes('right')) items.push({ v: 'right', at: [f.right + gap - (bb('right')[0] - cx('right')) / k('right'), 0] });
  return items;
}

// a firmware page, large, in the outline of the window of the case (rounded corners, cut upper left); marks: [n, x, y (page px), side]
function bigScreen(box, ui, marks) {
  const u = U(), W = box.clientWidth, H = box.clientHeight, side = 7.4 * u, op = J.symbols.opening, x0 = op[0][0][0], y1 = op[0][2][1];
  const ow = op[0][1][0] - x0, oh = y1 - op[0][0][1], k = Math.min((W - 2 * side) / ow, H / oh), w = ow * k, h = oh * k, l = (W - w) / 2, t = (H - h) / 2;
  const pts = op[0].map(p => [(p[0] - x0) * k, (y1 - p[1]) * k]), path = rounded(pts, op[1].map(r => r * k));
  const s = el('div', 'big', '', `left:${l}px;top:${t}px;width:${w}px;height:${h}px;clip-path:path('${path}')`);
  const ix = (LIT[0] - LIT[2] / 2 - x0) * k, iy = (y1 - LIT[1] - LIT[3] / 2) * k, iw = LIT[2] * k, ih = LIT[3] * k;
  const img = el('img', '', null, `left:${ix}px;top:${iy}px;width:${iw}px;height:${ih}px`); img.src = ART + ui; s.append(img); box.append(s);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', W); svg.setAttribute('height', H);
  svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible';
  let g = `<defs><clipPath id="in"><path transform="translate(${l} ${t})" d="${path}"/></clipPath></defs>`;
  for (const [n, x, y, sd] of marks) {
    const px = l + ix + x / 1280 * iw, py = t + iy + y / 688 * ih, cx = sd === 'l' ? l - 3.6 * u : l + w + 3.6 * u, ex = sd === 'l' ? cx + 1.75 * u : cx - 1.75 * u;
    const line = `x1="${ex}" y1="${py}" x2="${px}" y2="${py}"`;
    g += `<line ${line} stroke="#17181B" stroke-width="${.15 * u}"/><line ${line} stroke="#E9E2D3" stroke-width="${.15 * u}" clip-path="url(#in)"/><circle cx="${px}" cy="${py}" r="${.42 * u}" fill="#E9E2D3" stroke="#17181B" stroke-width="${.12 * u}"/>`;
    box.append(el('span', 'cn', String(n), `position:absolute;left:${cx}px;top:${py}px;transform:translate(-50%,-50%)`));
  }
  svg.innerHTML = g; box.append(svg);
}

// ---- page frame ------------------------------------------------------------------------------------------------------
const slot = (s, cls = '') => `<span class="slot ${cls}"><b>${s}</b></span>`;
// One notice per piece: a page that is posted alone carries its own, the booklet in one piece (ratio a6, pdf.mjs) carries it once, on the last page.
const notice = n => R === 'a6' && n !== 8 ? '' : T.note;
function frame(n, note = notice(n), lead) {           // note '': a page without a picture
  const t = T['p' + n], pg = el('div', 'poster pg');
  pg.append(el('div', 'run', `<b>${T.run}</b><span>${T.product}</span>`));
  pg.append(el('div', 'chap', `${slot(String(n).padStart(2, '0'))}<h1>${t.h.replaceAll('|', '<br>')}</h1>${(lead ?? t.lead) ? `<p class="lead">${(lead ?? t.lead).replace('|', '<br>')}</p>` : ''}`));
  const body = el('div', 'body');
  pg.append(body, el('div', 'foot', `<img class="mark" src="/art/wordmark-light.svg">${note && `<p class="note">${br(note)}</p>`}`));
  document.body.append(pg);
  return body;
}
function check() {                                     // text that does not fit is an error of the page, reported to render.mjs
  const body = document.querySelector('.body'), lim = body ? body.getBoundingClientRect().bottom + 1 : 1e9;
  const low = body ? [...body.querySelectorAll('*')].filter(e => e.getBoundingClientRect().bottom > lim && getComputedStyle(e).position !== 'absolute') : [];
  const bad = [...document.querySelectorAll('.body, .fit, .steps, .body > :not(.box)')].filter(e => e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2).concat(low.slice(0, 1));
  if (bad.length) setTimeout(() => { throw new Error('overflow: ' + bad.map(e => e.className + ' ' + (e.scrollHeight - e.clientHeight)).join(', ')); });
}

// ---- small graphics ------------------------------------------------------------------------------------------------
function rhythm(kind) {                                // the gesture on a time line: a tap, a short gap, the hold (firmware: gap < 0.28 s, hold 0.45 s)
  const u = U(), h = 3.1 * u, tap = 5.4 * u, gap = .6 * u, hold = 11.6 * u, free = ZH ? 17.6 * u : 21.4 * u, fs = 1.8 * u, ty = h / 2 + fs * .36;
  const txt = (x, t, c) => `<text x="${x}" y="${ty}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${c}" letter-spacing="${ZH ? .08 * u : .03 * u}">${t}</text>`;
  const box = (x, w) => `<rect x="${x}" y="0" width="${w}" height="${h}" fill="#8E2643"/>`;
  const sw = .2 * u, w = kind === 'free' ? free : tap + gap + hold;
  const s = kind === 'free'
    ? `<rect x="${sw / 2}" y="${sw / 2}" width="${free - sw}" height="${h - sw}" fill="none" stroke="#8E2643" stroke-width="${sw}" stroke-dasharray="${.8 * u} ${.5 * u}"/>` + txt(free / 2, T.p3.free, '#8E2643')
    : box(0, tap) + box(tap + gap, hold) + txt(tap / 2, T.p3.tap, '#F6F0E4') + txt(tap + gap + hold / 2, T.p3.hold, '#F6F0E4');
  return `<svg width="${w}" height="${h}" style="display:block;overflow:visible">${s}</svg>`;
}
const press = (d, dw, v, p, { r = 4.4, len = 5.6 } = {}) => {   // arrow that stops at the edge of a key of radius r (mm)
  const u = U(), a = dw.C(dw.P(v, p)), ah = 1.2 * u; a[1] -= r * dw.s; const top = a[1] - len * dw.s;
  d.insertAdjacentHTML('beforeend', `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1"><line x1="${a[0]}" y1="${top}" x2="${a[0]}" y2="${a[1] - ah * 1.2}" stroke="#17181B" stroke-width="${.42 * u}"/><path d="M${a[0] - ah} ${a[1] - ah * 1.9}L${a[0] + ah} ${a[1] - ah * 1.9}L${a[0]} ${a[1] - ah * .2}Z" fill="#17181B"/></svg>`);
};

// ---- pages -----------------------------------------------------------------------------------------------------------
const PAGES = {
  async 1() {
    await need('stand', 'symbols');
    const t = T.p1, pg = el('div', 'poster pg cover');
    pg.innerHTML = `<div class="band"><p class="pre">${t.meta[0]}</p><h1>${t.h.replaceAll('|', '<br>')}</h1><p class="sub">${t.sub}</p></div>
      <div class="box"></div><div class="press">${slot(t.slot)}</div>
      <div class="meta"><p>${t.meta[1].replace('|', '<br>')}<br>${t.count}</p><p class="read">${t.read}</p></div>
      <div class="foot"><img class="mark" src="/art/wordmark-light.svg">${notice(1) && `<p class="note">${br(T.note)}</p>`}</div>`;
    document.body.append(pg);
    await document.fonts.ready;
    new Dwg([{ v: 'stand', crop: 'bbox', tint: { a: 'solid-wine', b: 'solid-wine', dpad: 'scr ink t20' }, persp: 'stand-' + L }], { pad: 1, ay: .55 }).mount(pg.querySelector('.box'));
  },
  async 2() {
    await need('front', 'top', 'bottom', 'left', 'right', 'symbols');
    const body = frame(2), box = el('div', 'box'); body.append(box);
    const lg = el('ol', 'legend parts'); T.p2.parts.forEach((p, i) => lg.append(el('li', '', `<span class="cn">${i + 1}</span><span>${p}</span>`))); body.append(lg);
    await document.fonts.ready;
    const D = new Dwg(sheet(4.2, undefined, { front: { a: 'solid-wine', b: 'solid-wine', lens: 'scr ink t20' } }), { pad: 1.2 });
    const F = 'front', top = 55.76, edge = -3.2, B = (x, y) => D.P(F, [x, y]);
    D.mark(1, [[F, [44, 37]]], B(39, 49.6), { inside: true })
      .mark(2, [[F, [39.75, 18.15]]], B(32.6, 13.4), { inside: true }).mark(2, [[F, [78.5, 44]]], B(84, 51.2), { inside: true })
      .mark(3, [[F, [15.4, 26.6]]], B(8.6, 36.4), { inside: true })
      .mark(4, [[F, [79.6, 19.8]]], B(84.2, 29.4), { inside: true }).mark(5, [[F, [66.2, 14.1]]], B(70.4, 29), { inside: true })
      .mark(6, [[F, [43.76, 9.2]], [F, [51.74, 9.2]]], B(47.75, 13.2), { inside: true })
      .mark(7, [['top', [41.81, top, edge]]], { d: [0, -10.5] }).mark(8, [['top', [19, top, edge]]], { d: [0, -10.5] })
      .mark(9, [['top', [67.67, top, edge]]], { d: [0, -10.5] }).mark(10, [['top', [4.1, 50.4, edge]]], { d: [-3.5, -10.5] })
      .mark(11, [['left', [-1.79, 28.956, -2.2]]], { d: [-9.5, 0] }).mark(12, [['right', [87.38, 28.46, -3.2]]], { d: [9.5, 0] })
      .mark(13, [['bottom', [7.8, -1.79, edge]]], { d: [0, 10.5] }).mark(13, [['bottom', [77.79, -1.79, edge]]], { d: [0, 10.5] });
    D.mount(box);
    check();
  },
  async 3() {
    await need('front', 'top', 'symbols');
    const t = T.p3, body = frame(3);
    const cols = el('div', 'steps');
    const rh = ['ab', 'free', 'ab'];
    t.steps.forEach(([h, d], i) => cols.append(el('div', 'step', `<div class="box"></div><div class="txt"><h2><span class="no">${i + 1}</span><span>${br(h)}</span></h2>${rhythm(rh[i])}<p class="t">${br(d)}</p></div>`)));
    body.append(cols);
    body.append(el('div', 'hint two', `<span class="tab">${t.hint[0]}</span><p class="t li">${t.hint[1]}</p><p class="t li"><b>${t.off[0]}</b>${ZH ? '：' : ': '}${br(t.off[1])}</p>`));
    body.append(el('div', 'net', t.net[1].map(([k, v], i) => `<div class="row"><b class="${i ? '' : 'wine'}">${k}</b><p class="t">${br(v)}</p></div>`).join('')));
    await document.fonts.ready;
    const hs = [...cols.querySelectorAll('h2')], hh = Math.max(...hs.map(h => h.offsetHeight)); hs.forEach(h => { h.style.minHeight = hh + 'px'; });
    const boxes = cols.querySelectorAll('.box'), F = 'front';
    new Dwg([{ v: F, crop: [[55.4, -2.1], [88.4, 27.4]], clip: true, tint: { a: 'solid-wine', b: 'scr ink t20' }, after: [(d, w) => press(d, w, F, [77.27, 16.84, 5])] }], { pad: 0, ax: 0, ay: 1 }).mount(boxes[0]);
    new Dwg([{ v: F, crop: [[29.4, 16.6], [67.6, 45.4]], clip: true, ui: 'ui-rec-start-' + L + '.png' }], { pad: 0, ax: 0, ay: 1 }).mount(boxes[1]);
    const s3 = new Dwg([{ v: 'top', crop: [[54, 0, 8.2], [88.4, 0, -7.6]], clip: true, after: [(d, w) => {
      const u = U(), a = w.C(w.P('top', [67.67, 55.76, -3.2])), x = a[0], y0 = Math.min(a[1] - 4.5 * u, Math.max(a[1] - 13 * w.s, 5.4 * u - parseFloat(w.node.style.top)));   // the tag stays inside the box
      d.insertAdjacentHTML('beforeend', `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1"><line x1="${x}" y1="${y0}" x2="${x}" y2="${a[1] - 2.4 * u}" stroke="#8E2643" stroke-width="${.42 * u}" stroke-dasharray="${.9 * u} ${.6 * u}"/><path d="M${x - 1.2 * u} ${a[1] - 2.8 * u}L${x + 1.2 * u} ${a[1] - 2.8 * u}L${x} ${a[1] - .9 * u}Z" fill="#8E2643"/></svg>`);
      d.append(el('span', 'file', `<b>${T.p5.wav}</b>`, `left:${x}px;top:${y0 - .4 * u}px;transform:translate(-50%,-100%)`));
    }] }], { pad: 0, ax: 0, ay: 1 });
    s3.extra.push([54 - 42.8, -21, 88.4 - 42.8, 0]);                // room for the file and its arrow above the edge
    s3.mount(boxes[2]);
    check();
  },
  async 4() {
    const t = T.p4, body = frame(4, '');
    const ol = el('ol', 'qs'); t.q.forEach((q, i) => ol.append(el('li', '', `<span class="no">${String(i + 1).padStart(2, '0')}</span><span class="q">${br(q)}</span><span class="tick"></span>`)));
    body.append(ol, el('div', 'hint soft', `<span class="tab">${t.tip[0]}</span><p class="t">${br(t.tip[1])}</p>`));
    await document.fonts.ready; check();
  },
  async 5() {
    await need('standr', 'symbols');
    const t = T.p5, body = frame(5), box = el('div', 'box'); body.append(box);
    const ways = el('div', 'ways'); t.ways.forEach(([h, d], i) => ways.append(el('div', 'way', `<div class="ic ic${i}"></div><h2><span class="cn">${'AB'[i]}</span>${h}</h2><p class="t">${br(d)}</p>`))); body.append(ways);
    body.append(el('div', 'hint', `<span class="tab">${t.hint[0]}</span><p class="t">${br(t.hint[1])}</p>`));
    await document.fonts.ready;
    const D = new Dwg([{ v: 'standr', crop: 'bbox', tint: { tf: 'scr wine t50', a: 'scr ink t20', b: 'scr ink t20' }, after: [(d, w) => {
      const u = U(), a = w.C(w.P('standr', 'tf')), b = w.C(w.P('standr', 'tfslot'));
      const vx = b[0] - a[0], vy = b[1] - a[1], vl = Math.hypot(vx, vy), nx = vx / vl, ny = vy / vl;           // into the slot
      const s0 = [a[0] - nx * 8 * u, a[1] - ny * 8 * u], s1 = [a[0] - nx * 1.4 * u, a[1] - ny * 1.4 * u], hw = 1.2 * u;
      const head = `M${s1[0] - ny * hw - nx * hw * 1.6} ${s1[1] + nx * hw - ny * hw * 1.6}L${s1[0] + ny * hw - nx * hw * 1.6} ${s1[1] - nx * hw - ny * hw * 1.6}L${s1[0]} ${s1[1]}Z`;
      d.insertAdjacentHTML('beforeend', `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1">
        <line x1="${s0[0]}" y1="${s0[1]}" x2="${s1[0] - nx * hw * 1.4}" y2="${s1[1] - ny * hw * 1.4}" stroke="#17181B" stroke-width="${.42 * u}"/><path d="${head}" fill="#17181B"/>
        <line x1="${a[0] + 9 * u}" y1="${a[1] + 2 * u}" x2="${a[0] + 1.6 * u}" y2="${a[1] + 4.6 * u}" stroke="#17181B" stroke-width="${.15 * u}"/><circle cx="${a[0] + 1.6 * u}" cy="${a[1] + 4.6 * u}" r="${.36 * u}" fill="#17181B"/></svg>`);
      d.append(el('span', 'lbl', t.push, `left:${s0[0] - 1.4 * u}px;top:${s0[1] + 1.2 * u}px;transform:translate(-100%,-50%)`));
      d.append(el('span', 'lbl', t.tf, `left:${a[0] + 9.6 * u}px;top:${a[1] + .6 * u}px`));
    }] }], { pad: 1, padT: 10.5 });
    D.mount(box);
    check();
  },
  async 6() {
    await need('front', 'symbols');
    const t = T.p6, body = frame(6), box = el('div', 'box'); body.append(box);
    const lg = el('ol', 'legend two'); t.marks.forEach((p, i) => lg.append(el('li', '', `<span class="cn">${i + 1}</span><span>${p}</span>`))); body.append(lg);
    const st = el('div', 'flow'); const th = ['ui-ask', 'ui-ask-allow', 'ui-ask-sent'];       // the third shows what pressing A gives: Submitted
    t.steps.forEach((s, i) => st.append(el('div', 'fs', `<div class="th"><img src="${ART}${th[i]}-${L}.png"></div><p><span class="no">${i + 1}</span>${s}</p>`)));
    body.append(st);
    body.append(el('div', 'hint', `<span class="tab">${t.rules[0]}</span>` + t.rules[1].map(r => `<p class="t li">${r}</p>`).join('')));
    await document.fonts.ready;
    bigScreen(box, `ui-ask-${L}.png`, [[1, 30, 60, 'l'], [2, 1252, 58, 'r'], [3, ZH ? 470 : 772, 176, 'r'], [4, 30, 300, 'l'], [5, 30, 530, 'l'], [6, ZH ? 806 : 852, 642, 'r']]);
    check();
  },
  async 7() {
    const t = T.p7, body = frame(7, '');
    body.append(el('table', 'tb', `<thead><tr><th>${t.head[0]}</th><th>${t.head[1]}</th></tr></thead><tbody>${t.rows.map(([a, b]) => `<tr><td class="t">${br(a)}</td><td class="t">${br(b)}</td></tr>`).join('')}</tbody>`));
    body.append(el('div', 'hint', `<span class="tab">${t.hint[0]}</span><p class="t">${br(t.hint[1])}</p>`));
    await document.fonts.ready; check();
  },
  async 8() {
    await need('back', 'symbols');
    const t = T.p8, body = frame(8);
    const log = el('div', 'log'); for (let n = 1; n <= 5; n++) log.append(el('div', 'ln', `${slot(t.slot(n))}${t.fields.map(f => `<span class="f"><i>${f}</i></span>`).join('')}`));
    log.append(el('div', 'sign', t.sign.map(f => `<span class="f"><i>${f}</i></span>`).join('')));
    body.append(log);
    const end = el('div', 'end', `<div class="box"></div><div class="close"><p class="cap">${t.back}</p><p class="last">${t.end.replace('|', '<br>')}</p><p class="open">${t.site}<br>${t.open}</p></div>`); body.append(end);
    await document.fonts.ready;
    const D = new Dwg([{ v: 'back', after: [(d, w) => {
      const u = U(), path = J.symbols.cross.map(pl => pl.map((q, i) => { const c = w.C(w.P('back', [q[0], q[1], -7.1])); return `${i ? 'L' : 'M'}${c[0].toFixed(1)} ${c[1].toFixed(1)}`; }).join('')).join('');
      const fw = J.symbols.filament_w * w.s;
      d.insertAdjacentHTML('beforeend', `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1"><path d="${path}" fill="none" stroke="#17181B" stroke-width="${fw + .3 * u}" stroke-linejoin="round" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#E9E2D3" stroke-width="${Math.max(fw - .1 * u, .5)}" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
    }] }], { pad: .6, ax: 0 });
    D.mount(end.querySelector('.box'));
    check();
  },
};
function page(n) { window.ready = PAGES[n]().then(settle); }
