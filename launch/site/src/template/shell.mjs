// Document head, bar and foot, shared by the landing page and the small pages (privacy, list results, 404).
import { key, pill, light, mark, esc } from './parts.mjs';

export function head(ctx, { title, description, ogTitle = title, ogDescription = description, robots = null }) {
  const alt = ctx.langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(ctx.abs(ctx.pathFor(l)))}">`).join('');
  const og = ctx.og ? `<meta property="og:image" content="${esc(ctx.abs(ctx.og.rel))}"><meta property="og:image:width" content="${ctx.og.width}"><meta property="og:image:height" content="${ctx.og.height}"><meta property="og:image:alt" content="${esc(ctx.og.alt)}"><meta name="twitter:card" content="summary_large_image">` : '';
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${robots ? `<meta name="robots" content="${robots}">` : ''}
<link rel="canonical" href="${esc(ctx.abs(ctx.path))}">
${ctx.alternates ? alt + `<link rel="alternate" hreflang="x-default" href="${esc(ctx.abs(ctx.pathFor(ctx.cfg.site.defaultLanguage)))}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${ctx.ta('meta.siteName', 20)}"><meta property="og:title" content="${esc(ogTitle)}"><meta property="og:description" content="${esc(ogDescription)}"><meta property="og:url" content="${esc(ctx.abs(ctx.path))}"><meta property="og:locale" content="${ctx.ta('meta.locale', 8)}">${og}${ctx.use('meta.lang', 5)}
<meta name="theme-color" content="#E8E5E2">
<meta name="color-scheme" content="light">
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="icon" href="${ctx.asset('icon.svg')}" type="image/svg+xml">
${ctx.preload}
<style>${ctx.css}</style>
<script>${ctx.boot}</script>
</head>`;
}

export function bar(ctx, { cta = true, sound = true } = {}) {
  const { t, ta } = ctx;
  const langs = ctx.langs.map((l) => `<a class="langs__link" href="${esc(ctx.url(ctx.pathFor(l)))}" hreflang="${l}" lang="${l}"${l === ctx.lang ? ' aria-current="page"' : ''}><span aria-hidden="true">${l.toUpperCase()}</span><span class="vh">${t(`a11y.languages.${l}`, 20)}</span></a>`).join('');
  const soundBtn = sound ? `<button class="sound" type="button" aria-pressed="false" data-sound hidden aria-describedby="sound-desc">
      ${pill()}${light()}
      <span class="sound__label">${t('bar.sound', 10)}</span><span class="sound__state" data-sound-state aria-hidden="true">${t('bar.soundOff', 6)}</span>
    </button><span class="vh" id="sound-desc">${t('a11y.soundSwitch', 120)}</span>` : '';
  const home = ctx.isHome ? '#top' : ctx.url(ctx.homeFor(ctx.lang));
  const ctaKey = cta ? key({ tag: 'a', size: 'sm', href: ctx.isHome ? '#list' : `${ctx.url(ctx.homeFor(ctx.lang))}#list`, cls: 'bar__cta',
    label: `<span class="bar__cta-long">${t('bar.cta', 36)}</span><span class="bar__cta-short" aria-hidden="true">${t('bar.ctaShort', 16)}</span>` }) : '';
  return `<header class="bar" data-bar>
  <a class="skip" href="#main">${t('a11y.skip', 30)}</a>
  <div class="bar__in">
    <a class="wordmark" href="${esc(home)}" aria-label="${ta('bar.homeLabel', 60)}">${mark()}<span class="wordmark__name">${t('bar.wordmark', 14)}</span></a>
    <nav class="langs" aria-label="${ta('bar.languageLabel', 20)}">${langs}</nav>
    ${soundBtn}
    ${ctaKey}
  </div>
</header>`;
}

export function foot(ctx) {
  const { t } = ctx;
  const n = (k, m = 320) => `<li>${t(`foot.notices.${k}`, m)}</li>`;
  const fccT = ctx.has('foot.notices.fccTranslation') ? `<li class="foot__fcc-t">${t('foot.notices.fccTranslation', 320)}</li>` : '';
  const langs = ctx.langs.map((l) => `<a href="${esc(ctx.url(ctx.pathFor(l)))}" hreflang="${l}" lang="${l}"${l === ctx.lang ? ' aria-current="page"' : ''}>${t(`a11y.languages.${l}`, 20)}</a>`).join('');
  const address = t('foot.address', 120);
  const extra = ['radioEu'].filter((k) => ctx.has(`foot.notices.${k}`)).map((k) => n(k)).join('');
  return `<footer class="band band--night foot" data-ground="night">
  <div class="wrap">
    ${ctx.isHome ? `<p class="foot__closing">${t('foot.closing', 60)}</p>` : ''}
    <div class="foot__grid">
      <div class="foot__id">
        <p class="foot__mark">${mark()}<span>${t('bar.wordmark', 14)}</span></p>
        <address><p>${t('foot.company', 60)}</p>${address ? `<p class="foot__address">${address}</p>` : ''}<p>${t('foot.contact', 40)}</p></address>
        <p class="foot__copy">${t('foot.copyright', 60)}</p>
      </div>
      <nav class="foot__links" aria-label="${ctx.ta('bar.wordmark', 14)}">
        <ul><li>${t('foot.links.board', 40)}</li><li>${t('foot.links.firmware', 40)}</li><li>${t('foot.links.films', 40)}</li><li>${t('foot.links.privacy', 40)}</li></ul>
        <p class="foot__langs"><span class="vh">${t('foot.languageLabel', 20)}</span>${langs}</p>
      </nav>
      <ul class="foot__notices">
        <li lang="en">${t('foot.notices.fcc', 320)}</li>${fccT}
        ${n('renders')}${n('ai')}${n('free')}${n('age')}${n('noTracking')}${extra}
      </ul>
    </div>
  </div>
</footer>`;
}
