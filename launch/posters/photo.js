// Poster with one photograph.
// 9x16: the picture fills the sheet and is moved up, the words stand on its dark lower part, below the product.
// All other formats: the picture stands on cream paper above or beside a panel with the words. The upper left corner of every picture is cut, like the card.
//   photo({ pic: {tall, wide, "3x4": ...}, at: {ratio: [x %, y %] (position of the crop) or, for 9x16, shift of the picture in % of the height}, ends: {"9x16": where the product ends, % of the height},
//           zh: {slot, h, l, fs}, en: {...}, note: 'scene' | 'render' | 'people', ai: true, aiLow: false (9x16: the AI label beside the save slot, when it would cover a face above) });       "|" breaks a line of the title (h16: other breaks for 16x9); in the lead it breaks only where the column is narrow
//   h, l and fs (size of the title in u) may differ per format: {_: 'for all others', "9x16": '...'}
//   aiAt: 'tr' (default) | 'bl' | 'br', or one per format {_: 'tr', "4x5": 'bl'}: the corner of the photograph with the AI label, where the upper right one is a face or the subject
//   In 9x16 the shade is closed before the lower edge of the moved picture (fine).
//   fine: true  the finer sheet of the campaign, see FINE below: key, life and world, and since then the product series and the table of the life cards
// {lang} in a path becomes zh or en. The wide picture is used in every format except 9x16, unless pic[ratio] names another one.
// The notices are the standard sentences of ../SCHEMA.md (Language and notices). scene: the rendered product with generated people and scenes;
// render: the rendered product alone; people: generated people and scenes in a picture without the product.
const NOTE = {
  scene: { zh: '产品图为三维渲染，外观与规格以实物为准。人物与场景由人工智能生成。', en: 'Product shown as a 3D rendering; appearance and specifications may change. People and scenes were generated with\u00a0AI.' },
  render: { zh: '产品图为三维渲染，外观与规格以实物为准。', en: 'Product shown as a 3D rendering. Appearance and specifications may change.' },
  people: { zh: '人物与场景由人工智能生成。', en: 'People and scenes were generated with\u00a0AI.' },
};
const AI = { zh: 'AI 生成', en: 'AI-generated' };
const per = (v, ratio) => v && typeof v === 'object' ? (v[ratio] ?? v._) : v;
// The letters of a save slot are pixels: its box stands on whole CSS pixels, otherwise its edges turn grey. (Under half a pixel of margin; absolute slots hang on their right edge.)
const snapSlots = () => document.fonts.ready.then(() => document.querySelectorAll('.slot').forEach(s => { const c = getComputedStyle(s), r = s.getBoundingClientRect(), side = c.position === 'absolute' ? 'marginRight' : 'marginLeft', x = side === 'marginRight' ? r.right : r.left;
  s.style[side] = `${parseFloat(c[side]) + (side === 'marginRight' ? x - Math.round(x) : Math.round(x) - x)}px`; s.style.marginTop = `${parseFloat(c.marginTop) + Math.round(r.top) - r.top}px`; }));
