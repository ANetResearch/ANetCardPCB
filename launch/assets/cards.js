// The maker of life cards is a component of its own (../maker); it is loaded when it comes near.
import { $, el, root } from './base.js?v=a9948ea4';

const bench = $('.bench'), maker = $('life-card-maker');
/** What this page adds to the component: its fonts, the head that stays at the top of wide windows, and on phones a preview wide enough to cover the
    rings of the fields that pass under it. What somebody types stays in the fonts of the system, which hold every character. */
const more = `:host { font-family: var(--ui); } input, textarea { font-family: var(--sys) !important; } .lab, legend, .actions button { letter-spacing: 0; }
@media (max-width: 899px) { .stage { box-shadow: -6px 0 #E9E2D3, 6px 0 #E9E2D3; } } @media (min-width: 1100px) { .stage { top: 78px; } }`;
import(new URL(root + 'maker/maker.js', document.baseURI).href).then(() => customElements.whenDefined('life-card-maker')).then(() => {
  const s = maker.shadowRoot, until = performance.now() + 9000;
  s?.append(el('style', { text: more }));
  // It is shown when its preview has found its size, so that nothing jumps.
  let h = 0, same = 0;
  requestAnimationFrame(function look() {
    same = maker.offsetHeight === h && s?.querySelector('canvas')?.style.height ? same + 1 : 0; h = maker.offsetHeight;
    if (same > 3 || performance.now() > until) bench.classList.add('up'); else requestAnimationFrame(look);
  });
}).catch(() => bench.classList.add('up'));
export {};
