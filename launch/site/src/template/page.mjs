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
import { key, signup, light, headline, slotTag, sign, question, bind, attrs } from './parts.mjs';
import { picture, capped } from './pictures.mjs';
import { head, bar, foot } from './shell.mjs';

const COLOURS = ['cream', 'two-tone', 'lilac-grey', 'smoke'];
// The four colour stills (the owner's panels): the choice in "Four colors." and the large picture beside the form.
export const STILLS = COLOURS.map((c) => `colour-${c}`);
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

// ---- 3. Small things count: photographs of the family's own kind, each with what somebody said there, and the film ------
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
  ${film ? cinema(ctx) : ctx.use('film.play', 24) + ctx.use('film.again', 24) + ctx.use('film.close', 12) + ctx.use('film.label', 60)}
</section>`;
}
// The film: its cover is a picture of the wall with a key on it; it plays in a dialog, as large as the window (js/ui/film.js). Nothing plays by
// itself. Without scripts the player of the browser stands in the wall.
const sources = (film, tall) => {
  const of = (f, media) => f.map(({ url, type }) => `<source${attrs({ media, src: url, type })}>`).join('');
  return (tall ? of(film.tall, PHONE) : '') + of(film.wide);
};
const captions = (ctx) => !ctx.film.captions ? '' : `<track kind="captions" srclang="${ctx.lang}" label="${ctx.languages[ctx.lang].name}" src="${ctx.film.captions}">`;
function movie(ctx, sizes, { row, gaps, share }) {
  const { t, ta, film } = ctx;
  const { wide, light } = film.cover, tall = wide.narrow;
  return `<div class="film film--${light ? 'light' : 'dark'}" data-film style="--ar:${FILM_AR.toFixed(4)}${tall ? `;--tall:${+tall.ar.toFixed(4)}` : ''};--row:${row};--gaps:${gaps};--share:${share.toFixed(5)}">
        <button class="film__open" type="button" data-film-play data-again="${ta('film.again', 24)}" aria-haspopup="dialog">${picture(wide, { sizes: `${onPhone(100)}, ${sizes}`, narrow: tall && [PHONE, capped([['', '100vw']])], cls: 'film__still' })}
          <span class="film__play"><span class="key__well" aria-hidden="true"><span class="key__cap">${sign('play')}</span></span><span class="film__playlabel" data-film-label>${t('film.play', 24)}</span></span></button>
        <noscript><video class="film__plain" controls playsinline preload="none" poster="${film.cover.poster}" aria-label="${ta('film.label', 60)}">${sources(film)}${captions(ctx)}</video></noscript>
      </div>`;
}
function cinema(ctx) {
  const { ta, film } = ctx, label = ta('film.label', 60);
  return `<dialog class="cinema" data-cinema aria-label="${label}">
    <video${attrs({ class: 'cinema__video', 'data-film-video': true, controls: true, playsinline: true, preload: 'none', width: 1280, height: 720, 'data-poster-tall': film.cover.tall })} aria-label="${label}">${sources(film, true)}${captions(ctx)}</video>
    <button class="cinema__close" type="button" data-cinema-close aria-label="${ta('film.close', 12)}">${sign('x')}</button>
  </dialog>`;
}

// ---- 4. It asks before it acts: the request, answered here with the keys under the card --------------------------------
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

// ---- 5. Kindred: two cards touch --------------------------------------------------------------------------------------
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

// ---- 6. Yours, not ours: night, the microSD card comes half out of its slot, once; four lines ---------------------------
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

// ---- 7. Real keys, open inside: the card comes apart as the reader gets there, the names of the parts beside it ----------
function inside(ctx) {
  const { t, ta } = ctx;
  return `<section class="band band--smoke inside" id="inside" aria-labelledby="inside-title" data-section="inside" data-ground="smoke">
  <div class="grid inside__scene">
    ${headline('h2', 'h2 inside__head', t('inside.headline', 34), { id: 'inside-title', 'data-rise': true })}
    <div class="inside__card">${slot(ctx, 'inside', { alt: ta('a11y.posters.inside', 220), sizes: [['(min-width: 64em) and (min-aspect-ratio: 8/5)', '126.7vh - 71px'], ['(min-width: 64em)', '73.4vw'], ['', '124vw']], over: names(ctx) })}</div>
    <p class="lead inside__text" data-rise><span class="inside__size">${t('inside.size', 60)}</span>${gap(ctx)}${t('inside.text', 90)}</p>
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

// ---- 8. Four colors: the four stills are the choice --------------------------------------------------------------------
// Without scripts the choice belongs to the form that follows it; with scripts it goes with both (form.js).
function colours(ctx) {
  const { t, ta } = ctx;
  const chosen = t('colours.chosen', 14);
  const panels = COLOURS.map((c) => `<label class="panel panel--${c}" for="colour-${c}">
      <input class="panel__input" type="radio" name="colour" id="colour-${c}" value="${c}" form="signup-2" data-colour-input>
      ${picture(ctx.img(`colour-${c}`), { sizes: '(min-width: 64em) and (min-aspect-ratio: 8/5) calc(75vh - 46px), 50vw', cls: 'panel__pic', imgCls: 'panel__img', toned: false })}
      <span class="panel__text"><span class="panel__name">${light('panel__light')}${t(`colours.names.${c}`, 18)}</span><span class="vh panel__chosen">${chosen}</span></span>
    </label>`).join('');
  return `<section class="band colours" id="colours" aria-labelledby="colours-title" data-section="colours" data-ground="paper">
  <header class="grid colours__head">${headline('h2', 'h2', t('colours.headline', 34), { id: 'colours-title', 'data-rise': true })}</header>
  <fieldset class="panels" aria-describedby="colours-alt"><legend class="vh">${t('colours.headline', 34)}</legend>${panels}</fieldset>
  <p class="vh" id="colours-alt">${ta('a11y.posters.colours', 220)}</p>
</section>`;
}

// ---- 9. Join the waiting list: the form again, the chosen colour beside it ------------------------------------------------
function list(ctx) {
  const { t } = ctx;
  // one picture per colour; only the chosen one is displayed (and fetched): Cream until the reader has chosen
  const stills = COLOURS.map((c) => picture(ctx.img(`colour-${c}`), { sizes: '(min-width: 64em) 94vw, 150vw', cls: 'list__still', imgCls: 'list__img', toned: false, data: { 'data-still': c } })).join('');
  return `<section class="band band--sweep list" id="list" aria-labelledby="list-title" data-section="list" data-ground="paper">
  <div class="list__pic" aria-hidden="true">${stills}</div>
  <div class="grid"><div class="list__text">
    ${headline('h2', 'h2', t('list.headline', 34), { id: 'list-title' })}
    ${signup(ctx, 2)}
  </div></div>
</section>`;
}

// ---- 10. Questions -----------------------------------------------------------------------------------------------------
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
    colours: Object.fromEntries(COLOURS.map((c) => [c, pick(`colours.names.${c}`)])),
    live: branch('a11y.live'),
    os: branch('a11y.os'),
    speech: ctx.speech && { ...ctx.speech, assets: packed(ctx.speech.assets) },
  };
  return `<script type="application/json" id="anet-data">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
}

export function render(ctx) {
  const body = [hero(ctx), gesture(ctx), life(ctx), asks(ctx), kindred(ctx), privacy(ctx), inside(ctx), colours(ctx), list(ctx), faq(ctx)].join('\n');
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
