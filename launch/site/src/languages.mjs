// The languages of the page: everything that differs between them and is not a text. Read by build.mjs and the templates (ctx.languages).
// A language goes out when it stands in ORDER and its texts are there (copy/<lang>.json, meta-, privacy- and mail-<lang>.json).
//
//   html      <html lang>
//   og        og:locale
//   name      its own name, in the lists of languages;  key: the sign on the key in the bar
//   inPlace   the words of the page can change into this language on the spot (js/ui/words.js): its page is the same tree as that of every
//             other language with inPlace. A language without it is a page of its own: other pictures, other lists, an ordinary link
//   display   the language of the card's display: its texts come from copy/<display>.json, its fixed words from js/os/strings.js (en, zh)
//   css       a style sheet of its own (a path in src/), bundled like index.css and set after it; null: none
//   preload   the font files that the first view needs: the beginning of their names in assets/fonts
//   covers    (code point, key) => true for what the fonts of its own style sheet draw beside the subset of Inter (assets/fonts/subset.py, TEXT)
//   face      the family of the headline on the share picture (assets/fonts/*-og*.ttf), without a figure in its name;  track: the space between its characters,
//             lead: from line to line, both in em (lead: 1.03 where it is not given)
//   stale     words of an earlier stage of the product: they must not come back in any text
//   standin   what stands for a name or an address that config.json does not have yet (preview builds)
//   gap       what stands between two sentences, where the page puts two texts beside each other; none: a space
//   words     counts the words of the visible text of the page (config.json, budgets.words)
import { readFileSync } from 'node:fs';

const spaced = (text) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

// Chinese: running text is set in the face of the reader's system, which has every character. The headline face has those of the headlines and no
// more (assets/fonts/subset-zh.py, zh.json): a headline with another one must stop the build, not fall back in the middle of a line.
const han = JSON.parse(readFileSync(new URL('./assets/fonts/zh.json', import.meta.url), 'utf8')), HEAD = new Set(han.head);
const isHan = (c) => (c >= 0x2e80 && c <= 0x9fff) || (c >= 0xff00 && c <= 0xffef) || c === 0x200b;       // U+200B: a place where a headline may break
const isHead = (key) => /(^|\.)headline$|^gesture\.(beats\.|pageLabel$)|^kindred\.facts\.2$/.test(key);
const everyChar = (text) => (text.match(/\p{Script=Han}|(?:(?!\p{Script=Han})[\p{L}\p{N}])+/gu) || []).length;      // a character is a word, and so is a run of Latin letters or figures

// the room left of the ink of a character of the Chinese headline face, thousandths of an em (template/parts.mjs, hang)
export const INK = han.lsb;

export const LANGUAGES = {
  en: {
    html: 'en-US', og: 'en_US', name: 'English', key: 'EN', inPlace: true, display: 'en', css: null, preload: ['inter'], covers: null, face: 'Inter', track: -0.04,
    stale: /in development|prototype|planned|works today|not made yet|not (?:been )?authori[sz]ed/i,
    standin: { name: '[Company name]', email: '[contact address]' },
    words: spaced,
  },
  fr: {
    html: 'fr', og: 'fr_FR', name: 'Français', key: 'FR', inPlace: true, display: 'en', css: null, preload: ['inter'], covers: null, face: 'Inter', track: -0.04,
    stale: /en développement|prototype|prévue?s?\b|fonctionne déjà|pas (?:été )?autorisé/i,
    standin: { name: '[Raison sociale]', email: '[adresse de contact]' },
    words: spaced,
  },
  es: {
    html: 'es', og: 'es_ES', name: 'Español', key: 'ES', inPlace: true, display: 'en', css: null, preload: ['inter'], covers: null, face: 'Inter', track: -0.04,
    stale: /en desarrollo|prototip|previst[oa]s?\b|ya funciona|no ha sido autorizado/i,
    standin: { name: '[Razón social]', email: '[dirección de contacto]' },
    words: spaced,
  },
  zh: {
    html: 'zh-CN', og: 'zh_CN', name: '中文', key: '中文', inPlace: false, display: 'zh', css: 'styles/zh.css', preload: ['inter', 'han-head'],
    covers: (c, key = '') => isHan(c) && (c === 0x200b || !isHead(key) || HEAD.has(String.fromCodePoint(c))), face: 'Han Head', track: 0, lead: 1.14, gap: '',
    // also what the Chinese copy never says (brief/facts.md of the campaign)
    stale: /开发中|开发阶段|样机|原型|尚未|计划价|即将|敬请期待|掌机|游戏机|碰一碰|贴贴|灵魂|开源固件/,
    standin: { name: '[公司名称]', email: '[联系邮箱]' },
    words: everyChar,
  },
};
export const ORDER = ['en', 'fr', 'es', 'zh'];
