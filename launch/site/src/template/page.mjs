// The landing page. render(ctx) returns the whole document for one language.
// ctx.t(key, max)  : text of a copy key, escaped, inline links and emphasis turned into HTML; max = longest allowed text
// ctx.ta(key, max) : the same as plain text for attributes
// ctx.n(key)       : number of items of a list key;  ctx.has(key): whether a key exists
// ctx.poster(pose) / ctx.img(name): image records for pictures.mjs;  ctx.film: the film of this language, or null
// The numbers after the keys are the room that the layout gives a text; the build fails when a text needs more.
//
// Marks for the scripts:
//   data-uncounted   words that stand on things (the diary lines, the page, Lea's note), in the legal paragraph, or that only an answer
//                    brings; the build counts all others and stops when there are too many (config.json -> budgets.words)
//   data-rise        words of a section that come in once, when the reader gets there (js/enter.js); three in a section at most
//   data-own         written or made by a script: the change of the language in place passes it by (js/ui/words.js)
//   data-steps-back  gives way while somebody plays
//   data-together    pictures that come late come as one (js/loader.js)
import { key, signup, headline, slotTag, sign, question, bind, attrs } from './parts.mjs';
import { picture, capped } from './pictures.mjs';
import { head, bar, foot } from './shell.mjs';

// The nine looks in the order in which the film shows them (launch/studio/films/site/web.py), with the colours of their keys: shell, cross key, A and B,
// and what is printed on the shell. js/scene/materials.js has the same looks for the live card, server/core.mjs their names for the list.
export const LOOKS = { cream: ['#E3D9CD', '#3A363C', '#9A2A52'], obsidian: ['#26272B', '#3B3C41', '#DE3A2C'], gauge: ['#E3D9CD', '#3A363C', '#DB5D32'], indigo: ['#5A52A3', '#B1AEC4', '#B1AEC4'], panel: ['#E3D9CD', '#3A363C', '#9A2A52'],
  sage: ['#AEB8A4', '#363B33', '#DB6630'], sand: ['#D9C7AC', '#3F3831', '#DB5D32'], 'lilac-grey': ['#BBB4BA', '#3A363C', '#9A2A52'], lemon: ['#EDBA2C', '#2F2F31', '#2F2F31'] };
const PRINT = { gauge: 'ticks', panel: 'field', sage: 'split', sand: 'stripe', obsidian: 'trace', indigo: 'dots', 'lilac-grey': 'ribs' };
export const BOOK = 8;             // pages of the booklet (src/assets/img/booklet/<lang>-<n>.png)
const PARTS = ['front', 'keys', 'pads', 'board', 'battery', 'back'];
const PHONE = '(max-width: 37.49em)';
// the width of a picture on phones, in parts of the window: where the screen has three pixels to one, two are enough (pictures.mjs, capped())
const onPhone = (vw) => `${PHONE} and (min-resolution: 2.5dppx) ${+(vw * 2 / 3).toFixed(1)}vw, ${PHONE} ${+vw.toFixed(1)}vw`;
const gap = (ctx) => ctx.languages[ctx.lang].gap ?? ' ';          // what stands between two sentences: nothing in Chinese

// The area of a pose: its poster in a 4:3 frame. The live card comes into the areas of LIVE (js/areas.js, js/scene/); the others are
// pictures. Size and place are set per section (sections.css). data-bleed: card and shadow may run beyond the area, up to the edges of the band.
// sizes: [[media, width of the 4:3 frame], ...]; a poster with more room around the frame is asked for as much wider.
const LIVE = ['hero', 'gesture', 'asks', 'kindred'];
function slot(ctx, pose, { alt, sizes, focus = null, priority = false, over = '' } = {}) {
  const rec = ctx.poster(pose), f = rec.frame, wide = capped(sizes, f ? 1 / (f[2] - f[0]) : 1);
  // the 4:3 frame inside a wider poster (its sidecar), so that the frame fills the area
  const style = f ? `--fx:${f[0]};--fy:${f[1]};--fw:${+(f[2] - f[0]).toFixed(5)};--fh:${+(f[3] - f[1]).toFixed(5)}` : null;
  const lie = (r, what, more = {}) => picture(r, { alt: what, cls: `slot__poster${f ? ' slot__poster--wide' : ''}`, imgCls: 'slot__img', sizes: wide, priority, toned: false, data: { ...more, style: [style, more.style].filter(Boolean).join(';') || null } });
  // some posters come apart: pictures over each other, together the same as the whole (build.mjs, LAYERS)
  const L = rec.layers, sd = rec.sd;
  const poster = pose === 'inside' && L ? `<div class="layers" data-together>${Object.entries(L).map(([n, r], i) => lie(r, i ? '' : alt, { 'data-layer': n })).join('')}</div>`
    : lie(rec, alt, { 'data-display': rec.display || null, 'data-window': rec.window || null, 'data-frame': f ? f.join(' ') : null })
      + (pose === 'privacy' && L && sd ? `<div class="sd" data-sd style="--clip:polygon(${sd.clip.map(([x, y]) => `${+(x * 100).toFixed(2)}% ${+(y * 100).toFixed(2)}%`).join(',')});--way-x:${+(sd.way[0] * 100).toFixed(3)}%;--way-y:${+(sd.way[1] * 100).toFixed(3)}%">${lie(L.sd, '')}</div>` : '');
  const a = { class: `slot slot--${pose}`, 'data-stage': LIVE.includes(pose) ? pose : null, 'data-bleed': LIVE.includes(pose), id: `stage-${pose}` };
  if (focus) Object.assign(a, { tabindex: '0', role: 'group', 'aria-label': focus, 'data-card-focus': '' });
  return `<figure${attrs(a)}><div class="slot__frame">${poster}</div>${over}</figure>`;
}

