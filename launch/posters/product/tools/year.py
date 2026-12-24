"""The year on the cassette label of plates.py, written with a ball pen: strokes as curves, drawn by code.   python3 year.py year.png"""
import sys, math, random
import numpy as np
from PIL import Image, ImageFilter
K, SS = 60, 3                       # pixels per millimetre, supersampling
W, H = 34.0, 12.0
rnd = random.Random(1988)

def spline(P, n=60):                # Catmull-Rom through the points, centripetal enough for handwriting
    P = [P[0]] + P + [P[-1]]; out = []
    for a, b, c, d in zip(P, P[1:], P[2:], P[3:]):
        for i in range(n):
            t = i / n
            out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return out + [P[-2]]

# millimetres, y down, base line about 9.6
S = [
    [(2.7, 3.75), (3.45, 3.05), (4.05, 2.2), (3.88, 4.7), (3.62, 7.3), (3.42, 9.7)],                                                          # 1
    [(9.55, 3.25), (8.6, 2.45), (7.3, 2.9), (6.75, 4.3), (7.35, 5.45), (8.6, 5.15), (9.5, 3.9), (9.72, 2.95), (9.5, 5.2), (9.0, 7.7), (8.3, 9.95)],                 # 9
    [(15.05, 3.25), (14.15, 2.4), (12.85, 2.8), (12.45, 4.05), (13.35, 5.3), (14.45, 6.55), (14.45, 8.5), (13.1, 9.6), (11.75, 8.9), (11.9, 7.25), (13.3, 5.7), (14.65, 4.4), (15.1, 3.05)],      # 8
    [(20.75, 2.85), (19.8, 2.15), (18.45, 2.7), (18.2, 4.05), (19.2, 5.3), (20.4, 6.4), (20.55, 8.2), (19.25, 9.4), (17.75, 8.85), (17.65, 7.2), (19.1, 5.55), (20.5, 4.1), (20.95, 2.5)],        # 8
]
a = np.zeros((int(H * K * SS / 2), int(W * K * SS / 2)), np.float32); k = K * SS / 2
yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
for s in S:
    q = spline(s); L = len(q)
    for i, (x, y) in enumerate(q):
        t = i / (L - 1); v = math.hypot(q[min(i + 1, L - 1)][0] - q[max(i - 1, 0)][0], q[min(i + 1, L - 1)][1] - q[max(i - 1, 0)][1])
        r = .20 * (1 + .16 * math.sin(3.1 * t * math.pi + s[0][0])) * (1 - .35 * max(0, t - .93) / .07) * (.86 + .14 * min(1, t / .04)) * (1.10 - min(.22, v * 1.9))
        x0, x1, y0, y1 = [int(max(0, c)) for c in ((x - .5) * k, (x + .5) * k, (y - .5) * k, (y + .5) * k)]
        d = np.hypot(xx[y0:y1, x0:x1] / k - x, yy[y0:y1, x0:x1] / k - y)
        m = np.clip((r - d) * k + .5, 0, 1) * 1
        a[y0:y1, x0:x1] = np.maximum(a[y0:y1, x0:x1], m)
g = np.random.default_rng(3).normal(0, 1, (a.shape[0] // 14 + 1, a.shape[1] // 14 + 1)).astype(np.float32)
g = np.asarray(Image.fromarray(g).resize((a.shape[1], a.shape[0]), Image.BICUBIC))
a = np.clip(a * (.93 + .03 * g), 0, 1)                                    # the ink does not take evenly on the paper
im = np.zeros(a.shape + (4,), np.uint8); im[..., :3] = (34, 40, 78); im[..., 3] = (a * 236).astype(np.uint8)
o = Image.fromarray(im, 'RGBA').resize((int(W * K / 2), int(H * K / 2)), Image.LANCZOS); o.save(sys.argv[1]); print(o.size)
