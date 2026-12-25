// One day of "Small things": where the ground is, what stands in the way and what lies about, from first light to night, past
// five places. Made from a seed: the same seed gives the same day. Lengths in pixels of the picture (160 x 86); heights are
// counted upwards from the ground.
export const PLACES = ['kitchen', 'station', 'workshop', 'harbour', 'cafe'];
export const KINDS = ['loaf', 'ticket', 'bell', 'paw', 'cup', 'candle', 'leaf'];
const LIKES = { kitchen: ['loaf', 'cup', 'loaf', 'candle'], station: ['ticket', 'leaf', 'ticket', 'cup'], workshop: ['bell', 'leaf', 'bell', 'candle'], harbour: ['paw', 'leaf', 'paw', 'ticket'], cafe: ['cup', 'candle', 'cup', 'paw'] };

export function random(seed) {            // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// What a place is made of. Each piece puts things from x on and says where the next may begin. d: the day in the making
const BOX = 16, LOW = 13;
const PIECES = {
  // on the way: walking finds it
  path: (d, x) => { d.thing(x + 8, 11); return x + 46; },
  // in the air: a jump
  air: (d, x) => { d.thing(x + 14, 35 + d.r() * 3); return x + 62; },
  two: (d, x) => { d.thing(x + 10, 34); d.thing(x + 26, 38); return x + 78; },
  // a crate, sometimes something on it
  crate: (d, x) => { d.box(x + 12, BOX, LOW); d.thing(x + 12 + BOX / 2, LOW + 11, 0.7); return x + 78; },
  bare: (d, x) => { d.box(x + 12, BOX, LOW); return x + 70; },
  // two crates like steps
  steps: (d, x) => { d.box(x + 10, BOX, LOW); d.box(x + 10 + BOX, BOX, 2 * LOW); d.thing(x + 10 + BOX * 1.5, 2 * LOW + 11); return x + 98; },
  // a puddle, sometimes something over it
  puddle: (d, x) => { const w = 17 + Math.round(d.r() * 5); d.puddle(x + 16, w); d.thing(x + 16 + w / 2, 35, 0.6); return x + 84; },
  wet: (d, x) => { d.puddle(x + 14, 15 + Math.round(d.r() * 5)); return x + 72; },
  // a gap in the ground
  gap: (d, x) => { const w = 19 + Math.round(d.r() * 3); d.gap(x + 18, w); d.thing(x + 18 + w / 2, 36, 0.35); return x + 88; },
  // a crate as a step to a board with something on it
  board: (d, x) => { d.box(x + 10, BOX, LOW); d.board(x + 34, 40, 30); d.thing(x + 45, 41, 0.6); d.thing(x + 64, 41); return x + 116; },
  // a crate and, behind it, a puddle
  care: (d, x) => { d.box(x + 10, BOX, LOW); d.puddle(x + 44, 15); return x + 102; },
};
// the pieces of each place, in groups: one of each group, the groups in order (the first are the easier ones)
const PLAN = {
  kitchen: [['path'], ['air'], ['crate', 'puddle'], ['puddle', 'crate'], ['two', 'air']],
  station: [['crate', 'steps'], ['wet', 'air'], ['gap'], ['path', 'two'], ['board', 'crate']],
  workshop: [['steps', 'board'], ['air', 'path'], ['crate', 'care'], ['board', 'two'], ['wet', 'bare']],
  harbour: [['puddle'], ['wet'], ['gap'], ['puddle', 'care'], ['path', 'air']],
  cafe: [['crate', 'bare'], ['two', 'air'], ['wet', 'puddle'], ['path', 'crate']],
};

export function makeDay(seed) {
  const r = random(seed);
  const day = { seed, things: [], boxes: [], boards: [], puddles: [], gaps: [], places: [], length: 0 };
  let place = '', n = 0, last = null;
  const d = {
    r,
    // chance: whether it lies there at all
    thing(x, h, chance = 1) {
      if (chance < 1 && r() > chance) return;
      const likes = LIKES[place];
      let kind = likes[n++ % likes.length];
      if (kind === last && r() < 0.5) kind = likes[n++ % likes.length];
      last = kind;
      day.things.push({ x: Math.round(x), h: Math.round(h), kind, place, taken: false, id: day.things.length });
    },
    box: (x, w, h) => day.boxes.push({ x: Math.round(x), w, h, place, look: Math.floor(r() * 3) }),
    board: (x, w, h) => day.boards.push({ x: Math.round(x), w, h, place }),
    puddle: (x, w) => day.puddles.push({ x: Math.round(x), w, place }),
    gap: (x, w) => day.gaps.push({ x: Math.round(x), w, place }),
  };
  let x = 96;                                   // a few steps before the first thing
  for (place of PLACES) {
    const from = x - (place === 'kitchen' ? 96 : 30);
    for (const group of PLAN[place]) x = PIECES[group[Math.floor(r() * group.length)]](d, x + Math.round(r() * 16)) + 14;
    x += 26;
    day.places.push({ name: place, from, to: x });
  }
  day.home = x + 34;                            // the chair at the café where the day ends
  day.length = day.home + 105;                  // the last picture shows both chairs in its middle
  day.places[4].to = day.length;
  day.places.forEach((p, i) => { if (i) p.from = day.places[i - 1].to; });
  return day;
}