// ---- 1. The first screen: join the list, and the living card -----------------------------------------------------------
// The words come first in the document, so the field is the first thing after the bar; on phones the card stands above them.
// [data-near] is what stands at the card: two keys of the page, the twins of START and A on the card (the first says that one can play with it),
// and the slip with the visitor's own words, which comes out from under the card (main.js fills it from the event "entry"). .slot__hit is where
// the card takes the pointer: the case and 40 px around it, not the whole 4:3 frame, so that what lies below the card can be clicked.
// [data-playkeys]: the two keys of the page while somebody plays (js/scene/play.js, styles/play.css).
function hero(ctx) {
  const { t, ta } = ctx;
  for (let i = 0; i < ctx.n('hero.demo'); i++) { ctx.use(`hero.demo.${i}.title`, 34); ctx.use(`hero.demo.${i}.line`, 120); }
  for (const k of ['asking', 'denied', 'unsupported', 'failed']) ctx.use(`hero.ears.${k}`, 76);
  ctx.use('hero.keyHeld', 24); ctx.use('hero.keyTap', 24);
  return `<section class="band band--sweep hero" id="top" aria-labelledby="hero-title" data-section="hero" data-ground="paper">
  <div class="hero__words" data-steps-back>
    <div class="hero__say">
      ${headline('h1', 'h1', t('hero.headline', 34), { id: 'hero-title' })}
      <p class="lead hero__lead">${t('hero.lead', 44)}</p>
    </div>
    ${signup(ctx, 1)}
  </div>
  <div class="hero__card">${slot(ctx, 'hero', { alt: ta('a11y.posters.hero', 220), focus: ta('a11y.cardHero', 200), priority: true, over: '<span class="slot__hit"></span>', sizes: [['(min-width: 64em)', '46vw + 185px'], ['', '106vw']] })}</div>
  <div class="hero__near" data-near data-steps-back>
    <div class="hero__talk" data-talk>
      ${key({ size: 'talk', label: `<span data-hold-text data-own>${t('hero.key', 32)}</span><span class="key__timer" data-hold-timer data-own aria-hidden="true"></span>`, 'data-hold-a': '', 'aria-describedby': 'talk-note' })}
      <p class="hero__note" id="talk-note" data-ears-note data-own>${t('hero.note', 48)}</p>
    </div>
    <div class="hero__play">${key({ size: 'start', letter: 'start', label: t('hero.play', 12), 'data-press': 'start' })}</div>
    <article class="slip" data-slip data-uncounted hidden aria-label="${ta('hero.slip.label', 24)}" data-own="aria-label"><div class="slip__paper">
      <p class="slip__top"><span class="slot-tag"><time data-slip-time data-own></time></span></p>
      <p class="slip__text" data-slip-text data-own></p>
      <p class="slip__keys"><button class="textkey" type="button" data-slip-play>${t('hero.slip.listen', 14)}</button><button class="textkey" type="button" data-slip-clear>${t('hero.slip.clear', 14)}</button></p>
    </div></article>
  </div>
  <div class="playkeys" data-playkeys data-uncounted hidden>
    <button class="playkey" type="button" data-play-leave aria-label="${ta('a11y.leaveGame', 40)}">${sign('x')}<span>${t('hero.leave', 12)}</span></button>
    <button class="playkey" type="button" data-play-pause aria-label="${ta('hero.pause', 12)}">${sign('pause')}</button>
  </div>
</section>`;
}

