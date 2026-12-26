// The page behind the link for leaving, and what it shares with the page behind the link for confirming, which has a letter and confetti
// (letter/page.mjs). The same studio as in the mail: the card at the top, the
// words on the floor before it, one berry key. Style and script stand in the page and are allowed by their hashes.
//
// Opening a link changes nothing. The key of the page posts the token, and that acts. On the confirmation page the key also
// presses itself, as soon as somebody sees the page (SCRIPT below); without a script it waits to be pressed.

import { FLOOR, PAPER, LANGUAGE, escapeHtml } from './mail/template.mjs';

const WALL = '#D9D6D3'; // upper edge of header.jpg

// The berry key, for the page with the letter too (letter/page.mjs)
export const KEY = `button{-webkit-appearance:none;appearance:none;position:relative;isolation:isolate;display:block;width:100%;min-height:52px;margin:0;padding:0 28px;border:0;border-radius:13px;background:none;color:#FCF6F2;font-family:inherit;font-size:17px;font-weight:600;line-height:24px;letter-spacing:-.2px;text-align:center;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button::before,button::after{content:"";position:absolute;transition:box-shadow .16s ease-out,filter .16s ease-out}
button::before{z-index:-2;top:0;right:0;bottom:0;left:0;border-radius:13px;background:#2B181D;box-shadow:-2px 3px 5px -1px rgba(58,42,36,.38)}
button::after{z-index:-1;top:1.5px;right:1.5px;bottom:1.5px;left:1.5px;border-radius:11.5px;background:radial-gradient(58% 92% at 80% 0,rgba(255,208,216,.15),rgba(255,208,216,0)),linear-gradient(192deg,#99435D,#8D3751 42%,#8D3751 70%,#782B42);box-shadow:inset -.5px 1px .5px rgba(255,214,222,.26),inset 1px -1.5px 2.5px rgba(44,8,20,.42)}
button:hover::after{filter:brightness(1.07)}
button:active::before,button.down::before{box-shadow:0 0 0 0 rgba(58,42,36,0);transition-duration:.06s}
button:active::after,button.down::after{filter:brightness(.9);box-shadow:inset -1px 3px 5px rgba(30,4,12,.55),inset 1px -1px 2px rgba(52,12,26,.3);transition-duration:.06s}
button:focus-visible,a:focus-visible{outline:2.5px solid #87304A;outline-offset:3px}
`;

// The filing number of the site in China as the home page shows it (site: src/template/shell.mjs, foot): on a page in another language in the
// letters of that page, "ICP 2026009765-3", with its official form under the mouse or the focus.
export const FILING = `.icp{position:relative;display:inline-block;white-space:nowrap;text-decoration-color:transparent}
.icp span{display:inline-block;transition:opacity .18s ease-in-out,transform .18s ease-in-out}
.icp span+span{position:absolute;left:0;opacity:0;transform:translateY(4px)}
.icp:hover span:first-child:not(:only-child),.icp:focus-visible span:first-child:not(:only-child){opacity:0;transform:translateY(-4px)}
.icp:hover span+span,.icp:focus-visible span+span{opacity:1;transform:none}
`;
export function filingLink(filing, lang) {
  if (!filing) return '';
  const e = escapeHtml, m = /ICP备(\d+)号(-\d+)?$/.exec(filing), plain = m && lang !== 'zh' ? `ICP ${m[1]}${m[2] || ''}` : '';
  return `<a class="icp" href="https://beian.miit.gov.cn/" hreflang="zh-CN" rel="noreferrer"${plain ? ` title="${e(filing)}"><span>${plain}</span` : ''}><span lang="zh-CN"${
    plain ? ' aria-hidden="true"' : ''}>${e(filing)}</span></a>`;
}

