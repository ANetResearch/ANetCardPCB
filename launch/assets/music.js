// The track list: one player, the line under a title shows how far it has come and can be pressed to go there. And the tune, note by note.
import { $, $$, solo, clock, say, t } from './base.js?v=fc948f8b';

const list = $('[data-tracks]'), a = solo(new Audio());
let now;
a.preload = 'none';
const line = () => { if (now) { now.style.setProperty('--at', a.duration ? a.currentTime / a.duration : 0); if (a.currentTime) $('.num', now).textContent = clock(a.currentTime); } };
function off() { if (!now) return; now.setAttribute('aria-pressed', 'false'); now.classList.remove('on'); }
for (const b of $$('button', list)) {
  b.dataset.time = $('.num', b).textContent;
  b.addEventListener('click', e => {
    const bar = $('i', b).getBoundingClientRect(), hit = e.clientY >= bar.top - 8 && e.detail && now === b && !a.paused;
    if (hit && a.duration) { a.currentTime = Math.max(0, Math.min(1, (e.clientX - bar.left) / bar.width)) * a.duration; return; }
    if (now === b && !a.paused) { a.pause(); return; }
    if (now !== b) { if (now) { off(); now.style.setProperty('--at', 0); $('.num', now).textContent = now.dataset.time; } now = b; a.src = b.dataset.src; }
    a.play().catch(() => say(t('fail')));
  });
}
a.addEventListener('play', () => { now.setAttribute('aria-pressed', 'true'); now.classList.add('on'); });
a.addEventListener('pause', off);
a.addEventListener('timeupdate', line);
a.addEventListener('ended', () => { off(); now.style.setProperty('--at', 0); $('.num', now).textContent = now.dataset.time; now = null; });

// The tune as it is drawn: what she sang sounds as from an old tape; then she forgets; the last three notes are clear.
const STEPS = [0, 2, 4, 5, 7, 9], BEAT = .5, GAP = 1.3, figure = $('.tune'), button = $('[data-tune]'), notes = $$('rect', figure), names = $$('text', figure), words = button.textContent;
const voice = solo(Object.assign(new EventTarget(), { paused: true, pause: () => stop() }));
let ctx, timers = [], sound;
function stop() {
  timers.forEach(clearTimeout); timers = []; voice.paused = true;
  sound?.gain.setTargetAtTime(0, ctx.currentTime, .02); sound = null;
  figure.classList.remove('sings'); for (const x of [...notes, ...names]) x.classList.remove('sung');
  button.textContent = words;
}
function sing() {
  ctx ??= new AudioContext(); ctx.resume();
  voice.paused = false; voice.dispatchEvent(new Event('play'));
  const out = sound = new GainNode(ctx, { gain: .16 }), tape = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 950, Q: .8 });
  out.connect(ctx.destination); tape.connect(out);
  let at = .1;
  notes.forEach((r, i) => {
    const hers = r.classList.contains('hers'), long = i % 7 === 6 ? 2 : 1, start = at += hers && !notes[i - 1].classList.contains('hers') ? GAP : 0, from = ctx.currentTime + start, to = from + BEAT * long * .92;
    const o = new OscillatorNode(ctx, { type: 'square', frequency: 523.25 * 2 ** (STEPS[+r.dataset.n] / 12) }), g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, from); g.gain.linearRampToValueAtTime(hers ? .55 : 1, from + .012); g.gain.setTargetAtTime(hers ? .3 : .5, from + .02, .12); g.gain.setTargetAtTime(0, to - .05, .025);
    o.connect(g).connect(hers ? out : tape); o.start(from); o.stop(to + .2);
    timers.push(setTimeout(() => { r.classList.add('sung'); names[i].classList.add('sung'); }, start * 1000));
    at += BEAT * long;
  });
  timers.push(setTimeout(stop, at * 1000 + 700));
  figure.classList.add('sings'); button.textContent = t('stop');
}
button.addEventListener('click', () => voice.paused ? sing() : stop());
export {};
