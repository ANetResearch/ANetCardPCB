// The landing page. render(ctx) returns the whole document for one language.
// ctx.t(key, max)  : text of a copy key, escaped, inline links and emphasis turned into HTML; max = longest allowed text
// ctx.ta(key, max) : the same as plain text for attributes
// ctx.n(key)       : number of items of a list key;  ctx.has(key): whether a key exists
// ctx.poster(pose) / ctx.img(name): image records for parts.picture;  ctx.film: the film of this language, or null
// The numbers after the keys are the room that the layout gives a text; the build fails when a text needs more.
import { key, light, headline, entry, slotTag, state, picture, sentences, clauses, whole, bind, esc, attrs } from './parts.mjs';
import { head, bar, foot } from './shell.mjs';

const COLOURS = ['cream', 'two-tone', 'lilac-grey', 'smoke'];
// One picture per scene of life.scenes, in the order of the copy.
export const SCENES = ['life-bread', 'life-train', 'life-bicycle', 'life-night', 'life-friends', 'life-rain'];
// The scenes shown, as indices into life.scenes; the others stay in the copy as alternates.
// Not 3 (3 a.m.): its card is about twice its true size beside the blanket, and a cot stands at the edge (a child near a
// recording device). OPENER is the first scene of the film: its picture opens the section as long as the film is not there.
const OPENER = 0;
const SCENE = { wide: 2, tall: 5, second: 1 };       // bicycle, rain, train
export const SHOWN = [OPENER, SCENE.wide, SCENE.tall, SCENE.second];
export const PICTURES = SHOWN.map((i) => SCENES[i]);
// The four colour stills (the owner's panels): the choice in "Four colors." and the large picture beside the form.
export const STILLS = COLOURS.map((c) => `colour-${c}`);

// A named stage area: the live card is drawn into its rectangle; without WebGL its poster stands there. Its size and place
// are set per section (sections.css). data-bleed: the card and its shadow may run beyond it, up to the edges of the band.
function slot(ctx, pose, { alt, sizes, focus = null, priority = false } = {}) {
  const rec = ctx.poster(pose);
  const f = rec.frame;       // the 4:3 frame inside a wider poster (its sidecar), so that the frame fills the area
  const style = f ? `--fx:${f[0]};--fy:${f[1]};--fw:${+(f[2] - f[0]).toFixed(5)};--fh:${+(f[3] - f[1]).toFixed(5)}` : null;
  if (f) sizes = sizes.replace(/([\d.]+)vw/g, (_, n) => `${Math.round(n / (f[2] - f[0]))}vw`);      // given for the frame
  const poster = picture(rec, { alt, cls: `slot__poster${f ? ' slot__poster--wide' : ''}`, imgCls: 'slot__img', sizes, priority, lazy: !priority,
    data: { style, 'data-display': rec.display || null, 'data-window': rec.window || null, 'data-frame': f ? f.join(' ') : null } });
  const a = { class: `slot slot--${pose}`, 'data-stage': pose, 'data-bleed': true, id: `stage-${pose}` };
  if (focus) Object.assign(a, { tabindex: '0', role: 'group', 'aria-label': focus, 'data-card-focus': '' });
  return `<figure${attrs(a)}><div class="slot__frame">${poster}</div></figure>`;
}

