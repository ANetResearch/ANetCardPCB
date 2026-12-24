// Channel covers of the series "world". Loaded after /photo.js (uses its NOTE and AI). window.P = {lang, ratio, k}.
// The family marks stay: cream paper, the photograph with the cut upper left corner, ink type, the pixel slot, the wordmark, the notice.
// The AI label is set at 5.6 to 6 % of the short side, so that its glyphs measure at least 5 % on the rendered sheet (check.mjs).
// Local pictures of this folder:
//   px-continue.png, px-continue-tall.png   film 7 "Press A to Continue" at 5.0 s, native 320 x 180 and 180 x 320: frames of the finished
//                    scene (studio/pixel/road.py), one pixel per block of 6 x 6, the colours of the video pressed back to the palette of the drawing.
//                    Backgrounds by the image model, girl, robots and cat drawn by the code.
//   img/film-*.jpg   frames of the finished films: life cards at 6.0 s and 13.0 s (3D rendering of the table, pixel scene from the image model),
//                    "When You Get There" at 3.0 s and "Nan's Pie" at 14.2 s (video model).
//   img/display-lock-en.png   the clock page of the firmware (studio/ui, page "lock"), for the rendered card of the banner.
//   img/card-paper.webp   the card of the product series (../product/img, 3D rendering from the design files) lying on paper: one soft
//                    shadow from a light at the upper left in place of the two of the rendering, so that the outline is clear. The covers of
//                    the board use its photograph ../product/img/board.jpg directly.
const NOTE2 = {
  cards: { zh: '像素画由人工智能生成，桌面与卡片为三维渲染。人物与故事均为虚构。', en: 'Pixel scene generated with\u00a0AI; table and card are a 3D rendering. People and stories are fictional.' },
  hands: { zh: '人物、场景与手中的卡片由人工智能生成。产品处于开发阶段，外观与规格以实物为准。', en: 'People, scene and the card in his hands were generated with\u00a0AI. Product in development; appearance and specifications may change.' },
  pixel: { zh: '背景由人工智能生成，人物由代码绘制。', en: 'Backgrounds generated with\u00a0AI; characters drawn in code.' },
};
const noteOf = (n, lang) => (NOTE2[n] || NOTE[n])[lang];
const BOARD = '/product/img/board.jpg';   // photograph of the product series; the board takes the middle 55 % of its width

