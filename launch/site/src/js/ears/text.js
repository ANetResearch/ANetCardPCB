// From the words of the recogniser to the line on the display.

// what such models like to write when nobody has said anything
const PHANTOM = /^(thank you( (very|so) much)?|thanks( for (watching|listening))?|you|bye( bye)?|okay|ok|hm+|mm+|uh+|um+|oh|so|yeah|i|the|merci( d’avoir regardé)?|sous titr.*|euh+|gracias|sí|no|eh|y|subtítulos.*|obrigad[oa]|grazie|danke|ja|untertitel.*|谢谢.*|嗯|啊|字幕.*)$/iu;

export function line(words, lang) {
  let t = '';
  for (const w of words) t += (t && !w.join ? ' ' : '') + w.text;
  t = t.normalize('NFC').replace(/\[[^\]]*\]|\([^)]*\)|[♪♫]/gu, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/(?<![\p{L}\p{N}])((?:[\p{L}\p{N}’'-]+[,.!?…]*\s+){0,7}?[\p{L}\p{N}’'-]+[,.!?…]*)(?:\s+\1){2,}(?![\p{L}\p{N}])/giu, '$1');   // the same again and again: once
  t = t.replace(/^[\s,.;:!?…、。，-]+/u, '').replace(/\s*(\.{2,}|…)$/u, '.');                                       // the key was let go, that is an end
  return /[\p{L}\p{N}]/u.test(t) ? marks(t, lang) : '';
}

// words that nobody has said: too short a voice for so much text, or one of the usual phrases out of next to nothing
export function heard(text, seconds) {
  const bare = text.replace(/[^\p{L}\p{N}’\s]/gu, ' ').replace(/\s+/g, ' ').trim(), letters = bare.replace(/\s/g, '').length;
  return !!letters && seconds >= 0.18 && letters / seconds < (/\p{Script=Han}/u.test(bare) ? 14 : 38) && !(seconds < 0.55 && PHANTOM.test(bare));
}

// the marks of the language: apostrophes everywhere, the narrow spaces of French
function marks(t, lang) {
  if (lang.startsWith('zh')) return t;
  t = t.replace(/(?<=[\p{L}\p{N}])'(?=\p{L})/gu, '’').replace(/(?<=\p{L})'(?=\s|$|[.,!?])/gu, '’');
  if (lang === 'fr') t = t.replace(/\s*([?!;])/g, '\u202F$1').replace(/(?<!\d)\s*:(?!\d)/g, '\u00A0:').replace(/["«]\s*([^"«»]+?)\s*["»]/g, '«\u00A0$1\u00A0»').replace(/\b(\d{1,2}):(\d{2})\b/g, '$1\u00A0h\u00A0$2').replace(/(\d)\s*([%€$])/g, '$1\u00A0$2');
  else t = t.replace(/"([^"]+)"/g, lang === 'es' ? '«$1»' : lang === 'de' ? '„$1“' : '“$1”');
  return t;
}
