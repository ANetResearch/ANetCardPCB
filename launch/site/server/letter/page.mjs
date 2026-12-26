// The page behind the link for confirming: the key that confirms, then confetti and a letter in ink. In English for every reader; the
// mail before it and the page that the link at the end leads to are in the reader's language.
//
// The key works as on the page for leaving (SCRIPT in ../pages.mjs, which also presses it by itself for somebody who looks at the page);
// the party is party.mjs. Without a script the key posts the form, and the site's own page answers.

import { FLOOR, escapeHtml } from '../mail/template.mjs';
import { KEY, FILING, SCRIPT, filingLink, withLinks } from '../pages.mjs';
import { HAND, SIGN } from './fonts.mjs';
import { PARTY } from './party.mjs';

export const LETTER = {
  greeting: 'Dear friend,',
  paragraphs: [
    'Thank you for being here.',
    'Somewhere it is still a summer afternoon. There is a small screen in your hands, and one more level before dinner. Nobody asks what it is good for. It is good, and that is enough.',
    'We made ANet Card because we missed that feeling: two round keys, a row of little lights, and something in your pocket that is simply glad to see you.',
    'Growing up teaches us to ask what everything is for. This card is our way of keeping what we loved before we learned to ask. That you are on this list tells us we are not the only ones who remember.',
    'So thank you for looking with us for the wonder we had as children, and for not letting go of where it all began. We will do our best to deserve a place in your pocket.',
  ],
  closing: 'With all my gratitude,',
  signature: 'InkSong',
  role: ['InkSong', 'CEO, Chatchat Technology (HK) Limited'],
};