// ---- 1. The opening: hold A ------------------------------------------------------------------------------------------
function hero(ctx) {
  const { t, ta } = ctx;
  const d = (i, k, m) => t(`hero.demo.${i}.${k}`, m);
  // The static example: the first demo line. JavaScript writes the others when A is held and let go.
  const first = entry({ tag: 'li', slot: d(0, 'slot', 8), time: d(0, 'time', 5), title: d(0, 'title', 34), line: d(0, 'line', 120) });
  for (let i = 1; i < ctx.n('hero.demo'); i++) ['slot', 'time', 'title', 'line'].forEach((k) => ctx.use(`hero.demo.${i}.${k}`, { slot: 8, time: 5, title: 34, line: 120 }[k]));
  // [data-stage-hold]: where the live card stands while A is held (the scene frames the whole card in it)
  return `<section class="band band--sweep hero" id="top" aria-labelledby="hero-title" data-section="hero" data-ground="paper">
  <div class="hero__upper">
    ${slot(ctx, 'hero', { alt: ta('a11y.posters.hero', 220), priority: true, sizes: '(min-width: 64em) 78vw, 131vw' })}
    <div class="hero__hold" data-stage-hold aria-hidden="true"></div>
    <div class="hero__words">
      ${headline('h1', 'h1', t('hero.headline', 34), { id: 'hero-title' })}
      <div class="hero__say">
        <p class="lead">${t('hero.text', 170)}</p>
        <div class="hero__line">
          <ol class="diary" data-diary reversed>${first}</ol>
          <p class="fine" data-diary-note>${t('hero.exampleNote', 110)}</p>
        </div>
      </div>
    </div>
  </div>
  <div class="hero__try" data-try>
    ${key({ size: 'lg', label: `<span data-hold-text>${t('hero.keyIdle', 18)}</span><span class="key__timer" data-hold-timer aria-hidden="true"></span>`, 'data-hold-a': '', 'aria-describedby': 'try-line try-hint', labelAttrs: { 'data-hold-label': '' } })}
    <p class="hero__tryline" id="try-line">${t('hero.tryLine', 60)}</p>
    <p class="hero__hint" id="try-hint">${t('hero.keyboardHint', 110)}</p>
  </div>
  <p class="price hero__price">${t('hero.price', 64)}</p>
  <noscript><p class="fine hero__note">${t('a11y.noJs', 120)}</p></noscript><p class="fine hero__note" data-no-webgl hidden>${t('a11y.noWebgl', 120)}</p>
</section>`;
}

// ---- 2. Hold. Talk. Let go. And the page that is left ----------------------------------------------------------------
function gesture(ctx) {
  const { t } = ctx;
  const steps = ['hold', 'talk', 'letgo'];
  const beats = Array.from({ length: ctx.n('gesture.beats') }, (_, i) => `<li class="beat" data-stage-step="${steps[i] || 'beat' + (i + 1)}">
        ${headline('h3', 'word', t(`gesture.beats.${i}.title`, 14))}
        <p class="beat__text">${t(`gesture.beats.${i}.text`, 170)}</p></li>`).join('');
  const lines = Array.from({ length: ctx.n('gesture.page.lines') }, (_, i) => `<p class="sheet__line">${t(`gesture.page.lines.${i}`, 100)}</p>`).join('');
  ctx.use('gesture.page.meta', 20);        // date and length as the card's display draws them
  // The three words are the headline: it is there for the outline of the document, and not set a second time.
  return `<section class="band band--paper gesture" id="how" aria-labelledby="how-title" data-section="gesture" data-ground="paper">
  <h2 class="vh" id="how-title">${t('gesture.headline', 34)}</h2>
  <div class="grid gesture__beats">
    <div class="pin pin--sweep">${slot(ctx, 'gesture', { alt: ctx.ta('a11y.posters.gesture', 220), sizes: '(min-width: 64em) 66vw, 122vw' })}</div>
    <div class="gesture__words">
      ${state('dev', t('gesture.tag', 20))}
      <ol class="beats">${beats}</ol>
    </div>
  </div>
  <div class="grid gesture__left">
    <h3 class="gesture__label">${t('gesture.pageLabel', 48)}</h3>
    <article class="sheet gesture__sheet" data-stage-step="page"><div class="sheet__paper">
      <p class="sheet__top">${slotTag(t('gesture.page.slot', 8), t('gesture.page.time', 5))}<span class="sheet__date">${t('gesture.page.date', 32)}</span><span class="sheet__length">${t('gesture.page.length', 14)}</span></p>
      <div class="sheet__lines">
        <h4 class="sheet__title">${t('gesture.page.title', 34)}</h4>
        ${lines}
        <p class="sheet__todo"><span class="sheet__box" aria-hidden="true"></span><span><span class="sheet__todo-label">${t('gesture.page.todoLabel', 14)}</span> ${t('gesture.page.todo', 48)}</span></p>
      </div>
    </div></article>
    <div class="gesture__note">
      <p class="text">${t('gesture.voiceNote', 160)}</p>
      <p class="fine">${t('gesture.limit', 260)}</p>
    </div>
  </div>
</section>`;
}

