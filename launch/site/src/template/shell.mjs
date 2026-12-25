// Document head, bar and foot, shared by the landing page and the small pages (privacy, list results, 404, moved).
import { wideKey, mark, sign, esc } from './parts.mjs';

export function head(ctx, { title, description, ogTitle = title, ogDescription = description, robots = null }) {
  const alt = ctx.langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(ctx.abs(ctx.pathFor(l)))}">`).join('');
  const og = ctx.og ? `<meta property="og:image" content="${esc(ctx.abs(ctx.og.rel))}"><meta property="og:image:width" content="${ctx.og.width}"><meta property="og:image:height" content="${ctx.og.height}"><meta property="og:image:alt" content="${esc(ctx.og.alt)}"><meta name="twitter:card" content="summary_large_image">` : '';
  // the policy stands before everything that it governs; the answers of the web server carry the headers that a page cannot (README)
  return `<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${esc(ctx.policy)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${robots || ctx.robots ? `<meta name="robots" content="${robots || ctx.robots}">` : ''}
<link rel="canonical" href="${esc(ctx.abs(ctx.path))}">
${ctx.alternates ? alt + `<link rel="alternate" hreflang="x-default" href="${esc(ctx.abs(ctx.pathFor(ctx.cfg.site.defaultLanguage)))}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${ctx.ta('meta.siteName', 20)}"><meta property="og:title" content="${esc(ogTitle)}"><meta property="og:description" content="${esc(ogDescription)}"><meta property="og:url" content="${esc(ctx.abs(ctx.path))}"><meta property="og:locale" content="${ctx.ta('meta.locale', 8)}">${og}${ctx.use('meta.lang', 5)}
<meta name="theme-color" content="#E8E5E2">
<meta name="color-scheme" content="light">
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="icon" href="${ctx.base}favicon.ico" sizes="32x32"><link rel="icon" href="${ctx.asset('icon.svg')}" type="image/svg+xml"><link rel="apple-touch-icon" href="${ctx.base}apple-touch-icon.png">
${ctx.preload}
<style>${ctx.css}</style>
<script>${ctx.boot}</script>
</head>`;
}

// The links to this page in the other languages. data-to-lang: the words of the landing page change on the spot (js/ui/words.js) where both
// languages have inPlace (src/languages.mjs); everywhere else, and without a script, it is an ordinary link.
const others = (ctx) => ctx.langs.map((l) => ({
  l, name: esc(ctx.languages[l].name), here: l === ctx.lang,
  a: `href="${esc(ctx.url(ctx.pathFor(l)))}" hreflang="${l}" lang="${ctx.languages[l].html}"${l === ctx.lang ? ' aria-current="page"' : ''}${ctx.isHome && ctx.languages[l].inPlace && ctx.languages[ctx.lang].inPlace ? ` data-to-lang="${l}"` : ''}`,
}));

// Name, the way to the list, languages, sound. In the landing page the way to the list comes when the first screen, which holds the form, has
// been left, and goes while the form at the end is in view (js/ui/bar.js); its place is kept, so nothing moves. On the small pages it always stands there.
export function bar(ctx, { sound = true } = {}) {
  const { t, ta } = ctx;
  // one key with the present language on it; the list opens under it (<details>: it works without a script, js/ui/languages.js adds the soft closing)
  const list = others(ctx), here = list.findIndex((o) => o.here);
  const lang = `<details class="lang" data-lang><summary class="lang__key" aria-label="${ta('bar.languageLabel', 20)}: ${list[here].name}"><span class="lang__now" data-lang-now>${esc(ctx.languages[ctx.lang].key)}</span>${sign('down')}</summary>`
    + `<ul class="lang__list t-dropdown" data-origin="top-right" style="--at:${here}">${list.map(({ name, a }) => `<li><a class="lang__link" ${a}><span>${name}</span>${sign('check')}</a></li>`).join('')}</ul></details>`;
  const soundBtn = sound ? `<button class="sound" type="button" aria-pressed="true" aria-label="${ta('bar.sound', 10)}" data-sound hidden>${sign('sound-on')}</button>` : ctx.use('bar.sound', 10);
  const home = ctx.url(ctx.homeFor(ctx.lang));
  const join = `<div class="bar__join${ctx.isHome ? '' : ' is-shown'}" data-bar-join>${wideKey({ tag: 'a', size: 'sm', href: ctx.isHome ? '#list' : home, label: t('bar.join', 12) })}</div>`;
  return `<header class="bar" data-bar>
  <a class="skip" href="#main">${t('a11y.skip', 30)}</a>
  <div class="bar__in">
    <a class="wordmark" href="${esc(ctx.isHome ? '#top' : home)}" aria-label="${ta('bar.homeLabel', 60)}">${mark()}<span class="wordmark__name">${t('bar.wordmark', 14)}</span></a>
    ${join}
    ${lang}
    ${soundBtn}
  </div>
</header>`;
}

// Who we are, and one small line with everything that the law asks for: the filing number of the site in China (legal.icp), how the
// pictures were made, and the FCC ID as soon as config.json -> legal.fccId names it. The number is given in Chinese characters; on a page
// in another language it stands in the letters of that page, "ICP 2026009765-3", and shows its official form under the mouse or the focus.
export function foot(ctx) {
  const { t, cfg } = ctx;
  const langs = others(ctx).map(({ name, a }) => `<a ${a}>${name}</a>`).join('');
  const address = t('foot.address', 120);
  const { fccId = '', icp = '' } = cfg.legal || {};
  const number = fccId ? ` <span class="nb">FCC ID: ${esc(fccId)}</span>` : '';
  const [, digits] = icp.match(/ICP备(\d+)号(?=-|$)/) || [], plain = digits && ctx.lang !== 'zh' ? `ICP ${digits}${icp.split('号')[1]}` : '';
  const filing = icp ? `<a class="foot__icp" href="https://beian.miit.gov.cn/" hreflang="zh-CN" rel="noopener"${plain ? ` title="${esc(icp)}"` : ''}>${plain ? `<span>${plain}</span>` : ''}<span lang="zh-CN"${plain ? ' aria-hidden="true"' : ''}>${esc(icp)}</span></a>` : '';
  return `<footer class="band band--night foot" data-ground="night">
  <div class="wrap foot__grid">
    <div class="foot__id">
      <p class="foot__mark">${mark()}<span>${t('bar.wordmark', 14)}</span></p>
      <address data-uncounted><p>${t('foot.company', 60)}</p>${address ? `<p class="foot__address">${address}</p>` : ''}</address>
    </div>
    <nav class="foot__links" aria-label="${ctx.ta('bar.wordmark', 14)}">
      <ul><li>${t('foot.contact', 24)}</li><li>${t('foot.links.privacy', 28)}</li></ul>
      <p class="foot__langs"><span class="vh">${t('foot.languageLabel', 20)}</span>${langs}</p>
    </nav>
    <div class="foot__legal" data-uncounted><p class="foot__line"><span>© 2026 ${t('bar.wordmark', 14)}</span>${filing}</p><p>${t('foot.legal.pictures', 200)}${number}</p></div>
  </div>
</footer>`;
}