// The films. pic: picture ({lang} becomes zh or en); x: horizontal position of the crop in the thumbnail (%), x11: in the 1:1 cover; col: width of the spine in 16:9 (%);
// tall, y43: upright picture and vertical position of its crop for the 4:3 cover; ai43: corner of the label there ('tr' or 'bl'); aiAt: corner in 16:9;
// shade: formats with the soft shade of the posters behind the label (restless picture there).
const FILM = {
  save:   { x11: 42, pic: '/g/stills/sing-16x9-{lang}.png', x: 42, col: 36.5, note: 'scene', ai: true, tall: '/g/stills/sing-9x16-{lang}.png', y43: 14,
            zh: { t: '存档', slot: '存档 4　2026' }, en: { t: 'Save', slot: 'SLOT 4  2026' } },
  first:  { x11: 0, pic: '/g/plates/f-bike-16x9.png', x: 0, note: 'people', ai: true, shade: ['4x3', '235x100'], tall: '/g/plates/f-bike-9x16.png', y43: 64,
            zh: { t: '第一次', slot: '新纪录' }, en: { t: 'First|times', slot: 'NEW RECORD' } },
  slow:   { x11: 58, pic: '/g/stills/flour-16x9-{lang}.png', x: 51, note: 'scene', ai: true, tall: '/g/stills/flour-9x16-{lang}.png', y43: 22,
            zh: { t: '慢慢讲', slot: '记录　00:12' }, en: { t: 'Take|your time', slot: 'REC  00:12' } },
  night:  { x11: 46, pic: '/g/stills/night-16x9-{lang}.png', x: 53, note: 'scene', ai: true, tall: '/g/stills/night-9x16-{lang}.png', y43: 34,
            zh: { t: '凌晨|两点', slot: '剩余　4:45' }, en: { t: '2 a.m.', slot: '4:45 LEFT' } },
  keys:   { x11: 50, pic: '/g/stills/press-16x9-{lang}.png', x: 50, note: 'scene', ai: true, tall: '/life/img/press-9x16-{lang}.jpg', y43: 24,
            zh: { t: '真正的|按键', slot: '按下 A' }, en: { t: 'A real|button', slot: 'PRESS A' } },
  inside: { pic: BOARD, board: true, note: 'render', ai: false,
            zh: { t: '里面', slot: '四层主板' }, en: { t: 'All the|way in', slot: '4-LAYER BOARD' } },
  pixel:  { pic: '/world/px-continue.png', px: 7, pxx: -84, pxy: -8, note: 'pixel', ai: true,   // px: CSS px per native pixel; pxx, pxy: first native column and row
            tall: '/world/px-continue-tall.png', px43: 4, pxx43: -2, pxy43: -44,
            zh: { t: '按 A|继续', slot: '可以继续吗？' }, en: { t: 'Press A|to continue', slot: 'MAY I CONTINUE?' } },
  cards:  { x11: 47, pic: '/world/img/film-cards-{lang}.jpg', x: 47, note: 'cards', ai: true, tall: '/world/img/film-cards-tall-zh.jpg', y43: 10,
            plain: { pic: '/world/img/film-cards-pencil-zh.jpg', x11: 74.5, aiAt: 'bl', slot: '做一张自己的', slotY: 40 },   // the article on how to make a card; slotY: the slot of the 1:1 keeps clear of the pencil
            zh: { t: '人生|卡片', slot: '六个人，六句话' }, en: { t: 'Life|cards', slot: 'SIX PEOPLE, SIX LINES' } },
  getthere: { pic: '/world/img/film-getthere.jpg', x: 42, note: 'people', ai: true, aiAt: 'bl', en: { t: 'When you|get there', slot: 'VOICE  0:03' } },
  nanspie:  { pic: '/world/img/film-nanspie.jpg', x: 53, note: 'hands', ai: true, en: { t: 'Nan’s pie', slot: 'TILL IT LOOKS RIGHT' } },
};
const br = s => (s || '').replaceAll('|', '<br>');
const src = (pic, lang) => pic.replace('{lang}', lang);
function style(css) { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }
const BASE = `
.photo { position: relative; overflow: hidden; --c: calc(8 * var(--u)); clip-path: polygon(var(--c) 0, 100% 0, 100% 100%, 0 100%, 0 var(--c)); }
.photo .pic { position: absolute; inset: 0; }
.photo.board .pic { background-size: 153% auto; background-position: 53% 50%; }
.slot > b { white-space: pre; } .note { text-wrap: balance; } html[lang="zh"] .note { word-break: keep-all; } html[lang="en"] h1 { word-spacing: .045em; }
.photo.px .pic { image-rendering: pixelated; }
.ai { position: absolute; right: calc(5 * var(--u)); top: calc(5 * var(--u)); color: var(--light); font-size: calc(5.6 * var(--u)); text-shadow: 0 0 calc(4 * var(--u)) rgba(20,12,6,.7), 0 0 calc(.8 * var(--u)) rgba(20,12,6,.5); }
html[lang="zh"] .ai { font-size: calc(5.8 * var(--u)); }
.foot { align-items: flex-start; } .mark { align-self: flex-start; }
`;

// Shrink a title until it fits its box in width and in the number of lines. sizes: CSS pixels, largest first.
function fit(el, sizes, lines) {
  for (const s of sizes) {
    el.style.fontSize = s + 'px';
    const n = Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    if (el.scrollWidth <= el.clientWidth + 1 && n <= lines) return;
  }
}
const steps = (max, min, d) => { const u = Math.min(innerWidth, innerHeight) / 100, r = []; for (let s = max; s >= min; s -= d) r.push(s * u); return r; };
const pixSteps = (max, min) => { const r = []; for (let m = max; m >= min; m--) r.push(12 * m); return r; };   // Fusion Pixel only at whole multiples of 12 px

