// The thank-you mail, as HTML and as text. Plain string building without any dependency: node.mjs and worker.mjs share it.
//
// The mail is one studio: the card stands at the top, and the words stand on the floor before it. header.jpg ends in FLOOR,
// the ground of the column, so picture and words are one photograph (art/finish.py brings the picture to that tone).
//
// How it is built, and why:
//   - Tables and inline styles carry the whole design, in the sizes of a phone. Style blocks are an extra: some programs drop
//     them (the Gmail app for accounts of other providers, forwarded mails), and then only the larger sizes in wide windows,
//     the key as wide as a phone and the dark colours are missing.
//   - No request to any server when the mail is opened: the picture travels in the mail and is named by its content id.
//   - The key is a link with a ground of its own; Outlook for Windows, which knows no round corners, gets it as VML.
//   - Every text colour is set together with its ground, so that a program that turns the colours round for its dark mode
//     turns both.
//   - The picture is a link to the page, because Gmail lays its own buttons over pictures that are none.

export const FLOOR = '#D7D2CF';        // the floor in header.jpg, two steps from --sweep-floor of the page
export const PAPER = '#E8E5E2';        // --paper

const INK = '#1C1B1F';
const SOFT = '#4C4745';
const BERRY = '#87304A';
const KEY = { cap: '#8D3751', lit: '#99435D', shade: '#782B42', gap: '#2B181D', words: '#FCF6F2' }; // tokens.css of the page
const RULE = '#BFB8B4';
const NIGHT = { paper: '#121114', floor: '#1C1B1F', ink: '#F1EDE9', soft: '#C8C2BD', link: '#E7B0BE', rule: '#3B383E' };
const NIGHT_KEY = { cap: '#A84D67', lit: '#B65D77', shade: '#8E3C55', gap: '#0D0C0F' };
const FONT = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const COLON = { en: ':', fr: '\u00a0:', es: ':' };
const KIND = { en: 'email', fr: 'e-mail', es: 'correo' };

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const fillDays = (s, days) => s.replace('{days}', String(days));

/** A postal address that breaks after a comma only. */
export function addressHtml(address) {
  return address.split('\n').map((line) => line.split(/, */).map((part, i, all) => `<span style="white-space:nowrap">${
    escapeHtml(part)}${i < all.length - 1 ? ',' : ''}</span>`).join(' ')).join('<br>');
}

/** The address of the page as people read it: without the protocol and without the folder of the language. */
export function shownAddress(siteUrl) {
  const u = new URL(siteUrl);
  return `${u.host}${u.pathname.replace(/\/$/, '')}`;
}

const cap = (k) => `linear-gradient(192deg,${k.lit},${k.cap} 42%,${k.cap} 70%,${k.shade})`;
const edges = (k) => `0 0 0 1px ${k.gap},-2px 5px 7px 0 rgba(58,42,36,0.38),inset -0.5px 1px 0.5px rgba(255,214,222,0.26),inset 1px -1.5px 2.5px rgba(44,8,20,0.42)`;

/**
 * The wide key of the page: berry plastic in a dark gap, the lamp at the upper right. The gap is a shadow and no border, because
 * programs that turn a mail dark by themselves turn dark borders light. What knows neither shadow nor gradient shows a berry slab.
 */
function key(href, label) {
  const width = Math.round([...label].length * 9.2 + 66);
  const url = escapeHtml(href);
  const text = escapeHtml(label);
  return `<!--[if mso]><v:roundrect href="${url}" style="height:52px;width:${width}px;v-text-anchor:middle;" arcsize="25%" strokecolor="${KEY.gap}" fillcolor="${KEY.cap}"><w:anchorlock/><center style="color:${KEY.words};font-family:'Segoe UI',Arial,sans-serif;font-size:17px;font-weight:bold;">${text}</center></v:roundrect><![endif]--><!--[if !mso]><!--><a class="key" href="${url}" target="_blank" style="display:inline-block;box-sizing:border-box;padding:14px 30px;border-radius:13px;background-color:${KEY.cap};background-image:${cap(KEY)};box-shadow:${edges(KEY)};color:${KEY.words};font-family:${FONT};font-size:17px;line-height:24px;font-weight:600;letter-spacing:-0.2px;text-align:center;text-decoration:none;">${text}</a><!--<![endif]-->`;
}

