// Series "world": the eight international pictures (3:2, 2016 x 1344) with one English line each, on the finer sheet of photo.js.
// 9x16 cannot be a full-bleed crop of a 3:2 picture (it would be enlarged three times), so it is a tall stack: the picture on
// the upper 54 % (split9), the line below it, as on the other sheets of the family.
//   world({ pic: {wide}, at: {ratio: [x %, y %]}, split9: 54, aiAt: 'bl', en: {slot, h, h11, h16, h9} })
//   h is the line as it is set in 4x5; h11, h16 and h9 are the same line broken by hand for 1x1, 16x9 and 9x16 (falls back to h).
//   "|" breaks a line. Lines never wrap by themselves (white-space: nowrap), so render.mjs reports any line that does not fit.
//   aiAt: 'bl' puts the label "AI-generated" at the lower left of the photograph, for pictures with a face at the upper right
//   (one value or one per format: {_: 'bl', '9x16': 'tr'}).
//   scrim: true or a list of formats: a soft shade behind the label where the ground is bright (the same shade as in the series "life")
// The label is set at 5.6 % of the short side: its glyphs (cap top to descender) then measure at least 5 % on the rendered
// sheet (GB 45438-2025 5.2, measured with check.mjs).
// what the thing is, below every line of the series: a poster is often met without any text beside it
const WHAT = { zh: '一张会录音的卡片，没有网络也能录。', en: 'A card that records voices, with or without a network.' };
function world(o) {
  const P = window.P, tall = P.ratio === '9x16', corner = per(o.aiAt, P.ratio) || 'tr';
  if (tall) { window.P = { ...P, ratio: '3x4' }; o = { ...o, at: { ...o.at, '3x4': o.at['9x16'] } }; }
  const t = o[P.lang], key = { '1x1': 'h11', '16x9': 'h16', '9x16': 'h9' }[P.ratio];
  if (t && key && t[key]) o = { ...o, [P.lang]: { ...t, h: t[key] } };
  o = { ...o, [P.lang]: { l: WHAT[P.lang], ...o[P.lang] } };
  photo({ note: 'scene', fine: true, ...o, aiAt: corner });
  window.P = P;
  const css = document.createElement('style');
  css.textContent = `
html[data-ratio="9x16"] .stack { --split: ${o.split9 || 54}%; }
.ai { font-size: calc(5.6 * var(--u)); }
${corner === 'tr' ? 'html[data-ratio="9x16"] .stack .ai { top: 13.5vh; }' : ''}
html[data-ratio="9x16"] .stack .words { padding-top: calc(7 * var(--u)); }
.lead { text-wrap: balance; }
h1 { white-space: nowrap; text-wrap: nowrap; } .stack { grid-template-columns: minmax(0, 1fr); } .beside { grid-template-columns: minmax(0, 1fr) 38%; } .words { min-width: 0; }
html[lang="en"] .stack h1 { font-size: calc(5.8 * var(--u)); line-height: 1.08; letter-spacing: -.034em; }
html[lang="en"][data-ratio="9x16"] .stack h1 { font-size: calc(7.1 * var(--u)); }
html[data-ratio="1x1"] .stack { --split: 58.5%; } html[lang="en"][data-ratio="1x1"] .stack h1 { font-size: calc(5.5 * var(--u)); }
html[lang="en"] .beside h1 { font-size: calc(5.4 * var(--u)); line-height: 1.1; letter-spacing: -.03em; } .beside .words { padding-left: calc(5.6 * var(--u)); padding-right: calc(5 * var(--u)); }`;
  document.head.append(css);
  if (o.scrim === true || o.scrim?.includes(P.ratio)) window.ready = document.fonts.ready.then(() => {
    const ai = document.querySelector('.ai'), s = document.createElement('div'), w = ai.offsetWidth, h = ai.offsetHeight;
    s.style.cssText = `position:absolute;pointer-events:none;left:${ai.offsetLeft - w * .22}px;top:${ai.offsetTop - h * .75}px;width:${w * 1.44}px;height:${h * 2.5}px;background:radial-gradient(closest-side, rgba(20,12,6,.42), rgba(20,12,6,.22) 55%, rgba(20,12,6,0))`;
    ai.before(s);
  });
}
