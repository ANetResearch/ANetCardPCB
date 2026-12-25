// Small pieces of markup shared by the page templates. Every function returns an HTML string.
// Text always arrives already escaped from ctx.t / ctx.ta (see build.mjs); attributes are escaped here.

export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const attrs = (o = {}) => Object.entries(o)
  .filter(([, v]) => v !== false && v != null)
  .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join('');

// Large type is hung by the ink of its first letter: the left margin of that letter on the headline weight of Inter, in
// thousandths of an em (measured on the drawn glyphs at weight 770). Letters with a stem have 49.
const LSB = { A: 4, 'À': 4, V: 4, W: 4, X: 4, Y: 4, T: 21, Z: 26, C: 27, G: 27, O: 27, Q: 27, J: 27, S: 33, '¿': 40, '«': 30 };
export const hang = (html) => ` style="--lsb:${((LSB[String(html).replace(/<[^>]+>/g, '').trim()[0]] ?? 49) / 1000).toFixed(3)}"`;
// A headline (cls: h1, h2, word) with its first letter hung.
export const headline = (tag, cls, html, a = {}) => `<${tag} class="${cls}"${hang(html)}${attrs(a)}>${html}</${tag}>`;

// Two or three short sentences: the line breaks between them when it can (type.css, .sent).
export const sentences = (html) => String(html).split(/(?<=[.!?…»]) +/).map((s) => `<span class="sent">${s}</span>`).join(' ');
// A sentence of short clauses ("What works, what is designed, what is still to do."): the line breaks after a comma.
export const clauses = (html) => String(html).split(/(?<=,) +/).map((s) => `<span class="sent">${s}</span>`).join(' ');

// A short last sentence ("Not made yet.") stays in one piece.
export const whole = (html) => String(html).replace(/(?<=[.!?…»]) +([^.!?…<>]{3,24}[.!?…])$/u, ' <span class="sent">$1</span>');