// ---- 2. Hold. Talk. Let go. And the page that is left ----------------------------------------------------------------
// Card and words stand in one window. When it has come to rest, the card plays the three steps once (event "step"); the word of the
// present one has full ink. A press on a word plays from there.
function gesture(ctx) {
  const { t } = ctx;
  const steps = ['hold', 'talk', 'letgo'];
  const beats = steps.map((s, i) => `<li><button class="word" type="button" data-beat="${s}">${headline('span', 'word__in', t(`gesture.beats.${i}`, 12))}</button></li>`).join('');
  const lines = Array.from({ length: ctx.n('gesture.page.lines') }, (_, i) => `<p class="sheet__line">${t(`gesture.page.lines.${i}`, 100)}</p>`).join('');
  ctx.use('gesture.page.meta', 20);        // date and length as the card's display draws them
  // The three words are the headline: it is there for the outline of the document, and not set a second time.
  return `<section class="band band--paper gesture" id="how" aria-labelledby="how-title" data-section="gesture" data-ground="paper">
  <h2 class="vh" id="how-title">${t('gesture.headline', 34)}</h2>
  <div class="sweep gesture__scene"><div class="grid gesture__grid">
    <div class="gesture__card">${slot(ctx, 'gesture', { alt: ctx.ta('a11y.posters.gesture', 220), sizes: [['(min-width: 64em)', '62vw'], ['', '118vw']] })}</div>
    <ol class="beats" data-beats>${beats}</ol>
  </div></div>
  <div class="grid gesture__left">
    ${headline('h3', 'h2 gesture__label', t('gesture.pageLabel', 24), { 'data-rise': true })}
    <article class="sheet gesture__sheet" data-rise data-uncounted><div class="sheet__paper">
      <p class="sheet__top">${slotTag(t('gesture.page.slot', 8), t('gesture.page.time', 8))}<span class="sheet__date">${t('gesture.page.date', 32)}</span><span class="sheet__length">${t('gesture.page.length', 14)}</span></p>
      <div class="sheet__lines">
        <h4 class="sheet__title">${t('gesture.page.title', 34)}</h4>
        ${lines}
        <p class="sheet__todo"><span class="sheet__box" aria-hidden="true"></span><span><span class="sheet__todo-label">${t('gesture.page.todoLabel', 14)}</span> ${t('gesture.page.todo', 48)}</span></p>
      </div>
    </div></article>
  </div>
</section>`;
}