// ---- 3. Small things count: the film, then three pictures ------------------------------------------------------------
// With the film (ctx.film, see build.mjs) the section opens with it; without, with the picture of its first scene.
function life(ctx) {
  const { t, ta, film } = ctx;
  const all = ctx.n('life.scenes');
  const shown = film ? SHOWN.filter((i) => i !== OPENER) : SHOWN;
  for (let i = 0; i < all; i++) {
    if (shown.includes(i)) continue;
    ['slot', 'time', 'title', 'line', 'alt'].forEach((f) => ctx.use(`life.scenes.${i}.${f}`, { slot: 8, time: 5, title: 34, line: 130, alt: 240 }[f]));
    if (i !== OPENER) ctx.warn?.(`copy ${ctx.lang}: life.scenes.${i} is an alternate, not shown (brief 4.3)`);
  }
  const label = `<span class="ai-label">${t('life.pictureLabel', 60)}</span>`;
  const scene = (i, cls, sizes) => {
    const k = (f, m) => t(`life.scenes.${i}.${f}`, m);
    const name = SCENES[i];
    return `<figure class="scene scene--${cls}" data-pic="${name}">
      <div class="scene__pic">${picture(ctx.img(name), { alt: ta(`life.scenes.${i}.alt`, 240), sizes, imgCls: 'scene__img' })}${label}</div>
      <figcaption class="scene__cap">${entry({ tag: 'div', slot: k('slot', 8), time: k('time', 5), title: k('title', 34), line: k('line', 130) })}</figcaption>
    </figure>`;
  };
  const words = ['play', 'statement', 'label'].map((k) => t(`film.${k}`, { play: 48, statement: 110, label: 90 }[k]));
  const opener = film ? `<div class="film" data-film>
      <div class="film__box">
        <video class="film__video" controls playsinline preload="none" width="1280" height="720" poster="${film.poster}" aria-label="${ta('film.label', 90)}" data-film-video>
          <source media="(max-width: 37.49em)" src="${film.tall}" type="video/mp4"><source src="${film.wide}" type="video/mp4">
          <track kind="captions" srclang="${ctx.lang}" label="${ta(`a11y.languages.${ctx.lang}`, 20)}" src="${film.captions}">
        </video>
        <div class="film__cover" data-film-cover>${film.cover.tall ? picture(film.cover.tall, { alt: '', sizes: '100vw', cls: 'film__still film__still--tall' }) : ''}${picture(film.cover.wide, { alt: '', sizes: '(min-width: 120em) 1728px, 90vw', cls: `film__still${film.cover.tall ? ' film__still--wide' : ''}` })}${label}</div>
      </div>
      <div class="film__foot">
        <button class="film__play" type="button" data-film-play><span class="pill film__key" aria-hidden="true"></span><span class="film__playlabel">${words[0]}</span></button>
        <p class="film__name"><strong>${t('life.headline', 34)}</strong> ${words[1]}</p>
      </div>
    </div>` : scene(OPENER, 'opener', '(min-width: 120em) 1728px, (min-width: 37.5em) 90vw, 120vw');
  return `<section class="band band--paper life" id="days" aria-labelledby="days-title" data-section="life" data-ground="paper">
  <header class="grid"><div class="head head--wide life__head">${headline('h2', 'h2', t('life.headline', 34), { id: 'days-title' })}<p class="lead">${t('life.lead', 120)}</p></div></header>
  <div class="grid scenes">
    ${opener}
    ${scene(SCENE.wide, 'wide', '(min-width: 64em) 73vw, (min-width: 37.5em) 95vw, 120vw')}
    ${scene(SCENE.tall, 'tall', '(min-width: 64em) 69vw, (min-width: 37.5em) 95vw, 120vw')}
    ${scene(SCENE.second, 'second', '(min-width: 64em) 52vw, (min-width: 37.5em) 95vw, 120vw')}
  </div>
</section>`;
}

