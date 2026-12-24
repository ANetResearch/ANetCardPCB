// Posters of the series "cards" (人生卡片 / Life cards). The cards are drawn by the maker's own code (maker/maker.js, a link to
// page/maker), so a card on a poster and a card made by a visitor are the same object, pixel for pixel.
//   card.html#NN  one card (NN = 01..12) in 3x4, 4x5, 9x16        all.html  the twelve as a grid in 3x4, 1x1, 16x9
import { draw, enlarge, grain, fonts, sceneImage, CARD } from './maker/maker.js';

// Twelve memories in each language, written separately. All people and stories are fictional examples.
export const CARDS = {
  zh: [
    { scene: 'bike', title: '第一次骑车', date: '1993.04.11 星期日', line: '爸爸说他一直扶着。回头一看，他在老远的地方。', color: 'moss' },
    { scene: 'braise', title: '外婆的红烧肉', date: '1996.02.17 星期六', line: '锅一响，我就踩着小板凳凑过去。第一块，总是我的。', color: 'wine' },
    { scene: 'backseat', title: '爸爸的自行车后座', date: '1989.08.27 星期日', line: '看不见前面的路，只看得见爸爸的背。', color: 'ink' },
    { scene: 'tooth', title: '最后一颗乳牙', date: '1998.06.21 星期日', line: '下边的牙要扔上房顶。这是最后一颗。', color: 'gold' },
    { scene: 'summer-night', title: '停电的夏夜', date: '1994.07.23 星期六', line: '电一停，整条街的人都搬着凳子出来了。', color: 'night', style: 'night' },
    { scene: 'moving', title: '搬家那天', date: '2001.03.18 星期日', line: '东西都搬上了车。门框上的身高线，带不走。', color: 'shell' },
    { scene: 'noodles', title: '考砸了那天', date: '2004.06.25 星期五', line: '爸爸一句话也没说，给我煮了碗面，卧了两个蛋。', color: 'ink' },
    { scene: 'cardigan', title: '第一次领工资', date: '2006.10.31 星期二', line: '先给妈妈买了件羊毛衫，剩下的交了房租。', color: 'wine' },
    { scene: 'letter', title: '接到录取通知书', date: '1999.07.22 星期四', line: '邮递员在门口喊我的名字，半条胡同都听见了。', color: 'moss' },
    { scene: 'addressbook', title: '妈妈的手写地址本', date: '2025.11.30 星期日', line: '好多号码早就打不通了，她一页也没撕。', color: 'gold' },
    { scene: 'train', title: '等绿皮车', date: '1997.01.30 星期四', line: '车晚点了四个钟头。爸爸把我揣在大衣里。', color: 'ink', style: 'night' },
    { scene: 'dishes', title: '今天，没什么特别的', date: '2026.10.13 星期二', line: '吃完饭，和妈妈一起洗了碗。窗外下着小雨。', color: 'shell' },
  ],
  en: [
    { scene: 'dog', title: 'The dog came too', date: 'Sat 15 Aug 1998', line: 'Every summer he rode in the back, his nose in our hair, all the way to Cornwall.', color: 'moss' },
    { scene: 'tape', title: 'Dad’s tape for the drive', date: 'Sat 29 Jul 1989', line: 'Same tape every summer. By the coast we knew every word.', color: 'night', style: 'night' },
    { scene: 'handwriting', title: 'Nan’s handwriting', date: 'Sat 12 Mar 1994', line: 'She crossed her sevens. Every card, every year.', color: 'wine' },
    { scene: 'candles', title: 'The power cut', date: 'Sat 21 Dec 1996', line: 'No lights, no telly. Dad taught us rummy by candlelight.', color: 'ink', style: 'night' },
    { scene: 'paypacket', title: 'First pay packet', date: 'Fri 28 Sep 1984', line: 'Cash in a brown envelope. Flowers for Mum first.', color: 'gold' },
    { scene: 'tuesday', title: 'A Tuesday, nothing special', date: 'Tue 17 Nov 2026', line: 'Toast, rain, the radio on.', color: 'shell' },
    { scene: 'race', title: 'The parents’ race', date: 'Fri 15 May 2009', line: 'Dad ran it in his work shoes. Last, and waving the whole way.', color: 'moss' },
    { scene: 'snow', title: 'Snow day', date: 'Wed 1 Dec 2010', line: 'The radio said our school was shut. We were in the snow before breakfast.', color: 'night' },
    { scene: 'allotment', title: 'Grandad’s allotment', date: 'Sat 11 Jul 1992', line: 'He let me eat the peas straight from the pod.', color: 'gold' },
    { scene: 'seawall', title: 'Chips on the sea wall', date: 'Sat 18 Aug 2001', line: 'The gulls were braver than we were.', color: 'wine' },
    { scene: 'computer', title: 'Our first computer', date: 'Sat 19 Nov 1983', line: '10 PRINT "HELLO"  20 GOTO 10. It ran all night.', color: 'ink' },
    { scene: 'leaving', title: 'The day I left', date: 'Sat 25 Sep 2004', line: 'Mum waved until we turned the corner.', color: 'shell' },
  ],
};