/**
 * The five lights of the card, lit, as they are in the picture above. They are drawn as borders: programs that turn a mail dark
 * by themselves turn light grounds black. Outlook for Windows gets plain cells, because it gives an empty cell a height.
 */
function lights() {
  const row = (light, gap) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" aria-hidden="true"><tr>${Array(5).fill(light).join(gap)}</tr></table>`;
  const cell = (w, ground, height) => `<td width="${w}"${ground} style="width:${w}px;padding:0;font-size:1px;line-height:${height}px;mso-line-height-rule:exactly;">&nbsp;</td>`;
  return `<!--[if mso]>${row(cell(10, ' height="10" bgcolor="#ffffff"', 10), cell(7, '', 10))}<![endif]--><!--[if !mso]><!-->${
    row('<td style="width:0;height:0;padding:0;border:5px solid #ffffff;border-radius:1.5px;font-size:0;line-height:0;"></td>', cell(7, '', 1))}<!--<![endif]-->`;
}

const link = (href, label) => `<a class="link" href="${escapeHtml(href)}" target="_blank" style="color:${BERRY};text-decoration:underline;">${escapeHtml(label)}</a>`;

/**
 * @param {object} m
 * @param {string} m.lang       en | fr | es
 * @param {object} m.words      `thanks` of the mail copy
 * @param {string} m.cid        content id of the header picture
 * @param {string} m.confirmUrl  @param {string} m.leaveUrl  @param {string} m.privacyUrl  @param {string} m.homeUrl
 * @param {string} m.siteUrl    base address of the page, shown in the closing lines
 * @param {number} m.days       how long the confirmation works
 * @param {string} m.companyName  @param {string} m.companyAddress  lines separated by \n
 */