// ---- 4. Small things count: photographs of the family's own kind, each with what somebody said there, and the film ------
// A wall in rows that end flush: every picture is as wide as its share of the row, so all of a row are equally high (sections.css, .wall).
// On phones the wall is a strip. life.scenes[] names the picture (pic: a file in assets/img/life) and its words; config.json -> life.rows
// may say another order of rows (numbers from 1, "film").
const ROWS = { 1: [[1]], 2: [[1, 2]], 3: [[1, 2], [3, 'film']], 4: [[1, 2], [3, 4], ['film']], 5: [[1, 2], [3, 4], [5, 'film']], 6: [[1, 2], [3, 4, 5], [6, 'film']] };
const BARE = { ...ROWS, 3: [[1, 2], [3]], 4: [[1, 2], [3, 4]], 5: [[1, 2], [3, 4, 5]], 6: [[1, 2], [3, 4], [5, 6]] };         // a language without the film
const FILM_AR = 16 / 9, GAP = 24, STRIP = 1, SHEET = 0.8;       // px between two pictures; height and greatest width of the strip in widths of the phone
function life(ctx) {
  const { t, ta, film } = ctx;
  const n = ctx.n('life.scenes'), rows = ctx.cfg.life?.rows?.[n] ?? (film ? ROWS : BARE)[n] ?? [Array.from({ length: n }, (_, i) => i + 1)];
  const recs = Array.from({ length: n }, (_, i) => ctx.img(ctx.raw(`life.scenes.${i}.pic`)));
  // the width of a picture in its row: its share of the page between the margins (five per cent, 1920 px at most), less the gaps
  const sizes = (ar, row) => {
    const s = ar / row.reduce((a, x) => a + (x === 'film' ? FILM_AR : recs[x - 1].ar), 0), gaps = GAP * (row.length - 1) * s;
    return `(min-width: 120em) ${Math.round(1728 * s - gaps)}px, calc(${+(90 * s).toFixed(2)}vw - ${Math.round(gaps)}px)`;
  };
  const snap = (i, row) => {
    const k = (f, m) => t(`life.scenes.${i}.${f}`, m), r = recs[i], own = r.narrow ? SHEET : Math.min(SHEET, STRIP * r.ar);
    return `<figure class="snap" style="--ar:${+r.ar.toFixed(4)};--own:${+own.toFixed(4)}">
        ${picture(r, { alt: ta(`life.scenes.${i}.alt`, 240), sizes: `${onPhone(own * 100)}, ${sizes(r.ar, row)}`, narrow: [PHONE, capped([['', `${SHEET * 100}vw`]])], cls: 'snap__pic' })}
        <figcaption class="snap__cap" data-uncounted>${slotTag(k('slot', 8), k('time', 8))}<p class="snap__line">${k('line', gap(ctx) ? 90 : 45)}</p></figcaption>
      </figure>`;
  };
  // the film is not a part of the strip that the wall is on phones: it stands after it, and the row it lies in keeps its room
  const wall = rows.map((row, r) => `<div class="wall__row" style="--row:${r + 1}">${row.map((x) => (x === 'film' ? `<span class="wall__room" style="--ar:${FILM_AR.toFixed(4)}"></span>` : snap(x - 1, row))).join('')}</div>`).join('\n      ');
  const at = rows.findIndex((row) => row.includes('film')), its = rows[at];
  return `<section class="band band--paper life" id="days" aria-labelledby="days-title" data-section="life" data-ground="paper">
  <header class="grid life__head">${headline('h2', 'h2', t('life.headline', 34), { id: 'days-title', 'data-rise': true })}</header>
  <div class="album">
    <div class="wall" data-wall role="group" aria-labelledby="days-title">
      ${wall}
    </div>
    ${film && its ? movie(ctx, sizes(FILM_AR, its), { row: at + 1, gaps: its.length - 1, share: FILM_AR / its.reduce((a, x) => a + (x === 'film' ? FILM_AR : recs[x - 1].ar), 0) }) : ''}
  </div>
  ${film ? cinema(ctx, 'life', film, ta('film.label', 60)) : ctx.use('film.play', 24) + ctx.use('film.again', 24) + ctx.use('film.close', 12) + ctx.use('film.label', 60)}
</section>`;
}
// The film: its cover is a picture of the wall with a key on it; it plays in a dialog, as large as the window (js/ui/film.js), with sound, and only
// when somebody presses the key. Without scripts the player of the browser stands in the wall.
const sources = (film, tall) => {
  const of = (f, media) => f.map(({ url, type }) => `<source${attrs({ media, src: url, type })}>`).join('');
  return (tall ? of(film.tall, PHONE) : '') + of(film.wide);
};
const captions = (ctx, film) => !film.captions ? '' : `<track kind="captions" srclang="${ctx.lang}" label="${ctx.languages[ctx.lang].name}" src="${film.captions}">`;
const plain = (ctx, film, label) => `<noscript><video class="film__plain" controls playsinline preload="none" poster="${film.cover.poster}" aria-label="${label}">${sources(film)}${captions(ctx, film)}</video></noscript>`;
const playKey = (ctx, label) => `<span class="film__play"><span class="key__well" aria-hidden="true"><span class="key__cap">${sign('play')}</span></span><span class="film__playlabel" data-film-label>${label}</span></span>`;
function movie(ctx, sizes, { row, gaps, share }) {
  const { t, ta, film } = ctx;
  const { wide, light } = film.cover, tall = wide.narrow;
  return `<div class="film film--${light ? 'light' : 'dark'}" data-film style="--ar:${FILM_AR.toFixed(4)}${tall ? `;--tall:${+tall.ar.toFixed(4)}` : ''};--row:${row};--gaps:${gaps};--share:${share.toFixed(5)}">
        <button class="film__open" type="button" data-film-play="life" data-again="${ta('film.again', 24)}" aria-haspopup="dialog">${picture(wide, { sizes: `${onPhone(100)}, ${sizes}`, narrow: tall && [PHONE, capped([['', '100vw']])], cls: 'film__still' })}
          ${playKey(ctx, t('film.play', 24))}</button>
        ${plain(ctx, film, ta('film.label', 60))}
      </div>`;
}
function cinema(ctx, name, film, label, first = null) {
  return `<dialog class="cinema" data-cinema="${name}" aria-label="${label}">
    <video${attrs({ class: 'cinema__video', 'data-film-video': true, controls: true, playsinline: true, preload: 'none', width: 1280, height: 720, 'data-poster-wide': first, 'data-poster-tall': film.cover.tall })} aria-label="${label}">${sources(film, true)}${captions(ctx, film)}</video>
    <button class="cinema__close" type="button" data-cinema-close aria-label="${ctx.ta('film.close', 12)}">${sign('x')}</button>
  </dialog>`;
}
// A film that moves by itself, without sound, for as long as it is in view (js/ui/reel.js): its first picture stands there from the start and stays where
// the film does not come. From our own host only. The key at its corner stops it.
function reel(ctx, name, { alt, sizes, narrow = '100vw' }) {
  const r = ctx.reel(name);
  return `<div class="reel" data-reel="${name}">
      ${picture(r.still, { alt, sizes, narrow: r.still.narrow && [PHONE, capped([['', narrow]])], cls: 'reel__still', toned: false })}
      <video${attrs({ class: 'reel__film', muted: true, loop: true, playsinline: true, preload: 'none', 'aria-hidden': 'true', tabindex: '-1', disablepictureinpicture: true })}>${sources(r, true)}</video>
    </div>`;
}
const stopKey = (ctx, name) => `<button class="stop" type="button" data-reel-key="${name}" aria-label="${ctx.ta('film.pause', 24)}" data-go="${ctx.ta('film.go', 24)}" hidden>${sign('pause')}</button>`;

