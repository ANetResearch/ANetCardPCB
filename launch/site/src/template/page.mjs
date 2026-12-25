// The landing page. render(ctx) returns the whole document for one language.
// ctx.t(key, max)  : text of a copy key, escaped, inline links and emphasis turned into HTML; max = longest allowed text
// ctx.ta(key, max) : the same as plain text for attributes
// ctx.n(key)       : number of items of a list key;  ctx.has(key): whether a key exists
// ctx.poster(pose) / ctx.img(name): image records for parts.picture;  ctx.film: the film of this language, or null
// The numbers after the keys are the room that the layout gives a text; the build fails when a text needs more.
// data-uncounted: words that stand on things (the diary lines, the page, Lea's note), in the legal paragraph, or that only an
// answer brings; the build counts all others and stops when there are too many (config.json -> budgets.words).
import { key, signup, light, headline, entry, slotTag, picture, bind, attrs } from './parts.mjs';
import { head, bar, foot } from './shell.mjs';

const COLOURS = ['cream', 'two-tone', 'lilac-grey', 'smoke'];
// One picture per scene of life.scenes, in the order of the copy, with its place in the layout (sections.css).
const SCENES = [
  { name: 'life-bicycle', cls: 'wide', sizes: '(min-width: 64em) 73vw, (min-width: 37.5em) 95vw, 120vw' },
  { name: 'life-rain', cls: 'tall', sizes: '(min-width: 64em) 69vw, (min-width: 37.5em) 95vw, 120vw' },
  { name: 'life-train', cls: 'second', sizes: '(min-width: 64em) 52vw, (min-width: 37.5em) 95vw, 120vw' },
];
export const PICTURES = SCENES.map((s) => s.name);
// The four colour stills (the owner's panels): the choice in "Four colors." and the large picture beside the form.
export const STILLS = COLOURS.map((c) => `colour-${c}`);
const PARTS = ['front', 'keys', 'pads', 'board', 'battery', 'back'];

// A named stage area: the live card is drawn into its rectangle; without WebGL its poster stands there. Its size and place
// are set per section (sections.css). data-bleed: the card and its shadow may run beyond it, up to the edges of the band.
// sizes: [[media, width of the 4:3 frame], ...]; a poster with more room around the frame is asked for as much wider.
function slot(ctx, pose, { alt, sizes, focus = null, priority = false, over = '' } = {}) {
  const rec = ctx.poster(pose);
  const f = rec.frame;       // the 4:3 frame inside a wider poster (its sidecar), so that the frame fills the area
  const style = f ? `--fx:${f[0]};--fy:${f[1]};--fw:${+(f[2] - f[0]).toFixed(5)};--fh:${+(f[3] - f[1]).toFixed(5)}` : null;
  const k = f ? +(f[2] - f[0]).toFixed(4) : 1;
  const wide = sizes.map(([media, w]) => `${media ? media + ' ' : ''}${k === 1 && !/[+-]/.test(w) ? w : `calc((${w}) / ${k})`}`).join(', ');
  const poster = picture(rec, { alt, cls: `slot__poster${f ? ' slot__poster--wide' : ''}`, imgCls: 'slot__img', sizes: wide, priority, lazy: !priority,
    data: { style, 'data-display': rec.display || null, 'data-window': rec.window || null, 'data-frame': f ? f.join(' ') : null } });
  const a = { class: `slot slot--${pose}`, 'data-stage': pose, 'data-bleed': true, id: `stage-${pose}` };
  if (focus) Object.assign(a, { tabindex: '0', role: 'group', 'aria-label': focus, 'data-card-focus': '' });
  return `<figure${attrs(a)}><div class="slot__frame">${poster}</div>${over}</figure>`;
}

