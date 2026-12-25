// The smiley of the logo (launch/studio/ui/smiley.svg), drawn as lines so that it can blink, look about and draw itself.
// At rest it is the same picture as the file. x, y: upper left corner of the picture, w: its width on the display.
//   open 0..1 the eyes · look [x, y] -1..1 · smile 0..1 (1 as in the logo) · draw 0..1 how far it has drawn itself (the start)
const VW = 1194, RED = '#E93024';
const NODES = [[222, 248], [510, 248], [984, 248], [510, 461], [811, 461], [222, 641]];           // centres of the red squares
const WIRES = [[283, 248, 449, 248], [222, 309, 222, 580], [510, 309, 510, 400], [571, 461, 750, 461], null, [811, 522, 811, 819]];
let outline = null;
const part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

export function face(g, x, y, w, { open = 1, look = [0, 0], smile = 1, draw = 1 } = {}) {
  outline ??= new Path2D('M177 57H1016A119 119 0 0 1 1135 176V912A119 119 0 0 1 1016 1031H874L775 1150L656 1031H177A119 119 0 0 1 58 912V176A119 119 0 0 1 177 57Z');
  const k = w / VW;
  g.save();
  g.translate(x + 0.5 * k, y + 1.5 * k);
  g.scale(k, k);
  g.lineJoin = 'round';
  // the bubble
  const o = part(draw, 0, 0.34);
  if (o >= 1) { g.fillStyle = g.strokeStyle = '#000'; g.lineWidth = 117; g.stroke(outline); g.fill(outline); }
  g.strokeStyle = RED; g.lineWidth = 37;
  if (o < 1) g.setLineDash([o * 4200, 4200]);
  if (o > 0) g.stroke(outline);
  g.setLineDash([]);
  // the constellation: red stars, joined by white lines
  g.lineWidth = 23;
  NODES.forEach(([cx, cy], i) => {
    const p = part(draw, 0.3 + i * 0.05, 0.42 + i * 0.05);
    if (!p) return;
    const r = 43 * (p < 1 ? 0.4 + 0.6 * p : 1);
    g.fillStyle = RED; g.beginPath(); g.roundRect(cx - r, cy - r, 2 * r, 2 * r, 14); g.fill();
    const l = part(draw, 0.36 + i * 0.05, 0.5 + i * 0.05);
    if (!l) return;
    g.strokeStyle = '#fff'; g.beginPath();
    if (i === 4) { if (l >= 1) { g.moveTo(872, 461); g.lineTo(966, 461); g.arcTo(984, 461, 984, 443, 18); g.lineTo(984, 309); } } else { const [x0, y0, x1, y1] = WIRES[i]; g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * l, y0 + (y1 - y0) * l); }
    g.stroke();
  });
  g.fillStyle = '#fff';
  if (draw > 0.7) { g.beginPath(); g.roundRect(768, 837, 86, 86, 14); g.fill(); }
  // eyes and mouth
  const e = part(draw, 0.66, 0.74) * open, [lx, ly] = look;
  if (part(draw, 0.66, 0.74)) for (const cx of [438.5, 639.5]) {
    const h = Math.max(16, 82 * e), dy = 661 + ly * 16;
    g.beginPath(); g.roundRect(cx - 41 + lx * 22, dy - h / 2, 82, h, Math.min(14, h / 2)); g.fill();
  }
  const m = part(draw, 0.72, 0.9);
  if (m) {
    // the arc of the logo: radius 272 about (539, 552.5); a smaller smile is a flatter arc between the same ends
    g.strokeStyle = '#fff'; g.lineWidth = 42; g.lineCap = 'round';
    const dx = lx * 10, sag = 69.55 * (0.12 + 0.88 * smile), half = 181.65 * m, r = (181.65 ** 2 + sag ** 2) / (2 * sag), cy = 754.95 + sag - r, a = Math.asin(half / r);
    g.beginPath(); g.arc(539 + dx, cy, r, Math.PI / 2 - a, Math.PI / 2 + a); g.stroke();
  }
  g.restore();
}
export const FACE_H = 1210 / 1194;
