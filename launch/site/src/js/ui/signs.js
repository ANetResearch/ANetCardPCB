// A sign with two states changes its shape: the lines of the one become the lines of the other (morphicons). Until that code is there, and if it
// never comes, the sign is simply the other one; so it is for readers who asked for less motion.
//   setSign(svg, 'pause')              svg: what sign() of template/parts.mjs has written
//   morph(path, 'mouth', 'check')      a path that belongs to 'mouth' and shows 'check' now; answers with (name, spring) => …, or null without the code
import { SIGNS } from './signs-data.js';

const morphs = new WeakMap();
let create = null, coming = null;
export const loadMorph = () => (coming ??= import('./morph.js').then((m) => { create = m.createMorph; }, () => { coming = null; }));

const to = (path, was) => {
  let m = morphs.get(path);
  if (!m && create) morphs.set(path, m = create(path, SIGNS[was], { reducedMotion: 'user' }));
  return m;
};

export function setSign(svg, name, spring = 'snappy') {
  if (!svg || !SIGNS[name] || svg.dataset.sign === name) return;
  const path = svg.querySelector('path'), m = to(path, svg.dataset.sign);
  svg.dataset.sign = name;
  if (m) m.morphTo(SIGNS[name], spring); else { path.setAttribute('d', SIGNS[name]); loadMorph(); }
}

export function morph(path, home, now) {
  const m = to(path, home);
  m?.set(SIGNS[now]);
  return m ? (name, spring = 'snappy') => m.morphTo(SIGNS[name], spring) : null;
}
