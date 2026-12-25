// The small pages: privacy notice, the answers of the list service for plain forms, and 404.
// Each reads an optional group of the copy (privacyPage, result, notFound); when the group exists, all its keys are required.
import { head, bar, foot } from './shell.mjs';

function shell(ctx, { title, description, robots, main }) {
  return `<!doctype html>
<html lang="${ctx.htmlLang}" class="no-js">
${head(ctx, { title, description, robots })}
<body class="small">
${bar(ctx, { sound: false })}
<main id="main" tabindex="-1" class="band band--paper small__main">
<div class="wrap small__wrap">
${main}
</div>
</main>
${foot(ctx)}
</body>
</html>
`;
}

const paras = (html) => html.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

export function privacy(ctx) {
  const { t, ta } = ctx;
  const sections = Array.from({ length: ctx.n('privacyPage.sections') }, (_, i) => {
    // While the list is kept by hand (ctx.mailTo), the section on the list says first how that works, and the sections on recipients
    // and places begin with the companies that really are involved, instead of those that the form will need.
    const other = `privacyPage.sections.${i}.insteadByMail`, swap = ctx.has(other) && !!ctx.mailTo;
    if (ctx.has(other)) ctx.use(swap ? `privacyPage.sections.${i}.paragraphs.0` : other, 700);
    const ps = Array.from({ length: ctx.n(`privacyPage.sections.${i}.paragraphs`) }, (_, j) => `<p>${t(swap && !j ? other : `privacyPage.sections.${i}.paragraphs.${j}`, 700)}</p>`).join('');
    const hand = `privacyPage.sections.${i}.byMail`;
    const first = !ctx.has(hand) ? '' : ctx.mailTo ? `<p>${t(hand, 700)}</p>` : ctx.use(hand, 700);
    return `<section class="prose__part"><h2 class="h3">${t(`privacyPage.sections.${i}.heading`, 60)}</h2>${first}${ps}</section>`;
  }).join('');
  return shell(ctx, {
    title: ta('meta.privacy.title', 60), description: ta('meta.privacy.description', 160),
    main: `<article class="prose"><h1 class="h2">${t('privacyPage.title', 40)}</h1>
      <p class="lead">${t('privacyPage.subtitle', 60)}</p>
      <p class="fine">${t('privacyPage.version', 48)}</p>
      <p>${t('privacyPage.intro', 300)}</p>${sections}
      <p class="prose__back">${t('privacyPage.back', 32)}</p>
      <p class="fine"><a href="${ctx.url('licenses.txt')}" hreflang="en" type="text/plain">${t('privacyPage.licences', 40)}</a></p></article>`,
  });
}

export function result(ctx, state) {
  const { t, ta } = ctx;
  const k = `mailPages.${state}`;
  return shell(ctx, {
    title: ta('meta.result.title', 60), description: ta('meta.result.description', 160), robots: 'noindex',
    main: `<article class="prose prose--result"><h1 class="h2">${t(`${k}.title`, 40)}</h1>${paras(t(`${k}.text`, 300))}
      <p class="prose__back">${t(`${k}.link`, 40)}</p></article>`,
  });
}

export function notFound(ctx, all = [ctx]) {
  const { ta } = ctx;
  const blocks = all.map((c, i) => `<section class="prose__part" lang="${c.htmlLang}">
      ${i === 0 ? '<h1 class="h2">' : '<h2 class="h3">'}${c.t('meta.notFound.headline', 32)}${i === 0 ? '</h1>' : '</h2>'}${paras(c.t('meta.notFound.text', 80))}
      <p class="prose__back">${c.t('meta.notFound.link', 40)}</p></section>`).join('');
  all.slice(1).forEach((c) => c.use('meta.notFound.title', 60));
  return shell(ctx, {
    title: ta('meta.notFound.title', 60), description: ta('meta.notFound.text', 80), robots: 'noindex',
    main: `<article class="prose prose--result">${blocks}</article>`,
  });
}