export const STYLE = `
@font-face{font-family:Letter;src:url(data:font/woff2;base64,${HAND}) format("woff2")}
@font-face{font-family:Signature;src:url(data:font/woff2;base64,${SIGN}) format("woff2")}
:root{color-scheme:light}
*{box-sizing:border-box}
html{background:${FLOOR};color:#1C1B1F;font:400 18px/1.55 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;overflow-x:hidden;background:linear-gradient(#DAD7D4,${FLOOR} 620px)}
canvas{position:fixed;z-index:3;top:0;left:0;width:100%;height:100%;pointer-events:none}
main{flex:1;width:100%;max-width:1400px;margin:0 auto}
.stage{width:100%;max-width:680px;margin:0 auto}
img{display:block;width:100%;height:auto;aspect-ratio:2;object-fit:cover;-webkit-mask-image:linear-gradient(#000 82%,transparent);mask-image:linear-gradient(#000 82%,transparent)}
.words{padding:10px 24px 32px;min-height:270px}
h1{margin:0;font-weight:800;font-size:38px;line-height:41px;letter-spacing:-1px;text-wrap:balance}
h1:focus{outline:none}
p{margin:14px 0 0;color:#4C4745;text-wrap:pretty}
form,.row{margin:26px 0 0}
.row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 24px}
.row a{padding:12px 0}
.again{display:none}
.lively .again{display:block;width:auto}
${KEY}${FILING}a{color:#87304A;text-underline-offset:.16em}
a:focus-visible{border-radius:2px}
[hidden]{display:none!important}
.lights{display:flex;gap:8px;margin:0 0 18px;padding-top:4px}
.lights i{width:10px;height:10px;border-radius:2px;background:#A9A5A1;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.28);transition:background-color .2s ease-out,box-shadow .2s ease-out}
.lights .on{background:#fff;box-shadow:0 0 0 .5px rgba(90,60,30,.2),0 0 9px 2px rgba(255,248,236,.95)}
.lively .lights i{animation:chase 1s ease-in-out 5}
.lively .lights i:nth-child(2){animation-delay:.1s}.lively .lights i:nth-child(3){animation-delay:.2s}.lively .lights i:nth-child(4){animation-delay:.3s}.lively .lights i:nth-child(5){animation-delay:.4s}
@keyframes chase{0%,60%,100%{background:#fff}30%{background:#A9A5A1;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.28);transform:translateY(-3px)}}
.lively img{animation:hop .9s cubic-bezier(.3,.7,.3,1)}
@keyframes hop{0%,100%{transform:none}18%{transform:translateY(-14px) rotate(-1.2deg)}42%{transform:none}58%{transform:translateY(-5px) rotate(.5deg)}74%{transform:none}}
.letter{padding:0 14px 36px}
.sheet{position:relative;max-width:680px;margin:0 auto;padding:34px 26px 38px;border-radius:3px;color:#22304F;background:#FBF8F0;
background-image:linear-gradient(rgba(90,70,40,0) 33.1%,rgba(90,70,40,.055) 33.3%,rgba(255,255,255,.55) 33.45%,rgba(255,255,255,0) 35.5%,rgba(90,70,40,0) 66.3%,rgba(90,70,40,.055) 66.6%,rgba(255,255,255,.55) 66.75%,rgba(255,255,255,0) 69%),linear-gradient(100deg,rgba(255,255,255,.6),rgba(236,226,206,.28));
box-shadow:0 0 0 .5px rgba(90,70,40,.12),0 1px 2px rgba(58,42,36,.12),0 10px 22px -8px rgba(58,42,36,.22),0 34px 60px -30px rgba(58,42,36,.4)}
.head{display:flex;justify-content:space-between;align-items:flex-start;min-height:104px;margin:0 0 6px}
.sheet p{margin:0 0 .72em;color:inherit;font-family:Letter,"Segoe Print","Bradley Hand",cursive;font-size:25px;line-height:1.42;text-wrap:wrap}
.sheet .date{margin:4px 0 0;font-size:21px;opacity:.8}
.w{display:inline-block}
.sign{display:block;width:max-content;margin:-2px 0 0 -6px;padding:0 26px 0 10px;font:400 84px/1.12 Signature,Letter,cursive}
.sheet .role{margin:2px 0 0;color:#5B5450;font:500 14px/1.5 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
.role b{display:block;color:#1C1B1F;font-weight:650}
.post{position:relative;flex:none;width:86px;height:104px;margin:-4px -4px 0 0}
.stamp{display:block;width:86px;height:104px;transform:rotate(2deg);filter:drop-shadow(0 1px 1.5px rgba(58,42,36,.35))}
.mark{position:absolute;top:30px;right:38px;width:150px;height:84px;color:#2B2A33;opacity:.62;transform:rotate(-9deg);mix-blend-mode:multiply;overflow:visible}
.dry .w,.dry .sign{-webkit-clip-path:inset(0 0 100% 0);clip-path:inset(0 0 100% 0);opacity:0}
.dry .date{opacity:0}
.dry .role{opacity:0}
.dry .mark{opacity:0}
.writing .date{opacity:.8;transition:opacity .5s}
.writing .w{animation:ink var(--d,120ms) linear var(--t,0ms) forwards}
.writing .sign{animation:ink .95s cubic-bezier(.4,.1,.5,1) var(--t,0ms) forwards}
@keyframes ink{from{opacity:1;-webkit-clip-path:inset(-40% 100% -40% -12%);clip-path:inset(-40% 100% -40% -12%)}to{opacity:1;-webkit-clip-path:inset(-40% -14% -40% -12%);clip-path:inset(-40% -14% -40% -12%)}}
.sent .role{animation:come .5s ease-out}
.sent .mark{animation:thud .34s cubic-bezier(.5,0,.9,.6)}
.sent .stamp{animation:pressed .3s ease-out .3s}
@keyframes come{from{opacity:0}}
@keyframes thud{from{opacity:0;transform:rotate(-16deg) scale(1.9)}70%{opacity:.7}to{opacity:.62;transform:rotate(-9deg)}}
@keyframes pressed{30%{transform:rotate(1deg) scale(.955)}}
footer{padding:6px 24px 26px;font-size:14px;line-height:1.5;color:#4C4745}
footer p{display:flex;flex-wrap:wrap;gap:0 18px;margin:0}
footer p a{padding:11px 0 12px;color:inherit}
@media (min-width:700px){
body{background:linear-gradient(#DAD7D4,${FLOOR} 60vh)}
h1{font-size:46px;line-height:49px;letter-spacing:-1.3px}
.stage{padding-top:clamp(0px,4vh,48px)}
img{-webkit-mask-image:linear-gradient(#000 80%,transparent),linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent);mask-image:linear-gradient(#000 80%,transparent),linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent);-webkit-mask-composite:source-in;mask-composite:intersect}
.words{padding:14px 42px 40px}
form button{width:auto}
.letter{padding:0 24px 56px}
.sheet{padding:52px 60px 56px}
.sheet p{font-size:28px;line-height:1.44}
.sheet .date{font-size:24px}
.sign{font-size:104px}
.post,.stamp{width:98px;height:118px}
footer{width:100%;max-width:1400px;margin:0 auto;padding:10px 42px 24px}
}
@media (min-width:1000px) and (min-height:521px){
.open main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);align-items:start;gap:clamp(8px,2.4vw,44px);padding:0 clamp(16px,3vw,48px) 0 0}
.open .stage{position:sticky;top:0;max-width:none;padding-top:clamp(8px,calc(50vh - 330px),220px)}
.open .words{padding-left:clamp(42px,5vw,76px)}
.open .letter{padding:clamp(28px,6vh,72px) 0 64px}
.open .sheet{max-width:none}
}
@media (min-width:1280px) and (min-height:521px){.sheet{padding:60px 76px 64px}.sheet p{font-size:30px}}
@media (min-width:1900px) and (min-height:1000px){main,footer{max-width:1720px}.sheet{padding:80px 104px 84px}.sheet p{font-size:36px}.sheet .date{font-size:30px}.sign{font-size:132px}h1{font-size:60px;line-height:63px}.words p{font-size:21px}.sheet .role{font-size:17px}}
@media (min-width:560px) and (max-height:520px){
main{display:flex;align-items:flex-start;max-width:none}
.stage{display:flex;max-width:none;padding:0}
.stage img{align-self:flex-start;width:44%;height:min(300px,36vw);aspect-ratio:auto;object-position:67% 50%;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 30px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 30px),transparent);-webkit-mask-composite:initial;mask-composite:initial}
.words{flex:1;padding:24px 28px 20px;min-height:0}
h1{font-size:32px;line-height:35px;letter-spacing:-.9px}
.open .stage{position:sticky;top:0;display:block;width:40%}
.open .stage img{width:100%;height:42vh;object-position:60% 50%;-webkit-mask-image:linear-gradient(#000 80%,transparent);mask-image:linear-gradient(#000 80%,transparent)}
.open .words{padding:4px 12px 12px 24px}
.open h1{font-size:25px;line-height:28px;letter-spacing:-.6px}
.open .words p{margin-top:8px;font-size:15px;line-height:1.4}
.open .words .lights{margin-bottom:10px}
.open .words .row{margin-top:8px;gap:0 18px}.open .words .row a{padding:10px 0;font-size:15px}
.open .again{min-height:44px;padding:0 20px;font-size:15px}
.open .letter{flex:1;min-width:0;padding:18px 18px 28px 6px}
.sheet{padding:28px 30px 32px}
.sheet p{font-size:24px}
.sign{font-size:84px}
footer{padding:6px 24px 6px}
}
@media (min-width:560px) and (max-height:370px){.open .stage img{height:29vh}.open .words .lights{margin-bottom:6px}}
@media (max-width:359px){h1{font-size:33px;line-height:36px}.sheet{padding:28px 20px 32px}.sheet p{font-size:23px}.sign{font-size:74px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
@media print{canvas,.stage,footer{display:none}}
`;