// ---- 1. The first screen: join the list, and the living card -----------------------------------------------------------
// The words come first in the document, so the field is the first thing after the bar; on phones the card stands above them.
// [data-near] is what stands at the card: the page key, its twin of A; the hint; the slip with the visitor's own words, which comes
// out from under the card (main.js fills it from the event "entry"). .slot__hit is where the card takes the pointer: the case and 40 px
// around it, not the whole 4:3 frame, so that what lies below the card can be clicked.
function hero(ctx) {
  const { t, ta } = ctx;
  for (let i = 0; i < ctx.n('hero.demo'); i++) { ctx.use(`hero.demo.${i}.title`, 34); ctx.use(`hero.demo.${i}.line`, 120); }
  for (const k of ['asking', 'denied', 'unsupported', 'failed']) ctx.use(`hero.ears.${k}`, 76);
  ctx.use('hero.keyHeld', 24); ctx.use('hero.keyTap', 24);
  return `<section class="band band--sweep hero" id="top" aria-labelledby="hero-title" data-section="hero" data-ground="paper">
  <div class="hero__words">
    <div class="hero__say">
      ${headline('h1', 'h1', t('hero.headline', 34), { id: 'hero-title' })}
      <p class="lead hero__lead">${t('hero.lead', 44)}</p>
    </div>
    ${signup(ctx, 1)}
  </div>
  <div class="hero__card">${slot(ctx, 'hero', { alt: ta('a11y.posters.hero', 220), focus: ta('a11y.cardHero', 200), priority: true, over: '<span class="slot__hit"></span>', sizes: [['(min-width: 64em)', '46vw + 185px'], ['', '106vw']] })}</div>
  <div class="hero__near" data-near>
    <div class="hero__talk" data-talk>
      ${key({ size: 'talk', label: `<span data-hold-text>${t('hero.key', 32)}</span><span class="key__timer" data-hold-timer aria-hidden="true"></span>`, 'data-hold-a': '', 'aria-describedby': 'talk-note' })}
      <p class="hero__note" id="talk-note" data-ears-note>${t('hero.note', 48)}</p>
    </div>
    <p class="hero__hint" data-hint>${t('hero.hint', 40)}</p>
    <article class="slip" data-slip data-uncounted hidden aria-label="${ta('hero.slip.label', 24)}"><div class="slip__paper">
      <p class="slip__top"><span class="slot-tag"><time data-slip-time></time></span></p>
      <p class="slip__text" data-slip-text></p>
      <p class="slip__keys"><button class="textkey" type="button" data-slip-play>${t('hero.slip.listen', 14)}</button><button class="textkey" type="button" data-slip-clear>${t('hero.slip.clear', 14)}</button></p>
    </div></article>
  </div>
</section>`;
}