// The picture of a film (pixel scene: a whole number of CSS px per native pixel, 7 = 14 device px at scale 2; board centred on ink).
function picOf(f, lang, x) {
  if (f.px) return `<div class="pic" style="background-image:url(${f.pic});background-size:${(f.tallpx ? 180 : 320) * f.px}px ${(f.tallpx ? 320 : 180) * f.px}px;background-position:${(f.pxx ?? 0) * f.px}px ${(f.pxy ?? 0) * f.px}px"></div>`;
  if (f.board) return `<div class="pic" style="background-image:url(${f.pic})"></div>`;
  return `<div class="pic" style="background-image:url(${src(f.pic, lang)});background-position:${Array.isArray(x) ? `${x[0]}% ${x[1]}%` : `${x}% 50%`}"></div>`;
}
const label = (f, lang) => f.ai ? `<span class="ai">${AI[lang]}</span>` : '';
// Shade behind the AI label, 1.44 x 2.5 times its box: the same numbers as on the posters (life/life.css, world.js).
function shade() {
  const ai = document.querySelector('.ai'), s = document.createElement('div'), w = ai.offsetWidth, h = ai.offsetHeight;
  s.style.cssText = `position:absolute;pointer-events:none;left:${ai.offsetLeft - w * .22}px;top:${ai.offsetTop - h * .75}px;width:${w * 1.44}px;height:${h * 2.5}px;background:radial-gradient(closest-side, rgba(20,12,6,.42), rgba(20,12,6,.22) 55%, rgba(20,12,6,0))`;
  ai.before(s);
}

// 1. Thumbnail: the picture, and a cream spine with one large title, readable at 168 px. 16:9 for YouTube (en) and for Bilibili on large screens,
//    4:3 for Bilibili (zh): since 2023 the cover is 4:3 and the feed of the app shows its middle 16:9, so slot, title, label and wordmark stand
//    between 12.5 and 87.5 % of the height; only the notice lies below. The upright pictures of the films fill the 4:3 cover without cutting a face.
function thumb() {
  const { lang, ratio, k } = window.P, F = FILM[k], t = F[lang], zh = lang === 'zh', r43 = ratio === '4x3';
  const f = !r43 ? F : F.px ? { ...F, pic: F.tall, px: F.px43, pxx: F.pxx43, pxy: F.pxy43, tallpx: true } : { ...F, pic: F.tall || F.pic }, corner = (r43 ? F.ai43 : F.aiAt) || 'tr';
  style(BASE + `
.thumb { display: grid; grid-template-columns: minmax(0, 1fr) ${r43 ? 41 : F.col || 40}%; background: var(--cream); }
.thumb .words { display: flex; flex-direction: column; justify-content: space-between; padding: ${r43 ? 'calc(14 * var(--u)) calc(5 * var(--u)) calc(4.6 * var(--u)) calc(5.6 * var(--u))' : 'calc(6.4 * var(--u)) calc(5.8 * var(--u)) calc(9 * var(--u)) calc(6 * var(--u))'}; min-width: 0; }
.thumb .slot { --p: ${r43 ? 3 : 4}px; } html[lang] .thumb h1 { margin-top: calc(${r43 ? 3.4 : 4.2} * var(--u)); line-height: ${zh ? 1.12 : 1.0}; letter-spacing: ${zh ? '.02em' : '-.045em'}; font-weight: 800; text-wrap: nowrap; white-space: nowrap; }
html[lang] .thumb h1.pix { font-family: "Fusion Pixel"; font-weight: 400; letter-spacing: 0; line-height: 1.1; -webkit-font-smoothing: none; } html[lang="zh"] .thumb h1.pix { word-spacing: -.25em; }
.thumb .foot { display: flex; flex-direction: column; gap: calc(2.2 * var(--u)); } .thumb .mark { height: calc(${r43 ? 4.7 : 5.4} * var(--u)); } .thumb .note { max-width: 96%; }
${r43 ? '.thumb .ai { top: calc(14 * var(--u)); } .thumb .foot { height: calc(16.8 * var(--u)); }' : ''}
${corner === 'bl' ? `.thumb .ai { top: auto; right: auto; left: calc(5 * var(--u)); bottom: calc(${r43 ? 14 : 5} * var(--u)); }` : ''}`);
  const lines = t.t.split('|').length;
  document.body.insertAdjacentHTML('beforeend', `<div class="poster thumb"><div class="photo${f.board ? ' board' : ''}${f.px ? ' px' : ''}">${picOf(f, lang, r43 && !f.board ? [50, F.y43] : f.x)}${label(f, lang)}</div>
<div class="words"><div><span class="slot"><b>${t.slot}</b></span><h1 class="${f.px ? 'pix' : ''}" data-lines="${lines}">${br(t.t)}</h1></div>
<div class="foot"><img class="mark" src="/art/wordmark-light.svg"><p class="note">${noteOf(f.note, lang)}</p></div></div></div>`);
  const h = document.querySelector('.thumb h1');
  window.ready = document.fonts.ready.then(() => {
    fit(h, f.px ? pixSteps(16, 4) : steps(zh ? (lines > 1 ? 17 : 21) : (lines > 1 ? 14.5 : 18), 6, .25), lines);
    if (f.px) { const m = parseFloat(h.style.fontSize) / 12; h.style.textShadow = zh ? `${m}px ${m}px 0 #C9B79A` : `${m}px 0 0 #17181B, ${m}px ${m}px 0 #C9B79A, ${2 * m}px ${m}px 0 #C9B79A`; }   // one native pixel of shadow, as on a title screen; Latin letters two pixels wide
  }).then(snapSlots).then(() => f.shade?.includes(ratio) && shade());
}