const T = {
  zh: { h: '一件小事，一张卡。', cta: '你也可以做一张自己的。', lead: '选一个场景，写下标题、日期和一句话。|你也可以做一张自己的。', ai: 'AI 生成',
    saved: '已存档', all: '人生卡片 ×12',
    note: '含人工智能生成内容：像素场景由图像模型生成，再由程序缩成像素网格、统一配色。卡片为示例，人物与故事均为虚构。' },
  en: { h: 'One small thing,|one card.', cta: 'Make one of your own.', lead: 'Pick a scene, add a title, a date and one line.|Make one of your own.', ai: 'AI-generated',
    saved: 'SAVED', all: 'LIFE CARDS ×12',
    note: 'Contains AI-generated content: pixel scenes generated with an image model, then reduced to a fixed pixel grid and palette. Example cards; people and stories are fictional.' },
};

const dpr = () => window.devicePixelRatio || 1;
/** The card as a canvas of about k CSS pixels per card pixel: k × dpr device pixels, rounded down to a whole number. */
async function cardCanvas(spec, k) {
  await fonts(spec.title, spec.date, spec.line);
  const img = await sceneImage(spec.scene), kd = Math.max(1, Math.floor(k * dpr() + 1e-6)), cv = grain(enlarge(draw(spec, img), kd), 2.6, spec.no * 31 + 7);
  cv.className = 'card'; cv.w = CARD.W * kd / dpr(); cv.h = CARD.H * kd / dpr();
  cv.style.width = `${cv.w}px`; cv.style.height = `${cv.h}px`;
  return cv;
}
/** A faint paper grain for the sheet, in device pixels. */
function paper(el) {
  const n = Math.round(256 * dpr()), c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'); x.fillStyle = '#E9E2D3'; x.fillRect(0, 0, n, n); grain(c, 2.2, 3);
  el.style.backgroundImage = `url(${c.toDataURL()})`; el.style.backgroundSize = `${n / dpr()}px`;
}
const br = s => s.replaceAll('|', '<br>');
const spec = (lang, i) => ({ lang, no: String(i + 1).padStart(2, '0'), style: 'cart', ...CARDS[lang][i] });
const place = (el, x, y) => Object.assign(el.style, { left: `${x}px`, top: `${y}px` });

/** Waits for the type of the sheet, so that its boxes can be measured. */
async function settle(el) { void el.offsetHeight; await document.fonts.ready; }
/** Reports text that runs into a card or out of the sheet: render.mjs fails on a page error. */
function guard(sheet) {
  // text by its line boxes (a block can be wider than its words); cards, pictures and labels by their boxes
  const box = e => { if (!e.matches('h1, .lead, .note')) return e.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, cut = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const text = [...sheet.querySelectorAll('h1, .lead, .ai, .slot, .note, .mark')], cards = [...sheet.querySelectorAll('.card')];
  for (const e of sheet.querySelectorAll('.top > *')) { const r = e.getBoundingClientRect(), t = e.parentElement.getBoundingClientRect(); if (r.left < t.left - 1 || r.right > t.right + 1) throw new Error(`outside its row: ${e.className} ${e.textContent.slice(0, 20)}`); }
  for (const e of text) {
    const r = box(e);
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) throw new Error(`outside the sheet: ${e.className} ${e.textContent.slice(0, 20)}`);
    for (const c of cards) if (!e.classList.contains('slot') && cut(r, box(c))) throw new Error(`over a card: ${e.className} ${e.textContent.slice(0, 20)}`);
    for (const f of text) if (f !== e && !f.contains(e) && !e.contains(f) && cut(r, box(f))) throw new Error(`text over text: ${e.className} / ${f.className}`);
  }
}

/** The label of generated content. One card: upright in the margin, like the credit of a photograph; in Chinese AI, 生 and 成 stand under each other. */
const label = (lang, upright) => upright && lang === 'zh' ? `<span class="ai up">${T.zh.ai.replace(' ', '').replace(/AI|./g, '<i>$&</i>')}</span>` : `<span class="ai${upright ? ' up' : ''}">${T[lang].ai}</span>`;