// ---- 4. It asks before it acts: the request, answered here with the keys under the card -------------------------------
function asks(ctx) {
  const { t, ta } = ctx;
  return `<section class="band band--sweep asks" id="asks" aria-labelledby="asks-title" data-section="asks" data-ground="greige">
  <div class="grid asks__grid">
    <header class="head asks__head">${headline('h2', 'h2', t('asks.headline', 34), { id: 'asks-title' })}<p class="lead lead--strong">${sentences(t('asks.lead', 90))}</p></header>
    <div class="asks__play">
      <div class="asks__card">${slot(ctx, 'asks', { alt: ta('a11y.posters.asks', 220), focus: ta('a11y.cardFocus', 160), sizes: '(min-width: 64em) 64vw, 122vw' })}</div>
      <div class="vh" data-display-twin>${t('asks.demo.label', 22)}. ${t('asks.demo.risk', 16)}. ${t('asks.demo.agent', 22)}, ${t('asks.demo.left', 5)}. ${t('asks.demo.summary', 60)} ${t('asks.demo.options.0', 12)} / ${t('asks.demo.options.1', 12)}. ${t('asks.demo.keys', 24)}.</div>
      <div class="demo" data-asks-demo hidden>
        <span class="vh" id="asks-keys">${t('asks.demo.keys', 24)}</span>
        <div class="demo__keys" role="group" aria-describedby="asks-hint">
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
        <div class="demo__say">
          <p class="demo__result" data-asks-result></p>
          <p class="demo__hint" id="asks-hint"><span class="demo__hint-keys">${t('asks.tryHint', 72)}</span><span class="demo__hint-touch">${t('asks.touchHint', 60)}</span></p>
        </div>
      </div>
    </div>
    <div class="asks__text">
      <p class="text">${t('asks.text', 430)}</p>
      <p class="honest">${state('works', t('asks.tag', 20))}<span>${t('asks.honest', 90)}</span></p>
      <p class="fine">${t('asks.demoNote', 120)}</p>
    </div>
  </div>
</section>`;
}

// ---- 5. Kindred: two cards touch --------------------------------------------------------------------------------------
function kindred(ctx) {
  const { t, ta } = ctx;
  const facts = Array.from({ length: ctx.n('kindred.facts') }, (_, i) => `<li>${t(`kindred.facts.${i}`, 260)}</li>`).join('');
  const note = Array.from({ length: ctx.n('kindred.note') }, (_, i) => `<li>${t(`kindred.note.${i}`, 48)}</li>`).join('');
  return `<section class="band band--lilac kindred" id="kindred" aria-labelledby="kindred-title" data-section="kindred" data-ground="lilac">
  <div class="kindred__scene grid">
    <header class="head kindred__head">${headline('h2', 'h2', t('kindred.headline', 34), { id: 'kindred-title' })}${state('dev', t('kindred.tag', 20))}</header>
    <div class="kindred__card">${slot(ctx, 'kindred', { alt: ta('a11y.posters.kindred', 260), sizes: '(min-width: 64em) 92vw, 106vw' })}</div>
    <p class="lead kindred__lead">${t('kindred.lead', 300)}</p>
  </div>
  <div class="grid kindred__body">
    <ul class="facts">${facts}</ul>
    <div class="kindred__side">
      <figure class="sheet note"><div class="sheet__paper">
        <figcaption class="note__head">${t('kindred.noteHeading', 40)}</figcaption>
        <ul class="sheet__lines note__lines">${note}</ul>
        <p class="note__flag">${t('kindred.designLabel', 34)}</p>
      </div></figure>
      <p class="honest">${state('works', t('status.tags.worksToday', 20))}<span>${t('kindred.worksToday', 90)}</span></p>
    </div>
  </div>
  ${['title', 'code', 'askLea', 'askSam', 'keys'].map((k) => ctx.use(`kindred.screen.${k}`, 40)).join('')}
</section>`;
}

// ---- 6. Yours, not ours: night, the microSD card half out of its slot --------------------------------------------------
function privacy(ctx) {
  const { t, ta } = ctx;
  const items = Array.from({ length: ctx.n('privacy.items') }, (_, i) => {
    const kind = ctx.stateOf(ctx.raw(`privacy.items.${i}.tag`)) || 'dev';
    return `<li class="claim">${state(kind, t(`privacy.items.${i}.tag`, 20))}
      <h3 class="h3 claim__title">${t(`privacy.items.${i}.title`, 70)}</h3>
      <p class="claim__text">${t(`privacy.items.${i}.text`, 380)}</p></li>`;
  }).join('');
  return `<section class="band band--night privacy" id="privacy" aria-labelledby="privacy-title" data-section="privacy" data-ground="night">
  <div class="grid privacy__scene">
    ${headline('h2', 'h2 privacy__statement', t('privacy.headline', 34), { id: 'privacy-title' })}
    <p class="lead privacy__lead">${t('privacy.lead', 120)}</p>
    <div class="privacy__card">${slot(ctx, 'privacy', { alt: ta('a11y.posters.privacy', 220), sizes: '(min-width: 64em) 74vw, 104vw' })}</div>
  </div>
  <div class="grid"><ul class="claims">${items}</ul><p class="text text--quiet privacy__consent">${t('privacy.consent', 90)}</p></div>
</section>`;
}

