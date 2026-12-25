// The words of the landing page change on the spot (js/ui/words.js) only where the pages of two languages are the same tree. The build walks its
// finished pages with the very rules that the browser follows (js/ui/tree.js) and stops when a reader would get an ordinary link instead: when a
// language has another element somewhere, or an attribute differs that nobody takes over.
//   sameShape({ en: html, fr: html, es: html })   ->  ['fr: figure.snap holds …', …]   ([]: all right)
import { compare } from './js/ui/tree.js';

const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
const RAW = /^(script|style|noscript)$/;
const TOKEN = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-z][\w-]*)\s*>|<([a-z][\w-]*)((?:\s+[^\s=>/]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|[^<]+|</gi;

// as much of a document as compare() asks for: our own pages, which are well formed
class Element {
  constructor(tag, attrs = '') { this.nodeType = 1; this.nodeName = tag.toUpperCase(); this.childNodes = []; this.a = new Map([...attrs.matchAll(/([^\s=]+)(?:=(?:"([^"]*)"|'([^']*)'|(\S+)))?/g)].map((m) => [m[1], m[2] ?? m[3] ?? m[4] ?? ''])); }
  getAttribute(n) { return this.a.get(n) ?? null; }
  hasAttribute(n) { return this.a.has(n); }
  getAttributeNames() { return [...this.a.keys()]; }
}
function parse(html) {
  const top = new Element('#document'), open = [top], re = new RegExp(TOKEN);
  for (let m; (m = re.exec(html));) {
    const into = open[open.length - 1];
    if (m[1]) { while (open.length > 1 && open.pop().nodeName !== m[1].toUpperCase()); continue; }
    if (!m[2]) { if (!/^<!/.test(m[0])) into.childNodes.push({ nodeType: 3, nodeName: '#text', data: m[0] }); continue; }
    const tag = m[2].toLowerCase(), el = new Element(tag, m[3]);
    into.childNodes.push(el);
    if (RAW.test(tag)) { const end = html.indexOf(`</${tag}>`, re.lastIndex); el.childNodes.push({ nodeType: 3, nodeName: '#text', data: html.slice(re.lastIndex, end) }); re.lastIndex = end + tag.length + 3; } else if (!m[4] && !VOID.test(tag)) open.push(el);
  }
  return top;
}
const all = (n, name, out = []) => { for (const c of n.childNodes) if (c.nodeType === 1) { if (c.nodeName === name) out.push(c); all(c, name, out); } return out; };

export function sameShape(pages) {
  if (!Object.keys(pages).length) return [];                 // a build of one language that is a page of its own
  const [[first, html], ...rest] = Object.entries(pages), trouble = [];
  if (!rest.length) return trouble;
  const a = parse(html);
  for (const [lang, other] of rest) {
    const b = parse(other), say = (t) => trouble.push(`the words cannot change on the spot between ${first} and ${lang}: ${t}`);
    try { compare(all(a, 'BODY')[0], all(b, 'BODY')[0], { strict: true }); } catch (e) { say(e.message); }
    // the browser asks whether both are the same edition, and takes what a page without scripts would show from the file
    const text = (d, name) => all(d, name).map((n) => n.childNodes[0]?.data ?? '').join('\n'), scripts = (d) => all(d, 'SCRIPT').map((n) => n.getAttribute('src')).filter(Boolean).join();
    const policy = (d) => all(d, 'META').filter((n) => n.hasAttribute('http-equiv')).map((n) => n.getAttribute('content')).join('\n');
    if (text(a, 'STYLE') !== text(b, 'STYLE')) say('other styles');
    if (scripts(a) !== scripts(b)) say('other scripts');
    if (policy(a) !== policy(b)) say('another content policy');
    if (all(a, 'NOSCRIPT').length !== all(b, 'NOSCRIPT').length) say('another number of <noscript>');
    if (all(all(a, 'HEAD')[0], 'META').length !== all(all(b, 'HEAD')[0], 'META').length || all(all(a, 'HEAD')[0], 'LINK').length !== all(all(b, 'HEAD')[0], 'LINK').length) say('other elements in the head');
  }
  return trouble;
}

// Signs are drawn (js/ui/signs-data.js), never taken from a font, and there is no emoji anywhere: what a text has of them. The multiplication sign
// counts between two figures; written out (\u25B6), as in a bundled script, a character is found as well.
const FONT_SIGN = /[\u2022-\u2023\u2039\u203A\u2043\u20E3\u2190-\u21FF\u2300-\u23FF\u2460-\u24FF\u2500-\u27BF\u2900-\u297F\u2B00-\u2BFF\u3030\u303D\u3297\u3299\uE000-\uF8FF\uFE0F\u{1F000}-\u{1FAFF}]|\u00D7(?!\s?\d)/gu;
export function fontSigns(text) {
  const plain = String(text).replace(/\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})/gi, (_, a, b) => String.fromCodePoint(parseInt(a ?? b, 16))).replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)));
  return [...new Set(plain.match(FONT_SIGN) ?? [])].map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')} ${c}`);
}
