// The booklet: eight pages to leaf through ([data-book], template/page.mjs). In the document they are a list of pictures, and without this script a
// strip that moves sideways. Here they become a stapled booklet: on a wide window closed first, then double pages; on a narrow one single pages.
//
//   what lies     the pages themselves; data-at says where (left, right), the others are not seen (styles/sections.css, .book)
//   what turns    a leaf, drawn into a canvas over them as narrow strips: a sheet that bends, under the lamp at the upper right, seen from above the
//                 middle of the booklet. It takes the place of its page only while it moves
//   hands         a press on a page turns it; it can be drawn over with a finger or the mouse, and falls to the side where it is let go; arrow keys, Home and
//                 End; two keys under the booklet. Under the mouse the edge of a page lifts a little, and once, when the booklet comes into view
// Whoever asked for less motion sees the next pages at once.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const WIDE = '(min-width: 48em)';
const STRIPS = 108, BEND = 0.95, EYE = 5;           // of a leaf; rad: how far its outer edge goes before the rest, and hangs behind it as it falls; page widths
const LAMP = [0.45, 0.89], PAPER = '#E9E2D3';
const TURN = 780, BACK = 420, LIFT = 0.05;          // ms for a whole turn, ms to fall back, and how far an edge lifts
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const soft = (x) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2), out = (x) => 1 - (1 - x) ** 3;

