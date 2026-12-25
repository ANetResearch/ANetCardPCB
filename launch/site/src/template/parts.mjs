// Small pieces of markup shared by the page templates. Every function returns an HTML string.
// Text always arrives already escaped from ctx.t / ctx.ta (see build.mjs); attributes are escaped here.
import { SIGNS } from '../js/ui/signs-data.js';
import { INK } from '../languages.mjs';

export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const attrs = (o = {}) => Object.entries(o)
  .filter(([, v]) => v !== false && v != null)
  .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join('');

// Large type is hung by the ink of its first letter: the left margin of that letter on the headline weight of Inter, in
// thousandths of an em (measured on the drawn glyphs at weight 770). Letters with a stem have 49. INK: the characters of the Chinese headline face.
const LSB = { ...INK, A: 4, 'À': 4, V: 4, W: 4, X: 4, Y: 4, T: 21, Z: 26, C: 27, G: 27, O: 27, Q: 27, J: 27, S: 33, '¿': 40, '«': 30 };
export const hang = (html) => ` style="--lsb:${((LSB[String(html).replace(/<[^>]+>/g, '').trim()[0]] ?? 49) / 1000).toFixed(3)}"`;
// A headline (cls: h1, h2, word) with its first letter hung.
export const headline = (tag, cls, html, a = {}) => `<${tag} class="${cls}"${hang(html)}${attrs(a)}>${html}</${tag}>`;

