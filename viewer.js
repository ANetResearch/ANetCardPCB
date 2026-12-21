// Board viewer: loads the SVG views and the component table of each revision, and provides
// hover information, selection, search, layer switches, zoom and pan.
(function () {
  'use strict';
  const root = document.getElementById('viewer');
  if (!root) return;
  const revs = JSON.parse(root.dataset.revisions);
  const stage = root.querySelector('.stage');
  const host = stage.querySelector('.svghost');
  const tip = document.getElementById('tip');
  const panel = root.querySelector('.panel');
  const search = root.querySelector('input[type=search]');
  const hits = root.querySelector('.hits');
  const sideLabel = stage.querySelector('.viewside');
  const svgCache = {};
  const dataCache = {};
  const state = { rev: revs[0].id, view: 'front', sel: null, vb: null, base: null };

  const sideName = { T: '顶层（正面）', B: '底层（背面）' };

  function fetchText(url) {
    if (!svgCache[url]) svgCache[url] = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.text(); });
    return svgCache[url];
  }
  function fetchData(id) {
    if (!dataCache[id]) dataCache[id] = fetch('boards/' + id + '.json').then(r => r.json()).then(d => {
      d.byDes = {};
      d.parts.forEach(p => { d.byDes[p.des] = p; });
      return d;
    });
    return dataCache[id];
  }

  async function show() {
    host.innerHTML = '';
    stage.querySelector('.loading').style.display = '';
    const [text, data] = await Promise.all([fetchText('boards/' + state.rev + '-' + state.view + '.svg'), fetchData(state.rev)]);
    stage.querySelector('.loading').style.display = 'none';
    host.innerHTML = text;
    const svg = host.querySelector('svg');
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    state.base = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    if (!state.vb) state.vb = state.base.slice();
    svg.setAttribute('viewBox', state.vb.join(' '));
    svg.querySelectorAll('g.c').forEach(g => {
      const p = data.byDes[g.dataset.des];
      if (p && p.moved > 0.05) g.classList.add('mv');
    });
    sideLabel.textContent = state.view === 'front' ? '正视 · 顶层在上' : '背视 · 底层在上（左右镜像）';
    applySearch();
    select(state.sel, false);
  }

  function setVB(vb) {
    state.vb = vb;
    const svg = host.querySelector('svg');
    if (svg) svg.setAttribute('viewBox', vb.join(' '));
  }

  function fmt(n, d) { return Number(n).toFixed(d === undefined ? 2 : d); }

  async function select(des, scroll) {
    host.querySelectorAll('g.c.sel').forEach(g => g.classList.remove('sel'));
    state.sel = des;
    const data = await fetchData(state.rev);
    const p = des ? data.byDes[des] : null;
    if (!p) {
      panel.innerHTML = '<p class="empty">将指针移到器件上查看信息，单击固定选择。可按位号、型号或封装搜索，例如 U1、ES7210、SW3。</p>';
      return;
    }
    host.querySelectorAll('g.c').forEach(g => { if (g.dataset.des === des) g.classList.add('sel'); });
    const rows = [
      ['器件', p.device || '—'],
      ['型号', p.mpn || '—'],
      ['厂商', p.mfr || '—'],
      ['立创编号', p.lcsc ? '<a href="https://so.szlcsc.com/global.html?k=' + encodeURIComponent(p.lcsc) + '" rel="noopener">' + p.lcsc + '</a>' : '—'],
      ['封装', p.fp],
      ['位置', fmt(p.x) + ', ' + fmt(p.y) + ' mm'],
      ['旋转', fmt(p.rot, 0) + '°'],
      ['面', sideName[p.side]],
    ];
    if (p.moved !== undefined) rows.push(['相对上一修订', p.moved > 0.005 ? fmt(p.moved) + ' mm' + (p.from && p.from[2] !== p.side ? '，换面' : '') : '未移动']);
    let h = '<h3>' + p.des + '</h3><div class="sub">' + (p.value || '') + '</div><dl>' +
      rows.map(r => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('') + '</dl>';
    if (p.kind === 'anchor' && p.reason) h += '<div class="why">定位依据：' + escapeHtml(p.reason) + '</div>';
    else if (p.kind === 'legalised') h += '<div class="why">由合法化步骤放置：在不与其他器件、禁布区和机械区域重叠的前提下，靠近原位置与同网络器件。</div>';
    else if (p.kind === 'cluster') h += '<div class="why">随所属 IC 放置：保持与 IC 引脚的相对位置，再取最近的合法位置。</div>';
    else if (p.kind === 'banded') h += '<div class="why">随屏幕下移，与所属 IC 整组移至屏幕上方。</div>';
    panel.innerHTML = h;
    if (scroll && window.innerWidth < 980) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  async function applySearch() {
    const q = search.value.trim().toLowerCase();
    const groups = host.querySelectorAll('g.c');
    if (!q) {
      stage.classList.remove('searching');
      groups.forEach(g => g.classList.remove('match'));
      hits.textContent = '';
      return;
    }
    const data = await fetchData(state.rev);
    let n = 0;
    const exact = data.byDes[search.value.trim().toUpperCase()];
    groups.forEach(g => {
      const p = data.byDes[g.dataset.des] || {};
      const hay = [g.dataset.des, p.device, p.mpn, p.value, p.fp, p.lcsc].join(' ').toLowerCase();
      const m = exact ? g.dataset.des === exact.des : hay.includes(q);
      g.classList.toggle('match', m);
      if (m) n++;
    });
    stage.classList.add('searching');
    hits.textContent = n ? n + ' 个匹配' : '无匹配';
    if (exact) select(exact.des, false);
  }

  // hover
  host.addEventListener('mousemove', async e => {
    const g = e.target.closest('g.c');
    if (!g) { tip.style.display = 'none'; return; }
    const data = await fetchData(state.rev);
    const p = data.byDes[g.dataset.des] || {};
    tip.innerHTML = '<b>' + g.dataset.des + '</b> <span>' + (p.side === 'B' ? '底层' : '顶层') + '</span><br>' +
      escapeHtml(p.mpn || p.device || g.dataset.fp) + (p.value ? ' <span>· ' + escapeHtml(p.value) + '</span>' : '');
    tip.style.display = 'block';
    const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + 'px';
    tip.style.top = (e.clientY + 16) + 'px';
  });
  host.addEventListener('mouseleave', () => { tip.style.display = 'none'; });

  // selection (ignore clicks that ended a drag)
  let down = null;
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoom')) return;
    down = { x: e.clientX, y: e.clientY, vb: state.vb.slice(), moved: false };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) < 4) return;
    down.moved = true;
    stage.classList.add('drag');
    const r = stage.getBoundingClientRect();
    const k = Math.max(down.vb[2] / r.width, down.vb[3] / r.height);
    setVB([down.vb[0] - dx * k, down.vb[1] - dy * k, down.vb[2], down.vb[3]]);
  });
  stage.addEventListener('pointerup', e => {
    if (!down) return;
    const wasDrag = down.moved;
    down = null;
    stage.classList.remove('drag');
    if (wasDrag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const g = el && el.closest && el.closest('g.c');
    select(g ? g.dataset.des : null, true);
  });

  function zoomAt(factor, cx, cy) {
    const r = stage.getBoundingClientRect();
    const [x, y, w, h] = state.vb;
    const k = Math.max(w / r.width, h / r.height);
    const ox = x + (w - r.width * k) / 2, oy = y + (h - r.height * k) / 2;
    const px = ox + (cx - r.left) * k, py = oy + (cy - r.top) * k;
    const nw = Math.min(Math.max(w * factor, state.base[2] / 12), state.base[2] * 1.5);
    const f = nw / w;
    setVB([px - (px - x) * f, py - (py - y) * f, w * f, h * f]);
  }
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
  }, { passive: false });
  stage.addEventListener('dblclick', () => setVB(state.base.slice()));
  root.querySelector('[data-zoom=in]').addEventListener('click', () => {
    const r = stage.getBoundingClientRect(); zoomAt(1 / 1.4, r.left + r.width / 2, r.top + r.height / 2);
  });
  root.querySelector('[data-zoom=out]').addEventListener('click', () => {
    const r = stage.getBoundingClientRect(); zoomAt(1.4, r.left + r.width / 2, r.top + r.height / 2);
  });
  root.querySelector('[data-zoom=reset]').addEventListener('click', () => setVB(state.base.slice()));

  // toggles
  function bindToggle(name, key) {
    root.querySelectorAll('[data-' + name + ']').forEach(b => b.addEventListener('click', () => {
      root.querySelectorAll('[data-' + name + ']').forEach(x => x.classList.toggle('on', x === b));
      state[key] = b.dataset[name];
      if (key === 'rev') { state.vb = null; }
      show();
    }));
  }
  bindToggle('rev', 'rev');
  bindToggle('view', 'view');
  root.querySelectorAll('.layers input').forEach(cb => {
    const apply = () => stage.classList.toggle(cb.dataset.cls, cb.dataset.invert ? cb.checked : !cb.checked);
    cb.addEventListener('change', apply);
    apply();
  });
  search.addEventListener('input', applySearch);
  search.addEventListener('keydown', e => { if (e.key === 'Escape') { search.value = ''; applySearch(); } });

  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get('q')) {
    search.value = params.get('q');
    root.scrollIntoView();
  }
  show();
})();