// 2. Plain cover for WeChat articles, no title (the platform sets it beside the cover).
//    2.35:1: the 16:9 picture uncropped at full height, a cream panel beside it with slot, wordmark and notice. A 2.83:1 crop
//    (2.35:1 less a band) cuts the heads or the card of every 16:9 scene of the campaign.
//    1:1: the picture with a cream band below it (wordmark, notice) and the slot on the edge.
function plain() {
  const { lang, ratio, k } = window.P, f = { ...FILM[k], aiAt: 'tr', ...FILM[k].plain }, t = { ...f[lang], ...(f.slot && { slot: f.slot }) }, wide = ratio === '235x100';
  if (f.aiAt === 'bl') style('.plain .ai { top: auto; right: auto; left: calc(5 * var(--u)); bottom: calc(4.4 * var(--u)); }');
  if (wide) {
    style(BASE + `
.plain { display: grid; grid-template-columns: ${(100 * 16 / 9 * innerHeight / innerWidth).toFixed(3)}% minmax(0, 1fr); background: var(--cream); }
.plain .photo { --c: calc(9 * var(--u)); } .plain .photo.board .pic { background-size: 134% auto; background-position: 54% 50%; }
.plain .panel { display: flex; flex-direction: column; justify-content: space-between; padding: calc(5.4 * var(--u)) calc(4.6 * var(--u)) calc(5 * var(--u)) calc(5 * var(--u)); min-width: 0; }
.plain .slot { --p: 1.5px; align-self: flex-start; } .plain .slot > b::before { width: 7px; height: 7px; } .plain .foot { display: flex; flex-direction: column; gap: calc(2.6 * var(--u)); }
.plain .mark { height: calc(4.7 * var(--u)); } .plain .note { font-size: calc(2.55 * var(--u)); line-height: 1.5; opacity: .8; }`);
    document.body.insertAdjacentHTML('beforeend', `<div class="poster plain"><div class="photo${f.board ? ' board' : ''}${f.px ? ' px' : ''}">${picOf(f, lang, 50)}${label(f, lang)}</div>
<div class="panel"><span class="slot"><b>${t.slot}</b></span><div class="foot"><img class="mark" src="/art/wordmark-light.svg"><p class="note">${noteOf(f.note, lang)}</p></div></div></div>`);
    window.ready = snapSlots().then(() => f.shade?.includes(ratio) && shade()); return;
  }
  style(BASE + `
.plain { display: grid; grid-template-rows: 1fr 13.5%; background: var(--cream); }
.plain .photo.board .pic { background-size: 153% auto; background-position: 53% 50%; }
.plain .band { position: relative; display: flex; align-items: center; justify-content: space-between; gap: calc(4 * var(--u)); padding: 0 calc(5 * var(--u)); }
.plain .mark { height: calc(4.6 * var(--u)); flex: none; align-self: center; }
.plain .slot { position: absolute; right: calc(5 * var(--u)); top: 0; transform: translateY(-${Math.round(.6 * (f.slotY ?? 66))}px); --p: 3px; }
.plain .note { text-align: right; opacity: .8; font-size: calc(1.75 * var(--u)); line-height: 1.45; max-width: 58%; text-wrap: balance; }`);
  document.body.insertAdjacentHTML('beforeend', `<div class="poster plain"><div class="photo${f.board ? ' board' : ''}${f.px ? ' px' : ''}">${picOf(f, lang, f.x11 ?? 50)}${label(f, lang)}</div>
<div class="band"><span class="slot"><b>${t.slot}</b></span><img class="mark" src="/art/wordmark-light.svg"><p class="note">${noteOf(f.note, lang)}</p></div></div>`);
  window.ready = snapSlots();
}

