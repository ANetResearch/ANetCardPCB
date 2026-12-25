// The pictures of the page: <picture> with AVIF and, for the few browsers that do not read it, one WebP; its room, and what stands there until it has come.
//   img      the record from build.mjs: { width, height, variants: [{ fmt, w, url }], tone: [3 colours, left to right] | null, narrow: { … } | null }
//   sizes    the width at which it is shown; for a picture that is cut (object-fit: cover), the width it would have uncut
//   toned    false: nothing stands in its place (the posters: transparent, on the ground of their band)
//   narrow   [media, sizes]: in such windows the cut of the picture that build.mjs has made for them (img.narrow) is shown instead
// Every picture but the first one is loading="lazy": without scripts the browser fetches it when the reader comes near; with them js/loader.js
// does, in the order of reading. Its room is reserved by width and height and by the layout.
import { attrs } from './parts.mjs';

const avif = (img, sizes, media = null) => `<source${attrs({ media, type: 'image/avif', srcset: img.variants.filter((v) => v.fmt === 'avif').map((v) => `${v.url} ${v.w}w`).join(', '), sizes })}>`;
const webp = (img) => img.variants.find((v) => v.fmt === 'webp').url;

// Two pixels for each of the page are enough for a picture, also where the screen has three: there it asks for two thirds of the width.
// sizes: [[media, width], …] as in the attribute, the last one without media; width: "46vw + 185px" or "106vw"
export const capped = (sizes, k = 1) => {
  const w = (e, f) => (k * f === 1 ? (/[+-]/.test(e) ? `calc(${e})` : e) : `calc((${e}) * ${+(k * f).toFixed(4)})`);
  return sizes.map(([media, e]) => (media ? `${media} ${w(e, 1)}` : `(min-resolution: 2.5dppx) ${w(e, 2 / 3)}, ${w(e, 1)}`)).join(', ');
};

export function picture(img, { alt = '', sizes = '100vw', cls = '', imgCls = '', priority = false, toned = true, narrow = null, data = {} } = {}) {
  const cut = narrow && img.narrow, tone = toned && img.tone ? `--tone:linear-gradient(90deg,${img.tone.join(',')})` : null;
  const imgA = {
    class: ['pic__img', imgCls].filter(Boolean).join(' '), src: webp(img), width: img.width, height: img.height, alt,
    decoding: 'async', loading: priority ? null : 'lazy', fetchpriority: priority ? 'high' : null,
  };
  return `<picture${attrs({ class: ['pic', cls].filter(Boolean).join(' '), ...data, style: [tone, data.style].filter(Boolean).join(';') || null })}>`
    + (cut ? `${avif(cut, narrow[1], narrow[0])}<source${attrs({ media: narrow[0], type: 'image/webp', srcset: webp(cut) })}>` : '')
    + `${avif(img, sizes)}<img${attrs(imgA)}></picture>`;
}
