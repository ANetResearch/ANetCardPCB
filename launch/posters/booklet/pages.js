// The eight pages of the page's own booklet. Drawing (Dwg, sheet, bigScreen, slot, frame) is ../manual/manual.js.
document.documentElement.lang = ZH ? 'zh' : 'en'; document.documentElement.dataset.tongue = TONGUE;
const hint = (tab, body, cls = '') => el('div', 'hint ' + cls, `<span class="tab">${tab}</span>${body}`);
const start = (n, cls, lead) => { const b = frame(n, '', lead); document.body.dataset.page = n; if (cls) b.classList.add(cls); return b; };

// something of our own in the window of the display (as Dwg.screen() places a picture there)
function glass(d, dw, view, html) {
  const op = J.symbols.opening, o = (() => { const r = dw.rect(dw.item(view)); return dw.C([r[0], r[1]]); })();
  const P = q => { const c = dw.C(dw.P(view, [q[0], q[1], 3.9])); return [c[0], c[1]]; };
  const pts = op[0].map(P), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), l = Math.min(...xs), t = Math.min(...ys), r = Math.max(...xs), b = Math.max(...ys);
  const path = rounded(pts.map(p => [p[0] - l, p[1] - t]), op[1].map(v => v * dw.s));
  d.append(el('div', 'glass', html, `left:${l}px;top:${t}px;width:${r - l}px;height:${b - t}px;clip-path:path('${path}')`)); return o;
}
const WAVE = [.18, .3, .55, .34, .7, 1, .62, .86, .4, .66, .92, .5, .3, .58, .26, .14];