export const SCRIPTS = [PARTY, SCRIPT];

// A postage stamp with the face of the card, and the postmark that lands on it when the letter is signed.
const holes = (() => {
  let s = '';
  for (let x = 4; x <= 82; x += 7.8) s += `<circle cx="${x.toFixed(1)}" cy="0" r="2.4"/><circle cx="${x.toFixed(1)}" cy="104" r="2.4"/>`;
  for (let y = 5.2; y <= 100; y += 7.8) s += `<circle cx="0" cy="${y.toFixed(1)}" r="2.4"/><circle cx="86" cy="${y.toFixed(1)}" r="2.4"/>`;
  return s;
})();
const FACE = '<g transform="translate(16.5 17.5) scale(.0441)"><path d="M177 57H1016A119 119 0 0 1 1135 176V912A119 119 0 0 1 1016 1031H874L775 1150L656 1031H177A119 119 0 0 1 58 912V176A119 119 0 0 1 177 57Z" fill="#17151A"/>'
  + '<path d="M177 57H1016A119 119 0 0 1 1135 176V912A119 119 0 0 1 1016 1031H874L775 1150L656 1031H177A119 119 0 0 1 58 912V176A119 119 0 0 1 177 57Z" fill="none" stroke="#E93024" stroke-width="37" stroke-linejoin="round"/>'
  + '<g fill="#E93024"><rect x="179" y="205" width="86" height="86" rx="14"/><rect x="467" y="205" width="86" height="86" rx="14"/><rect x="941" y="205" width="86" height="86" rx="14"/><rect x="467" y="418" width="86" height="86" rx="14"/><rect x="768" y="418" width="86" height="86" rx="14"/><rect x="179" y="598" width="86" height="86" rx="14"/></g>'
  + '<g fill="#fff"><rect x="768" y="837" width="86" height="86" rx="14"/><rect x="397.5" y="620" width="82" height="82" rx="14"/><rect x="598.5" y="620" width="82" height="82" rx="14"/></g>'
  + '<path d="M283 248H449M222 309V580M510 309V400M571 461H750M872 461H966A18 18 0 0 0 984 443V309M811 522V819" fill="none" stroke="#fff" stroke-width="23"/><path d="M357.35 754.95A272 272 0 0 0 720.65 754.95" fill="none" stroke="#fff" stroke-width="42" stroke-linecap="round"/></g>';
