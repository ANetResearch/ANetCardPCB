// A small picture of whole pixels: rectangles, lines, discs and drawings made of letters. Colours are 0xRRGGBB.
const abgr = (c) => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
export const mix = (a, b, t) => {
  const f = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};

export class Pen {
  constructor(w, h) { this.w = w; this.h = h; this.data = new Uint32Array(w * h); }
  clear() { this.data.fill(0); }
  dot(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = abgr(c); }
  rect(x, y, w, h, c) {
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0), x1 = Math.min(this.w, (x + w) | 0), y1 = Math.min(this.h, (y + h) | 0), v = abgr(c), d = this.data, W = this.w;
    if (x1 <= x0) return;
    if (x1 - x0 > 16) { for (let j = y0; j < y1; j++) d.fill(v, j * W + x0, j * W + x1); return; }
    for (let j = y0, i = y0 * W + x0; j < y1; j++, i += W) for (let k = i, e = i + x1 - x0; k < e; k++) d[k] = v;       // most are small
  }
  // a frame, one pixel wide
  box(x, y, w, h, c) { this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c); this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c); }
  line(x0, y0, x1, y1, c, t = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    for (let e = dx + dy; ;) { if (t === 1) this.dot(x0, y0, c); else this.rect(x0, y0, t, t, c); if (x0 === x1 && y0 === y1) break; const f = 2 * e; if (f >= dy) { e += dy; x0 += sx; } if (f <= dx) { e += dx; y0 += sy; } }
  }
  // every second pixel, for soft edges
  veil(x, y, w, h, c, k = 0) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((x + i + y + j + k) & 1) this.dot(x + i, y + j, c); }
  disc(x, y, r, c) { for (let j = -Math.ceil(r); j <= r; j++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - j * j)) + 0.35); if (Math.abs(j) <= r) this.rect(x - w, y + j, 2 * w + 1, 1, c); } }
  ring(x, y, r, c, a = 0, b = 6.3) { const n = Math.ceil(r * 7); for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; this.dot(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r), c); } }
  // rows of letters; inks: letter -> colour; other letters stay clear
  art(rows, x, y, inks, flip = false) {
    x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < rows.length; j++) { const row = rows[j], n = row.length; for (let i = 0; i < n; i++) { const c = inks[row[flip ? n - 1 - i : i]]; if (c !== undefined) this.dot(x + i, y + j, c); } }
  }
}