// 3. Xiaohongshu note covers 3:4 (zh), one for each of the first six notes of copy/zh (xiaohongshu-01 to -06) and for notes 07 and 12:
//    the poster of the family (photo.js, 3:4) with a cover line that answers the title of the note, no lead.
const XHS = {
  '01-cards':  { h: '那条纸，|后来比磁带还经看。', pic: '/g/stills/near-16x9-{lang}.png', at: [62, 50], split: 60, slot: '记录　00:08' },
  '02-father': { h: '大问题让人端着，|小问题让人开口。', pic: '/g/stills/lean-16x9-{lang}.png', at: [42, 50], slot: '记录　00:05' },
  '03-first':  { h: '第一次，|只有一次。', pic: '/g/plates/f-bike-16x9.png', at: [4, 50], note: 'people', slot: '新纪录' },
  '04-pork':   { h: '红烧肉怎么做，|外婆慢慢讲。', pic: '/g/stills/flour-16x9-{lang}.png', at: [58, 50], slot: '记录　00:12' },
  '05-night':  { h: '凌晨两点，|它在等你拿主意。', pic: '/g/stills/night-16x9-{lang}.png', at: [50, 50], slot: '剩余　4:45' },
  '06-keys':   { h: '有些事，|值得一颗真正的按键。', pic: '/g/stills/press-16x9-{lang}.png', at: [50, 50], slot: '按下 A' },
  '07-board':  { h: '里面，|也认真。', pic: BOARD, board: true, note: 'render', ai: false, slot: '四层主板' },
  '12-save':   { h: '一首歌，|唱了三十八年。', pic: '/g/stills/sing-16x9-{lang}.png', at: [43, 50], slot: '存档 4　2026' },
};
function xhs() {
  const { k } = window.P, x = XHS[k];
  if (x.board) style(`.photo .pic { background-size: 153% auto !important; background-position: 53% 50% !important; }`);
  photo({ fine: true, pic: { '3x4': x.pic }, at: { '3x4': x.at || [50, 50] }, note: x.note || 'scene', ai: x.ai, zh: { slot: x.slot, h: x.h } });
  style(`.ai { font-size: calc(5.8 * var(--u)); } h1 { white-space: nowrap; }${x.split ? ` html[data-ratio="3x4"] .stack { --split: ${x.split}%; }` : ''}`);
  document.querySelector('h1').dataset.lines = x.h.split('|').length;
}

// 4. Headers and link previews: cream paper, the line of the campaign, the wordmark, one photograph with the cut corner.
const LINE = { zh: '人生没有读档。|但可以存档。', en: 'You can’t reload a life.|You can save it.' };
// What the thing is, in one plain line: headers and previews are met without any text beside them.
const WHAT = { zh: '一张会录音的卡片，没有网络也能录。', en: 'A card that records voices, with or without a network.' };
function sheet(css, html) { style(BASE + css); document.body.insertAdjacentHTML('beforeend', html); }
const photoBox = (cls, url, pos, ai, lang) => `<div class="photo ${cls}"><div class="pic" style="background-image:url(${url});background-position:${pos}"></div>${ai ? `<span class="ai">${AI[lang]}</span>` : ''}</div>`;

