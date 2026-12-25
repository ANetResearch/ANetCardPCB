// The sounds: press an outline and hear the file itself. The display above shows it bar by bar, the bars light up while it sounds. A key has variants, a scale
// has steps: each press takes the next one, and a hand can glide over them. "Play all" is one file, the sheet follows it.
import { $, $$, el, t, root, data, calm, clock, solo, radios, say } from './base.js?v=fc948f8b';

const box = $('#sounds'), pads = $$('[data-s]', box), D = Object.fromEntries((await data('sounds.json')).map(([name, source, scale, files]) => [name, { name, source, scale, files, at: -1 }]));
const pad = Object.fromEntries(pads.map(a => [a.dataset.s, a])), order = pads.map(a => D[a.dataset.s]);

// ---- hearing. The masters themselves: fetched when a pointer comes near, unpacked when they are pressed. Eight may sound at once.
let ctx, out, sounding = [], asked = 0;
const bytes = new Map(), ready = new Map();
const fetched = f => bytes.get(f) ?? (bytes.set(f, fetch(`${root}sounds/${f}.flac`).then(r => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }).catch(e => { bytes.delete(f); throw e; })), bytes.get(f));
const unpacked = f => ready.get(f) ?? (ready.set(f, fetched(f).then(b => ctx.decodeAudioData(b)).catch(e => { ready.delete(f); throw e; })), ready.get(f));
const voice = solo(Object.assign(new EventTarget(), { paused: true, pause() { asked++; for (const x of sounding) { x.g.gain.setTargetAtTime(0, ctx.currentTime, .012); x.s.stop(ctx.currentTime + .08); } sounding = []; voice.paused = true; } }));
function open() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.threshold.value = -4; out.knee.value = 3; out.ratio.value = 16; out.attack.value = .001; out.release.value = .08; out.connect(ctx.destination); }
  ctx.resume();
}
async function strike(s, i, glide) {
  open(); show(s, i);
  const f = s.files[i], turn = ++asked;
  line.run = null; line.wait = true;
  try {
    const b = await unpacked(f[0]);
    if (turn !== asked && !glide) return;                                      // something else was asked for while this one was on its way
    voice.paused = false; voice.dispatchEvent(new Event('play'));
    const src = ctx.createBufferSource(), g = ctx.createGain(), me = { s: src, g };
    src.buffer = b; src.connect(g).connect(out); src.start();
    if (sounding.push(me) > 8) sounding.shift().s.stop();
    src.onended = () => { sounding = sounding.filter(x => x !== me); if (!sounding.length) voice.paused = true; };
    if (turn === asked) { const from = ctx.currentTime; line.wait = false; line.run = () => (ctx.currentTime - from) / b.duration; draw(); }
    const next = s.files[(i + 1) % s.files.length][0]; if (next !== f[0]) fetched(next).catch(() => {});
  } catch { line.wait = false; draw(); say(t('fail')); }
}

