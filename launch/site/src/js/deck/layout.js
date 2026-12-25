// The live card in the hands (index.js): where it lies in the window, and what a thumb means on it. The card keeps its own proportions and takes
// ROOM of the window, so that there is air round it; in a window that is higher than wide it lies turned by a quarter, so that the phone is turned to it.
//
//   const L = layout(390, 664);   L.spin: 0, or 90 (degrees clockwise);  L.display { x, y, w, h, spin }: where the display has to be, px of the window;
//                                 L.leave { x, y }: the middle of the way out, in the corner that the case leaves free
//   mm([u, v])                    a place in px of the display (320 x 172, also beyond its edges) in mm on the front of the card, from its middle, y up
//   part(x, y, touch)             what is meant there: lit power wheel a b select start cross, or ''
//   arms(dx, dy, was, eight)      the arms of the cross under a thumb
const CARD = { w: 89.2, h: 57.6 }, SIDES = 1, ROOM = 0.86;                                 // mm; the switch and the wheel stand out by so much; share of the window
const PANE = { x: -10.6, y: 13.96, w: 32.35, h: 17.39 }, PX = 320 / PANE.w;   // the lit area: its upper left corner and its size
// the keys as they lie on the model (scene/card.js): middle and half their size
export const PARTS = { cross: { x: -27.42, y: -9.47, r: 10.2 }, a: { x: 34.47, y: -10.15, r: 4.1 }, b: { x: 22.44, y: -16.81, r: 4.1 }, select: { x: 0.96, y: -20.99, r: 2.8 }, start: { x: 8.94, y: -20.99, r: 2.8 }, power: { x: -45, y: 2, r: 5.5 }, wheel: { x: 45, y: 1.47, r: 5.2 } };

export function layout(w, h) {
  const spin = h > w ? 90 : 0, U = Math.max(w, h), V = Math.min(w, h);
  const k = Math.min(U * ROOM / (CARD.w + 2 * SIDES), V * ROOM / CARD.h);                // px for a mm
  // u to the right and v down for who has turned the phone; then in the window
  const at = (x, y) => { const u = U / 2 + x * k, v = V / 2 - y * k; return spin ? [w - v, u] : [u, v]; };
  const [x0, y0] = at(PANE.x, PANE.y), [x1, y1] = at(PANE.x + PANE.w, PANE.y - PANE.h), [lx, ly] = at(-CARD.w / 2 + 3.1, CARD.h / 2 - 3.1);
  return { w, h, spin, k, at, display: { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0), spin }, leave: { x: lx, y: ly } };
}

export const mm = ([u, v]) => [PANE.x + u / PX, PANE.y - v / PX];

export function part(x, y, touch = true) {
  const far = (k) => Math.hypot(x - PARTS[k].x, y - PARTS[k].y) / PARTS[k].r;
  if (x >= PANE.x && x <= PANE.x + PANE.w && y <= PANE.y && y >= PANE.y - PANE.h) return 'lit';
  if (!touch) return Object.keys(PARTS).find((k) => far(k) < 1.1) ?? '';
  for (const k of ['a', 'b', 'cross']) if (far(k) < 1.02) return k;
  // a thumb covers what it means: every place near a key is that key
  if (x < -39.2 && x > -62 && y > -8 && y < 14) return 'power';
  if (x > 39.8 && x < 62 && y > -6 && y < 13) return 'wheel';
  if (y < -14.5 && x > -8 && x < 16.6) return x < 4.95 ? 'select' : 'start';
  if (x < -11.5 && y < 6) return 'cross';
  if (x > 14.5 && y < 2) return far('a') < far('b') ? 'a' : 'b';
  return '';
}

// dx, dy: from the middle of the cross, in parts of its half length, y down; was: the arms that are down; eight: two at a time, for games in which one
// moves freely (else a thumb would press two where one is meant). What is down keeps a little ground, so that it does not flutter.
const ARMS = [['right'], ['right', 'down'], ['down'], ['left', 'down'], ['left'], ['left', 'up'], ['up'], ['right', 'up']];
export function arms(dx, dy, was = [], eight = false) {
  if (Math.hypot(dx, dy) < (was.length ? 0.13 : 0.17)) return [];
  const at = Math.atan2(dy, dx) * 180 / Math.PI, now = was.join();
  let best = null, least = Infinity;
  for (let i = 0; i < 8; i += eight ? 1 : 2) {
    const d = Math.abs(((at - i * 45 + 540) % 360) - 180) - (eight ? (i % 2 ? 15 : 30) : 45) - (ARMS[i].join() === now ? 5 : 0);
    if (d < least) { least = d; best = ARMS[i]; }
  }
  return best;
}
