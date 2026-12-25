// The bar: its ground follows the band under it, and the way to the list comes when no form is in view. Nothing is measured while the page moves:
// the browser tells when one of the lines is crossed.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initBar() {
  const bar = $('[data-bar]');
  if (!bar) return;
  const bands = $$('main [data-ground], footer[data-ground]');
  let seen = '', eye = null;
  const look = () => {
    const y = bar.offsetHeight + 1, now = `${y} ${innerHeight}`, there = new Set();
    if (seen === now) return;                                    // the same window as before
    seen = now; eye?.disconnect();
    // the band under the lower edge of the bar gives it its ground
    eye = new IntersectionObserver((list) => {
      for (const i of list) if (i.isIntersecting) there.add(i.target); else there.delete(i.target);
      const g = bands.find((b) => there.has(b))?.dataset.ground ?? 'paper';
      if (bar.dataset.ground !== g) bar.dataset.ground = g;
    }, { rootMargin: `-${y}px 0px ${y + 1 - innerHeight}px 0px` });
    bands.forEach((b) => eye.observe(b));
  };
  const top = document.createElement('i');                       // the first pixels of the page: out of the window as soon as somebody scrolls
  top.setAttribute('aria-hidden', 'true');
  top.dataset.own = '';
  top.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:5px;pointer-events:none';
  document.body.prepend(top);
  new IntersectionObserver(([i]) => bar.classList.toggle('is-scrolled', !i.isIntersecting)).observe(top);
  addEventListener('resize', look, { passive: true });
  look();

  const join = $('[data-bar-join]', bar), forms = $$('[data-signup]');
  if (!join || !forms.length) return;
  const inView = new Map(forms.map((f, i) => [f, i === 0]));     // the page opens with a form in view
  let joined = !!window.ANET?.joined;                            // who is on the list needs no way to it
  const show = () => join.classList.toggle('is-shown', !joined && ![...inView.values()].includes(true));
  const io = new IntersectionObserver((list) => { for (const i of list) inView.set(i.target, i.isIntersecting); show(); }, { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` });
  forms.forEach((f) => io.observe(f));
  addEventListener('anet:joined', () => { joined = true; show(); });
  addEventListener('anet:another', () => { joined = false; show(); });
  // with a mouse the field is ready to type in at once; on a touch screen the keyboard would cover the place the reader has asked for
  $('a', join)?.addEventListener('click', () => {
    if (matchMedia('(hover: hover)').matches) setTimeout(() => $('#list [name="email"]')?.focus({ preventScroll: true }), 0);
  });
}