export const STYLE = `
:root{color-scheme:light}
*{box-sizing:border-box}
html{background:${FLOOR};color:#1C1B1F;font:400 18px/1.55 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column}
main{width:100%;background:${FLOOR}}
img{display:block;width:100%;height:auto;aspect-ratio:2;object-fit:cover}
.words{padding:12px 24px 40px;min-height:310px}
h1{margin:0;font-weight:800;font-size:38px;line-height:41px;letter-spacing:-1px;text-wrap:balance}
h1:focus{outline:none}
p{margin:14px 0 0;color:#4C4745;text-wrap:pretty}
form{margin:28px 0 0}
${KEY}a{color:#87304A;text-underline-offset:.16em}
a:focus-visible{border-radius:2px}
.more{font-size:15px;line-height:1.5}
[hidden]{display:none}
.lights{display:flex;gap:8px;margin:0 0 18px;padding-top:4px}
.lights[hidden]{display:none}
.lights i{width:10px;height:10px;border-radius:2px;background:#A9A5A1;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.28);transition:background-color .2s ease-out,box-shadow .2s ease-out}
.lights .on{background:#fff;box-shadow:0 0 0 .5px rgba(90,60,30,.2),0 0 9px 2px rgba(255,248,236,.95)}
footer{margin:auto 0 0;padding:0 24px 28px;font-size:14px;line-height:1.5;color:#4C4745}
footer p{display:flex;flex-wrap:wrap;gap:0 18px;margin:0}
footer a{padding:11px 0 12px;color:inherit}
html:lang(zh){font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",sans-serif;font-size:17px;line-height:1.75}
:lang(zh) h1{font-size:34px;line-height:46px;letter-spacing:0}
:lang(zh) p{word-break:keep-all;overflow-wrap:anywhere}
${FILING}:lang(zh) button{letter-spacing:0}
:lang(zh) .more{line-height:1.7}
@media (min-width:700px){
html{background:${PAPER}}
main,footer{max-width:640px;margin-right:auto;margin-left:auto}
main{margin-top:clamp(20px,5vh,72px)}
.words{padding:16px 42px 44px;min-height:330px}
h1{font-size:46px;line-height:49px;letter-spacing:-1.3px}
:lang(zh) h1{font-size:40px;line-height:54px}
button{display:inline-block;width:auto}
footer{width:100%;margin-top:0;padding:18px 42px 20px}
}
@media (min-width:560px) and (max-height:520px){
html{background:${FLOOR}}
main,footer{max-width:none;margin:0}
main{display:flex}
img{align-self:flex-start;width:44%;height:36vw;height:min(300px,36vw);aspect-ratio:auto;object-position:67% 50%;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 30px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 30px),transparent)}
.words{flex:1;padding:24px 28px 20px;min-height:0}
h1{font-size:34px;line-height:37px;letter-spacing:-.9px}
:lang(zh) h1{font-size:30px;line-height:40px}
footer{padding:10px 28px 6px}
}
@media (prefers-reduced-motion:reduce){button::before,button::after,.lights i{transition:none}}
`;

// Written for old browsers too. If anything is missing, the page stays what it is: a key that posts a form.
//
// Who counts as somebody: the finger of a touch screen that opened the page, or a mouse, a wheel or a key that moves while
// the page is there. Programs that open the links of a mail to check them, some with a complete browser, show neither; for
// them the key stays unpressed. After 2.4 visible seconds without anybody the page asks for the press.
export const SCRIPT = `
(function(){
var d=document,main=d.querySelector('main'),form=d.querySelector('form'),key=d.querySelector('button'),ask=d.querySelector('.ask'),row=d.querySelector('.lights');
if(!window.fetch||!window.matchMedia||!main||!form||!key||!ask||!row)return;
var alone=form.hasAttribute('data-alone'),busy=false,plain=false,said=ask.parentNode.insertBefore(d.createElement('div'),ask);
function light(n){for(var i=0;i<row.children.length;i++)row.children[i].className=i<n?'on':''}
function say(html){said.innerHTML=html;ask.hidden=html!==''}
function over(){
var held=d.activeElement===key,h;
light(5);say(main.getAttribute('data-done'));
h=said.querySelector('h1');d.title=h.textContent.replace(/[.\\u3002]$/,'')+' \\u00b7 ANet Card';
if(held){h.tabIndex=-1;h.focus()}
if(window.celebrate)window.celebrate()}
function press(by){
if(busy)return;
busy=true;key.className='down';
var stop=window.AbortController?new AbortController():null,late=setTimeout(function(){if(stop)stop.abort()},10000);
fetch(form.action,{method:'POST',credentials:'omit',cache:'no-store',signal:stop?stop.signal:undefined,
headers:{'Accept':'application/json','Content-Type':'application/x-www-form-urlencoded'},
body:'token='+encodeURIComponent(form.elements.token.value)+'&by='+by})
.then(function(r){return r.json()})
.then(function(a){clearTimeout(late);if(a.ok)over();else form.submit()})
.catch(function(){clearTimeout(late);busy=false;plain=true;key.className='';say('')})}
form.addEventListener('submit',function(e){if(plain)return;e.preventDefault();press('key')});
if(!alone||navigator.webdriver)return;
var somebody=matchMedia('(hover: none) and (pointer: coarse)').matches&&navigator.maxTouchPoints>0,at=null,seen=0;
['pointermove','pointerdown','touchstart','wheel','keydown'].forEach(function(n){
addEventListener(n,function(e){
if(!e.isTrusted)return;
if(n==='pointermove'){var p=e.screenX+' '+e.screenY;if(at===null||at===p){at=p;return}}
somebody=true},{passive:true})});
row.hidden=false;say(main.getAttribute('data-wait'));
var clock=setInterval(function(){
if(d.visibilityState!=='visible'||d.prerendering)return;
seen+=100;light(Math.min(4,Math.floor(seen/200)));
if(somebody&&seen>=900){clearInterval(clock);press('sight')}
else if(seen>=2400){clearInterval(clock);say('')}
},100);
})();
`;

