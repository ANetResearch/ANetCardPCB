// The light of the day, from first light to night: the sky in three heights and the tones of everything that stands before it.
// The colours are those of the page: lilac grey, greige, paper, rose, berry, night.
import { mix } from './pen.js';

//        when  top       middle    low       far       back      warm: how much the lamps give
const DAY = [
  [0.00, 0x3d3550, 0x85678a, 0xeab09a, 0x75607c, 0x4d4157, 1.0],
  [0.09, 0x8f8299, 0xdcb5ad, 0xf8dcc0, 0xab919b, 0x6d5d70, 0.7],
  [0.20, 0xbab6bf, 0xe8d9ce, 0xfaecdb, 0xc4b4b2, 0x8a7d85, 0.0],
  [0.42, 0xcfcfd1, 0xe9e5e1, 0xfbf8f3, 0xcfc8c5, 0x9b918f, 0.0],
  [0.56, 0xc5bab7, 0xecd8c4, 0xf9e4c8, 0xc5b1a6, 0x8d7d78, 0.0],
  [0.625, 0x77737a, 0x96919a, 0xb9b2b2, 0x8b868d, 0x5d5961, 0.5],
  [0.74, 0x645f6b, 0x8d818c, 0xc4a7a2, 0x7c727d, 0x514a56, 0.6],
  [0.83, 0x4a3954, 0xa3536a, 0xeb9d80, 0x7a4860, 0x41304a, 0.9],
  [0.92, 0x271f33, 0x5b3350, 0xa9506a, 0x472f48, 0x2d2336, 1.0],
  [1.00, 0x17151d, 0x2b2234, 0x503349, 0x30263a, 0x241d2c, 1.0],
];
export function light(p) {
  let i = 0;
  while (i < DAY.length - 2 && p > DAY[i + 1][0]) i++;
  const a = DAY[i], b = DAY[i + 1], t = Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0])));
  const [top, mid, low, far, back] = [1, 2, 3, 4, 5].map((k) => mix(a[k], b[k], t));
  const warm = a[6] + (b[6] - a[6]) * t;
  const ground = mix(0x262129, back, 0.22);
  return {
    top, mid, low, far, back, warm, ground,
    back2: mix(back, low, 0.22), back3: mix(back, 0x17151d, 0.3), near: mix(back, 0x1c1920, 0.62), near2: mix(back, 0x1c1920, 0.25),
    edge: mix(low, 0xffffff, 0.35), ground2: mix(ground, 0x000000, 0.25), ground3: mix(ground, low, 0.2),
    lamp: mix(mix(back, low, 0.5), 0xffe2b0, 0.35 + 0.65 * warm), shine: mix(low, 0xffffff, 0.6),
  };
}
