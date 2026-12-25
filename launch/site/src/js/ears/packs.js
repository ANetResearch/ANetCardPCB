// Which file of the model knows which language.
export const PACKS = { 'en-es-it-pt': ['en', 'es', 'it', 'pt'], 'fr-de': ['fr', 'de'], zh: ['zh'] };
const two = (tag) => String(tag || '').slice(0, 2).toLowerCase();
export const packFor = (tag) => Object.keys(PACKS).find((p) => PACKS[p].includes(two(tag))) || null;
export const fileOf = (pack) => `words-${pack}.bin`;
// A second file for a reader who has set another language in the browser than that of the page. It is chosen before anybody has said a word,
// so that no request ever tells what was spoken. English stands at the end of nearly every list and counts only as the first.
export const alsoFor = (tags, first) => (tags || []).filter((t, i) => i === 0 || two(t) !== 'en').map(packFor).find((p) => p && p !== first) || null;