// ---- the display
const c = $('[data-scope]', box), g = c.getContext('2d'), nth = $('[data-nth]', box), BARS = 78, now = new Float32Array(BARS), from = new Float32Array(BARS), to = new Float32Array(BARS);
const line = { run: null, wait: false, since: 0, count: 0 };                 // run: how much of the sound is over, 0 to 1
let shown = null, nthOf = null, going = false;
function show(s, i) {
  const f = s.files[i]; s.at = i;
  if (shown !== s) {
    for (const a of pads) a.removeAttribute('aria-current');
    pad[s.name].setAttribute('aria-current', 'true');
    $('[data-name]', box).textContent = s.name; $('[data-text]', box).textContent = pad[s.name].title;
    nth.replaceChildren(...(s.files.length < 2 ? [] : s.files.map((x, k) => el('button', { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: -1, 'aria-label': t('s.nth', { n: k + 1, m: s.files.length }), style: `--h:${s.scale ? 6 + Math.round(20 * k / (s.files.length - 1)) : 12}px` }))));
    if (s.files.length > 1) { nth.setAttribute('role', 'radiogroup'); nth.setAttribute('aria-label', s.name); } else { nth.removeAttribute('role'); nth.removeAttribute('aria-label'); }
  }
  shown = s;
  for (const [k, b] of [...nth.children].entries()) { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; }
  $('[data-facts]', box).textContent = `${f[1] < 1 ? `${Math.round(f[1] * 1000)} ms` : `${f[1].toFixed(2)} s`} · ${t('s.' + s.source)}`;
  const a = $('[data-get]', box); a.href = `${root}sounds/${f[0]}.flac`; $('span', a).textContent = `${f[0]}.flac`; a.setAttribute('aria-label', `${t('s.get')} ${f[0]}.flac, ${f[2]} KB`);
  from.set(now); to.fill(0); [...f[4]].forEach((x, k) => { to[k] = parseInt(x, 36) / 35; });
  line.count = f[4].length; line.since = performance.now(); draw();
}
function paint(time) {
  const d = window.devicePixelRatio || 1, W = Math.round(c.clientWidth * d), H = Math.round(c.clientHeight * d);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const pitch = Math.max(2, Math.floor(W / BARS)), wide = Math.max(1, Math.round(pitch * .68)), unit = Math.max(1, Math.round(2 * d)), mid = Math.round(H / 2), still = calm();
  const part = line.run ? Math.min(1, line.run()) : 1; let moving = false;
  g.clearRect(0, 0, W, H); g.fillStyle = '#F6F0E4';
  for (let i = 0; i < BARS; i++) {
    const z = still ? 1 : Math.min(1, Math.max(0, (time - line.since - i * 1.6) / 190)), e = 1 - (1 - z) ** 3;
    now[i] = from[i] + (to[i] - from[i]) * e; if (z < 1) moving = true;
    const h = Math.round(now[i] * (H / 2 - unit) / unit) * unit;                                       // whole pixels of the display
    g.globalAlpha = !h ? .22 : line.wait || (line.run && i / line.count > part) ? .3 : 1;
    if (h) g.fillRect(i * pitch, mid - h, wide, 2 * h); else g.fillRect(i * pitch, mid - Math.ceil(unit / 2), wide, unit);
  }
  if (line.run && part >= 1) line.run = null;
  return moving || !!line.run;
}
function draw() { if (going) return; going = true; const step = time => { if (paint(time)) requestAnimationFrame(step); else going = false; }; requestAnimationFrame(step); }
new ResizeObserver(() => draw()).observe(c);

// ---- the hand
const near = a => { if (!navigator.connection?.saveData) { const s = D[a.dataset.s]; fetched(s.files[(s.at + 1) % s.files.length][0]).catch(() => {}); } };
const strikeNext = s => strike(s, shown === s ? (s.at + 1) % s.files.length : Math.max(0, s.at));
for (const a of pads) {
  a.setAttribute('role', 'button'); a.draggable = false; a.tabIndex = a === pads[0] ? 0 : -1;
  a.addEventListener('pointerenter', () => near(a)); a.addEventListener('focus', () => { for (const x of pads) x.tabIndex = x === a ? 0 : -1; });
  a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); strikeNext(D[a.dataset.s]); });
}
$('[data-pads]', box).addEventListener('keydown', e => {
  const i = pads.indexOf(document.activeElement); if (i < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) strikeNext(order[i]); return; }
  const r = pads[i].getBoundingClientRect(), row = up => pads.map(a => [a, a.getBoundingClientRect()]).filter(([, b]) => (up ? b.bottom <= r.top + 2 : b.top >= r.bottom - 2)).sort(([, a], [, b]) => (up ? b.top - a.top : a.top - b.top) || Math.abs(a.left - r.left) - Math.abs(b.left - r.left))[0]?.[0];
  const a = { ArrowRight: () => pads[i + 1], ArrowLeft: () => pads[i - 1], ArrowDown: () => row(false), ArrowUp: () => row(true), Home: () => pads[0], End: () => pads.at(-1) }[e.key]?.();
  if (a) { e.preventDefault(); a.focus(); }
});
radios(nth, () => {});                                                        // the arrow keys go from step to step
nth.addEventListener('focusin', e => { const i = [...nth.children].indexOf(e.target); if (i >= 0 && i !== shown.at && nthOf === null) strike(shown, i, true); });
const under = e => { const r = nth.children[0]?.getBoundingClientRect(); return r && Math.max(0, Math.min(nth.children.length - 1, Math.floor((e.clientX - r.left) / r.width))); };
nth.addEventListener('pointerdown', e => { const i = under(e); if (i === undefined || e.button) return; e.preventDefault(); nth.setPointerCapture(e.pointerId); nthOf = i; strike(shown, i, true); });
nth.addEventListener('pointermove', e => { if (nthOf === null) return; const i = under(e); if (i !== nthOf) { nthOf = i; strike(shown, i, true); } });
for (const k of ['pointerup', 'pointercancel']) nth.addEventListener(k, () => { nthOf = null; });

