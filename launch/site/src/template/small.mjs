// The small pages: privacy notice, the answers of the list service for plain forms, 404, and the pages for the former address.
// Each reads a group of the copy (privacyPage, mailPages, meta.notFound, meta.moved); all its keys are required.
import { head, bar, foot } from './shell.mjs';
import { mark, wideKey, esc } from './parts.mjs';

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
    const ps = Array.from({ length: ctx.n(`privacyPage.sections.${i}.paragraphs`) }, (_, j) => `<p>${t(`privacyPage.sections.${i}.paragraphs.${j}`, 780)}</p>`).join('');
    return `<section class="prose__part"><h2 class="h3">${t(`privacyPage.sections.${i}.heading`, 60)}</h2>${ps}</section>`;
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

// pages.<state> of mail-<lang>.json: title, text, link; "after" (a smaller second paragraph) is optional
export function result(ctx, state) {
  const { t, ta } = ctx;
  const k = `mailPages.${state}`;
  return shell(ctx, {
    title: ta('meta.result.title', 60), description: ta('meta.result.description', 160), robots: 'noindex',
    main: `<article class="prose prose--result"><h1 class="h2">${t(`${k}.title`, 40)}</h1><div class="lead">${paras(t(`${k}.text`, 300))}</div>
      ${ctx.has(`${k}.after`) ? `<p class="fine">${t(`${k}.after`, 300)}</p>` : ''}<p class="prose__back">${t(`${k}.link`, 40)}</p></article>`,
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

// A page for the former address (build.mjs --redirect): it leads on by itself after a moment, names the new address for search engines
// and has a key for everybody whose browser does not. No script, no file beside it but the typeface.
export function moved(ctx, target) {
  const { t, ta } = ctx;
  const shown = target.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return `<!doctype html>
<html lang="${ctx.htmlLang}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${ta('meta.moved.title', 60)}</title>
<meta name="description" content="${ta('meta.moved.text', 80)}">
<link rel="canonical" href="${esc(target)}">
<meta http-equiv="refresh" content="2; url=${esc(target)}">
<meta name="theme-color" content="#E8E5E2">
<style>${ctx.css}</style>
</head>
<body class="small small--moved">
<main class="band band--sweep moved">
  <p class="moved__mark">${mark()}<span>${t('bar.wordmark', 14)}</span></p>
  <h1 class="h2">${t('meta.moved.headline', 40)}</h1>
  <p class="lead">${t('meta.moved.text', 80)}</p>
  <p>${wideKey({ tag: 'a', href: target, label: esc(ctx.raw('meta.moved.link').replace('{address}', shown)) })}</p>
</main>
</body>
</html>
`;
}