// X header 1500 x 500 (en). The avatar covers the lower left, about 60 px at top and bottom may be cut: words stay in the middle band,
// the label stands at the lower right of the photograph, above the cut, away from the faces.
function xheader() {
  const lang = window.P.lang;
  sheet(`
.xh { display: grid; grid-template-columns: 1fr 47%; background: var(--cream); }
.xh .words { position: relative; padding: 0 calc(6 * var(--u)) calc(10 * var(--u)) calc(8 * var(--u)); display: flex; flex-direction: column; justify-content: center; gap: calc(5 * var(--u)); }
html[lang] .xh h1 { font-size: calc(11.6 * var(--u)); line-height: 1.04; letter-spacing: -.042em; font-weight: 800; }
.xh .mark { height: calc(6.4 * var(--u)); align-self: flex-start; }
.xh .what { font-size: calc(4.1 * var(--u)); line-height: 1.3; font-weight: 500; letter-spacing: -.01em; margin-top: calc(-1.4 * var(--u)); white-space: nowrap; }
.xh .note { position: absolute; right: calc(6 * var(--u)); bottom: calc(14 * var(--u)); max-width: 50%; text-align: right; font-size: calc(2.4 * var(--u)); line-height: 1.4; text-wrap: balance; }
.xh .photo { --c: calc(14 * var(--u)); } .xh .ai { font-size: calc(6 * var(--u)); top: auto; bottom: calc(14 * var(--u)); right: calc(6 * var(--u)); }`,
  `<div class="poster xh"><div class="words"><img class="mark" src="/art/wordmark-light.svg"><h1 data-lines="2">${br(LINE[lang])}</h1><p class="what" data-lines="1">${WHAT[lang]}</p><p class="note">${NOTE.scene[lang]}</p></div>${photoBox('', '/g/world/w-friends.png', '50% 40%', true, lang)}</div>`);
}

// YouTube banner 2560 x 1440 (en). Visible on every device: the middle 1546 x 423 (x 507-2053, y 508-932); desktops show the whole
// strip 2560 x 423, TVs all of it. Everything stands inside the middle area: words on the left, the card lying on the paper on the right.
// The picture is a 3D rendering without generated parts, so it carries the render notice and no AI label.
function banner() {
  const lang = window.P.lang;
  sheet(`
.yb { background: var(--cream); }
.yb .band { position: absolute; left: 19.8%; right: 19.8%; top: 35.3%; height: 29.4%; display: flex; align-items: center; padding: 0 0 0 calc(1.2 * var(--u)); }
.yb .words { display: flex; flex-direction: column; gap: calc(1.7 * var(--u)); }
html[lang] .yb h1 { font-size: calc(5 * var(--u)); line-height: 1.04; letter-spacing: -.042em; font-weight: 800; white-space: nowrap; }
.yb .what { font-size: calc(2.1 * var(--u)); line-height: 1.3; font-weight: 500; letter-spacing: -.01em; white-space: nowrap; }
.yb .mark { height: calc(3 * var(--u)); align-self: flex-start; } .yb .note { font-size: calc(1.5 * var(--u)); line-height: 1.45; max-width: calc(52 * var(--u)); }
.yb .card { position: absolute; transform-origin: 0 0; } .yb .card img { position: absolute; display: block; max-width: none; } .yb .card .lit { mix-blend-mode: lighten; }`,
  `<div class="poster yb"><div class="band"><div class="words"><img class="mark" src="/art/wordmark-light.svg"><h1 data-lines="2">${br(LINE[lang])}</h1><p class="what" data-lines="1">${WHAT[lang]}</p><p class="note">${NOTE.render[lang]}</p></div></div><div class="card"></div></div>`);
  // The card: cut-out of the product series, 1951 x 1473 px at 16 px per mm, case from (197.4, 319.1) to (1624.6, 1240.3), lit area of the display 32.35 x 17.39 mm around (1000.2, 695.5).
  const u = Math.min(innerWidth, innerHeight) / 100, k = 26.6 * u / 921.2, W = 517.6, H = 278.2, c = document.querySelector('.yb .card');
  c.style.left = innerWidth * .802 - 1.6 * u - 1624.6 * k + 'px'; c.style.top = innerHeight / 2 - 779.7 * k + 'px';
  c.innerHTML = `<img src="/world/img/card-paper.webp" style="left:0;top:0;width:${1951 * k}px"><img class="lit" src="/world/img/display-lock-en.png" style="left:${(1000.2 - W / 2) * k}px;top:${(695.5 - H / 2) * k}px;width:${W * k}px;height:${H * k}px">`;
}

