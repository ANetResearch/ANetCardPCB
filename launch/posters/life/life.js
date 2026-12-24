// Series "life": photographs with one line. Loads after /photo.js and uses its NOTE, AI and photo().
//   one(o):  photo() with a few additions
//            o[lang].h / .l / .slot / .fs may be a value or {_: default, '9x16': ..., ...} (one value per ratio); o.aiAt too
//            o.zoom[ratio]   enlarges the picture beyond "cover" (1 = cover); o.at keeps working as the focus point
//            o[lang].cont    [question, number]: the pixel "continue?" panel in place of the slot (night)
//            o.stack9        9x16 on paper: height of the picture in % (instead of the picture over the whole sheet)
//            o.wide          16x9 with the picture across the whole width and the words below: height of the picture in %
//            o.css           extra CSS for this poster
//   pair(o): two photographs on one sheet (diptych)
//            o.a, o.b = {src, at: {ratio: [x %, y %]}, zoom: {ratio: z}}; o.mode 'caps' (a line under each picture) or 'strips' (a headline below or beside)
//            o[lang] = {ta, tb (slot labels), ca, cb (captions, mode caps) or h, l (mode strips)}; o.lay[ratio] overrides the geometry
//            (lay.aiOn = 'a' or 'b': the picture that carries the AI label; lay.aiPos = [right edge, top] of the label in px)
//   both:    o.scrim  true or a list of 'ratio' / 'lang-ratio': soft shade behind the AI label where the ground is bright or busy
NOTE.things = { zh: '产品处于开发阶段，画面中的产品为三维渲染，外观与规格以实物为准。场景由人工智能生成。', en: 'Product in development. Product shown as a 3D rendering; appearance and specifications may change. Scene generated with\u00a0AI.' };
// English displays that show recognised or summarised speech: English voice is not yet verified (facts.md, 语音与录音).
const VOICE_EN = 'English speech recognition and summaries are in development.';
NOTE.thingsVoice = { zh: NOTE.things.zh, en: NOTE.things.en.replace('Scene generated', `${VOICE_EN} Scene generated`) };
NOTE.sceneVoice = { zh: NOTE.scene.zh, en: NOTE.scene.en.replace('People and scenes', `${VOICE_EN} People and scenes`) };
const pick = (v, ratio) => v && typeof v === 'object' ? (v[ratio] ?? v._) : v;
const want = (v, lang, ratio) => v === true || (Array.isArray(v) && (v.includes(ratio) || v.includes(`${lang}-${ratio}`)));
// Shade behind the AI label: an element of its own just before the label (same containing block), 1.44 x 2.5 times the label box.
const addScrim = () => document.fonts.ready.then(() => { const ai = document.querySelector('.ai'); if (!ai) return; const s = document.createElement('div'), w = ai.offsetWidth, h = ai.offsetHeight, [fx, fy] = h > w ? [2.5, 1.44] : [1.44, 2.5];
  s.className = 'aiscrim'; s.style.cssText = `left:${(ai.offsetLeft - w * (fx - 1) / 2).toFixed(1)}px;top:${(ai.offsetTop - h * (fy - 1) / 2).toFixed(1)}px;width:${(w * fx).toFixed(1)}px;height:${(h * fy).toFixed(1)}px`; ai.before(s); });
const loadSize = src => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = src; });

// Size a background so that it covers its box times z; the background position (focus point) stays as set.
async function zoomPic(el, src, z) {
  const s = await loadSize(src); if (!s || !z || z === 1) return;
  const r = el.getBoundingClientRect(), k = Math.max(r.width / s[0], r.height / s[1]) * z;
  el.style.backgroundSize = `${(s[0] * k).toFixed(1)}px ${(s[1] * k).toFixed(1)}px`;
}