// ---- 2. Hold. Talk. Let go. And the page that is left ----------------------------------------------------------------
// Card and words stand still while the section passes; the marks in the flow say which word the card shows ([data-stage-step]).
function gesture(ctx) {
  const { t } = ctx;
  const steps = ['hold', 'talk', 'letgo'];
  const beats = steps.map((s, i) => `<li class="beat" data-beat="${s}">${headline('span', 'word', t(`gesture.beats.${i}`, 12))}</li>`).join('');
  const marks = steps.map((s) => `<i class="step step--${s}" data-stage-step="${s}"></i>`).join('');
  const lines = Array.from({ length: ctx.n('gesture.page.lines') }, (_, i) => `<p class="sheet__line">${t(`gesture.page.lines.${i}`, 100)}</p>`).join('');
  ctx.use('gesture.page.meta', 20);        // date and length as the card's display draws them
  // The three words are the headline: it is there for the outline of the document, and not set a second time.
  return `<section class="band band--paper gesture" id="how" aria-labelledby="how-title" data-section="gesture" data-ground="paper">
  <h2 class="vh" id="how-title">${t('gesture.headline', 34)}</h2>
  <div class="gesture__beats">
    <div class="pin pin--sweep"><div class="grid gesture__scene">
      <div class="gesture__card">${slot(ctx, 'gesture', { alt: ctx.ta('a11y.posters.gesture', 220), sizes: [['(min-width: 64em)', '62vw'], ['', '118vw']] })}</div>
      <ol class="beats" aria-hidden="true">${beats}</ol>
    </div></div>
    <div class="steps" aria-hidden="true">${marks}</div>
  </div>
  <div class="grid gesture__left">
    ${headline('h3', 'h2 gesture__label', t('gesture.pageLabel', 24))}
    <article class="sheet gesture__sheet" data-stage-step="page" data-uncounted><div class="sheet__paper">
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

// ---- 3. Small things count: the film, then three pictures, each with its own diary line --------------------------------
// The film stands there when its files are in the build (build.mjs); without them the section begins with the pictures.
function life(ctx) {
  const { t, ta, film } = ctx;
  const scene = ({ name, cls, sizes }, i) => {
    const k = (f, m) => t(`life.scenes.${i}.${f}`, m);
    return `<figure class="scene scene--${cls}" data-pic="${name}">
      <div class="scene__pic">${picture(ctx.img(name), { alt: ta(`life.scenes.${i}.alt`, 240), sizes, imgCls: 'scene__img' })}</div>
      <figcaption class="scene__cap" data-uncounted>${entry({ tag: 'div', slot: k('slot', 8), time: k('time', 8), title: k('title', 34), line: k('line', 130) })}</figcaption>
    </figure>`;
  };
  const play = t('film.play', 24), label = ta('film.label', 60);
  const source = (f, media) => f.map(({ url, type }) => `<source${attrs({ media, src: url, type })}>`).join('');
  // With scripts the player lies under its cover and takes the cover for its first picture (main.js); without them it stands there by itself.
  const player = (a) => `<video${attrs({ class: 'film__video', controls: true, playsinline: true, preload: 'none', width: 1280, height: 720, ...a })} aria-label="${label}">
        ${source(film.tall, '(max-width: 37.49em)')}${source(film.wide)}
        <track kind="captions" srclang="${ctx.lang}" label="${ta(`a11y.languages.${ctx.lang}`, 20)}" src="${film.captions}">
      </video>`;
  const movie = !film ? '' : `<div class="film" data-film>
      ${player({ 'data-film-video': '' })}<noscript>${player({ poster: film.poster })}</noscript>
      <div class="film__cover" data-film-cover>${film.cover.tall ? picture(film.cover.tall, { alt: '', sizes: '100vw', cls: 'film__still film__still--tall' }) : ''}${picture(film.cover.wide, { alt: '', sizes: '(min-width: 120em) 1728px, 90vw', cls: `film__still${film.cover.tall ? ' film__still--wide' : ''}` })}</div>
      <button class="film__play" type="button" data-film-play><span class="key__well" aria-hidden="true"><span class="key__cap"></span></span><span class="film__playlabel">${play}</span></button>
    </div>`;
  return `<section class="band band--paper life" id="days" aria-labelledby="days-title" data-section="life" data-ground="paper">
  <header class="grid life__head">${headline('h2', 'h2', t('life.headline', 34), { id: 'days-title' })}</header>
  <div class="grid scenes">
    ${movie}
    ${SCENES.map(scene).join('\n    ')}
  </div>
</section>`;
}

// ---- 4. It asks before it acts: the request, answered here with the keys under the card --------------------------------
function asks(ctx) {
  const { t, ta } = ctx;
  return `<section class="band band--sweep asks" id="asks" aria-labelledby="asks-title" data-section="asks" data-ground="paper">
  <div class="grid asks__grid">
    <header class="head asks__head">${headline('h2', 'h2', t('asks.headline', 34), { id: 'asks-title' })}<p class="lead">${t('asks.text', 110)}</p></header>
    <div class="asks__play">
      <div class="asks__card">${slot(ctx, 'asks', { alt: ta('a11y.posters.asks', 220), focus: ta('a11y.cardAsks', 160), sizes: [['(min-width: 64em)', '64vw'], ['', '122vw']] })}</div>
      <div class="vh" data-display-twin>${t('asks.demo.label', 22)}. ${t('asks.demo.risk', 16)}. ${t('asks.demo.agent', 22)}, ${t('asks.demo.left', 5)}. ${t('asks.demo.summary', 60)} ${t('asks.demo.options.0', 12)} / ${t('asks.demo.options.1', 12)}. ${t('asks.demo.keys', 24)}.</div>
      <div class="demo" data-asks-demo hidden>
        <span class="vh" id="asks-keys">${t('asks.demo.keys', 24)}</span>
        <div class="demo__keys" role="group" aria-labelledby="asks-title">
          <span class="cross">
            <button class="cross__arm cross__arm--left" type="button" data-card-key="left" aria-label="${ta('asks.demo.options.0', 12)}" aria-pressed="true"><span class="cross__tip"></span></button>
            <span class="cross__hub" aria-hidden="true"></span>
            <button class="cross__arm cross__arm--right" type="button" data-card-key="right" aria-label="${ta('asks.demo.options.1', 12)}" aria-pressed="false"><span class="cross__tip"></span></button>
          </span>
          <span class="demo__ab">
            ${key({ size: 'md', label: 'B', letter: 'B', cls: 'key--letter demo__b', 'data-card-key': 'b', 'aria-describedby': 'asks-keys' })}
            ${key({ size: 'md', label: 'A', letter: 'A', cls: 'key--letter demo__a', 'data-card-key': 'a', 'aria-describedby': 'asks-keys' })}
          </span>
        </div>
        <p class="demo__result" data-asks-result></p>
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
    <header class="head kindred__head">${headline('h2', 'h2', t('kindred.headline', 34), { id: 'kindred-title' })}</header>
    <div class="kindred__card">${slot(ctx, 'kindred', { alt: ta('a11y.posters.kindred', 260), sizes: [['(min-width: 64em)', '92vw'], ['', '106vw']] })}</div>
    <p class="lead kindred__lead">${t('kindred.lead', 110)}</p>
  </div>
  <div class="grid kindred__body">
    <ul class="facts">${facts}</ul>
    <figure class="sheet note" data-uncounted><div class="sheet__paper">
      <figcaption class="note__head">${t('kindred.noteHeading', 26)}</figcaption>
      <ul class="sheet__lines note__lines">${note}</ul>
    </div></figure>
  </div>
  ${['title', 'code', 'askLea', 'askSam', 'keys'].map((k) => ctx.use(`kindred.screen.${k}`, 40)).join('')}
</section>`;
}

// ---- 6. Yours, not ours: night, the microSD card half out of its slot, four lines ----------------------------------------
function privacy(ctx) {
  const { t, ta } = ctx;
  const lines = Array.from({ length: ctx.n('privacy.lines') }, (_, i) => `<li class="claim">${t(`privacy.lines.${i}`, 90)}</li>`).join('');
  return `<section class="band band--night privacy" id="privacy" aria-labelledby="privacy-title" data-section="privacy" data-ground="night">
  <div class="grid privacy__scene">
    ${headline('h2', 'h2 privacy__statement', t('privacy.headline', 34), { id: 'privacy-title' })}
    <div class="privacy__card">${slot(ctx, 'privacy', { alt: ta('a11y.posters.privacy', 220), sizes: [['(min-width: 64em)', '74vw'], ['', '104vw']] })}</div>
    <ul class="claims">${lines}</ul>
  </div>
</section>`;
}

// ---- 7. Real keys, open inside: the names of the parts at the picture ------------------------------------------------------
// The live card draws the names itself (stage.js reads them from .part__name) and the area gets data-live; until then, and without
// the live card, the same names stand at the poster (names(), below).
function inside(ctx) {
  const { t, ta } = ctx;
  const parts = PARTS.map((p, i) => `<li class="part"><span class="part__name">${t(`inside.parts.${i}`, 16)}</span></li>`).join('');
  return `<section class="band band--smoke inside" id="inside" aria-labelledby="inside-title" data-section="inside" data-ground="smoke">
  <div class="grid inside__scene">
    ${headline('h2', 'h2 inside__head', t('inside.headline', 34), { id: 'inside-title' })}
    <div class="inside__card">${slot(ctx, 'inside', { alt: ta('a11y.posters.inside', 220), sizes: [['(min-width: 64em)', '82vw'], ['', '124vw']], over: names(ctx) })}</div>
    <p class="lead inside__text"><span class="inside__size">${t('inside.size', 60)}</span> ${t('inside.text', 90)}</p>
    <ol class="parts vh">${parts}</ol>
  </div>
</section>`;
}
// The names over the poster: the sidecar of the poster says where they take hold ("parts": [[x, y] x 6], shares of the 4:3 frame).
function names(ctx) {
  const at = ctx.poster('inside').parts || [];
  if (at.length !== PARTS.length) return '';
  return `<ol class="names" aria-hidden="true" data-uncounted>${at.map(([x, y], i) => `<li class="names__one" style="--x:${x};--y:${y}"><span>${ctx.t(`inside.parts.${i}`, 16)}</span></li>`).join('')}</ol>`;
}

// ---- 8. Four colors: the four stills are the choice --------------------------------------------------------------------
// Without scripts the choice belongs to the form that follows it; with scripts it goes with both (form.js).
function colours(ctx) {
  const { t, ta } = ctx;
  const chosen = t('colours.chosen', 14);
  const panels = COLOURS.map((c) => `<label class="panel panel--${c}" for="colour-${c}">
      <input class="panel__input" type="radio" name="colour" id="colour-${c}" value="${c}" form="signup-2" data-colour-input>
      ${picture(ctx.img(`colour-${c}`), { alt: '', sizes: '(min-width: 40em) 50vw, 100vw', cls: 'panel__pic', imgCls: 'panel__img' })}
      <span class="panel__text"><span class="panel__name">${light('panel__light')}${t(`colours.names.${c}`, 18)}</span><span class="vh panel__chosen">${chosen}</span></span>
    </label>`).join('');
  return `<section class="band colours" id="colours" aria-labelledby="colours-title" data-section="colours" data-ground="paper">
  <header class="grid colours__head">${headline('h2', 'h2', t('colours.headline', 34), { id: 'colours-title' })}</header>
  <fieldset class="panels" aria-describedby="colours-alt"><legend class="vh">${t('colours.headline', 34)}</legend>${panels}</fieldset>
  <p class="vh" id="colours-alt">${ta('a11y.posters.colours', 220)}</p>
</section>`;
}

// ---- 9. Join the waiting list: the form again, the chosen colour beside it ------------------------------------------------
function list(ctx) {
  const { t } = ctx;
  // one picture per colour; only the chosen one is displayed (and fetched): Cream until the reader has chosen
  const stills = COLOURS.map((c) => picture(ctx.img(`colour-${c}`), { alt: '', sizes: '(min-width: 64em) 94vw, 150vw', cls: 'list__still', imgCls: 'list__img', data: { 'data-still': c } })).join('');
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
  const items = Array.from({ length: ctx.n('faq.items') }, (_, i) => `<div class="qa"><h3 class="h3 qa__q">${t(`faq.items.${i}.q`, 40)}</h3><p class="qa__a">${t(`faq.items.${i}.a`, 130)}</p></div>`).join('');
  return `<section class="band band--paper faq" id="questions" aria-labelledby="faq-title" data-section="faq" data-ground="paper">
  <div class="grid">
    ${headline('h2', 'h2 faq__head', t('faq.headline', 34), { id: 'faq-title' })}
    <div class="qas">${items}</div>
  </div>
</section>`;
}

// ---- strings for the scripts ---------------------------------------------------------------------------------------------
// What the card's display shows is in English on every page; the text beside the card is the reader's. These are the display's
// strings, from the English copy.
function display(ctx) {
  const en = (k) => ctx.en(k);
  const n = (k) => ctx.n(k);
  return {
    hero: { demo: Array.from({ length: n('hero.demo') }, (_, i) => ({ title: en(`hero.demo.${i}.title`), line: en(`hero.demo.${i}.line`) })) },
    page: {
      title: en('gesture.page.title'), meta: en('gesture.page.meta'), todo: en('gesture.page.todo'),
      lines: Array.from({ length: n('gesture.page.lines') }, (_, i) => en(`gesture.page.lines.${i}`)),
    },
    asks: { agent: en('asks.demo.agent'), left: en('asks.demo.left'), summary: en('asks.demo.summary'), options: [en('asks.demo.options.0'), en('asks.demo.options.1')], sent: en('asks.demo.sent') },
    kindred: Object.fromEntries(['title', 'code', 'askLea', 'askSam', 'keys'].map((k) => [k, en(`kindred.screen.${k}`)])),
  };
}

// Strings that the scripts need, in the reader's language. form.js reads data.form alone, before main.js has arrived.
function data(ctx) {
  const pick = (k) => ctx.raw(k);
  const branch = (k) => { const v = ctx.tree(k); const walk = (o, p) => (Array.isArray(o) ? o.map((x, i) => walk(x, `${p}.${i}`)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([a, x]) => [a, walk(x, `${p}.${a}`)])) : pick(p)); return walk(v, k); };
  const o = {
    lang: ctx.lang,
    base: ctx.base,
    endpoint: ctx.cfg.form.endpoint,
    form: { states: branch('form.states'), errors: branch('form.errors'), written: pick('form.written') },
    hero: {
      key: bind(pick('hero.key')), held: bind(pick('hero.keyHeld')), tap: bind(pick('hero.keyTap')), note: pick('hero.note'), ears: branch('hero.ears'),
      demo: Array.from({ length: ctx.n('hero.demo') }, (_, i) => ({ title: bind(pick(`hero.demo.${i}.title`)), line: bind(pick(`hero.demo.${i}.line`)) })),
    },
    page: {
      title: pick('gesture.page.title'), meta: pick('gesture.page.meta'),
      lines: Array.from({ length: ctx.n('gesture.page.lines') }, (_, i) => pick(`gesture.page.lines.${i}`)), todo: pick('gesture.page.todo'),
    },
    asks: {
      agent: pick('asks.demo.agent'), left: pick('asks.demo.left'), summary: pick('asks.demo.summary'), risk: pick('asks.demo.risk'),
      options: [pick('asks.demo.options.0'), pick('asks.demo.options.1')], sent: pick('asks.demo.sent'),
      resultDeny: pick('asks.resultDeny'), resultAllow: pick('asks.resultAllow'),
    },
    kindred: Object.fromEntries(['title', 'code', 'askLea', 'askSam', 'keys'].map((k) => [k, pick(`kindred.screen.${k}`)])),
    display: display(ctx),
    canvas: pick('a11y.canvas'),
    colours: Object.fromEntries(COLOURS.map((c) => [c, pick(`colours.names.${c}`)])),
    live: branch('a11y.live'),
    os: branch('a11y.os'),
    speech: ctx.speech,
  };
  return `<script type="application/json" id="anet-data">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
}

export function render(ctx) {
  const body = [hero(ctx), gesture(ctx), life(ctx), asks(ctx), kindred(ctx), privacy(ctx), inside(ctx), colours(ctx), list(ctx), faq(ctx)].join('\n');
  return `<!doctype html>
<html lang="${ctx.htmlLang}" class="no-js">
${head(ctx, { title: ctx.ta('meta.title', 60), description: ctx.ta('meta.description', 160), ogTitle: ctx.ta('meta.ogTitle', 60), ogDescription: ctx.ta('meta.ogDescription', 200) })}
<body>
${bar(ctx)}
<main id="main" tabindex="-1">
${body}
</main>
${foot(ctx)}
<div class="stage" id="stage" aria-hidden="true"></div>
<p class="vh" id="display-live" aria-live="polite" data-display-live></p>
${data(ctx)}
${ctx.scripts}
</body>
</html>
`;
}
