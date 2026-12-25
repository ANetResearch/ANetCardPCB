// When the pictures of the page come. In the document all but the first are loading="lazy", so the page is complete without this script; with it they
// are there before the reader is. Places come from the browser (IntersectionObserver); once, for the order of ahead(), they are read at rest.
//
//   near       a picture whose place is less than one and a half windows away is fetched at once and decoded, so that this is done when it comes into
//              view. On phones the photographs of the strip come with the strip, from left to right
//   ahead()    when the first screen has what it needs: all others, one after the other, the nearest to the reader first. Not for readers who save data.
//              The promise is kept when all are there
//   late       a picture that is not there when its place comes into view: the place shows its tone (template/pictures.mjs), and the picture comes in over
//              it softly (.is-late, sections.css). A picture that is in time is simply there. Those of a [data-together] come as one
//   missing    it did not come: its words stand in its place (.is-missing), and it is asked for again when the line is back
//
//   const loader = initLoader({ idle, light });       light: the reader saves data
//   loader.near(el, '100%', f)                        f() once, as soon as el is less than a window away
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NEAR = '150%', STRIP = '(max-width: 37.49em)';
const there = (img) => img.complete && img.naturalWidth > 0;

export function near(el, margin, f) {
  const eye = new IntersectionObserver((list) => { if (list.some((i) => i.isIntersecting)) { eye.disconnect(); f(); } }, { rootMargin: `${margin} 0px` });
  eye.observe(el);
}

export function initLoader({ idle, light = false }) {
  const pics = $$('main img[loading="lazy"]');
  const asked = new Map();

  // asks for a picture. The promise is kept when it is there, or when it is clear that it does not come
  const ask = (img, low = false) => {
    if (!asked.has(img)) {
      asked.set(img, there(img) ? Promise.resolve() : new Promise((ok) => { for (const type of ['load', 'error']) img.addEventListener(type, ok, { once: true }); }));
      if (low) img.fetchPriority = 'low';
      img.loading = 'eager';
    }
    return asked.get(img);
  };
  const ready = (img) => ask(img).then(() => img.decode()).catch(() => {});

  const soon = new IntersectionObserver((list) => {
    for (const i of list) if (i.isIntersecting) { soon.unobserve(i.target); ready(i.target); }
  }, { rootMargin: `${NEAR} 0px` });
  const seen = new IntersectionObserver((list) => {
    for (const { target: img, isIntersecting } of list) {
      if (!isIntersecting) continue;
      const box = img.closest('[data-together]'), its = box ? $$('img', box) : [img];
      for (const i of its) seen.unobserve(i);
      if (its.every(there)) continue;
      for (const i of its) i.classList.add('is-late');
      Promise.all(its.map(ready)).then(() => { for (const i of its) i.classList.remove('is-late'); });
    }
  });
  for (const img of pics) {
    soon.observe(img); seen.observe(img);
    img.addEventListener('error', () => img.classList.add('is-missing'));
    img.addEventListener('load', () => img.classList.remove('is-missing'));
  }
  for (const wall of $$('[data-wall]')) near(wall, NEAR, async () => { if (matchMedia(STRIP).matches) for (const img of $$('img', wall)) await ready(img); });
  addEventListener('online', () => { for (const img of pics) if (img.classList.contains('is-missing')) img.src = img.getAttribute('src'); });

  // the nearest first, above and below; what is not displayed (the other colours beside the form) is left to the browser
  let all = null;
  async function ahead() {
    if (light) return;
    const far = await idle(() => pics.filter((img) => !there(img)).map((img) => [img, img.getBoundingClientRect()]).filter(([, r]) => r.width).map(([img, r]) => [img, Math.abs(r.top)]));
    for (const [img] of far.sort((a, b) => a[1] - b[1])) if (!there(img)) await idle(() => ask(img, true));
  }
  return { near, ahead: () => (all ??= ahead()) };
}