export async function single(nn) {
  const { lang, ratio } = window.P, t = T[lang], i = Math.min(11, Math.max(0, parseInt(nn, 10) - 1 || 0)), s = spec(lang, i);
  // Card and label are one block in the middle of the sheet, M px from both edges: the card (k CSS px per card pixel, the same size
  // in every format) at the left, the label beside its upper right corner. top: upper edge of both; words: gap between card and title.
  const M = 92, k = 3.5, L = { '3x4': { top: 92, words: 58 }, '4x5': { top: 58, words: 40 }, '9x16': { top: 262, words: 60 } }[ratio] || { top: 92, words: 58 };
  document.body.insertAdjacentHTML('beforeend', `<div class="poster sheet single">
    ${label(lang, true)}
    <span class="slot saved"><b>${t.saved}</b></span>
    <div class="words"><h1>${t.h.replace('|', ' ')}</h1><p class="lead">${t.cta}</p></div>
    <div class="foot"><img class="mark" src="/art/wordmark-light.svg" alt="ANet Card"><p class="note">${t.note}</p></div></div>`);
  const sheet = document.querySelector('.sheet'); paper(sheet);
  sheet.style.setProperty('--x', `${M}px`);
  const cv = await cardCanvas(s, k); place(cv, M, L.top); sheet.append(cv);
  sheet.querySelector('.ai').style.top = `${L.top}px`;
  place(sheet.querySelector('.words'), M, L.top + Math.round(cv.h) + L.words);
  // the stamp "saved" at the join of card and words, as the save slot of the key visual: drawn with the pixel of the card and on its
  // grid, flush with its right edge, 8 of 18 pixels on the card, inside the empty margin under the last ruled line
  const slot = sheet.querySelector('.saved'), px = cv.w / CARD.W;
  slot.style.setProperty('--p', `${px}px`);
  await settle(sheet);
  Object.assign(slot.style, { position: 'absolute', left: `${M + cv.w - slot.getBoundingClientRect().width}px`, top: `${L.top + cv.h - 8 * px}px`, zIndex: 2 });
  guard(sheet);
}

export async function all() {
  const { lang, ratio } = window.P, t = T[lang], k = 1, gap = ratio === '1x1' ? 10 : 16, cols = 4, rows = 3;
  const gw = cols * CARD.W * k + (cols - 1) * gap, gh = rows * CARD.H * k + (rows - 1) * gap;
  const wide = ratio === '16x9', sq = ratio === '1x1';
  const note = `<p class="note">${t.note}</p>`, mark = '<img class="mark" src="/art/wordmark-light.svg" alt="ANet Card">';
  // the square has no room for title and label in one line: the label stands at the lower right there, the notice at the upper right
  const top = sq ? `<div class="hd"><h1>${t.h.replace('|', ' ')}</h1><p class="lead">${t.cta}</p></div>${note}` : (wide ? '' : `<span class="slot"><b>${t.all}</b></span>`) + label(lang);
  document.body.insertAdjacentHTML('beforeend', `<div class="poster sheet all ${wide ? 'wide' : sq ? 'sq' : 'tall'}">
    <div class="top">${top}</div>
    <div class="grid"></div>
    ${sq ? '' : `<div class="words">${wide ? `<span class="slot"><b>${t.all}</b></span>` : ''}<h1>${br(wide ? t.h : t.h.replace('|', ' '))}</h1><p class="lead">${br(t.lead)}</p></div>`}
    <div class="foot">${mark}${sq ? label(lang) : note}</div></div>`);
  const sheet = document.querySelector('.sheet'); paper(sheet);
  const grid = sheet.querySelector('.grid'), gx = wide ? 80 : Math.round((innerWidth - gw) / 2);
  sheet.style.setProperty('--x', `${gx}px`);
  await settle(sheet);
  let gy = wide ? Math.round((innerHeight - gh) / 2) : 148;
  if (sq) {          // the square: heading and label above, wordmark and notice below, the grid in the middle of what is left
    const a = sheet.querySelector('.top').getBoundingClientRect().bottom, b = sheet.querySelector('.foot').getBoundingClientRect().top;
    gy = Math.round(a + (b - a - gh) / 2);
  }
  Object.assign(grid.style, { left: `${gx}px`, top: `${gy}px`, width: `${gw}px`, height: `${gh}px` });
  const cards = await Promise.all(CARDS[lang].map((_, i) => cardCanvas(spec(lang, i), k)));
  cards.forEach((cv, i) => { place(cv, (i % cols) * (CARD.W * k + gap), Math.floor(i / cols) * (CARD.H * k + gap)); grid.append(cv); });
  const w = sheet.querySelector('.words');
  if (w && !wide) place(w, gx, gy + gh + 44);
  if (w && wide) place(w, gx + gw + 80, gy + 64);
  guard(sheet);
}
