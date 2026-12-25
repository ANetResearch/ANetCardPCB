// The main film in the place of the key visual, its chapters as a length of tape, and the four years at one table.
import { $, $$, el, t, root, lang, solo, say, radios, calm } from './base.js?v=80a1e72e';

const stage = $('[data-stage]'), parts = $$('.tape li'), spans = parts.map(li => +li.style.getPropertyValue('--s'));
const from = spans.map((_, i) => spans.slice(0, i).reduce((a, b) => a + b, 0));
let v, raf;

function draw() {
  const s = v ? v.currentTime : 0;
  parts.forEach((li, i) => {
    const x = Math.min(1, Math.max(0, (s - from[i]) / spans[i]));
    li.style.setProperty('--at', v ? x.toFixed(4) : 0);
    li.classList.toggle('on', !!v && s >= from[i] && (s < from[i] + spans[i] || i === parts.length - 1));
  });
  if (v && !v.paused) raf = requestAnimationFrame(draw);
}
export function leave() {
  if (!v) return;
  const back = stage.contains(document.activeElement);
  v.pause(); v.removeAttribute('src'); v.load(); v.remove(); v = null; $('.leave', stage)?.remove(); cancelAnimationFrame(raf); draw();
  if (back) $('.play', stage).focus({ preventScroll: true });
}
/** Plays the main film with sound from a moment; upright windows get the upright cut. */
export function play(at = 0) {
  const tall = stage.clientHeight > stage.clientWidth, src = `${root}films/save-60-${lang}-${tall ? '9x16' : '16x9'}.mp4`;
  if (!v) {
    v = solo(el('video', { controls: true, playsinline: true, preload: 'auto', 'aria-label': t('film.label') }));
    v.playsInline = true;
    for (const n of ['play', 'pause', 'seeked', 'timeupdate']) v.addEventListener(n, () => { cancelAnimationFrame(raf); draw(); });
    v.addEventListener('ended', () => setTimeout(() => v?.ended && leave(), 900));
    v.addEventListener('error', () => { if (v?.src) { leave(); say(t('film.error')); } });
    v.src = src;
    stage.append(v, el('button', { type: 'button', class: 'leave', text: t('film.leave'), onclick: leave }));
  }
  const seek = () => { if (at || v.currentTime > .3) v.currentTime = at; };
  if (v.readyState) seek(); else v.addEventListener('loadedmetadata', seek, { once: true });
  v.play().catch(() => {});
  const r = stage.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight + 40) stage.scrollIntoView({ block: tall ? 'start' : 'center', behavior: calm() ? 'auto' : 'smooth' });
  v.focus({ preventScroll: true });
}
for (const b of $$('[data-play]')) b.addEventListener('click', () => play(+b.dataset.play));
stage.addEventListener('keydown', e => { if (e.key === 'Escape' && v) leave(); });

// The states that are not up are fetched when their place comes into the window.
const come = new IntersectionObserver(es => { for (const x of es) if (x.isIntersecting) { come.unobserve(x.target); x.target.closest('.frames').classList.add('ready'); } }, { threshold: .7 });
for (const f of $$('[data-frames] .screen')) come.observe(f);

/** One place, several states: a window with options, pictures from one camera, and what was said. */
for (const f of $$('[data-frames]')) radios($('.window', f), b => {
  f.classList.add('ready');
  for (const x of $$('.screen img, .told', f)) x.classList.toggle('on', x.dataset.f === b.dataset.f);
});