// ---- 3. Some things deserve a real button: A and B, close, in the dark; the key opens the film -------------------------
function feel(ctx) {
  const { t, ta, button: film } = ctx, label = ta('feel.label', 60);
  if (!film) { ctx.use('feel.label', 60); ctx.use('a11y.posters.feel', 220); }
  return `<section class="band band--night feel" id="feel" aria-labelledby="feel-title" data-section="feel" data-ground="dark">
  ${film ? reel(ctx, 'button', { alt: ta('a11y.posters.feel', 220), sizes: '100vw', narrow: '120vw' }) : ''}
  <div class="grid feel__words">
    ${headline('h2', 'h2 feel__head', t('feel.headline', 48), { id: 'feel-title', 'data-rise': true })}
    ${film ? `<div class="feel__film"><button class="film__open" type="button" data-film-play="feel" data-again="${ta('film.again', 24)}" aria-haspopup="dialog">${playKey(ctx, t('film.play', 24))}</button>${plain(ctx, film, label)}</div>` : ''}
  </div>
  ${film ? stopKey(ctx, 'button') + cinema(ctx, 'feel', film, label, film.cover.poster) : ''}
</section>`;
}

// ---- 5. It asks before it acts: the request, answered here with the keys under the card --------------------------------
function asks(ctx) {
  const { t, ta } = ctx;
  return `<section class="band band--sweep asks" id="asks" aria-labelledby="asks-title" data-section="asks" data-ground="paper">
  <div class="grid asks__grid">
    <header class="head asks__head">${headline('h2', 'h2', t('asks.headline', 34), { id: 'asks-title', 'data-rise': true })}<p class="lead" data-rise>${t('asks.text', 110)}</p></header>
    <div class="asks__play">
      <div class="asks__card">${slot(ctx, 'asks', { alt: ta('a11y.posters.asks', 220), focus: ta('a11y.cardAsks', 160), sizes: [['(min-width: 64em)', '64vw'], ['', '122vw']] })}</div>
      <div class="vh" data-display-twin>${[t('asks.demo.label', 22), t('asks.demo.risk', 16), `${t('asks.demo.agent', 22)}, ${t('asks.demo.left', 5)}`, `${t('asks.demo.summary', 60)} ${t('asks.demo.options.0', 12)} / ${t('asks.demo.options.1', 12)}`, t('asks.demo.keys', 24)].join(gap(ctx) ? '. ' : '。')}${gap(ctx) ? '.' : '。'}</div>
      <div class="demo" data-asks-demo hidden>
        <span class="vh" id="asks-keys">${t('asks.demo.keys', 24)}</span>
        <div class="demo__keys" role="group" aria-labelledby="asks-title">
          <span class="cross">
            <button class="cross__arm cross__arm--left" type="button" data-card-key="left" aria-label="${ta('asks.demo.options.0', 12)}" aria-pressed="true"><span class="cross__tip">${sign('left')}</span></button>
            <span class="cross__hub" aria-hidden="true"></span>
            <button class="cross__arm cross__arm--right" type="button" data-card-key="right" aria-label="${ta('asks.demo.options.1', 12)}" aria-pressed="false"><span class="cross__tip">${sign('right')}</span></button>
          </span>
          <span class="demo__ab">
            ${key({ size: 'md', label: 'B', letter: 'B', cls: 'key--letter demo__b', 'data-card-key': 'b', 'aria-describedby': 'asks-keys' })}
            ${key({ size: 'md', label: 'A', letter: 'A', cls: 'key--letter demo__a', 'data-card-key': 'a', 'aria-describedby': 'asks-keys' })}
          </span>
        </div>
        <p class="demo__result" data-asks-result data-own></p>
      </div>
    </div>
  </div>
</section>`;
}

// ---- 6. Kindred: two cards touch --------------------------------------------------------------------------------------
function kindred(ctx) {
  const { t, ta } = ctx;
  const facts = Array.from({ length: ctx.n('kindred.facts') }, (_, i) => `<li>${t(`kindred.facts.${i}`, 60)}</li>`).join('');
  const note = Array.from({ length: ctx.n('kindred.note') }, (_, i) => `<li>${t(`kindred.note.${i}`, 48)}</li>`).join('');
  return `<section class="band band--lilac kindred" id="kindred" aria-labelledby="kindred-title" data-section="kindred" data-ground="lilac">
  <div class="kindred__scene grid">
    <header class="head kindred__head">${headline('h2', 'h2', t('kindred.headline', 34), { id: 'kindred-title', 'data-rise': true })}</header>
    <div class="kindred__card">${slot(ctx, 'kindred', { alt: ta('a11y.posters.kindred', 260), sizes: [['(min-width: 64em)', '92vw'], ['', '106vw']] })}</div>
    <p class="lead kindred__lead" data-rise>${t('kindred.lead', 110)}</p>
  </div>
  <div class="grid kindred__body">
    <ul class="facts">${facts}</ul>
    <figure class="sheet note" data-rise data-uncounted><div class="sheet__paper">
      <figcaption class="note__head">${t('kindred.noteHeading', 26)}</figcaption>
      <ul class="sheet__lines note__lines">${note}</ul>
    </div></figure>
  </div>
  ${['title', 'code', 'askLea', 'askSam', 'keys'].map((k) => ctx.use(`kindred.screen.${k}`, 40)).join('')}
</section>`;
}