const REF = /\[([^\]]+)\]\(([a-z.]+)\)/g;

/** Text of the copy with its links: [words](links.privacy). A link without an address stays as its words. */
export function withLinks(text, links) {
  let out = '';
  let from = 0;
  for (const m of text.matchAll(REF)) {
    out += escapeHtml(text.slice(from, m.index));
    out += links[m[2]] ? `<a href="${escapeHtml(links[m[2]])}" rel="noreferrer">${escapeHtml(m[1])}</a>` : escapeHtml(m[1]);
    from = m.index + m[0].length;
  }
  return out + escapeHtml(text.slice(from));
}

/**
 * @param {object} p
 * @param {string} p.lang
 * @param {object} p.words    mail copy of the language: `thanks`, `action` and `pages`
 * @param {string} p.action   where the key posts to
 * @param {string} p.token
 * @param {string} p.picture  address of the header picture
 * @param {object} p.links    { home, privacy }
 * @param {string} p.company
 * @param {string} p.filing   filing number of the site in China, or ''
 */
export function linkPage({ lang, words, action, token, picture, links, company, filing }) {
  const e = escapeHtml;
  const ask = words.action.leave;
  const done = words.pages.left;
  const refs = { 'links.home': links.home, 'links.privacy': links.privacy };
  const wait = `<h1>${e(words.action.wait)}</h1>`;
  const over = `<h1>${e(done.title)}</h1><p>${withLinks(done.text, refs)}</p>${
    done.after ? `<p class="more">${withLinks(done.after, refs)}</p>` : ''}<p>${withLinks(done.link, refs)}</p>`;
  return `<!DOCTYPE html>
<html lang="${LANGUAGE[lang].tag}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="${WALL}">
<title>${e(ask.button)} · ANet Card</title>
<style>${STYLE}</style>
</head>
<body>
<main data-wait="${e(wait)}" data-done="${e(over)}">
<img src="${e(picture)}" width="1200" height="600" alt="${e(words.thanks.picture)}" referrerpolicy="no-referrer">
<div class="words" aria-live="polite">
<div class="lights" aria-hidden="true" hidden><i></i><i></i><i></i><i></i><i></i></div>
<div class="ask">
<h1>${e(ask.title)}</h1>
<p>${e(ask.text)}</p>
<form method="post" action="${e(action)}">
<input type="hidden" name="token" value="${e(token)}">
<button type="submit">${e(ask.button)}</button>
</form>
</div>
</div>
</main>
<footer>
<p>${e(company)}</p>
<p><a href="${e(links.privacy)}" rel="noreferrer">${e(words.thanks.privacy)}</a>${filingLink(filing, lang)}</p>
</footer>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