// ---- 7. Real keys, open inside -----------------------------------------------------------------------------------------
function inside(ctx) {
  const { t, ta } = ctx;
  const steps = ['front', 'keys', 'pads', 'board', 'battery', 'back'];
  const parts = Array.from({ length: ctx.n('inside.parts') }, (_, i) => `<li class="part" data-stage-step="${steps[i] || 'part' + (i + 1)}">
      <span class="part__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      <span class="part__name">${t(`inside.parts.${i}.name`, 20)}</span>
      <span class="part__note">${t(`inside.parts.${i}.note`, 48)}</span></li>`).join('');
  return `<section class="band band--smoke inside" id="inside" aria-labelledby="inside-title" data-section="inside" data-ground="smoke">
  ${slot(ctx, 'inside', { alt: ta('a11y.posters.inside', 220), sizes: '(min-width: 64em) 98vw, 124vw' })}
  <div class="grid inside__text">
    <header class="head inside__head">${headline('h2', 'h2', t('inside.headline', 34), { id: 'inside-title' })}${state('designed', t('inside.tag', 20))}</header>
    <div class="inside__body">
      <p class="lead">${t('inside.text', 300)}</p>
      <ol class="parts">${parts}</ol>
      <p class="text">${t('inside.open', 200)}</p>
      <p class="fine">${t('inside.limit', 160)}</p>
    </div>
  </div>
</section>`;
}

// ---- 8. Four colors: the four stills are the choice --------------------------------------------------------------------
function colours(ctx) {
  const { t, ta } = ctx;
  const chosen = t('colours.chosen', 14);
  const panels = COLOURS.map((c) => `<label class="panel panel--${c}" for="colour-${c}">
      <input class="panel__input" type="radio" name="colour" id="colour-${c}" value="${c}" form="signup" data-colour-input>
      ${picture(ctx.img(`colour-${c}`), { alt: '', sizes: '(min-width: 40em) 50vw, 100vw', cls: 'panel__pic', imgCls: 'panel__img' })}
      <span class="panel__text"><span class="panel__name">${light('panel__light')}${t(`colours.options.${c}.name`, 18)}</span> <span class="panel__line">${t(`colours.options.${c}.line`, 60)}</span><span class="vh panel__chosen">${chosen}</span></span>
    </label>`).join('');
  return `<section class="band colours" id="colours" aria-labelledby="colours-title" data-section="colours" data-ground="paper">
  <header class="grid"><div class="head head--wide colours__head">${headline('h2', 'h2', t('colours.headline', 34), { id: 'colours-title' })}<p class="lead">${t('colours.lead', 160)}</p></div></header>
  <fieldset class="panels" aria-describedby="colours-alt"><legend class="vh">${t('colours.headline', 34)}</legend>${panels}</fieldset>
  <p class="vh" id="colours-alt">${ta('a11y.posters.colours', 220)}</p>
  <div class="grid"><p class="fine colours__note">${t('colours.note', 60)}</p></div>
</section>`;
}

// ---- 9. Where we are: three columns ------------------------------------------------------------------------------------
function status(ctx) {
  const { t } = ctx;
  const group = (name, kind) => {
    const rows = Array.from({ length: ctx.n(`status.${name}`) }, (_, i) => {
      const base = `status.${name}.${i}`;
      const date = ctx.has(`${base}.date`) ? t(`${base}.date`, 16) : t('status.noDate', 16);
      const tag = ctx.has(`${base}.tag`) ? state(ctx.stateOf(ctx.raw(`${base}.tag`)) || 'dev', t(`${base}.tag`, 20)) : '';
      return `<li class="row"><span class="row__date">${tag || date}</span><span class="row__text">${whole(t(`${base}.text`, 110))}</span></li>`;
    }).join('');
    return `<section class="ledger" aria-labelledby="status-${name}"><h3 class="h3 ledger__head" id="status-${name}">${state(kind, t(`status.tags.${name}`, 20))}</h3><ol class="ledger__rows">${rows}</ol></section>`;
  };
  ctx.use('status.tags.inDevelopment', 20);
  return `<section class="band band--paper status" id="status" aria-labelledby="status-title" data-section="status" data-ground="paper">
  <div class="grid">
    <div class="head head--wide status__head">${headline('h2', 'h2', t('status.headline', 34), { id: 'status-title' })}<p class="lead">${clauses(t('status.lead', 140))}</p></div>
    <div class="ledgers">${group('worksToday', 'works')}${group('designed', 'designed')}${group('stillToDo', 'todo')}</div>
    <p class="fine status__note">${t('status.tagNote', 90)}</p>
  </div>
</section>`;
}