// No line ends with a one-letter word, nor with a short word that begins a sentence: "a", "à", "y", "o" hold on to the next
// word, the names of the keys (A, B) to the word before them ("Hold A"), a title to its name ("Mrs. Ortiz"); the name of the
// product, "Hong Kong" and the end of the company's name stay in one piece.
// text: plain text or the text of the copy files, before it becomes HTML.
export const bind = (text) => String(text)
  .replace(/ANet Card/g, 'ANet\u00A0Card').replace(/Hong Kong/g, 'Hong\u00A0Kong').replace(/\(HK\) Limited/g, '(HK)\u00A0Limited')
  .replace(/(revision|révision|revisión) (?=R\d)/g, '$1\u00A0')
  .replace(/(^|[\s\u00A0(“«¿¡"'’])([aàyoeu]|I) (?=\S)/gu, '$1$2\u00A0')
  .replace(/(^|[.!?…»”] )(\p{Lu}\p{Ll}?) (?=\p{Ll})/gu, '$1$2\u00A0')
  .replace(/([\p{L},;]) ([AB])(?=[\s.,;:!?)»”]|$)/gu, '$1\u00A0$2')
  .replace(/(^|[\s\u00A0])(Mrs?\.|Ms\.|Mme|Mlle|doña|don) (?=\p{Lu})/gu, '$1$2\u00A0');

// The round berry key in its groove, with its label. tag: 'button' or 'a'.
// size: 'sm' (bar), 'md' (form), 'lg' (hero). letter: 'A' or 'B' (key--letter prints the letter on the case under the key).
export function key({ tag = 'button', label, size = 'md', letter = 'A', cls = '', labelAttrs = {}, ...rest }) {
  const a = { class: `key key--${size} key--${letter.toLowerCase()}${cls ? ' ' + cls : ''}`, ...rest };
  if (tag === 'button' && !a.type) a.type = 'button';
  return `<${tag}${attrs(a)}><span class="key__well" aria-hidden="true"><span class="key__cap"></span></span>`
    + `<span class="key__label"${attrs(labelAttrs)}>${label}</span></${tag}>`;
}

// The save slot tag in the pixel face: "SLOT 1  07:42".
export const slotTag = (slot, time) =>
  `<span class="slot-tag"><span class="slot-tag__n">${slot}</span><time class="slot-tag__t">${time}</time></span>`;

// The grey key (SELECT, START) and a light window of the card.
export const pill = (cls = '') => `<span class="pill${cls ? ' ' + cls : ''}" aria-hidden="true"></span>`;
export const light = (cls = '') => `<span class="light${cls ? ' ' + cls : ''}" aria-hidden="true"></span>`;

// A diary line set like an entry in a notebook.
export function entry({ slot, time, title, line, tag = 'article', cls = '', head = 'h3' }) {
  return `<${tag} class="entry${cls ? ' ' + cls : ''}"><p class="entry__meta">${slotTag(slot, time)}</p>`
    + `<${head} class="entry__title">${title}</${head}><p class="entry__line">${line}</p></${tag}>`;
}

// States: works (works today), designed, dev (in development), todo (still to do).
export const state = (kind, text) => `<span class="state state--${kind}"><span class="state__mark" aria-hidden="true"></span>${text}</span>`;

// <picture> with AVIF, WebP and JPEG sources. img: the record from build.mjs (widths, urls, width, height).
export function picture(img, { alt = '', sizes = '100vw', cls = '', imgCls = '', priority = false, lazy = true, data = {} } = {}) {
  const set = (fmt) => img.variants.filter((v) => v.fmt === fmt).map((v) => `${v.url} ${v.w}w`).join(', ');
  const fallback = img.variants.filter((v) => v.fmt === 'jpg').sort((a, b) => a.w - b.w);
  const mid = fallback[Math.min(1, fallback.length - 1)];
  const imgA = {
    class: imgCls || null, src: mid.url, srcset: set('jpg'), sizes, width: img.width, height: img.height, alt,
    decoding: 'async', loading: lazy && !priority ? 'lazy' : null, fetchpriority: priority ? 'high' : null,
  };
  return `<picture${attrs({ class: cls || null, ...data })}>`
    + `<source type="image/avif" srcset="${set('avif')}" sizes="${esc(sizes)}">`
    + `<source type="image/webp" srcset="${set('webp')}" sizes="${esc(sizes)}">`
    + `<img${attrs(imgA)}></picture>`;
}

// The ANet mark (speech bubble with the network smile), from launch/studio/ui/smiley.svg, and the name beside it.
export const mark = (cls = 'mark') => `<svg class="${cls}" viewBox="-60 -60 1314 1330" aria-hidden="true" focusable="false">`
  + '<path d="M177 57H1016A119 119 0 0 1 1135 176V912A119 119 0 0 1 1016 1031H874L775 1150L656 1031H177A119 119 0 0 1 58 912V176A119 119 0 0 1 177 57Z" fill="#000" stroke="#000" stroke-width="117" stroke-linejoin="round"/>'
  + '<path d="M177 57H1016A119 119 0 0 1 1135 176V912A119 119 0 0 1 1016 1031H874L775 1150L656 1031H177A119 119 0 0 1 58 912V176A119 119 0 0 1 177 57Z" fill="none" stroke="#E93024" stroke-width="37" stroke-linejoin="round"/>'
  + '<g fill="#E93024"><rect x="179" y="205" width="86" height="86" rx="14"/><rect x="467" y="205" width="86" height="86" rx="14"/><rect x="941" y="205" width="86" height="86" rx="14"/><rect x="467" y="418" width="86" height="86" rx="14"/><rect x="768" y="418" width="86" height="86" rx="14"/><rect x="179" y="598" width="86" height="86" rx="14"/></g>'
  + '<g fill="#fff"><rect x="768" y="837" width="86" height="86" rx="14"/><rect x="397.5" y="620" width="82" height="82" rx="14"/><rect x="598.5" y="620" width="82" height="82" rx="14"/></g>'
  + '<path d="M283 248H449M222 309V580M510 309V400M571 461H750M872 461H966A18 18 0 0 0 984 443V309M811 522V819" fill="none" stroke="#fff" stroke-width="23"/>'
  + '<path d="M357.35 754.95A272 272 0 0 0 720.65 754.95" fill="none" stroke="#fff" stroke-width="42" stroke-linecap="round"/></svg>';
