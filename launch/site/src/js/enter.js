// What comes in when the reader gets there, once, and then stands:
//   [data-rise]      words of a section: up by 20 px and out of nothing, one after the other (sections.css). Only what lies below the window when this
//                    script arrives is ever hidden; what is already well inside the window when it is noticed stands at once: nobody waits for words
//   [data-sd]        the microSD card: it lies in its slot until its picture is in view and the page rests, then it comes half out
// Readers who asked for less motion find everything as it ends.
const FOOT = 0.04, INSIDE = 0.3;           // shares of the window: the strip at its foot where nothing is noticed yet; whoever has come so far is reading already

export function initEnter({ areas, still = false }) {
  if (still || !('IntersectionObserver' in window)) return;
  const below = new Set();
  const stand = (el, nth = 0, atOnce = false) => {
    below.delete(el);
    if (atOnce) { el.style.transition = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; })); }
    el.style.setProperty('--nth', Math.min(nth, 2));
    el.classList.remove('is-below');
  };
  const words = new IntersectionObserver((list) => {
    let nth = 0;
    for (const { target: el, isIntersecting, boundingClientRect: r, rootBounds: w } of list) {
      if (isIntersecting || r.top < 0) {
        words.unobserve(el);
        if (below.has(el)) stand(el, nth++, r.top < (w ? w.bottom / (1 - FOOT) : 0) * (1 - INSIDE));
      } else if (!below.has(el)) { below.add(el); el.classList.add('is-below'); }
    }
  }, { rootMargin: `0px 0px ${-FOOT * 100}% 0px` });
  for (const el of document.querySelectorAll('[data-rise]')) words.observe(el);

  for (const el of document.querySelectorAll('[data-sd]')) {
    let looked = false;
    const eye = new IntersectionObserver(([i]) => {
      if (!looked) { looked = true; if (i.isIntersecting) eye.disconnect(); else el.classList.add('is-put'); return; }
      if (i.intersectionRatio < 0.6) return;
      eye.disconnect();
      areas.still(() => el.classList.remove('is-put'));
    }, { threshold: [0, 0.6] });
    eye.observe(el.closest('.slot') ?? el);                                  // its picture: the card itself is clipped to its slot
  }
}