export function thanksHtml(m) {
  const { lang, words: w } = m;
  const e = escapeHtml;
  const p = (size, line, more = '') => `margin:0;font-family:${FONT};font-size:${size}px;line-height:${line}px;mso-line-height-rule:exactly;${more}`;
  // The line of the inbox, then blanks, so that no program goes on with the description of the picture.
  const preview = `<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${PAPER};mso-hide:all;">${e(w.preview)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>`;
  return `<!DOCTYPE html>
<html lang="${lang}" dir="ltr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${e(w.subject)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><style>td,p,h1,a{font-family:'Segoe UI',Arial,sans-serif !important;}.edge{padding:28px 0 !important;}.pad{padding-left:40px !important;padding-right:40px !important;}.h1{font-size:44px !important;line-height:47px !important;}</style><![endif]-->
<style>
@media only screen and (min-width:620px){
.edge{padding:28px 0 !important;}
.pad{padding-left:40px !important;padding-right:40px !important;}
.h1{font-size:44px !important;line-height:47px !important;letter-spacing:-1.2px !important;}
}
@media only screen and (max-width:619px){
.key{display:block !important;padding-left:12px !important;padding-right:12px !important;}
}
</style>
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark;}
body{margin:0;padding:0;-webkit-text-size-adjust:100%;text-size-adjust:100%;}
a[x-apple-data-detectors]{color:inherit !important;text-decoration:none !important;}
@media (prefers-color-scheme:dark){
.paper{background-color:${NIGHT.paper} !important;}
.floor{background-color:${NIGHT.floor} !important;}
.ink{color:${NIGHT.ink} !important;}
.soft{color:${NIGHT.soft} !important;}
.link{color:${NIGHT.link} !important;}
.rule{border-top-color:${NIGHT.rule} !important;}
.first{padding-top:28px !important;}
.key{background-color:${NIGHT_KEY.cap} !important;background-image:${cap(NIGHT_KEY)} !important;box-shadow:${edges(NIGHT_KEY)} !important;color:${KEY.words} !important;}
}
[data-ogsb] .paper{background-color:${NIGHT.paper} !important;}
[data-ogsb] .floor{background-color:${NIGHT.floor} !important;}
[data-ogsb] .first{padding-top:28px !important;}
[data-ogsc] .ink{color:${NIGHT.ink} !important;}
[data-ogsc] .soft{color:${NIGHT.soft} !important;}
[data-ogsc] .link{color:${NIGHT.link} !important;}
</style>
</head>
<body class="paper" bgcolor="${PAPER}" style="margin:0;padding:0;background-color:${PAPER};">
${preview}
<div role="article" aria-roledescription="${KIND[lang]}" aria-label="${e(w.subject)}" lang="${lang}" dir="ltr">
<table class="paper" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAPER}" style="width:100%;background-color:${PAPER};">
<tr><td class="edge" align="center" style="padding:0;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
<table class="floor" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" align="center" bgcolor="${FLOOR}" style="width:100%;max-width:600px;margin:0 auto;background-color:${FLOOR};text-align:left;">
<tr><td align="left" style="padding:0;">
<a class="soft" href="${e(m.homeUrl)}" target="_blank" style="display:block;color:${SOFT};text-decoration:none;"><img src="cid:${m.cid}" width="600" alt="${e(w.picture)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none;text-decoration:none;font-family:${FONT};font-size:15px;line-height:56px;text-indent:20px;"></a>
</td></tr>
<tr><td class="pad first" style="padding:16px 24px 0;">
<h1 class="h1 ink" style="${p(38, 41, `font-weight:800;letter-spacing:-1px;color:${INK};`)}">${e(w.title)}</h1>
</td></tr>
<tr><td class="pad" style="padding:14px 24px 0;">
<p class="soft" style="${p(18, 28, `letter-spacing:-0.1px;color:${SOFT};`)}">${e(w.text)}</p>
</td></tr>
<tr><td class="pad" style="padding:28px 24px 0;">
${key(m.confirmUrl, w.key)}
</td></tr>
<tr><td class="pad" style="padding:18px 24px 0;">
<p class="soft" style="${p(15, 22, `color:${SOFT};`)}">${e(fillDays(w.note, m.days))}</p>
</td></tr>
<tr><td class="pad" style="padding:52px 24px 0;">
${lights()}
</td></tr>
<tr><td class="pad" style="padding:18px 24px 0;">
<p class="ink" style="${p(20, 27, `font-weight:700;letter-spacing:-0.4px;color:${INK};`)}">${e(w.words)}</p>
<p class="soft" style="${p(17, 27, `color:${SOFT};`)}">${e(w.line)}</p>
<p style="${p(17, 27)}">${link(m.homeUrl, shownAddress(m.siteUrl))}</p>
</td></tr>
<tr><td class="pad" style="padding:44px 24px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="rule" style="border-top:1px solid ${RULE};padding:20px 0 0;">
<p class="soft" style="${p(14, 21, `color:${SOFT};`)}">${e(m.companyName)}<br>${addressHtml(m.companyAddress)}</p>
<p class="soft" style="${p(14, 21, `padding:10px 0 0;color:${SOFT};`)}">${link(m.leaveUrl, w.leave)} &nbsp;&nbsp; ${link(m.privacyUrl, w.privacy)}</p>
</td></tr></table>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</div>
</body>
</html>
`;
}

/** The same mail as text: the same words in the same order, every key as an address. */
export function thanksText(m) {
  const { words: w } = m;
  const to = (label, url) => `${label}${COLON[m.lang]}\n${url}`;
  return `${[
    w.title,
    w.text,
    to(w.key, m.confirmUrl),
    fillDays(w.note, m.days),
    `\n${w.words}\n${w.line}\n${m.homeUrl}`,
    `\n${m.companyName}\n${m.companyAddress}`,
    to(w.leave, m.leaveUrl),
    to(w.privacy, m.privacyUrl),
  ].join('\n\n')}\n`;
}
