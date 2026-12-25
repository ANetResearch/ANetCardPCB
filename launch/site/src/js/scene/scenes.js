// How the cards move in the sections that play a scene. Functions of the time of the scene and nothing else: no springs, no memory. So a scene ends
// exactly where it began, in the pose of the poster; it can be shown at any moment; and a card that comes late joins in where the scene is.
// The clock and the displays are the card model's (display.js), which also has the times (T, ms).
const clamp = (v) => Math.min(1, Math.max(0, v));
const glide = (t, a, b) => { const u = clamp((t - a) / (b - a)); return u * u * u * (u * (6 * u - 15) + 10); };

// ---- hold, talk, let go -------------------------------------------------------------------------------------------------------
// The card comes 6 % nearer and turns to the reader while somebody talks, and goes back while the page is written. Its left edge stays on the margin
// of the text (tx, worked out with tools/frame.mjs)
const CLOSE = { yaw: 11, size: 0.7844, tx: -0.00273, ty: 0.00032 };
export function gestureAt(t, T) { return { to: CLOSE, near: t > 0 && t < T.end ? glide(t, 0, 1150) - glide(t, T.letgo, T.end - 350) : 0 }; }

// ---- Kindred -------------------------------------------------------------------------------------------------------------------
// Two cards in different colours lie on the table and touch at their upper edges, the second turned half round as a friend's card would be across a
// table; both displays show 7316, and the two halves of the smiley make one face across the seam. This is the poster, and this is how the scene
// begins and ends. In between they part and meet again: each shows its own clock, they come together and touch, the lights of the one run over to
// the other, both show the number, both A keys are pressed, one after the other, and the face is there.
// The cards lie flat: card 1 nearer the camera, its upper edge away from it; card 2 beyond, turned 180 degrees in the table's plane.
export const CARD_H = 0.057575;                      // the card's height (m)
export const KINDRED_GAP = 0.0006;                   // what is left between the edges
export const MEET = CARD_H / 2 + KINDRED_GAP / 2;    // from the seam to the middle of each card
const PART = 0.034;                                  // so far card 2 goes back (m),
const NEAR = 0.012;                                  // so far card 1 comes toward the reader,
const TURN = 7;                                      // and so far card 2 turns, degrees; it straightens as it comes back
const STATUS = 0.8;                                  // the status light of a card that has found another
// x: card 2 beyond the seam; turn: its turn; dz: card 1 nearer to the reader; leds, leds2: the lights; a2: the A of card 2 is down
export function kindredAt(t, T) {
  const plays = t > 0 && t < T.end, away = plays ? glide(t, T.back + 100, T.back + 1150) - glide(t, T.back + 1200, T.touch) : 0;
  const leds = [0, 0, 0, 0, 0, 0], leds2 = [0, 0, 0, 0, 0, 0], k = plays && t >= T.touch ? (t - T.touch) / 1000 : -1;
  // the lights run from card 1 to card 2: along card 1's five pipes, left to right, then along card 2's, which is turned round, so they come
  // back right to left beyond the seam
  if (k >= 0.05 && k < 1.5) { const p = (k - 0.05) / 1.1 * 11 - 0.5; for (let i = 0; i < 5; i++) { leds[i] = Math.exp(-(((i - p) / 0.9) ** 2)); leds2[i] = Math.exp(-(((i + 5 - p) / 0.9) ** 2)); } }
  leds[5] = plays && t >= T.apart && t < T.touch ? 0 : STATUS;
  leds2[5] = plays && t >= T.apart && t < T.touch + 950 ? 0 : STATUS;
  return { x: MEET + PART * away, turn: TURN * away, dz: NEAR * away, leds, leds2, a2: plays && t >= T.a2 && t < T.a2 + T.up };
}
