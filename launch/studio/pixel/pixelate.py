"""Reduce large "pixel art" drawings to a real pixel grid and one shared palette.

    python3 pixelate.py <out folder> <width> <colours> a.png b.png ...

Every cell of the drawing becomes one pixel: the colour is the median of the middle of the cell, which ignores the soft
edges that image models draw. All pictures of one call share a palette (k-means in OKLab), so they look like one place.
Width 0 means 320 for lying and 180 for upright pictures. Writes <name>.png in the small size and palette.json.
"""
import json
import os
import sys

import numpy as np
from PIL import Image


def lin(c):
    c = c / 255.0
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def oklab(rgb):
    x = lin(np.asarray(rgb, float))
    m = x @ np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]])
    m = np.cbrt(m)
    return m @ np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])


def shrink(im, w):
    a = np.asarray(im.convert('RGB'), np.uint8)
    H, W = a.shape[:2]
    h = round(w * H / W)
    out = np.zeros((h, w, 3), np.uint8)
    ys, xs = np.linspace(0, H, h + 1), np.linspace(0, W, w + 1)
    for j in range(h):
        y0, y1 = ys[j], ys[j + 1]
        k = (y1 - y0) * .22
        r = a[int(y0 + k):max(int(y0 + k) + 1, int(np.ceil(y1 - k)))]
        for i in range(w):
            x0, x1 = xs[i], xs[i + 1]
            q = (x1 - x0) * .22
            out[j, i] = np.median(r[:, int(x0 + q):max(int(x0 + q) + 1, int(np.ceil(x1 - q)))].reshape(-1, 3), axis=0)
    return out


def palette(px, k, seed=7):
    g = np.random.default_rng(seed)
    u, n = np.unique(px.reshape(-1, 3) // 4 * 4 + 2, axis=0, return_counts=True)
    L = oklab(u)
    w = np.sqrt(n)                                  # small bright things keep a colour of their own
    c = L[g.choice(len(L), p=w / w.sum())][None]
    while len(c) < k:
        d = ((L[:, None] - c[None]) ** 2).sum(2).min(1) * w
        c = np.vstack([c, L[g.choice(len(L), p=d / d.sum())]])
    for _ in range(30):
        i = ((L[:, None] - c[None]) ** 2).sum(2).argmin(1)
        for j in range(k):
            if (i == j).any():
                c[j] = np.average(L[i == j], axis=0, weights=w[i == j])
    rgb = np.array([np.average(u[i == j], axis=0, weights=w[i == j]) if (i == j).any() else u[0] for j in range(k)])
    return np.unique(np.round(rgb).astype(np.uint8), axis=0)


def snap(a, pal):
    L, P = oklab(a.reshape(-1, 3)), oklab(pal)
    i = np.concatenate([((q[:, None] - P[None]) ** 2).sum(2).argmin(1) for q in np.array_split(L, 24)])
    return pal[i].reshape(a.shape)


def tidy(a):
    """Remove single stray pixels: a pixel that differs from all eight neighbours takes the commonest colour around it."""
    k = (a[..., 0].astype(int) << 16) + (a[..., 1].astype(int) << 8) + a[..., 2]
    b = a.copy()
    H, W = k.shape
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            n = np.delete(k[y - 1:y + 2, x - 1:x + 2].ravel(), 4)
            if k[y, x] not in n:
                v, c = np.unique(n, return_counts=True)
                if c.max() >= 5:
                    m = v[c.argmax()]
                    b[y, x] = (m >> 16, m >> 8 & 255, m & 255)
    return b


if __name__ == '__main__':
    out, w, k, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
    os.makedirs(out, exist_ok=True)
    wide = lambda im: w or (320 if im.width > im.height else 180)  # noqa: E731
    small = {f: shrink(im, wide(im)) for f in files for im in [Image.open(f)]}
    pal = palette(np.concatenate([s.reshape(-1, 3) for s in small.values()]), k)
    for f, s in small.items():
        Image.fromarray(tidy(snap(s, pal))).save(os.path.join(out, os.path.splitext(os.path.basename(f))[0] + '.png'), optimize=True)
    json.dump(['#%02x%02x%02x' % tuple(c) for c in pal], open(os.path.join(out, 'palette.json'), 'w'))
    print(len(pal), 'colours', [f"{os.path.basename(f)} {s.shape[1]}x{s.shape[0]}" for f, s in small.items()])