export function initBook({ on, sound, still, near }) {
  const box = $('[data-book]'), stage = box && $('[data-book-stage]', box), list = box && $('[data-book-pages]', box);
  if (!list) return;
  const pages = $$('[data-page]', list), pics = pages.map((p) => $('img', p)), count = pages.length;
  const no = $('[data-book-no]', box), [back, next] = $$('[data-book-turn]', box);
  const canvas = Object.assign(document.createElement('canvas'), { className: 'book__leaf' }), g = canvas.getContext('2d');
  const shape = matchMedia(WIDE);
  let wide = shape.matches, at = 0, size = null, touched = false;
  // the leaf that moves. k: it lies between the states k and k + 1; p: 0 at the right, 1 at the left; how: 'turn', 'hand' (the pointer has it), 'lift'
  let leaf = null, frame = 0;
  const faces = new Map();                          // page -> its picture in the size of the page
  const last = () => (wide ? count / 2 : count - 1);
  const lying = (k) => (wide ? [2 * k - 1, 2 * k < count ? 2 * k : -1] : [-1, k]);
  const sides = (k) => (wide ? [2 * k, 2 * k + 1] : [k, -1]);        // front and back of the leaf k

  // ---- what lies there ------------------------------------------------------------------------------------------------------------------------------
  function lay(left, right) {
    pages.forEach((p, i) => { const side = i === left ? 'left' : i === right ? 'right' : null; if (side) p.dataset.at = side; else delete p.dataset.at; });
  }
  // the closed booklet lies in the middle, and moves aside while its cover opens; the shadows and the edges of the paper under the pages go with it
  function place(k, p) {
    const now = k + p, n = last(), first = clamp(now), end = clamp(now - n + 1);
    const s = stage.style;
    s.setProperty('--open', wide ? soft(first).toFixed(4) : 1);
    s.setProperty('--shut', wide ? soft(end).toFixed(4) : 0);
    s.setProperty('--left', wide ? clamp((first - 0.8) / 0.2).toFixed(3) : 0);                // the shadow of the sheets at the left, when they are about to lie
    s.setProperty('--right', wide ? clamp(1 - end / 0.2).toFixed(3) : 1);
    s.setProperty('--done', (now / n).toFixed(4));
  }
  function rest() {
    lay(...lying(at));
    place(at, 0);
    box.dataset.state = at === 0 ? 'cover' : at === last() ? 'end' : wide && at === last() / 2 ? 'middle' : 'open';
    const [l, r] = lying(at).map((i) => i + 1);
    const text = `${l > 0 && r > 0 ? `${l}–${r}` : l > 0 ? l : r} / ${count}`;
    if (no.textContent !== text) no.textContent = text;
    // a key that has just been used keeps the focus, also when there is nothing more to turn
    back.setAttribute('aria-disabled', String(at === 0)); next.setAttribute('aria-disabled', String(at === last()));
  }

  // ---- the leaf that turns --------------------------------------------------------------------------------------------------------------------------
  function measure() {
    const pw = pages[0].offsetWidth, ph = pages[0].offsetHeight;
    if (!pw || !ph) return null;
    const k = Math.min(2, devicePixelRatio || 1), room = Math.round(ph * 0.13), x0 = wide ? -pw - room : -Math.round(pw * 0.35), x1 = pw + (wide ? room : 0);
    if (size && size.pw === pw && size.ph === ph && size.k === k && size.x0 === x0) return size;
    size = { pw, ph, k, x0, y0: -room, w: x1 - x0, h: ph + 2 * room };
    canvas.width = Math.round(size.w * k); canvas.height = Math.round(size.h * k);
    Object.assign(canvas.style, { width: `${size.w}px`, height: `${size.h}px`, left: `${(wide ? pw : 0) + x0}px`, top: `${-room}px` });
    for (const f of faces.values()) f?.close?.();
    faces.clear();
    return size;
  }
  const have = (i) => i >= 0 && i < count && pics[i].complete && pics[i].naturalWidth > 0;
  function prepare() {                                    // the leaves on both sides of what is open
    if (!measure() || !('createImageBitmap' in window)) return;
    const want = new Set([at, at - 1].filter((k) => k >= 0 && k < last()).flatMap(sides).filter((i) => i >= 0));
    for (const [i, f] of faces) if (!want.has(i)) { f?.close?.(); faces.delete(i); }
    for (const i of want) if (!faces.has(i) && have(i)) {
      const of = size;
      faces.set(i, null);
      createImageBitmap(pics[i], { resizeWidth: Math.round(size.pw * size.k), resizeHeight: Math.round(size.ph * size.k), resizeQuality: 'high' })
        .then((b) => { if (of === size && faces.has(i)) faces.set(i, b); else b.close(); }, () => faces.delete(i));
    }
  }

  // The angle of the paper (0: it lies at the right, half a turn: at the left) at s, from the spine (0) to the free edge (1)
  const angle = (s, p) => clamp(Math.PI * p + BEND * Math.sin(2 * Math.PI * p) * (s - 0.35), 0, Math.PI);
  function paint(k, p) {
    const { pw, ph, k: dpr, x0, y0 } = size, ds = pw / STRIPS, f = EYE * pw, ex = wide ? 0 : pw / 2, ey = ph / 2, [front, behind] = sides(k);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(dpr, 0, 0, dpr, -x0 * dpr, -y0 * dpr);
    // the strips from the spine outward, in runs that show the same side. Every strip lies higher than the one before, so this is also the order of painting
    const runs = [];
    let X = 0, Z = 0, far = 0;
    for (let i = 0; i < STRIPS; i++) {
      const s = (i + 0.5) / STRIPS, a = angle(s, p), X2 = X + Math.cos(a) * ds, Z2 = Z + Math.sin(a) * ds, k1 = f / (f - Z), k2 = f / (f - Z2), l = ex + (X - ex) * k1, r = ex + (X2 - ex) * k2, seen = r >= l;
      if (runs.at(-1)?.seen !== seen) runs.push({ seen, strips: [] });
      // the light of the lamp on this strip, against that on a sheet that lies; and the fold at the staples
      const lit = (seen ? 1 : -1) * (Math.cos(a) - Math.sin(a) * LAMP[0] / LAMP[1]);
      runs.at(-1).strips.push({ i, l, r, k1, k2, dark: clamp((1 - lit) * 0.3, 0, 0.36) + (wide ? fold(s) : 0) });
      X = X2; Z = Z2; far = Math.min(far, X - Z * LAMP[0] / LAMP[1]);
    }
    // its shadow falls to the left, away from the lamp; it is the shadow of a sheet far outside of the canvas
    if (far < -1) {
      const off = 20000;
      g.save();
      g.shadowColor = `rgb(44 28 20 / ${(0.3 * clamp(Z / (pw * 0.4))).toFixed(3)})`; g.shadowBlur = (6 + Z * 0.13) * dpr; g.shadowOffsetX = off;
      g.fillRect(far - off / dpr, 2, -far, ph - 2);
      g.restore();
    }
    const face = (i) => (i < 0 ? null : faces.get(i) ?? (have(i) ? pics[i] : null));
    for (const { seen, strips } of runs) {
      const src = face(seen ? front : behind), W = src?.naturalWidth || src?.width, H = src?.naturalHeight || src?.height;
      for (const { i, l, r, k1, k2 } of strips) {
        const big = (k1 + k2) / 2, x = Math.min(l, r), w = Math.abs(r - l) + 0.7, y = ey - ey * big, h = ph * big;
        if (src) g.drawImage(src, (seen ? i : STRIPS - 1 - i) * W / STRIPS, 0, W / STRIPS, H, x, y, w, h); else { g.fillStyle = PAPER; g.fillRect(x, y, w, h); }
      }
      const from = strips[0].l, to = strips.at(-1).r;
      if (Math.abs(to - from) < 0.5) continue;
      const shade = g.createLinearGradient(from, 0, to, 0);
      strips.forEach(({ l, r, dark }, n) => { if (n % 3 === 0 || n === strips.length - 1) shade.addColorStop(clamp(((l + r) / 2 - from) / (to - from)), `rgb(48 32 22 / ${dark.toFixed(3)})`); });
      g.beginPath();
      for (const { l, k1 } of strips) g.lineTo(l, ey - ey * k1);
      g.lineTo(to, ey - ey * strips.at(-1).k2); g.lineTo(to, ey + ey * strips.at(-1).k2);
      for (const { l, k1 } of strips.toReversed?.() ?? [...strips].reverse()) g.lineTo(l, ey + ey * k1);
      g.fillStyle = shade; g.fill();
    }
  }
  const fold = (s) => (s < 0.025 ? 0.2 - 5.2 * s : s < 0.1 ? 0.07 * (0.1 - s) / 0.075 : 0);          // the same as in .page::after

  function show(k, p) { paint(k, p); place(k, p); }
  function take(k, p, how) {                               // the leaf k comes off its page; a leaf that is up already goes on from where it is
    cancelAnimationFrame(frame);
    if (leaf?.k !== k) {
      if (leaf) finish();
      leaf = { k, p };
      show(k, p);
      canvas.hidden = false;
      lay(lying(k)[0], lying(k + 1)[1]);
    }
    leaf.how = how; leaf.down = false;
  }
  function run(to, ms, ease, stay = false) {
    Object.assign(leaf, { from: leaf.p, to, ms, ease, stay, t0: performance.now() });
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(step);
  }
  function step(now) {
    if (!leaf || leaf.how === 'hand') return;
    const { from, to, t0, ms, k, stay, ease } = leaf, x = clamp((now - t0) / ms);
    leaf.p = from + (to - from) * ease(x);
    show(k, leaf.p);
    if (x < 1) frame = requestAnimationFrame(step); else if (!stay) finish();
  }
  function finish() {                                      // it lies: where it was going to, or where it came from
    const { k, how, to } = leaf;
    cancelAnimationFrame(frame);
    if (how === 'turn') at = k + to;
    leaf = null;
    rest();
    // the page is shown under the leaf before that goes, so that nobody sees a page that is still being unpacked
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!leaf) { canvas.hidden = true; prepare(); } }));
  }

  // one page on (1) or back (-1). A leaf that is still turning is there at once
  function go(dir) {
    touched = true;
    if (leaf?.how === 'turn') finish();
    const k = dir > 0 ? at : at - 1;
    if (k < 0 || k >= last()) { lift(0); return; }
    sound.play('page');
    if (still || !measure()) { at += dir; rest(); return; }
    take(k, dir > 0 ? 0 : 1, 'turn');
    const to = dir > 0 ? 1 : 0;
    run(to, TURN * (0.45 + 0.55 * Math.abs(to - leaf.p)), soft);
  }
  function jump(to) {
    if (leaf) finish();
    if (to === at) return;
    touched = true; at = to;
    sound.play('page');
    rest(); prepare();
  }
  // an edge lifts: side 1 the right one, -1 the left one, 0 none
  function lift(side) {
    if (still || (leaf && leaf.how !== 'lift')) return;
    const k = side > 0 ? at : side < 0 ? at - 1 : -1, can = k >= 0 && k < last() && have(sides(k)[0]);
    if (leaf && (!can || leaf.k !== k)) { if (!leaf.down) { leaf.down = true; run(leaf.k === at ? 0 : 1, 260, out); } return; }
    if (!can || (leaf && !leaf.down) || !measure()) return;
    take(k, side > 0 ? 0 : 1, 'lift');
    run(side > 0 ? LIFT : 1 - LIFT, 300, out, true);
  }

  // ---- hands ----------------------------------------------------------------------------------------------------------------------------------------
  let hand = null, dragged = false;
  const where = (e) => { const r = list.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };                 // 0..1 over the open booklet, or the page
  const side = (x) => (at === 0 ? 1 : at === last() ? -1 : x > (wide ? 0.5 : 0.36) ? 1 : -1);
  list.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (!e.button && e.isPrimary) hand = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, t: e.timeStamp, v: 0, dir: 0 };
  });
  list.addEventListener('pointermove', (e) => {
    if (hand?.id !== e.pointerId) {
      if (e.pointerType === 'mouse' && wide) { const x = where(e); lift(x > 0.72 ? 1 : x < 0.28 ? -1 : 0); }
      return;
    }
    if (!hand.dir) {
      const dx = e.clientX - hand.x;
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - hand.y)) return;
      if (leaf?.how === 'turn') finish();
      const dir = dx < 0 ? 1 : -1, k = dir > 0 ? at : at - 1;
      if (k < 0 || k >= last() || still || !measure()) { hand = null; return; }
      touched = true;
      take(k, dir > 0 ? 0 : 1, 'hand');
      Object.assign(hand, { dir, p: leaf.p, x: e.clientX, last: e.clientX, t: e.timeStamp });
      list.setPointerCapture(e.pointerId);
      box.classList.add('is-held');
      return;
    }
    hand.v = 0.6 * hand.v + 0.4 * (e.clientX - hand.last) / Math.max(1, e.timeStamp - hand.t);
    hand.last = e.clientX; hand.t = e.timeStamp;
    leaf.p = clamp(hand.p - (e.clientX - hand.x) / (size.pw * (wide ? 2 : 1.15)), 0.004, 0.996);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => { if (leaf?.how === 'hand') show(leaf.k, leaf.p); });
  });
  const drop = (e) => {
    if (hand?.id !== e.pointerId) return;
    const { dir, v } = hand;
    hand = null;
    box.classList.remove('is-held');
    if (!dir || leaf?.how !== 'hand') return;
    const p = leaf.p, to = Math.abs(v) > 0.35 ? (v < 0 ? 1 : 0) : p > 0.5 ? 1 : 0;
    if (to === (dir > 0 ? 1 : 0)) sound.play('page');
    leaf.how = 'turn';
    dragged = true;                                        // the click that follows is not a press on the page
    run(to, 160 + BACK * Math.abs(to - p), out);
  };
  list.addEventListener('pointerup', drop);
  list.addEventListener('pointercancel', drop);
  list.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !hand) lift(0); });
  list.addEventListener('click', (e) => { if (!dragged) go(side(where(e))); });
  list.addEventListener('dragstart', (e) => e.preventDefault());
  list.addEventListener('keydown', (e) => {
    const to = { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' }[e.key];
    if (!to || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (to === 'first') jump(0); else if (to === 'last') jump(last()); else go(to);
  });
  for (const b of [back, next]) b.addEventListener('click', () => go(Number(b.dataset.bookTurn)));

  // ---- the booklet is made ----------------------------------------------------------------------------------------------------------------------------
  canvas.hidden = true;
  canvas.dataset.own = '';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  box.classList.add('is-book');
  $('[data-book-keys]', box).hidden = false;
  rest();
  for (const pic of pics) pic.addEventListener('load', () => { if (!leaf) prepare(); });
  near(box, '60%', prepare);
  shape.addEventListener('change', () => {                 // turned from upright to wide: the same page stays open
    const [l, r] = lying(at), page = Math.max(l, r);
    if (leaf) finish();
    canvas.hidden = true; wide = shape.matches; at = wide ? Math.ceil(page / 2) : page; size = null;
    rest(); prepare();
  });
  let waits = 0;
  addEventListener('resize', () => { clearTimeout(waits); waits = setTimeout(() => { if (!leaf) prepare(); }, 200); }, { passive: true });
  on('lang', () => { for (const f of faces.values()) f?.close?.(); faces.clear(); });                     // other pages: they come with "load"

  // the first time it is in view, its cover lifts a little and lies down again
  if (!still) {
    const eye = new IntersectionObserver(([i]) => {
      if (i.intersectionRatio < 0.75) return;
      eye.disconnect();
      setTimeout(() => {
        if (touched || leaf || at || !have(0)) return;
        if (!measure()) return;
        take(0, 0, 'lift'); run(0.085, 520, soft, true);
        setTimeout(() => { if (leaf?.how === 'lift' && !leaf.down && !touched) { leaf.down = true; run(0, 620, soft); } }, 560);
      }, 700);
    }, { threshold: [0, 0.75] });
    eye.observe(stage);
  }
}