// No line ends with a one-letter word, nor with a short word that begins a sentence: "a", "à", "y", "o" hold on to the next
// word, the names of the keys (A, B) to the word before them ("Hold A"), a title to its name ("Mrs. Ortiz"); the name of the
// product, "Hong Kong" and the end of the company's name stay in one piece.
// In French and Spanish the short words before a noun ("le", "de", "un", "la") hold on to it as well, in headlines and short sentences: in a
// paragraph, or in the narrow lines beside a picture, it would only tear the lines.
// text: plain text or the text of the copy files, before it becomes HTML; lang: its language, where it is known.
const SHORT = {
  fr: /(?<=^|[\s\u00A0(«’'])(le|la|un|de|du|au|et|en|ce|se|sa|si|il|on|ne|ou|où) (?=[\p{L}\d«])/giu,
  es: /(?<=^|[\s\u00A0(«¿¡])(el|lo|al|la|de|en|un|te|me|tu|su|se|mi|no|ni|es|si|sí) (?=[\p{L}\d«¿¡])/giu,
};
export const bind = (text, lang) => (SHORT[lang] && String(text).length <= 100 ? String(text).replace(SHORT[lang], '$1\u00A0') : String(text))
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

// A sign, drawn as lines on a grid of 24 (js/ui/signs-data.js). A sign with two states changes its shape: setSign(svg, name) in js/ui/signs.js.
export const sign = (name, cls = '') => `<svg class="sign${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-sign="${name}"><path d="${SIGNS[name]}"/></svg>`;

// The wide berry key with its words on it: the same plastic, gap and light as the round one (keys.css). size: 'lg' (form), 'sm' (bar).
// Under the words of the large one wait five light windows, which run while the form is being sent, and the check that follows them.
export function wideKey({ tag = 'button', label, size = 'lg', cls = '', ...rest }) {
  const a = { class: `wide wide--${size}${cls ? ' ' + cls : ''}`, ...rest };
  if (tag === 'button' && !a.type) a.type = 'button';
  return `<${tag}${attrs(a)}><span class="wide__cap" aria-hidden="true"></span><span class="wide__label">${label}</span>`
    + `${size === 'lg' && tag === 'button' ? `<span class="wide__lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>${sign('check', 'wide__done')}` : ''}</${tag}>`;
}

// The way to the list: a slot in a strip of the card's plastic and a wide berry key, one object. The same form stands in the first
// screen and at the end of the page; n tells their names apart. Everything it can say has its place from the start: the label rises
// out of the slot into the line above it, where a wrong address is explained too; what the service answers takes the place of the
// small print; the thanks take the place of the whole. Without scripts it is a plain form (README, "Form").
// data-own: what form.js writes there; a change of the language steps over it and form.js writes it again.
export function signup(ctx, n) {
  const { t, cfg } = ctx, gap = ctx.languages[ctx.lang].gap ?? ' ';
  const id = (k) => (n > 1 ? `${k}-${n}` : k);
  const hidden = { consent: 'yes', consent_version: cfg.form.consentVersion, language: ctx.lang, source: ctx.url(ctx.path), elapsed: '' };
  const trap = esc(cfg.form.honeypot);
  return `<form${attrs({ class: 'signup', id: id('signup'), method: 'post', action: cfg.form.endpoint || null, 'accept-charset': 'utf-8', 'data-signup': '' })}>
      <div class="signup__ask" data-ask>
        <div class="signup__strip">
          <div class="signup__slot" data-slot>
            <input class="signup__input" id="${id('email')}" name="email" type="email" inputmode="email" autocomplete="email" enterkeyhint="send" autocapitalize="off" spellcheck="false" required maxlength="254" placeholder=" " aria-describedby="${id('email-error')} ${id('email-fine')}">
            <label class="signup__label" for="${id('email')}">${t('form.label', 24)}</label>
            <span class="signup__error" id="${id('email-error')}" data-error data-own></span>
          </div>
          ${wideKey({ type: 'submit', label: t('form.submit', 32), cls: 'signup__key', 'data-submit': '' })}
        </div>
        <div class="signup__foot">
          <p class="signup__fine" id="${id('email-fine')}">${[t('form.first', 48), t('form.promise', 80), t('form.privacy', 20)].join(gap)}</p>
          <p class="signup__status" role="status" data-status data-own></p>
        </div>
      </div>
      <div class="signup__thanks" data-thanks data-uncounted>
        ${smile('signup__smile')}
        <p tabindex="-1" data-thanks-line><strong>${t('form.thanks', 16)}</strong>${gap}<span data-written data-own></span></p>
        <button class="textkey" type="button" data-again>${t('form.again', 32)}</button>
      </div>
      ${Object.entries(hidden).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}"${k === 'elapsed' ? ' data-elapsed' : ''}>`).join('')}
      <p class="trap" aria-hidden="true"><label for="${id(trap)}">${t('form.honeypotLabel', 40)}</label><input id="${id(trap)}" name="${trap}" type="text" tabindex="-1" autocomplete="off"></p>
    </form>`;
}

// A question that opens to its answer (<details>: it works without a script; js/ui/questions.js lets the answer unfold).
export const question = ({ q, a, open = false }) => `<details class="qa"${open ? ' open' : ''} data-qa><summary class="qa__q"><h3 class="h3">${q}</h3>${sign(open ? 'minus' : 'plus')}</summary><div class="qa__panel" data-qa-panel><p class="qa__a">${a}</p></div></details>`;

// The save slot tag in the pixel face: "SLOT 1  07:42".
export const slotTag = (slot, time) =>
  `<span class="slot-tag"><span class="slot-tag__n">${slot}</span><time class="slot-tag__t">${time}</time></span>`;

// A light window of the card.
export const light = (cls = '') => `<span class="light${cls ? ' ' + cls : ''}" aria-hidden="true"></span>`;

// The face of the card's logo in the pen of the signs: a bubble, two eyes, a smile. It stands beside the thanks (js/ui/thanks.js brings it to life).
export const smile = (cls = '') => `<svg class="sign smile${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-smile><path class="smile__bubble" pathLength="1" d="${SIGNS.bubble}"/><path class="smile__eyes" d="${SIGNS.eyes}"/><path class="smile__mouth" d="${SIGNS.mouth}"/></svg>`;

// A diary line set like an entry in a notebook.
export function entry({ slot, time, title, line, tag = 'article', cls = '', head = 'h3' }) {
  return `<${tag} class="entry${cls ? ' ' + cls : ''}"><p class="entry__meta">${slotTag(slot, time)}</p>`
    + `<${head} class="entry__title">${title}</${head}><p class="entry__line">${line}</p></${tag}>`;
}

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