// ---- 7. Yours, not ours: night, the microSD card comes half out of its slot, once; four lines ---------------------------
function privacy(ctx) {
  const { t, ta } = ctx;
  const lines = Array.from({ length: ctx.n('privacy.lines') }, (_, i) => `<li class="claim">${t(`privacy.lines.${i}`, 90)}</li>`).join('');
  return `<section class="band band--night privacy" id="privacy" aria-labelledby="privacy-title" data-section="privacy" data-ground="night">
  <div class="grid privacy__scene">
    ${headline('h2', 'h2 privacy__statement', t('privacy.headline', 34), { id: 'privacy-title', 'data-rise': true })}
    <div class="privacy__card">${slot(ctx, 'privacy', { alt: ta('a11y.posters.privacy', 220), sizes: [['(min-width: 64em)', '74vw'], ['', '104vw']] })}</div>
    <ul class="claims" data-rise>${lines}</ul>
  </div>
</section>`;
}

// ---- 8. Care, all the way in: the card comes apart as the reader gets there, the names of the parts beside it ----------
function inside(ctx) {
  const { t, ta } = ctx;
  return `<section class="band band--smoke inside" id="inside" aria-labelledby="inside-title" data-section="inside" data-ground="smoke">
  <div class="grid inside__scene">
    ${headline('h2', 'h2 inside__head', t('inside.headline', 34), { id: 'inside-title', 'data-rise': true })}
    <div class="inside__card">${slot(ctx, 'inside', { alt: ta('a11y.posters.inside', 220), sizes: [['(min-width: 64em) and (min-aspect-ratio: 8/5)', '126.7vh - 71px'], ['(min-width: 64em)', '73.4vw'], ['', '124vw']], over: names(ctx) })}</div>
    <p class="lead inside__text" data-rise>${t('inside.size', 60)}</p>
  </div>
</section>`;
}
// The names: the sidecar of the poster says where they take hold ("parts": [[x, y] x 6], shares of the 4:3 frame). Without it they
// are there for the ear alone.
function names(ctx) {
  const at = ctx.poster('inside').parts || [], name = (i) => ctx.t(`inside.parts.${i}`, 16);
  if (at.length !== PARTS.length) return `<ol class="vh">${PARTS.map((_, i) => `<li>${name(i)}</li>`).join('')}</ol>`;
  return `<ol class="names" data-uncounted>${at.map(([x, y], i) => `<li class="names__one" style="--x:${x};--y:${y}"><span>${name(i)}</span></li>`).join('')}</ol>`;
}

// ---- 9. The booklet: eight pages to leaf through ------------------------------------------------------------------------
// The pages lie one after the other in the document and are read like that without scripts (a strip on every screen); js/ui/book.js makes the booklet of
// them. They are pictures of printed pages: what stands on them is their text for the ear (src/copy/booklet.json, written with the pictures).
function manual(ctx) {
  const { t, ta } = ctx;
  const pages = Array.from({ length: BOOK }, (_, i) => `<li class="page" data-page="${i + 1}">${picture(ctx.img(`booklet-${ctx.lang}-${i + 1}`), { alt: ctx.booklet(i), sizes: `${PHONE} 90vw, (min-width: 64em) 32vw, 46vw`, cls: 'page__pic', imgCls: 'page__img', toned: false })}</li>`).join('');
  return `<section class="band manual" id="manual" aria-labelledby="manual-title" data-section="manual" data-ground="table">
  <div class="grid manual__scene">
    ${headline('h2', 'h2 manual__head', t('manual.headline', 34), { id: 'manual-title', 'data-rise': true })}
    <div class="book" data-book data-printed role="group" aria-labelledby="manual-title">
      <div class="book__stage" data-book-stage><ol class="book__pages" data-book-pages tabindex="0" aria-label="${ta('manual.pages', 40)}">${pages}</ol></div>
      <div class="book__keys" data-book-keys hidden>
        <button class="arrow" type="button" data-book-turn="-1" aria-label="${ta('manual.back', 24)}">${sign('left')}</button>
        <p class="book__no" data-book-no data-own aria-live="polite"></p>
        <button class="arrow" type="button" data-book-turn="1" aria-label="${ta('manual.next', 24)}">${sign('right')}</button>
      </div>
    </div>
  </div>
</section>`;
}