function one(o) {
  const { lang, ratio } = window.P, t = o[lang], r = {}, stack9 = ratio === '9x16' && o.stack9, wide = ratio === '16x9' && o.wide, corner = pick(o.aiAt, ratio) || 'tr';
  for (const k of ['h', 'l', 'slot', 'fs']) r[k] = pick(t[k], ratio);
  o = { fine: true, ...o, aiAt: corner };
  if (t.cont) r.slot = `${t.cont[0]}<i>${t.cont[1]}</i>`;
  // 9x16 on cream paper (picture above, words below) where the full-bleed layout would put words over hands or faces; 16x9 with the picture across the sheet
  const src = (o.pic[ratio] || (ratio === '9x16' ? o.pic.tall : o.pic.wide || o.pic.tall)).replace('{lang}', lang);
  if (stack9 || wide) { window.P = { lang, ratio: '3x4' }; photo({ ...o, pic: { '3x4': o.pic[ratio] || (wide ? o.pic.wide : o.pic.tall) }, at: { '3x4': o.at[ratio] }, [lang]: r }); window.P = { lang, ratio }; }
  else photo({ ...o, [lang]: r });
  if (t.cont) document.querySelector('.slot')?.classList.add('cont');
  const css = (stack9 ? `html[data-ratio="9x16"] .stack { --split: ${o.stack9}%; } html[data-ratio="9x16"] .stack .words { padding-top: calc(6 * var(--u)); } ${corner === 'tr' ? 'html[data-ratio="9x16"] .stack .ai { top: 13.5vh; right: calc(6.2 * var(--u)); }' : ''} html[data-ratio="9x16"] .stack .slot { right: calc(6.2 * var(--u)); } html[lang][data-ratio="9x16"] .stack h1 { font-size: calc(${r.fs || (lang === 'zh' ? 9 : 8.6)} * var(--u)); line-height: ${lang === 'zh' ? 1.2 : 1.03}; }` : '')
    + (wide ? `html[data-ratio="16x9"] .stack { --split: ${o.wide}%; } html[lang][data-ratio="16x9"] .stack h1 { font-size: calc(${r.fs || (lang === 'zh' ? 7.05 : 6.7)} * var(--u)); } .stack .lead { font-size: calc(3.1 * var(--u)); margin-top: calc(.9 * var(--u)); } .stack .words { padding: calc(4.2 * var(--u)) calc(6 * var(--u)) calc(5 * var(--u)); }` : '') + (o.css || '');
  if (css) { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }
  const z = o.zoom?.[ratio], el = document.querySelector('.photo .pic');
  window.ready = Promise.all([z ? zoomPic(el, src, z) : null, want(o.scrim, lang, ratio) ? addScrim() : null]);
}

// Geometry of the diptychs in CSS pixels of each format: boxes [left, top, width, height]; captions and headline [left, top] and size in u.
// Slot labels t[a|b]: [x, y, 'r' (x is the right edge) or 'l' (x is the left edge)]; default: right end of the lower edge of the picture.
// tyEn: shift of the slots in English, where the captions are set smaller, so that slot and caption share one axis.
const LAY = {
  caps: {
    '3x4': { a: [0, 0, 1080, 468], b: [0, 630, 1080, 468], ca: [65, 505], cb: [65, 1135], ta: [1015, 527, 'r'], tb: [1015, 1157, 'r'], fs: 7.2, fsEn: 6.3, tyEn: -14 },
    '4x5': { a: [0, 0, 1080, 436], b: [0, 586, 1080, 436], ca: [65, 470], cb: [65, 1056], ta: [1015, 490, 'r'], tb: [1015, 1076, 'r'], fs: 6.9, fsEn: 6.2, tyEn: -13 },
    '9x16': { a: [0, 150, 1080, 520], b: [0, 840, 1080, 520], ca: [65, 708], cb: [65, 1398], ta: [1015, 725, 'r'], tb: [1015, 1415, 'r'], fs: 7.4, fsEn: 6.4, tyEn: -11 },
    '1x1': { a: [0, 0, 534, 620], b: [546, 0, 534, 620], ta: [54, 648, 'l'], tb: [600, 648, 'l'], ca: [54, 726], cb: [600, 726], fs: 6.4 },
    '16x9': { a: [0, 0, 954, 680], b: [966, 0, 954, 680], ta: [65, 710, 'l'], tb: [1031, 710, 'l'], ca: [65, 788], cb: [1031, 788], fs: 6.8 },
  },
  strips: {
    '3x4': { a: [0, 0, 534, 930], b: [546, 0, 534, 930], hd: [65, 995], fs: 7.7 },
    '4x5': { a: [0, 0, 534, 864], b: [546, 0, 534, 864], hd: [65, 924], fs: 7.4 },
    '9x16': { a: [0, 160, 534, 1060], b: [546, 160, 534, 1060], hd: [65, 1264], fs: 8.4 },
    '1x1': { a: [0, 0, 534, 640], b: [546, 0, 534, 640], hd: [54, 692], fs: 6.6 },
    '16x9': { a: [0, 0, 540, 1080], b: [552, 0, 540, 1080], hd: [1157, 69], fs: 6.7, side: true, ta: [486, 962, 'r'], tb: [1038, 962, 'r'] },
  },
};