// ---- 10. Leave your email: the chosen colour beside the form -----------------------------------------------------------
function list(ctx) {
  const { t, cfg } = ctx;
  const endpoint = cfg.form.endpoint;
  const byMail = ctx.mailTo;      // no service yet: the list is kept by hand, the key opens a ready-made mail
  const colourNames = `<span class="chosen__name chosen__name--none" data-chosen="">${t('form.colourNone', 20)}</span>`
    + COLOURS.map((c) => `<span class="chosen__name" data-chosen="${c}">${t(`colours.options.${c}.name`, 18)}</span>`).join('');
  const formAttrs = byMail ? { class: 'form form--mail', id: 'signup', method: 'dialog' } : {      // "dialog": Enter on a colour sends nothing
    class: 'form', id: 'signup', method: 'post', action: endpoint || null, 'accept-charset': 'utf-8',
    'data-endpoint': endpoint, 'aria-describedby': 'form-status',
  };
  const chosen = `<p class="chosen"><span class="chosen__label">${t('form.colourLabel', 16)}</span> ${colourNames}<a class="chosen__change" href="#colours">${t('form.colourChange', 24)}</a></p>`;
  // one picture per colour; only the chosen one is displayed (and fetched): Cream until the reader has chosen
  const stills = COLOURS.map((c) => picture(ctx.img(`colour-${c}`), { alt: '', sizes: '(min-width: 64em) 66vw, 100vw', cls: 'list__still', imgCls: 'list__img', data: { 'data-still': c } })).join('');
  return `<section class="band band--sweep list" id="list" aria-labelledby="list-title" data-section="list" data-ground="greige">
  <div class="list__pic" aria-hidden="true">${stills}</div>
  <div class="grid"><div class="list__text">
    <header class="head">${headline('h2', 'h2', t('list.headline', 34), { id: 'list-title' })}<p class="lead">${t('list.promise', 140)}</p></header>
    ${byMail ? `<form${attrs(formAttrs)}>
      <p class="form__how">${t('form.byMail.how', 170)}</p>
      ${chosen}
      <div class="form__send">
        ${key({ tag: 'a', size: 'md', label: t('form.submit', 36), cls: 'key--submit', href: mailHref(mail(ctx)), 'data-mail': '' })}
        <p class="form__free">${t('list.free', 80)}</p>
      </div>
      <p class="form__address">${t('form.byMail.address', 90)}</p>
    </form>` : `<form${attrs(formAttrs)}>
      <p class="field">
        <label class="field__label" for="email">${t('form.emailLabel', 20)}</label>
        <input class="field__input" id="email" name="email" type="email" inputmode="email" autocomplete="email" spellcheck="false" autocapitalize="off" required maxlength="254" aria-describedby="email-error">
        <span class="field__error" id="email-error" data-error-for="email"></span>
      </p>
      ${chosen}
      <p class="check">
        <input class="check__input" id="consent" name="consent" type="checkbox" value="yes" required aria-describedby="consent-error">
        <label class="check__label" for="consent">${t('form.consent', 240)}</label>
        <span class="field__error" id="consent-error" data-error-for="consent"></span>
      </p>
      <p class="trap" aria-hidden="true"><label for="${esc(cfg.form.honeypot)}">${t('form.honeypotLabel', 40)}</label><input id="${esc(cfg.form.honeypot)}" name="${esc(cfg.form.honeypot)}" type="text" tabindex="-1" autocomplete="off"></p>
      <input type="hidden" name="consent_version" value="${esc(cfg.form.consentVersion)}">
      <input type="hidden" name="language" value="${ctx.lang}">
      <input type="hidden" name="source" value="${esc(ctx.url(ctx.path))}">
      <input type="hidden" name="elapsed" value="" data-elapsed>
      <div class="form__send">
        ${key({ size: 'md', label: t('form.submit', 36), type: 'submit', cls: 'key--submit', disabled: endpoint ? null : true, 'data-submit': '' })}
        <p class="form__free">${t('list.free', 80)}</p>
      </div>
      <p class="form__status" id="form-status" role="status" aria-live="polite" data-form-status>${endpoint ? '' : t('form.states.closed', 120).match(/^[^.]*\./)[0]}</p>
    </form>`}
    ${byMail ? ['form.emailLabel', 'form.consent', 'form.honeypotLabel', 'form.smallPrint', 'form.states.closed'].map((k) => ctx.use(k, 300)).join('') : ['how', 'address', 'subject', 'ask', 'colour', 'smallPrint'].map((k) => ctx.use(`form.byMail.${k}`, 300)).join('')}
    ${['sending', 'checkMail', 'busy', 'network', 'error'].map((k) => ctx.use(`form.states.${k}`, 220)).join('')}
    ${['emailMissing', 'emailInvalid', 'consentMissing'].map((k) => ctx.use(`form.errors.${k}`, 90)).join('')}
    ${ctx.use('form.errorsTitle', 40)}
  </div>
  <div class="list__print">
    <p class="fine">${t(byMail ? 'form.byMail.smallPrint' : 'form.smallPrint', 300)}</p>
    <div><p class="fine" lang="en">${t('foot.notices.fcc', 260)}</p>${ctx.has('foot.notices.fccTranslation') ? `<p class="fine">${t('foot.notices.fccTranslation', 320)}</p>` : ''}</div>
  </div></div>
</section>`;
}

