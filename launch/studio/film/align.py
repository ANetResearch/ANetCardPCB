"""How far does the card in a generated scene stand from the exact render? Measures patches, fits a transform.

    python3 align.py render.png scene.png shot.json [out.json]

Patches around keys, display corners and the outline are matched by normalised correlation of their gradients (range
+-24 px, sub-pixel peak); an affine transform is fitted, outliers are dropped. The film tool warps the exact card with
this transform (or the scene with its inverse), so that edges coincide.
"""
import json
import sys

import numpy as np
from PIL import Image


def grad(a):
    gx = np.zeros_like(a)
    gy = np.zeros_like(a)
    gx[:, 1:-1] = a[:, 2:] - a[:, :-2]
    gy[1:-1] = a[2:] - a[:-2]
    return np.hypot(gx, gy)


def match(A, B, x, y, r, s):
    """Best shift of the patch (x, y, radius r) of A in B, search range s; returns dx, dy, score."""
    x, y = int(round(x)), int(round(y))
    if x - r - s < 0 or y - r - s < 0 or x + r + s >= A.shape[1] or y + r + s >= A.shape[0]:
        return None
    p = A[y - r:y + r + 1, x - r:x + r + 1]
    q = B[y - r - s:y + r + s + 1, x - r - s:x + r + s + 1]
    p0 = p - p.mean()
    n = np.sqrt((p0 ** 2).sum())
    if n < 1e-3:
        return None
    H, W = q.shape
    F = np.fft.rfft2(q, (H, W))
    c = np.fft.irfft2(F * np.conj(np.fft.rfft2(p0, (H, W))), (H, W))[:2 * s + 1, :2 * s + 1]
    k = p.shape[0]
    I = np.pad(q, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    I2 = np.pad(q ** 2, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    box = lambda J: J[k:, k:] - J[:-k, k:] - J[k:, :-k] + J[:-k, :-k]  # noqa: E731
    v = np.sqrt(np.maximum(box(I2) - box(I) ** 2 / k ** 2, 1e-9))
    z = c / (v * n)
    j, i = np.unravel_index(z.argmax(), z.shape)
    if not (0 < i < 2 * s and 0 < j < 2 * s):
        return None

    def peak(a, b, c_):
        d = a - 2 * b + c_
        return 0 if abs(d) < 1e-9 else .5 * (a - c_) / d
    return i - s + peak(z[j, i - 1], z[j, i], z[j, i + 1]), j - s + peak(z[j - 1, i], z[j, i], z[j + 1, i]), float(z[j, i])


def fit(P, D, W=None):
    """Affine: q = p @ M + t with weights; returns 2x3."""
    A = np.c_[P, np.ones(len(P))]
    w = np.ones(len(P)) if W is None else W
    X, *_ = np.linalg.lstsq(A * w[:, None], (P + D) * w[:, None], rcond=None)
    return X.T


def main():
    a, b, j = sys.argv[1:4]
    info = json.load(open(j))
    A = Image.open(a).convert('RGB')
    B = Image.open(b).convert('RGB').resize(A.size, Image.LANCZOS)
    k = A.width / info['width']
    L = lambda i: grad((np.asarray(i, np.float32) @ [.3, .59, .11]) / 255)  # noqa: E731
    a, b = L(A), L(B)
    o = np.array(info['lit'] + list(info['keys'].values()) + info['leds']) * k
    q = np.array(info['outline']) * k
    e = [(q[i] * (1 - t) + q[m] * t) for i, m in ((0, 1), (1, 3), (3, 2), (2, 0)) for t in (.15, .5, .85)] if len(q) == 8 else []
    pts = np.array(list(o) + e)
    size = np.hypot(*(np.array(info['lit'][1]) - info['lit'][0])) * k
    r, s = int(max(12, size * .14)), int(max(16, size * .10))
    R = [(p, match(a, b, p[0], p[1], r, s)) for p in pts]
    R = [(p, m) for p, m in R if m and m[2] > .45]
    P, D, Z = np.array([p for p, _ in R]), np.array([m[:2] for _, m in R]), np.array([m[2] for _, m in R])
    keep = np.ones(len(P), bool)
    for _ in range(6):
        M = fit(P[keep], D[keep], Z[keep])
        e = np.hypot(*(np.c_[P, np.ones(len(P))] @ M.T - P - D).T)
        n = e < max(1.0, 2.2 * np.median(e[keep]))
        if (n == keep).all():
            break
        keep = n
    c = P.mean(0)
    out = dict(points=int(keep.sum()), of=len(pts), mean_shift=[round(float(v) / k, 3) for v in D[keep].mean(0)], residual=round(float(np.sqrt((e[keep] ** 2).mean())) / k, 3),
               scale=[round(float(np.hypot(*M[:, 0])), 5), round(float(np.hypot(*M[:, 1])), 5)], centre=[round(float(v) / k, 1) for v in c],
               affine=[[float(M[0, 0]), float(M[0, 1]), float(M[0, 2]) / k], [float(M[1, 0]), float(M[1, 1]), float(M[1, 2]) / k]])
    print(json.dumps(out))
    if len(sys.argv) > 4:
        json.dump(out, open(sys.argv[4], 'w'))


if __name__ == '__main__':
    main()