// Bilibili space header 2560 x 400 (zh). Avatar and name lie at the lower left, buttons at the lower right, narrow screens cut
// both sides: photograph, line, wordmark and notice stand together in the middle third.
function biliheader() {
  const lang = window.P.lang;
  sheet(`
.bh { background: var(--cream); display: flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); }
.bh .photo { width: calc(150 * var(--u)); height: calc(80 * var(--u)); --c: calc(12 * var(--u)); flex: none; }
.bh .words { display: flex; flex-direction: column; gap: calc(5 * var(--u)); }
html[lang] .bh h1 { font-size: calc(15 * var(--u)); line-height: 1.2; letter-spacing: .03em; font-weight: 800; white-space: nowrap; }
.bh .what { font-size: calc(6.6 * var(--u)); line-height: 1.3; font-weight: 500; margin-top: calc(-2 * var(--u)); white-space: nowrap; }
.bh .row { display: flex; align-items: center; gap: calc(8 * var(--u)); } .bh .mark { height: calc(9 * var(--u)); flex: none; align-self: center; }
.bh .note { font-size: calc(4.4 * var(--u)); line-height: 1.45; max-width: calc(132 * var(--u)); text-wrap: balance; opacity: .8; }
.bh .ai { font-size: calc(6.2 * var(--u)); top: calc(5 * var(--u)); right: calc(5 * var(--u)); }`,
  `<div class="poster bh">${photoBox('', '/g/stills/near-16x9-' + lang + '.png', '46% 70%', true, lang)}<div class="words"><h1 data-lines="1">${LINE[lang].replace('|', '')}</h1><p class="what" data-lines="1">${WHAT[lang]}</p><div class="row"><img class="mark" src="/art/wordmark-light.svg"><p class="note">${NOTE.scene[lang]}</p></div></div></div>`);
}

// Link preview 1200 x 630 (zh, en): the key visual, the line and what the thing is, large enough for a preview of 500 px.
// The preview of the repository (1280 x 640, GitHub) has the same layout and a second line for people who build.
function og() {
  const lang = window.P.lang, zh = lang === 'zh', what = window.P.ratio !== '1280x640' ? WHAT[lang] : zh ? '为声音与智能体而做的随身终端。|主板与外壳的设计文件公开。'.replace('|', '<br>') : 'A pocket terminal for your voice<br>and your agents. Open design files.';
  sheet(`
.og { display: grid; grid-template-columns: minmax(0, 1fr) 40.5%; background: var(--cream); } .og .photo { --c: calc(9 * var(--u)); }
.og .words { display: flex; flex-direction: column; justify-content: space-between; padding: calc(7 * var(--u)) calc(6 * var(--u)) calc(6 * var(--u)); min-width: 0; }
.og .slot { --p: 1.5px; } .og .slot > b::before { width: 7px; height: 7px; } html[lang] .og h1 { margin-top: calc(5 * var(--u)); line-height: ${zh ? 1.24 : 1.04}; letter-spacing: ${zh ? '.02em' : '-.042em'}; font-weight: 800; }
.og .foot { display: flex; flex-direction: column; gap: calc(2.6 * var(--u)); } .og .mark { height: calc(6 * var(--u)); } .og .note { font-size: calc(2.5 * var(--u)); line-height: 1.45; }
html[lang] .og .ai { font-size: calc(6 * var(--u)); }
.og .what { font-size: calc(${zh ? 3.9 : 3.7} * var(--u)); line-height: 1.42; font-weight: 500; letter-spacing: ${zh ? '.01em' : '-.01em'}; margin-top: calc(2.6 * var(--u)); text-wrap: balance; }`,
  `<div class="poster og">${photoBox('', `/g/stills/sing-16x9-${lang}.png`, '43% 50%', true, lang)}<div class="words"><div><span class="slot"><b>${zh ? '存档 4　2026' : 'SLOT 4  2026'}</b></span><h1 data-lines="${zh ? 2 : 3}">${br(zh ? LINE.zh : 'You can’t|reload a life.|You can save it.')}</h1><p class="what" data-lines="2">${what}</p></div>
<div class="foot"><img class="mark" src="/art/wordmark-light.svg"><p class="note">${NOTE.scene[lang]}</p></div></div></div>`);
  const h = document.querySelector('.og h1');
  h.style.whiteSpace = 'nowrap';
  window.ready = document.fonts.ready.then(() => fit(h, steps(zh ? 10.5 : 9, 5, .25), zh ? 2 : 3)).then(snapSlots);
}

// Avatar 1024 x 1024 for every account: the smiley of the display on cream paper. Platforms cut it to a circle, so the sign stays
// inside the middle 62 % of the sheet. No picture, no text, no label.
function avatar() {
  sheet(`.av { background: var(--cream); display: grid; place-items: center; } .av img { width: 58%; height: auto; display: block; transform: translateY(1.5%); }`,
    '<div class="poster av"><img src="/world/img/smiley.svg" alt=""></div>');
}
