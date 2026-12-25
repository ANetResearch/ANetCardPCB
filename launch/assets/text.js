// What a text needs before it is posted: its marks turned into type, its blanks filled in, its notices.
import { el, t, zh, copy } from './base.js?v=fc948f8b';

/** Places that somebody has to fill in before the text goes out. */
const BLANK = /\[(?!Review Request\])[^\]\n]{1,200}\](?!\()|【(?!底稿)[^】\n]{1,90}】|（日期）/g;
export const blanks = s => (s.match(BLANK) || []).length;
/** The text with its blanks marked. */
export function holes(s) {
  const out = [];
  let at = 0;
  for (const m of s.matchAll(BLANK)) { out.push(s.slice(at, m.index), el('mark', { class: 'fill', text: m[0] })); at = m.index + m[0].length; }
  return [...out, s.slice(at)];
}

// The articles use a few marks of Markdown: ## and ### heading, **weight**, > quote, lists, `name`. The editors of WeChat, Zhihu, mail and the
// crowdfunding page take type instead: there the marks are shown and copied as type, and left out of the plain text beside it.
const RAW = new Set(['reddit', 'github', 'hackaday']);                     // these want the marks themselves
export const typed = (s, channel) => !RAW.has(channel) && /^#{2,4} |^> |\*\*[^*\n]+\*\*|`[^`\n]+`/m.test(s);
export const plain = s => s.replace(/^(?:#{2,4}|>) /gm, '').replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/`([^`\n]+)`/g, '$1');
const runs = (s, show) => s.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/).flatMap((x, i) => i % 2 ? (x[0] === '*' ? el('strong', {}, runs(x.slice(2, -2), show)) : el('code', { text: x.slice(1, -1) })) : show ? holes(x) : [x]);
const broken = (a, show) => a.flatMap((x, i) => [...(i ? [el('br')] : []), ...runs(x, show)]);
/** The blocks of a text; show: for reading on this page, with its blanks marked. */
export function type(s, show) {
  const out = [], a = s.split('\n'), START = /^(#{2,4} |> |- |\d+\. )/;
  for (let i = 0; i < a.length;) {
    const x = a[i], take = rx => { const b = []; while (i < a.length && rx.test(a[i])) b.push(a[i++].replace(rx, '')); return b; }, items = rx => take(rx).map(y => el('li', {}, runs(y, show)));
    if (!x.trim()) i++;
    else if (/^#/.test(x) && START.test(x)) { out.push(el(show ? 'h4' : /^## /.test(x) ? 'h2' : 'h3', {}, runs(x.replace(/^#+ /, ''), show))); i++; }
    else if (/^> /.test(x)) out.push(el('blockquote', {}, el('p', {}, broken(take(/^> ?/), show))));
    else if (/^- /.test(x)) out.push(el('ul', {}, items(/^- /)));
    else if (/^\d+\. /.test(x)) out.push(el('ol', { start: parseInt(x) }, items(/^\d+\. /)));
    else { const b = [a[i++]]; while (i < a.length && a[i].trim() && !START.test(a[i])) b.push(a[i++]); out.push(el('p', {}, broken(b, show))); }
  }
  return out;
}

/** One sentence for one thing: that on the scene films speaks of everything generated in them, and elsewhere the sentence on people and scenes covers the people. */
export const few = a => a.filter(k => a.includes('ai-product') ? k !== 'ai' : k !== 'ai-people' || !a.includes('ai'));
/** The notices of a text: those that stand in it already, and the others with a button each. l: the language of the text. */
export function notices(C, have, miss, l) {
  have = few(have); miss = few(miss);
  const name = k => C.labels[k]?.name || k, line = a => a.map(name).join(zh ? '、' : ', '), stop = zh ? '。' : '.';
  return [
    have.length > 0 && [el('a', { href: '#rules/labels', text: line(have) }), (zh ? '，' : ', ') + t('n.in') + stop],
    miss.length > 0 && el('span', { class: 'miss' }, el('b', { text: t('n.add') + (zh ? '：' : ': ') }), miss.map(k => el('span', {}, name(k), ' ', el('button', { type: 'button', class: 'lk', 'aria-label': `${t('k.copy')}${zh ? '' : ': '}${name(k)}`, text: t('k.copy'), onclick: () => copy(C.labels[k].text[l], t('r.copied')) })))),
  ].flat().filter(Boolean);
}