function pair(o) {
  const { lang, ratio } = window.P, t = o[lang], zh = lang === 'zh', br = s => (s || '').replaceAll('|', '<br>');
  const L = { ...LAY[o.mode][ratio], ...(o.lay?.[ratio] || {}) }, px = v => `${v}px`;
  const box = ([x, y, w, h]) => `left:${px(x)};top:${px(y)};width:${px(w)};height:${px(h)}`;
  const src = p => (p[ratio] || p.src).replace('{lang}', lang);
  const pic = (p, id) => { const at = p.at?.[ratio] ?? [50, 50]; return `<div class="ph" id="${id}" style="${box(L[id])}"><div class="pic" style="background-image:url(${src(p)});background-position:${at[0]}% ${at[1]}%"></div></div>`; };
  const W = ratio === '16x9' ? 1920 : 1080;
  const tag = (s, b, id) => { if (!s) return ''; const sp = L['t' + id] || [b[0] + b[2] - 64, b[1] + b[3] - 40, 'r']; return `<div class="tag" data-for="${id}" style="${sp[2] === 'r' ? `right:${px(W - sp[0])}` : `left:${px(sp[0])}`};top:${px(sp[1] + (zh ? 0 : L.tyEn || 0))}"><span class="slot"><b>${s}</b></span></div>`; };
  const fs = `font-size:calc(${zh ? L.fs : L.fsEn || L.fs} * var(--u));line-height:${zh ? 1.22 : 1.04}`;
  let words = '';
  if (o.mode === 'caps') words = `<h1 class="cap" style="left:${px(L.ca[0])};top:${px(L.ca[1])};${fs}">${br(pick(t.ca, ratio))}</h1><h1 class="cap" style="left:${px(L.cb[0])};top:${px(L.cb[1])};${fs}">${br(pick(t.cb, ratio))}</h1>`;
  else { const l = pick(t.l, ratio); words = `<div class="head" style="left:${px(L.hd[0])};top:${px(L.hd[1])};right:${px(L.side ? 65 : L.hd[0])}"><h1 style="${fs}">${br(pick(t.h, ratio))}</h1>${l ? `<p class="lead">${br(l)}</p>` : ''}</div>`; }
  const ai = o.ai === false ? '' : (() => {
    const b = L[L.aiOn || (o.mode === 'caps' && ratio !== '1x1' && ratio !== '16x9' ? 'a' : 'b')], [r, top] = L.aiPos || [b[0] + b[2] - (ratio === '1x1' || L.side ? 54 : 65), Math.max(b[1] + 54, ratio === '9x16' ? 270 : 0)];
    return `<span class="ai" style="right:${px(W - r)};top:${px(top)}">${AI[lang]}</span>`; })();
  const foot = `<div class="foot${L.side ? ' col' : ''}" style="${L.side ? `left:${px(L.hd[0])};right:65px;bottom:69px` : ''}"><img class="mark" src="/art/wordmark-light.svg"><p class="note">${NOTE[o.note || 'scene'][lang]}</p></div>`;
  document.body.insertAdjacentHTML('beforeend', `<div class="poster pair">${pic(o.a, 'a')}${pic(o.b, 'b')}${tag(pick(t.ta, ratio), L.a, 'a')}${tag(pick(t.tb, ratio), L.b, 'b')}${ai}${words}${foot}</div>`);
  if (o.css) { const s = document.createElement('style'); s.textContent = o.css; document.head.append(s); }
  window.ready = Promise.all([...['a', 'b'].map(id => { const z = o[id].zoom?.[ratio]; return z ? zoomPic(document.querySelector(`#${id} .pic`), src(o[id]), z) : null; }), want(o.scrim, lang, ratio) ? addScrim() : null]);
}
