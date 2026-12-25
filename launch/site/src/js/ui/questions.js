// A question unfolds to its answer: Accordion, transitions.dev. <details> opens and closes without a script, at once; here the height is walked,
// from wherever it stands: a second press in the middle turns it round.
import { setSign } from './signs.js';
import { ms, curve, still } from './time.js';

export function initQuestions() {
  for (const box of document.querySelectorAll('[data-qa]')) {
    const key = box.querySelector('summary'), panel = box.querySelector('[data-qa-panel]'), sign = key.querySelector('.sign');
    let open = box.open, way = null;
    const show = () => setSign(sign, open ? 'minus' : 'plus');
    show();
    box.dataset.qa = 'on';                                               // from here on the sign changes by itself (controls.css)
    key.addEventListener('click', (e) => {
      e.preventDefault();
      const from = box.open ? panel.offsetHeight : 0, light = way ? getComputedStyle(panel).opacity : open ? 1 : 0;
      open = !open;
      show();
      way?.cancel();
      way = null;
      box.open = true;
      const to = open ? panel.offsetHeight : 0, time = ms('--duration-fast');
      if (still() || !time) { box.open = open; return; }
      way = panel.animate({ height: [`${from}px`, `${to}px`], opacity: [light, open ? 1 : 0], overflow: ['clip', 'clip'] }, { duration: time, easing: curve('--ease-smooth-out') });
      way.onfinish = () => { way = null; box.open = open; };
    });
    // opened by the browser: a search in the page, a link to a passage
    box.addEventListener('toggle', () => { if (!way && box.open !== open) { open = box.open; show(); } });
  }
}