// ---- 10. Nine looks, and the form: which one, and the place on the list ---------------------------------------------------
// The film turns one card through nine looks; the small cards under it are the choice (js/ui/looks.js): the card turns to the chosen look and stays so, the
// live cards of the page wear it, and it goes with the form. Without scripts the small cards still belong to the form that follows them.
const chip = (c) => {
  const [shell, cross, ab] = LOOKS[c], mark = PRINT[c];
  return `<svg class="chip__card" viewBox="0 0 56 36" aria-hidden="true" focusable="false"><path class="chip__shell" fill="${shell}" d="M8.6 1H52a3 3 0 0 1 3 3v28a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V8.6a3 3 0 0 1 .9-2.1L6.5 1.9A3 3 0 0 1 8.6 1z"/>${mark ? MARKS[mark] : ''}<rect x="19" y="6.5" width="19.5" height="13" rx="2.4" fill="#17161A"/><path fill="${cross}" d="M9.2 16.2h3.6v3.3h3.3v3.6h-3.3v3.3H9.2v-3.3H5.9v-3.6h3.3z"/><circle cx="40.5" cy="27.2" r="2.9" fill="${ab}"/><circle cx="48.2" cy="22.8" r="2.9" fill="${ab}"/></svg>`;
};
// what is printed on the shells, as much of it as a card of 56 px can show
const MARKS = {
  stripe: '<path fill="none" stroke="#5E4B3B" stroke-width="1.5" d="M1.8 13V9L9 2.8h40l5.2 4.4"/><path fill="none" stroke="#DB5D32" stroke-width="1.5" d="M1.8 15.6V11.200L10 4.600h38.200l6 5"/>',
  trace: '<path fill="none" stroke="#D9D7D4" stroke-width=".7" d="M7.500 13.500V9.500L13 4h30l5.500 5.500V14"/><path fill="none" stroke="#DE3A2C" stroke-width=".7" d="M9.500 13.500v-3.200L14 5.600h28l4.500 4.700v3.700"/>',
  split: '<path fill="#7D8C78" d="M55 14v18a3 3 0 0 1-3 3H33z"/><path stroke="#DB6630" stroke-width="1.200" d="M31 35 55 11.600"/>',
  field: '<rect x="35.500" y="18.600" width="17.600" height="13" rx="6.500" transform="rotate(-29.700 44.300 25)" fill="#C2BBB4"/><circle cx="11" cy="21.300" r="7.300" fill="#C2BBB4"/>',
  ticks: '<circle cx="11" cy="21.300" r="7.300" fill="none" stroke="#55525A" stroke-width="1.100" stroke-dasharray=".6 1.310"/>',
  dots: '<path fill="none" stroke="#7F78BE" stroke-width="1.300" stroke-dasharray=".01 2.600" stroke-linecap="round" d="M42 5h12M43.300 7.600H54M42 10.200h12M43.300 12.800H54M42 15.400h12M18 22h20M16.700 24.600H36M18 27.200h16M16.700 29.800H34M18 32.400h18"/>',
  ribs: '<path stroke="#A199A0" stroke-width=".8" d="M5 8v25M8 5v28M11 3v30M14 2.500v31M17 2.500v31M41 2.500v31M44 2.500v31M47 2.500v31M50 2.500v31"/>',
};
function looks(ctx) {
  const { t, ta } = ctx, names = Object.keys(LOOKS);
  const chips = names.map((c, i) => `<label class="chip" for="colour-${c}"><input class="chip__input" type="radio" name="colour" id="colour-${c}" value="${c}" form="signup-2" data-colour-input>${chip(c)}<span class="chip__name">${t(`colours.names.${c}`, 14)}</span></label>`).join('');
  return `<section class="band looks" id="looks" aria-labelledby="looks-title" data-section="looks" data-ground="sand">
  ${reel(ctx, 'looks', { alt: ta('a11y.posters.colours', 220), sizes: '(min-width: 64em) 100vw, 150vw' })}
  <div class="grid looks__scene">
    ${headline('h2', 'h2 looks__head', t('colours.headline', 34), { id: 'looks-title', 'data-rise': true })}
    <fieldset class="chips" data-looks><legend class="vh">${t('colours.headline', 34)}</legend>${chips}</fieldset>
    ${stopKey(ctx, 'looks')}
    <div class="looks__list" id="list">${signup(ctx, 2)}</div>
  </div>
</section>`;
}

// ---- 11. Questions -----------------------------------------------------------------------------------------------------
function faq(ctx) {
  const { t } = ctx;
  const items = Array.from({ length: ctx.n('faq.items') }, (_, i) => question({ q: t(`faq.items.${i}.q`, 40), a: t(`faq.items.${i}.a`, 130), open: i === 0 })).join('');
  return `<section class="band band--paper faq" id="questions" aria-labelledby="faq-title" data-section="faq" data-ground="paper">
  <div class="grid">
    ${headline('h2', 'h2 faq__head', t('faq.headline', 34), { id: 'faq-title' })}
    <div class="qas">${items}</div>
  </div>
</section>`;
}