const STAMP = `<svg class="stamp" viewBox="0 0 86 104"><mask id="edge"><rect width="86" height="104" fill="#fff"/>${holes}</mask><g mask="url(#edge)"><rect width="86" height="104" fill="#FFFDF8"/><rect x="7" y="7" width="72" height="90" fill="#EFC9CF"/>${FACE}<text x="43" y="88" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="8.4" font-weight="800" letter-spacing=".5" fill="#8D3751">THANK YOU</text></g></svg>`;
const POSTMARK = `<svg class="mark" viewBox="0 0 150 84"><g fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="108" cy="42" r="38"/><circle cx="108" cy="42" r="25" stroke-width="1.2"/>${
  [18, 30, 42, 54, 66].map((y) => `<path d="M${y === 42 ? 66 : y === 30 || y === 54 ? 69 : 76} ${y}c-8-5-12 5-20 0s-12 5-20 0-12 5-20 0"/>`).join('')}<path id="arc" d="M78.5 42a29.5 29.5 0 0 1 59 0" stroke="none"/></g><g fill="currentColor" font-family="Inter,Arial,sans-serif" font-weight="700" text-anchor="middle"><text font-size="8.6" letter-spacing="1"><textPath href="#arc" startOffset="50%">HONG KONG</textPath></text><text class="day" data-short x="108" y="45.5" font-size="10.5"></text></g></svg>`;

const written = (text) => escapeHtml(text).split(' ').map((w, i, all) => `<span class="w"${i === all.length - 1 ? ' data-end' : ''}>${w}</span>`).join(' ');

/**
 * @param {object} p
 * @param {object} p.words    the English mail copy: `thanks`, `action` and `pages`
 * @param {string} p.action   where the key posts to
 * @param {string} p.token
 * @param {string} p.picture  address of the header picture
 * @param {object} p.links    { home, privacy }, in the reader's language
 * @param {string} p.company
 * @param {string} p.filing   filing number of the site in China, or ''
 * @param {boolean} p.over    the address is confirmed already: the letter at once, no key
 */
export function letterPage({ words, action, token, picture, links, company, filing, over = false }) {
  const e = escapeHtml, ask = words.action.confirm, done = words.pages.confirmed;
  const refs = { 'links.home': links.home, 'links.privacy': links.privacy };
  const wait = `<h1>${e(words.action.wait)}</h1>`;
  const thanks = `<h1>${e(done.title)}</h1><p>${withLinks(done.text, refs)}</p><div class="row"><button type="button" class="again">More confetti</button>${withLinks(done.link, refs)}</div>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#DAD7D4">
<title>${e(over ? done.title.replace(/\.$/, '') : ask.button)} · ANet Card</title>
<style>${STYLE}</style>
</head>
<body>
<canvas aria-hidden="true"></canvas>
<main${over ? ' data-over' : ` data-wait="${e(wait)}" data-done="${e(thanks)}"`}>
<div class="stage">
<img src="${e(picture)}" width="1200" height="600" alt="${e(words.thanks.picture)}" referrerpolicy="no-referrer">
<div class="words" aria-live="polite">
<div class="lights" aria-hidden="true"${over ? '' : ' hidden'}>${`<i${over ? ' class="on"' : ''}></i>`.repeat(5)}</div>
${over ? thanks : `<div class="ask">
<h1>${e(ask.title)}</h1>
<p>${e(ask.text)}</p>
<form method="post" action="${e(action)}" data-alone>
<input type="hidden" name="token" value="${e(token)}">
<button type="submit">${e(ask.button)}</button>
</form>
</div>`}
</div>
</div>
<article class="letter" aria-label="A letter from ${e(LETTER.signature)}"${over ? '' : ' hidden'}>
<div class="sheet">
<div class="head"><p class="date day"></p><div class="post" aria-hidden="true">${STAMP}${POSTMARK}</div></div>
<p>${written(LETTER.greeting)}</p>
${LETTER.paragraphs.map((t) => `<p>${written(t)}</p>`).join('\n')}
<p>${written(LETTER.closing)}</p>
<span class="sign" aria-hidden="true">${e(LETTER.signature)}</span>
<p class="role"><b>${e(LETTER.role[0])}</b>${e(LETTER.role[1])}</p>
</div>
</article>
</main>
<footer>
<p>${e(company)}</p>
<p><a href="${e(links.privacy)}" rel="noreferrer">${e(words.thanks.privacy)}</a>${filingLink(filing, 'en')}</p>
</footer>
${SCRIPTS.map((s) => `<script>${s}</script>`).join('\n')}
</body>
</html>
`;
}