// The finer sheet. The save slot is 3 px to the pixel in every format, sits two thirds on the photograph and leaves the title its air; the wordmark steps back
// behind the title and has one size in all formats (4.4u, on the small square 4u);
// notices stand in lines of even length and, in Chinese, break only at punctuation (never inside 外观); two spaces in a slot stay two spaces.
const FINE = `
html[data-ratio="3x4"] .stack { --split: 65.4%; } html[data-ratio="4x5"] .stack { --split: 62.8%; }
.slot > b { white-space: pre; } .stack .slot { --p: 3px; top: calc(-3.7 * var(--u)); } .stack .ai { right: calc(6 * var(--u)); } html[data-ratio="1x1"] .stack :is(.slot, .ai) { right: calc(5 * var(--u)); }
:is(.stack, .full, .beside) .mark { height: calc(4.4 * var(--u)); } html[data-ratio="1x1"] .stack .mark { height: calc(4 * var(--u)); } .beside .slot { --p: 3px; }
.foot .note { max-width: 62%; text-wrap: balance; } .beside .foot .note { max-width: none; } html[lang="zh"] .note { word-break: keep-all; }
html[lang="en"] h1 { word-spacing: .045em; }`;
function photo(o) {
  const { lang, ratio } = window.P, full = ratio === '9x16', side = ratio === '16x9', br = s => (s || '').replaceAll('|', '<br>');
  const t = { ...o[lang], h: per(o[lang].h, ratio), l: per(o[lang].l, ratio) }, fs = per(o[lang].fs, ratio), corner = per(o.aiAt, ratio) || 'tr';
  const src = (o.pic[ratio] || (full ? o.pic.tall : o.pic.wide || o.pic.tall)).replace('{lang}', lang), at = o.at?.[ratio] ?? [50, 50], ends = o.ends?.[ratio] ?? 56;
  const lead = side || full ? br(t.l) : (t.l || '').replaceAll('|', lang === 'zh' ? '' : ' ');
  const slot = t.slot ? `<span class="slot"><b>${t.slot}</b></span>` : '', words = `<h1>${br(side && t.h16 || t.h)}</h1>${t.l ? `<p class="lead">${lead}</p>` : ''}`;
  const foot = `<div class="foot"><img class="mark" src="/art/wordmark-${full ? 'dark' : 'light'}.svg"><p class="note">${NOTE[o.note || 'scene'][lang]}</p></div>`;
  const css = document.createElement('style'), zh = lang === 'zh';
  css.textContent = `
.photo { position: relative; overflow: hidden; --c: calc(8 * var(--u)); clip-path: polygon(var(--c) 0, 100% 0, 100% 100%, 0 100%, 0 var(--c)); }
.photo .pic { position: absolute; inset: 0; } .lead { margin-top: calc(1.9 * var(--u)); }
.ai { position: absolute; right: calc(5 * var(--u)); top: calc(5 * var(--u)); color: var(--light); text-shadow: 0 0 calc(4 * var(--u)) rgba(20,12,6,.7), 0 0 calc(.8 * var(--u)) rgba(20,12,6,.5); }
.foot { display: flex; align-items: flex-end; justify-content: space-between; gap: calc(4 * var(--u)); } .foot .note { text-align: right; max-width: 58%; text-wrap: balance; }
.sheet { display: grid; background: var(--cream); } .words { position: relative; display: flex; flex-direction: column; justify-content: space-between; }
.stack { grid-template-rows: var(--split) 1fr; } .stack .words { padding: calc(5 * var(--u)) calc(6 * var(--u)) calc(5 * var(--u)); } .stack .slot { position: absolute; right: calc(6 * var(--u)); top: calc(-3 * var(--u)); }
.stack h1 { font-size: calc(${zh ? 7.7 : 7.3} * var(--u)); line-height: ${zh ? 1.22 : 1.04}; } .stack .lead { font-size: calc(3.2 * var(--u)); }
html[data-ratio="3x4"] .stack { --split: 66.6%; } html[data-ratio="4x5"] .stack { --split: 64%; } html[data-ratio="1x1"] .stack { --split: 60.5%; }
html[data-ratio="1x1"] .stack .words { padding: calc(4.4 * var(--u)) calc(5 * var(--u)) calc(3.8 * var(--u)); } html[data-ratio="1x1"] .stack h1 { font-size: calc(${zh ? 6.7 : 6.4} * var(--u)); line-height: ${zh ? 1.18 : 1.03}; } html[data-ratio="1x1"] .stack .lead { font-size: calc(2.8 * var(--u)); margin-top: calc(1.1 * var(--u)); } html[data-ratio="1x1"] .mark { height: calc(4.2 * var(--u)); }
.beside { grid-template-columns: 1fr 36.5%; } .beside .words { padding: calc(6.4 * var(--u)) calc(6 * var(--u)); } .beside .slot { margin-bottom: calc(4 * var(--u)); } .beside h1 { font-size: calc(${zh ? 7.05 : 6.7} * var(--u)); line-height: ${zh ? 1.26 : 1.05}; } .beside .lead { font-size: calc(3.1 * var(--u)); margin-top: calc(2.6 * var(--u)); }
.beside .foot { flex-direction: column; align-items: flex-start; gap: calc(3 * var(--u)); } .beside .note { text-align: left; max-width: none; }
.full { background: #150d08; } .full .shade { position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(24,14,8,.28) 0, rgba(24,14,8,0) 14%, rgba(24,14,8,0) ${ends - 7}%, rgba(24,14,8,.55) ${ends + 3}%, rgba(24,14,8,.86) ${ends + 18}%, #150d08 ${Math.min(ends + 34, 91, o.fine && typeof at === 'number' ? 99 + at : 91)}%); }
.full .photo { position: absolute; inset: 0; } .full .ai { top: 13.5vh; right: calc(6.2 * var(--u)); } .full .words { position: absolute; left: calc(6.2 * var(--u)); right: calc(6.2 * var(--u)); top: ${ends + 1.6}vh; display: block; }
.full .slot { --p: 3px; margin-bottom: calc(2.4 * var(--u)); } .full h1 { font-size: calc(${zh ? 9 : 8.6} * var(--u)); line-height: ${zh ? 1.2 : 1.03}; } .full .lead { margin-top: calc(1.7 * var(--u)); } .full .foot { position: absolute; left: calc(6.2 * var(--u)); right: calc(6.2 * var(--u)); bottom: 5.4vh; }
${o.fine ? FINE : ''}
${corner === 'tr' ? '' : `html[data-ratio] .stack .ai, .beside .ai { top: auto; bottom: calc(${side ? 5 : corner === 'br' ? 6.6 : 4} * var(--u)); ${corner === 'bl' ? `right: auto; left: calc(${side || ratio === '1x1' ? 5 : 6} * var(--u));` : ''} }`}
${fs ? `html[lang][data-ratio] .poster h1 { font-size: calc(${fs} * var(--u)); }` : ''}`;
  document.head.append(css);
  const ai = o.ai === false ? '' : `<span class="ai">${AI[lang]}</span>`;
  const pos = typeof at === 'number' ? `background-position:50% 50%;transform:translateY(${at}%)` : `background-position:${at[0]}% ${at[1]}%`;
  const pic = `<div class="pic" style="background-image:url(${src});${pos}"></div>`;
  document.body.insertAdjacentHTML('beforeend', full
    ? `<div class="poster full on-dark" style="background:var(--cream)"><div class="photo" style="background:#150d08">${pic}<div class="shade"></div></div>${ai}<div class="words">${slot}${words}</div>${foot}</div>`
    : side ? `<div class="poster sheet beside"><div class="photo">${pic}${ai}</div><div class="words"><div>${slot}${words}</div>${foot}</div></div>`
      : `<div class="poster sheet stack"><div class="photo">${pic}${ai}</div><div class="words">${slot}<div>${words}</div>${foot}</div></div>`);
  if (full && o.aiLow) document.fonts.ready.then(() => { const s = document.querySelector('.slot').getBoundingClientRect(), a = document.querySelector('.ai'); a.style.top = s.top + s.height / 2 - a.offsetHeight / 2 + 'px'; });   // the label beside the save slot, where it covers nobody
  snapSlots();
}