// ---- strings for the scripts ---------------------------------------------------------------------------------------------
// What the card's display shows is in the language that languages.mjs names for the page; the text beside the card is the reader's. These are
// the display's strings, from the copy of that language.
function display(ctx) {
  const en = (k) => ctx.en(k);
  const n = (k) => ctx.n(k);
  return {
    lang: ctx.languages[ctx.lang].display,
    hero: { demo: Array.from({ length: n('hero.demo') }, (_, i) => ({ title: en(`hero.demo.${i}.title`), line: en(`hero.demo.${i}.line`) })) },
    page: {
      title: en('gesture.page.title'), meta: en('gesture.page.meta'), todo: en('gesture.page.todo'),
      lines: Array.from({ length: n('gesture.page.lines') }, (_, i) => en(`gesture.page.lines.${i}`)),
    },
    asks: { agent: en('asks.demo.agent'), left: en('asks.demo.left'), summary: en('asks.demo.summary'), options: [en('asks.demo.options.0'), en('asks.demo.options.1')], sent: en('asks.demo.sent') },
    kindred: Object.fromEntries(['title', 'code', 'askLea', 'askSam', 'keys'].map((k) => [k, en(`kindred.screen.${k}`)])),
  };
}

// The speech files lie on the servers in numbered pieces: the page names the first part of their names and how many there are (js/main.js, ears())
const packed = (assets) => Object.fromEntries(Object.entries(assets).map(([n, { pieces, ...a }]) => [n, { ...a, pieces: pieces.length > 1 ? [pieces[0].replace(/\.000\.bin$/, ''), pieces.length] : pieces }]));

// Strings that the scripts need, in the reader's language. form.js reads data.form alone, before main.js has arrived.
function data(ctx) {
  const pick = (k) => ctx.raw(k), own = (k) => bind(pick(k), ctx.lang);
  const branch = (k) => { const v = ctx.tree(k); const walk = (o, p) => (Array.isArray(o) ? o.map((x, i) => walk(x, `${p}.${i}`)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([a, x]) => [a, walk(x, `${p}.${a}`)])) : pick(p)); return walk(v, k); };
  const o = {
    lang: ctx.lang,
    base: ctx.base,
    endpoint: ctx.cfg.form.endpoint,
    form: { states: branch('form.states'), errors: branch('form.errors'), written: pick('form.written') },
    hero: {
      // with the same hard spaces as in the page: a script puts them there in place of what stands there
      key: own('hero.key'), held: own('hero.keyHeld'), tap: own('hero.keyTap'), note: own('hero.note'), slip: pick('hero.slip.label'),
      ears: Object.fromEntries(Object.keys(ctx.tree('hero.ears')).map((k) => [k, own(`hero.ears.${k}`)])),
      demo: Array.from({ length: ctx.n('hero.demo') }, (_, i) => ({ title: bind(pick(`hero.demo.${i}.title`)), line: bind(pick(`hero.demo.${i}.line`)) })),
    },
    asks: {
      agent: pick('asks.demo.agent'), left: pick('asks.demo.left'), summary: pick('asks.demo.summary'), risk: pick('asks.demo.risk'),
      options: [pick('asks.demo.options.0'), pick('asks.demo.options.1')], sent: pick('asks.demo.sent'),
      resultDeny: pick('asks.resultDeny'), resultAllow: pick('asks.resultAllow'),
    },
    kindred: { code: pick('kindred.screen.code') },
    display: display(ctx),
    canvas: pick('a11y.canvas'),
    colours: Object.fromEntries(Object.keys(LOOKS).map((c) => [c, pick(`colours.names.${c}`)])),
    looks: ctx.reel('looks').times,
    live: branch('a11y.live'),
    os: branch('a11y.os'),
    putDown: pick('a11y.putDown'),
    speech: ctx.speech && { ...ctx.speech, assets: packed(ctx.speech.assets) },
  };
  return `<script type="application/json" id="anet-data">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
}

export function render(ctx) {
  const body = [hero(ctx), gesture(ctx), feel(ctx), life(ctx), asks(ctx), kindred(ctx), privacy(ctx), inside(ctx), manual(ctx), looks(ctx), faq(ctx)].join('\n');
  return `<!doctype html>
<html lang="${ctx.htmlLang}" class="no-js" data-home="${[ctx.base, ...ctx.langs].join(' ')}">
${head(ctx, { title: ctx.ta('meta.title', 60), description: ctx.ta('meta.description', 160), ogTitle: ctx.ta('meta.ogTitle', 60), ogDescription: ctx.ta('meta.ogDescription', 200) })}
<body>
${bar(ctx)}
<main id="main" tabindex="-1">
${body}
</main>
${foot(ctx)}
<div class="stage" id="stage" data-own aria-hidden="true"></div>
<p class="vh" id="display-live" aria-live="polite" data-display-live data-own></p>
${data(ctx)}
${ctx.scripts}
</body>
</html>
`;
}
