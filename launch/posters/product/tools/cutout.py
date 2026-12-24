"""cutout.py <folder> [--shadow .6] <names...>: cut-outs of the product series, run with the Python of Blender (OpenImageIO).

Crop <folder>/<name>.png to the object and its shadow (alpha > 4 %), fade the last 48 px of the crop to zero so that no edge
shows, and write <folder>/web/<name>.webp (lossy colour, exact alpha) with the crop box beside it. --shadow: strength of the
shadow that the renderer caught (black pixels that are not opaque), 1 = as rendered.
"""
import json
import os
import sys

import numpy as np
import OpenImageIO as o

a = sys.argv[1:]
q = float(a.pop(a.index('--shadow') + 1)) if '--shadow' in a else 1.0
a = [v for v in a if v != '--shadow']
d = a.pop(0)
os.makedirs(d + '/web', exist_ok=True)
for n in a:
    px = o.ImageBuf(f'{d}/{n}.png').get_pixels(o.FLOAT)
    H, W = px.shape[:2]
    al = px[:, :, 3]
    ys, xs = np.nonzero(al > 0.04)
    m, f = 72, 48
    x0, y0, x1, y1 = max(0, xs.min() - m), max(0, ys.min() - m), min(W, xs.max() + m + 1), min(H, ys.max() + m + 1)
    c = px[y0:y1, x0:x1].copy()
    h, w = c.shape[:2]
    if q < 1:                                                # black and not opaque: the shadow; the edges of the object have colour
        black = 1 - np.clip(c[:, :, :3].max(2) / np.maximum(c[:, :, 3], 1e-4) / .06, 0, 1)
        thin = 1 - np.clip((c[:, :, 3] - .96) / .04, 0, 1)
        k = 1 - (1 - q) * black * thin
        c *= k[:, :, None]
    ry = np.minimum(np.arange(h), np.arange(h)[::-1])[:, None]
    rx = np.minimum(np.arange(w), np.arange(w)[::-1])[None, :]
    c *= np.clip(np.minimum(rx, ry) / f, 0, 1)[:, :, None]
    ob = o.ImageBuf(o.ImageSpec(w, h, 4, 'uint8'))
    ob.set_pixels(o.ROI(0, w, 0, h), np.ascontiguousarray(np.clip(c, 0, 1).astype(np.float32)))
    ob.specmod().attribute('Compression', 'webp:92')
    ob.write(f'{d}/web/{n}.webp')
    json.dump({'x': int(x0), 'y': int(y0), 'w': int(w), 'h': int(h), 'W': W, 'H': H}, open(f'{d}/web/{n}.crop.json', 'w'))
    print(n, w, h, os.path.getsize(f'{d}/web/{n}.webp'))