// ---- 11. Questions -----------------------------------------------------------------------------------------------------
function faq(ctx) {
  const { t } = ctx;
  const items = Array.from({ length: ctx.n('faq.items') }, (_, i) => `<div class="qa">
      <h3 class="h3 qa__q">${t(`faq.items.${i}.q`, 60)}</h3>
      <div class="qa__a"><p>${t(`faq.items.${i}.a`, 640)}</p></div></div>`).join('');
  return `<section class="band band--paper faq" id="questions" aria-labelledby="faq-title" data-section="faq" data-ground="paper">
  <div class="grid">
    <header class="head">${headline('h2', 'h2', t('faq.headline', 34), { id: 'faq-title' })}</header>
    <div class="qas">${items}</div>
  </div>
</section>`;
}

// What the card's display shows is in English on every page (brief, section 5: "The display on this page is shown in
// English"); the text beside the card is the reader's. These are the display's strings, from the English copy.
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

// The ready-made mail: what the reader asks for, the colour, and the words of the consent. form.js fills in the colour.
const mail = (ctx) => ({ to: ctx.mailTo, subject: ctx.raw('form.byMail.subject'), body: ['form.byMail.ask', 'form.byMail.colour', 'form.consent'].map((k) => ctx.raw(k)).join('\n\n') });
const mailHref = ({ to, subject, body }) => `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace('{color}', '')).replace(/%0A/g, '%0D%0A')}`;

// Strings that the scripts need, in the reader's language.
function data(ctx) {
  const pick = (k) => ctx.raw(k);
  const o = {
    lang: ctx.lang,
    endpoint: ctx.cfg.form.endpoint,
    mail: ctx.mailTo ? mail(ctx) : null,
    hero: {
      idle: pick('hero.keyIdle'), held: pick('hero.keyHeld'), done: pick('hero.keyDone'),
      demo: Array.from({ length: ctx.n('hero.demo') }, (_, i) => ({
        slot: pick(`hero.demo.${i}.slot`), time: pick(`hero.demo.${i}.time`), title: bind(pick(`hero.demo.${i}.title`)), line: bind(pick(`hero.demo.${i}.line`)),
      })),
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
    colours: Object.fromEntries(COLOURS.map((c) => [c, pick(`colours.options.${c}.name`)])),
    sound: { on: pick('bar.soundOn'), off: pick('bar.soundOff') },
    form: {
      states: Object.fromEntries(['sending', 'checkMail', 'closed', 'busy', 'network', 'error'].map((k) => [k, bind(pick(`form.states.${k}`))])),
      errors: Object.fromEntries(['emailMissing', 'emailInvalid', 'consentMissing'].map((k) => [k, pick(`form.errors.${k}`)])),
      errorsTitle: pick('form.errorsTitle'),
      colourNone: pick('form.colourNone'),
    },
    live: Object.fromEntries(Object.keys(ctx.tree('a11y.live')).map((k) => [k, pick(`a11y.live.${k}`)])),
  };
  return `<script type="application/json" id="anet-data">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
}

export function render(ctx) {
  const body = [hero(ctx), gesture(ctx), life(ctx), asks(ctx), kindred(ctx), privacy(ctx), inside(ctx), colours(ctx), status(ctx), list(ctx), faq(ctx)].join('\n');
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