Object.assign(PAGES, {
  async 1() {
    await need('stand', 'symbols');
    const t = T.p1, pg = el('div', 'poster pg cover'); document.body.dataset.page = 1;
    pg.innerHTML = `<div class="band"><p class="pre">${T.product}</p><h1>${br(t.h)}</h1><p class="sub">${t.sub}</p></div><div class="box"></div><div class="press">${slot(t.slot)}</div>
      <div class="foot"><img class="mark" src="/art/wordmark-light.svg"><p class="read">${t.read}</p></div>`;
    document.body.append(pg);
    await document.fonts.ready;
    new Dwg([{ v: 'stand', crop: 'bbox', tint: { a: 'solid-wine', b: 'solid-wine', dpad: 'scr ink t20' }, persp: 'stand-' + L }], { pad: 1, ay: .5 }).mount(pg.querySelector('.box'));
  },
  async 2() {
    await need('front', 'top', 'bottom', 'left', 'right', 'symbols');
    const body = start(2), box = el('div', 'box'); body.append(box);
    const lg = el('ol', 'legend parts'); T.p2.parts.forEach((p, i) => lg.append(el('li', '', `<span class="cn">${i + 1}</span><span>${p}</span>`))); body.append(lg);
    await document.fonts.ready;
    const D = new Dwg(sheet(4.6, undefined, { front: { a: 'solid-wine', b: 'solid-wine', lens: 'scr ink t20' } }), { pad: 1 });
    const F = 'front', top = 55.76, edge = -3.2, B = (x, y) => D.P(F, [x, y]);
    D.mark(1, [[F, [44, 37]]], B(37, 49.4), { inside: true })
      .mark(2, [[F, [39.75, 18.15]]], B(32.2, 12.6), { inside: true }).mark(2, [[F, [78.5, 44]]], B(84, 51), { inside: true })
      .mark(3, [[F, [15.4, 26.6]]], B(8.2, 37), { inside: true })
      .mark(4, [[F, [79.6, 19.8]]], B(84.2, 30), { inside: true }).mark(5, [[F, [66.2, 14.1]]], B(71, 29.6), { inside: true })
      .mark(6, [[F, [43.76, 9.2]], [F, [51.74, 9.2]]], B(47.75, 13.6), { inside: true })
      .mark(7, [['top', [41.81, top, edge]]], { d: [0, -10.5] }).mark(8, [['top', [19, top, edge]]], { d: [0, -10.5] })
      .mark(9, [['top', [67.67, top, edge]]], { d: [0, -10.5] }).mark(10, [['top', [4.1, 50.4, edge]]], { d: [-3.5, -10.5] })
      .mark(11, [['left', [-1.79, 28.956, -2.2]]], { d: [-9.5, 0] }).mark(12, [['right', [87.38, 28.46, -3.2]]], { d: [9.5, 0] })
      .mark(13, [['bottom', [7.8, -1.79, edge]]], { d: [0, 10.5] }).mark(13, [['bottom', [77.79, -1.79, edge]]], { d: [0, 10.5] });
    D.mount(box); check();
  },
  async 3() {
    await need('front', 'symbols');
    const t = T.p3, body = start(3), cols = el('div', 'steps');
    t.steps.forEach(([h, d], i) => cols.append(el('div', 'step', `<div class="box"></div><div class="txt"><h2><span class="no">${i + 1}</span><span>${br(h)}</span></h2><p class="t">${br(d)}</p></div>`)));
    body.append(cols, hint(t.tab, t.tips.map(([a, b]) => `<p class="t"><b>${a}</b><br>${b}</p>`).join(''), 'tips'));
    await document.fonts.ready;
    const boxes = cols.querySelectorAll('.box'), F = 'front', crop = [[29.2, 3.4], [66.2, 53.4]];          // three panels of one scale, as tall as the room allows
    new Dwg([{ v: F, crop: [[51.8, 3.4], [88.8, 53.4]], clip: true, tint: { a: 'solid-wine', b: 'scr ink t20' }, after: [(d, w) => press(d, w, F, [77.27, 16.84, 5])] }], { pad: 0, ax: 0, ay: 1, clip: true }).mount(boxes[0]);
    new Dwg([{ v: F, crop, clip: true, after: [(d, w) => glass(d, w, F, `<i class="wave">${WAVE.map(v => `<b style="height:${v * 100}%"></b>`).join('')}</i>`)] }], { pad: 0, ax: 0, ay: 1, clip: true }).mount(boxes[1]);
    new Dwg([{ v: F, crop, clip: true, after: [(d, w) => glass(d, w, F, `<i class="page"><b>${t.page[0]}</b>${t.page[1]}</i>`)] }], { pad: 0, ax: 0, ay: 1, clip: true }).mount(boxes[2]);
    check();
  },
  async 4() {
    const t = T.p4, body = start(4), ol = el('ol', 'qs');
    t.q.forEach((q, i) => ol.append(el('li', '', `<span class="no">${i + 1}</span><span class="q">${br(q)}</span><span class="tick"></span>`)));
    body.append(ol, hint(t.tip[0], `<p class="t">${br(t.tip[1])}</p>`, 'soft'));
    await document.fonts.ready; check();
  },
  async 5() {
    await need('standr', 'symbols');
    const t = T.p5, body = start(5), box = el('div', 'box'); body.append(box, el('p', 'out', t.out), hint(t.tip[0], `<p class="t">${br(t.tip[1])}</p>`));
    await document.fonts.ready;
    new Dwg([{ v: 'standr', crop: 'bbox', tint: { tf: 'scr wine t50', a: 'scr ink t20', b: 'scr ink t20' }, after: [(d, w) => {
      const u = U(), a = w.C(w.P('standr', 'tf')), b = w.C(w.P('standr', 'tfslot'));
      const vx = b[0] - a[0], vy = b[1] - a[1], vl = Math.hypot(vx, vy), nx = vx / vl, ny = vy / vl;           // into the slot
      const s0 = [a[0] - nx * 8.4 * u, a[1] - ny * 8.4 * u], s1 = [a[0] - nx * 1.2 * u, a[1] - ny * 1.2 * u], hw = 1.5 * u;
      const head = `M${s1[0] - ny * hw - nx * hw * 1.6} ${s1[1] + nx * hw - ny * hw * 1.6}L${s1[0] + ny * hw - nx * hw * 1.6} ${s1[1] - nx * hw - ny * hw * 1.6}L${s1[0]} ${s1[1]}Z`;
      d.insertAdjacentHTML('beforeend', `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1">
        <line x1="${s0[0]}" y1="${s0[1]}" x2="${s1[0] - nx * hw * 1.4}" y2="${s1[1] - ny * hw * 1.4}" stroke="#17181B" stroke-width="${.55 * u}"/><path d="${head}" fill="#17181B"/>
        <line x1="${a[0] + 8 * u}" y1="${a[1] + 1.8 * u}" x2="${a[0] + 1.6 * u}" y2="${a[1] + 4.6 * u}" stroke="#17181B" stroke-width="${.2 * u}"/><circle cx="${a[0] + 1.6 * u}" cy="${a[1] + 4.6 * u}" r="${.46 * u}" fill="#17181B"/></svg>`);
      d.append(el('span', 'lbl', t.push, `left:${s0[0] - 1.8 * u}px;top:${s0[1] + 1.2 * u}px;transform:translate(-100%,-50%)`), el('span', 'lbl', t.tf, `left:${a[0] + 8.8 * u}px;top:${a[1] - .2 * u}px`));
    }] }], { pad: 1, padT: 9 }).mount(box);
    check();
  },
  async 6() {
    await need('front', 'symbols');
    const t = T.p6, body = start(6), box = el('div', 'box'); body.append(box);
    const lg = el('ol', 'legend four'); t.marks.forEach((p, i) => lg.append(el('li', '', `<span class="cn">${i + 1}</span><span>${p}</span>`)));
    body.append(lg, hint(t.tip[0], t.tip[1].map(r => `<p class="t li">${r}</p>`).join('')));
    await document.fonts.ready;
    bigScreen(box, `ui-ask-${L}.png`, [[1, 30, 60, 'l'], [2, 1252, 58, 'r'], [3, 30, 300, 'l'], [4, 1250, 530, 'r']]);
    check();
  },
  async 7() {
    const t = T.p7, body = start(7);
    body.append(el('table', 'tb', `<tbody>${t.rows.map(([a, b]) => `<tr><td class="t">${br(a)}</td><td class="t">${br(b)}</td></tr>`).join('')}</tbody>`), hint(t.tip[0], `<p class="t">${br(t.tip[1])}</p>`));
    await document.fonts.ready; check();
  },
  async 8() {
    await need('back', 'symbols');
    const t = T.p8, body = start(8), log = el('div', 'log');
    for (let n = 1; n <= 5; n++) log.append(el('div', 'ln', `${slot(t.slot(n))}${t.fields.map(f => `<span class="f"><i>${n === 1 ? f : ''}</i></span>`).join('')}`));
    const end = el('div', 'end', `<div class="box"></div><p class="last">${br(t.end)}</p>`); body.append(log, end);
    await document.fonts.ready;
    new Dwg([{ v: 'back', after: [(d, w) => {
      const u = U(), path = J.symbols.cross.map(pl => pl.map((q, i) => { const c = w.C(w.P('back', [q[0], q[1], -7.1])); return `${i ? 'L' : 'M'}${c[0].toFixed(1)} ${c[1].toFixed(1)}`; }).join('')).join('');
      const fw = J.symbols.filament_w * w.s, line = (c, sw) => `<path d="${path}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
      d.insertAdjacentHTML('beforeend', `<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1">${line('#17181B', fw + .34 * u)}${line('#E9E2D3', Math.max(fw - .1 * u, .3 * u))}</svg>`);
    }] }], { pad: .6, ax: 0 }).mount(end.querySelector('.box'));
    check();
  },
});