// ---- a sign whose lines become the lines of another
const SIGN = { play: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z', stop: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z', get: 'M12 3v12M7 10l5 5 5-5M4 20h16', done: 'M4 12l5 5M9 17L20 6M9 17L20 6' };
const points = d => d.split(/(?=M)/).map(x => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', x); const n = p.getTotalLength(); return Array.from({ length: 33 }, (_, i) => { const q = p.getPointAtLength(n * i / 32); return [q.x, q.y]; }); });
function become(svg, name) {
  const p = $('path', svg), was = svg.dataset.sign, turn = svg.turn = (svg.turn || 0) + 1; svg.dataset.sign = name;
  if (was === name) return;
  if (calm()) { p.setAttribute('d', SIGN[name]); return; }
  const a = points(SIGN[was]), b = points(SIGN[name]), t0 = performance.now();
  const step = time => {
    if (svg.turn !== turn) return;
    const z = Math.min(1, Math.max(0, (time - t0) / 240)), e = z < .5 ? 4 * z ** 3 : 1 - (2 - 2 * z) ** 3 / 2;
    p.setAttribute('d', z < 1 ? a.map((l, i) => 'M' + l.map(([x, y], k) => `${(x + (b[i][k][0] - x) * e).toFixed(2)} ${(y + (b[i][k][1] - y) * e).toFixed(2)}`).join('L')).join('') : SIGN[name]);
    if (z < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
let shut;
$('[data-get]', box).addEventListener('click', e => { const s = $('.sign', e.currentTarget); become(s, 'done'); clearTimeout(shut); shut = setTimeout(() => become(s, 'get'), 1400); });

// ---- all of them, one after the other
const tape = solo(new Audio()), all = $('[data-all]', box), left = $('[data-left]', box), whole = left.textContent, word = $('[data-word]', all), words = word.textContent;
const reel = order.flatMap(s => s.files.map((f, i) => [f[3], s, i])).sort((a, b) => a[0] - b[0]);
let track = -1;
tape.preload = 'none';
function follow() {
  if (tape.paused) return;
  let k = track; const at = tape.currentTime; while (k + 1 < reel.length && reel[k + 1][0] <= at + .02) k++;
  if (k !== track && k >= 0) { track = k; const [start, s, i] = reel[k], long = s.files[i][1]; line.wait = false; line.run = () => (tape.currentTime - start) / long; show(s, i); }
  left.textContent = clock(Math.max(0, (tape.duration || 0) - at)); requestAnimationFrame(follow);
}
all.addEventListener('click', () => { if (!tape.paused) { tape.pause(); return; } if (!tape.src) tape.src = `${root}sounds/preview.mp3`; tape.currentTime = 0; track = -1; tape.play().catch(() => say(t('fail'))); });
tape.addEventListener('play', () => { become($('.sign', all), 'stop'); word.textContent = t('stop'); requestAnimationFrame(follow); });
tape.addEventListener('pause', () => { become($('.sign', all), 'play'); word.textContent = words; left.textContent = whole; line.run = null; draw(); });

show(order[0], 0);
export {};
