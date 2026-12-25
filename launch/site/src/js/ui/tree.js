// What differs between the open page and the same page in another language. The pages of all languages with inPlace (src/languages.mjs) are one
// tree: the same elements in the same order, other texts, and here and there other words inside a line. compare() walks both side by side and
// answers with the list of changes; or it throws, and then nothing has been touched and the link stays a link. There is nothing of the browser
// in it: the build walks its pages with the same rules (src/words-check.mjs) and stops when one of them would throw for a reader.
//
// data-own marks what a script has made or written. Empty: the whole element is stepped over. With names: only these attributes are.
const WORDS = /^(SPAN|STRONG|EM|B|A|BR)$/;                      // a line of words may be put together differently: its words are taken over as a whole
const PASS = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/;
const TAKE = ['lang', 'href', 'hreflang', 'aria-label', 'aria-current', 'alt', 'title', 'placeholder', 'content', 'label', 'srclang', 'data-again', 'data-go', 'style', 'value'];
const FILM = ['src', 'srcset', 'poster', 'data-poster-tall'];                        // pictures are the same in every language, and scripts load them: only films and what is printed (data-printed) have their own

const isText = (n) => n.nodeType === 3;
const isOwn = (n) => n.nodeType === 1 && n.getAttribute('data-own') === '';
const kids = (n) => [...n.childNodes].filter((c) => (c.nodeType === 1 ? !PASS.test(c.nodeName) && !isOwn(c) : isText(c) && c.data.trim()));
const named = (n) => (isText(n) ? 'text' : `${n.nodeName.toLowerCase()}${n.getAttribute('class') ? `.${n.getAttribute('class').split(' ')[0]}` : ''}`);

// two attributes hold words only here and there: the hidden fields of the form (language, source), and the hang of a headline by its first letter
const speaks = (node, name, value) => (name === 'value' ? node.getAttribute('type') === 'hidden' && !node.hasAttribute('data-elapsed')
  : name === 'style' ? /^--(lsb|at):/.test(value ?? '') : true);

// strict: every attribute is looked at, and one that nobody would take over stops the walk (the build); otherwise only what is taken over
export function compare(a, b, { strict = false, film = false } = {}, out = []) {
  film ||= a.nodeName === 'VIDEO' || a.hasAttribute('data-printed');
  const take = film ? [...TAKE, ...FILM] : TAKE, kept = a.getAttribute('data-own')?.split(' ') ?? [];
  for (const name of strict ? new Set([...a.getAttributeNames(), ...b.getAttributeNames()]) : take) {
    const value = b.getAttribute(name), was = a.getAttribute(name);
    if (value === was || kept.includes(name)) continue;
    if (take.includes(name) && speaks(a, name, value)) out.push({ node: a, name, value });
    else if (strict) throw new Error(`${named(a)}: ${name} is "${was}" and "${value}"`);
  }
  const x = kids(a), y = kids(b);
  if (x.length === y.length && x.every((c, i) => c.nodeName === y[i].nodeName)) {
    x.forEach((c, i) => { if (!isText(c)) compare(c, y[i], { strict, film }, out); else if (c.data !== y[i].data) out.push({ node: c, value: y[i].data }); });
  } else if ([...x, ...y].every((c) => isText(c) || WORDS.test(c.nodeName)) && ![...a.childNodes].some(isOwn)) out.push({ node: a, from: b });
  else throw new Error(`${named(a)} holds ${x.map(named).join(', ') || 'nothing'} and ${y.map(named).join(', ') || 'nothing'}`);
  return out;
}
