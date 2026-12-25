// The smiley of the logo with two legs, 19 x 16 pixels and six of leg. Drawn, not animated from pictures: the body can be pressed
// flat and stretched, leans a little, and its point swings behind like the tail of a coat.
import { mix } from './pen.js';

export const RED = 0xe93024;
const FILL = 0x100f12, WHITE = 0xffffff, LINE = 0x7d7577, LEG = 0xe93024, FAR_LEG = 0xb3261d;
// eight pictures of a pair of steps: where the foot is, forward and up
const FOOT = [[4, 0], [2, 0], [0, 0], [-2, 0], [-4, 1], [-2, 3], [1, 3], [3, 1]];
const BOB = [1, 1, 0, 0, 1, 1, 0, 0];

// x: the middle, y: where the feet stand (the first row below them). o: face 1 | -1, frame 0..7 | null (stands), pose, look [x, y],
// eyes: open | shut | tight, mouth: smile | open | flat | o, lean -1..1, tail -1..1, squash -2..3 (+: flat), ghost: outline colour
export function smiley(p, x, y, o = {}) {
  const { face = 1, frame = null, pose = 'stand', look = [0, 0], eyes = 'open', mouth = 'smile', lean = 0, tail = 0, squash = 0, line = RED, front = false, leg = 0, bob = 0 } = o;
  x = Math.round(x); y = Math.round(y);
  const w = 19 + (squash > 0 ? 2 * Math.ceil(squash / 2) : squash < 0 ? -2 : 0), h = 16 - squash;
  const legs = pose === 'sit' ? 3 : squash > 0 ? Math.max(2, 6 - squash) : squash < 0 ? 6 : 6;
  const up = (frame !== null ? BOB[frame] : 0) + bob;
  const top = y - legs - h + (frame !== null ? up : bob), x0 = x - (w >> 1), bottom = top + h - 1;
  const far = line === RED ? FAR_LEG : mix(line, 0, 0.25), near = line === RED ? LEG : line;

  // legs: a line of two pixels from the hip to the ankle, and a foot that points where it goes
  const drawLeg = (hx, dx, lift, c, flat = true) => {
    const fy = y - 2 - lift, hy = bottom;
    p.line(hx, hy, hx + dx * face, fy, c, 2);
    const fx = hx + dx * face;
    if (flat) p.rect(face > 0 ? fx : fx - 2, fy, 4, 2, c); else p.rect(face > 0 ? fx : fx - 1, fy, 3, 2, c);
  };
  const a = front ? -4 : face > 0 ? -3 : 1, b = front ? 3 : face > 0 ? 2 : -4;        // hips, from the middle
  if (pose === 'jump') { drawLeg(x + a, -3, 1, far, false); drawLeg(x + b, 0, 0, near, false); }
  else if (pose === 'fall') { drawLeg(x + a, -2, 1, far, false); drawLeg(x + b, 3, 2, near, false); }
  else if (pose === 'sit') { const s = leg; p.rect(x + 3, bottom - 1, 5, 2, far); p.rect(x + 7, bottom, 2, 4 - (s > 0 ? 1 : 0), far); p.rect(x + 7, bottom + 3 - (s > 0 ? 1 : 0), 3, 2, far); p.rect(x + 1, bottom, 5, 2, near); p.rect(x + 5, bottom, 2, 5 - (s < 0 ? 1 : 0), near); p.rect(x + 5, bottom + 4 - (s < 0 ? 1 : 0), 3, 2, near); }
  else if (pose === 'wave') {
    p.rect(x - 4, bottom, 2, y - bottom, near); p.rect(x - 5, y - 2, 4, 2, near);
    // the other foot waves
    const k = leg; p.line(x + 5, bottom - 1, x + 11, bottom - 2 - k, near, 2); p.rect(x + 11 + (k > 1 ? 0 : 1), bottom - 5 - k, 2, 4, near);
  } else if (frame !== null) {
    const f = FOOT[frame], g = FOOT[(frame + 4) & 7];
    drawLeg(x + a, g[0], g[1], far); drawLeg(x + b, f[0], f[1], near);
  } else { drawLeg(x + a, 0, 0, front ? near : far); drawLeg(x + b, 0, leg > 0 ? 1 : 0, near); }

  // the point of the speech bubble, behind
  const back = front ? 1 : -face, tx = x + back * 5, ty = bottom;
  const t = Math.round(tail);
  p.rect(tx - 2, ty, 5, 1, FILL); p.dot(tx - 3, ty, line); p.dot(tx + 3, ty, line);

  // the body, row by row: rounded corners, the upper half may lean
  for (let j = 0; j < h; j++) {
    const k = Math.min(j, h - 1 - j), inset = k === 0 ? 3 : k <= 2 ? 1 : 0, s = lean && j < h / 2 ? Math.sign(lean) : 0;
    const l = x0 + inset + s, r = x0 + w - 1 - inset + s, yy = top + j;
    if (k === 0) { p.rect(l, yy, r - l + 1, 1, line); continue; }
    p.rect(l, yy, r - l + 1, 1, FILL);
    p.dot(l, yy, line); p.dot(r, yy, line);
    if (k === 1) { p.dot(l + 1, yy, line); p.dot(r - 1, yy, line); }
  }
  // the point hangs from an open place in the lower edge
  p.rect(tx - 1, ty, 3, 1, FILL);
  p.dot(tx - 2 + (t < 0 ? -0 : 0), ty + 1, line); p.dot(tx + 2, ty + 1, line); p.rect(tx - 1, ty + 1, 3, 1, FILL);
  p.dot(tx - 1 + t, ty + 2, line); p.dot(tx + 1 + t, ty + 2, line); p.dot(tx + t, ty + 2, FILL); p.dot(tx + t, ty + 3, line);

  // the constellation on its forehead, four stars and their lines
  const s = lean ? Math.sign(lean) : 0, q = (u, v, c) => p.dot(x + u * (front ? 1 : face) + s, top + v, c);
  if (h > 12) {
    for (const u of [-5, -4, -3]) q(u, 2, LINE);
    q(-2, 3, LINE); for (const u of [-1, 0, 1]) q(u, 4, LINE); q(5, 3, LINE); q(3, 4, LINE); q(4, 4, LINE);
    q(-6, 2, RED); q(-2, 2, RED); q(-2, 4, RED); q(2, 4, RED); q(5, 2, RED);
  }
  // the face looks where it goes
  const fx = x + (front ? 0 : face * 2) + look[0], fy = top + Math.max(5, Math.round(h * 0.42)) + look[1];
  for (const e of [-3, 3]) {
    const ex = fx + e;
    if (eyes === 'shut') p.rect(ex - (e < 0 ? 1 : 0), fy + 2, 2, 1, WHITE);
    else if (eyes === 'tight') { const d = e < 0 ? 1 : -1; p.dot(ex - d, fy, WHITE); p.dot(ex, fy + 1, WHITE); p.dot(ex - d, fy + 2, WHITE); }
    else p.rect(ex - (e < 0 ? 1 : 0), fy, 2, 3, WHITE);
  }
  const my = fy + 4;
  if (mouth === 'open') { p.rect(fx - 3, my, 7, 1, WHITE); p.rect(fx - 2, my + 1, 5, 1, WHITE); p.rect(fx - 1, my + 2, 3, 1, WHITE); }
  else if (mouth === 'flat') p.rect(fx - 2, my + 1, 5, 1, WHITE);
  else if (mouth === 'o') { p.rect(fx - 1, my, 3, 1, WHITE); p.dot(fx - 1, my + 1, WHITE); p.dot(fx + 1, my + 1, WHITE); p.rect(fx - 1, my + 2, 3, 1, WHITE); }
  else { p.dot(fx - 3, my, WHITE); p.dot(fx + 3, my, WHITE); p.rect(fx - 2, my + 1, 5, 1, WHITE); }
}
