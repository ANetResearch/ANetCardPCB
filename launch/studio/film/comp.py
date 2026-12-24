"""Put the exact card into a picture or a film.

The layers come from blender/shot.py (scene-linear light, one camera). Here they are added, shown through Blender's view
transform and laid over the scene:

  * the affine transform of align.py takes out the small offset of the generated scene;
  * the soft light of the scene (large-scale brightness and colour on the case) is transferred to the exact card, the
    detail of the card (edges, lettering, keys, display) always comes from the design data;
  * the display shows any picture through a homography of the lit area; the bezel hides what it hides in reality;
  * the six lights can be dimmed one by one;
  * hands in front of the card are kept with a matte from the difference between scene and card.

Runs in Blender's Python (numpy, OpenImageIO, PyOpenColorIO). Used by film.py; on the command line it makes stills:
  python comp.py layers/lean-16x9 scene.png align.json ui.png out.png [--leds .2,0,0,0,0,1] [--hands] [--size 1920]
"""
import json
import os
import sys

import numpy as np
import OpenImageIO as oiio

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import view  # noqa: E402
try:                                    # OpenCV makes the film passes about ten times faster; without it numpy does the work
    import cv2
    cv2.setNumThreads(3)
except ImportError:
    cv2 = None


# ---- pictures ------------------------------------------------------------------------------------------------------------
def read(path, channels=None):
    b = oiio.ImageBuf(path)
    a = b.get_pixels(oiio.FLOAT)
    if a is None or b.has_error:
        raise SystemExit(f'{path}: {b.geterror()}')
    a = np.asarray(a, np.float32)
    if a.ndim == 2:
        a = a[..., None]
    if channels == 3 and a.shape[2] == 1:
        a = np.repeat(a, 3, 2)
    return a[..., :channels] if channels else a


def write(path, a, depth='uint8', quality=95):
    a = np.clip(a, 0, 1).astype(np.float32)
    s = oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], depth)
    if path.lower().endswith(('.jpg', '.jpeg')):
        s.attribute('CompressionQuality', quality)
        s.attribute('jpeg:subsampling', '4:4:4')
    b = oiio.ImageBuf(s)
    b.set_pixels(oiio.ROI(), a)
    b.write(path)


def resize(a, w, h, filt='lanczos3'):
    if a.shape[1] == w and a.shape[0] == h:
        return a
    b = oiio.ImageBuf(np.ascontiguousarray(a, np.float32))
    r = oiio.ImageBufAlgo.resize(b, filtername=filt, roi=oiio.ROI(0, w, 0, h, 0, 1, 0, a.shape[2]))
    return np.asarray(r.get_pixels(oiio.FLOAT), np.float32).reshape(h, w, a.shape[2])


def blur(a, s):
    """Gaussian blur by three box passes, edges repeated; a is (h, w, c)."""
    if s <= 0:
        return a
    if cv2 is not None:
        x = np.ascontiguousarray(a, np.float32)
        if s < 6:
            y = cv2.GaussianBlur(x, (0, 0), s, borderType=cv2.BORDER_REPLICATE)
        else:
            y, n = x, max(1, int(round(np.sqrt(4 * s * s + 1) / 2 - .5))) * 2 + 1
            for _ in range(3):
                y = cv2.blur(y, (n, n), borderType=cv2.BORDER_REPLICATE)
        return y.reshape(a.shape)
    r = max(1, int(round(np.sqrt(4 * s * s + 1) / 2 - .5)))
    x = a
    for _ in range(3):
        for ax in (0, 1):
            p = np.concatenate([np.repeat(np.take(x, [0], ax), r + 1, ax), x, np.repeat(np.take(x, [-1], ax), r, ax)], ax)
            c = np.cumsum(p, ax, dtype=np.float64)
            n = x.shape[ax]
            x = ((np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), ax) - np.take(c, np.arange(0, n), ax)) / (2 * r + 1)).astype(np.float32)
    return x


def sample(a, x, y, outside=0.0):
    """Bilinear lookup of (h, w, c) at pixel-centre coordinates."""
    h, w = a.shape[:2]
    if cv2 is not None and max(h, w) < 32000 and a.shape[2] <= 4:
        return cv2.remap(np.ascontiguousarray(a, np.float32), x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(outside,) * 4).reshape(x.shape + (a.shape[2],))
    x0, y0 = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    fx, fy = (x - x0)[..., None].astype(np.float32), (y - y0)[..., None].astype(np.float32)
    ok = (x > -1) & (y > -1) & (x < w) & (y < h)
    g = lambda i, j: a[np.clip(j, 0, h - 1), np.clip(i, 0, w - 1)] * ((i >= 0) & (j >= 0) & (i < w) & (j < h))[..., None]  # noqa: E731
    v = (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy
    return np.where(ok[..., None], v, outside).astype(np.float32)


def homography(src, dst):
    """3x3 matrix that takes the four points src to dst."""
    A, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        b += [u, v]
    return np.append(np.linalg.solve(np.array(A, float), np.array(b, float)), 1).reshape(3, 3)


def spread(m, r):
    """Grow (r > 0) or shrink (r < 0) a mask (h, w) by about r pixels, with a round brush made of three passes."""
    if r < 0:
        return 1 - spread(1 - m, -r)
    if cv2 is not None:
        n = int(round(r))
        return cv2.dilate(m.astype(np.float32), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * n + 1, 2 * n + 1)), borderType=cv2.BORDER_REPLICATE) if n else m
    n, x = int(round(r)), m
    while n > 0:
        q = min(n, 3)
        p = np.pad(x, q, 'edge')
        H, W = x.shape
        o = x
        for j in range(-q, q + 1):
            for i in range(-q, q + 1):
                if i * i + j * j <= q * q + .5 and (i or j):
                    o = np.maximum(o, p[q + j:q + j + H, q + i:q + i + W])
        x, n = o, n - q
    return x


# ---- the card ------------------------------------------------------------------------------------------------------------
class Card:
    """All layers of one camera on the pixel grid of the output picture."""

    def __init__(self, stem, width, height, align=None, exposure=0.0, ss=2):
        self.info = i = json.load(open(stem + '.json'))
        k = width / i['width']
        M = np.array([[1, 0, 0], [0, 1, 0]], float)
        if align:
            d = json.load(open(align)) if isinstance(align, str) else align
            M = np.array(d['affine'], float)
            M[:, 2] *= width / d.get('width', width)
        self.w, self.h, self.exposure, self.M, self.k = width, height, exposure, M, k
        T = lambda p: (np.asarray(p, float) * k) @ M[:, :2].T + M[:, 2]  # noqa: E731  layer pixels -> output pixels
        x0, y0, x1, y1 = i['crop']
        q = np.array([T(p) for p in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])
        self.box = b = [max(0, int(np.floor(q[:, 0].min()))), max(0, int(np.floor(q[:, 1].min()))), min(width, int(np.ceil(q[:, 0].max()))), min(height, int(np.ceil(q[:, 1].max())))]
        self.shape = (b[3] - b[1], b[2] - b[0])
        inv = np.linalg.inv(np.vstack([M, [0, 0, 1]]))[:2]
        gy, gx = np.mgrid[0:self.shape[0] * ss, 0:self.shape[1] * ss].astype(np.float32)
        gx, gy = (gx + .5) / ss + b[0], (gy + .5) / ss + b[1]                                     # output coordinates
        sx = (inv[0, 0] * gx + inv[0, 1] * gy + inv[0, 2]) / k - x0 - .5                          # layer pixel centres
        sy = (inv[1, 0] * gx + inv[1, 1] * gy + inv[1, 2]) / k - y0 - .5
        self._mean = lambda a: a.reshape(self.shape[0], ss, self.shape[1], ss, -1).mean((1, 3))  # noqa: E731
        self._grid = (gx, gy, sx, sy)
        L = lambda n: self._mean(sample(read(f'{stem}-{n}.exr', 4), sx, sy)) if os.path.exists(f'{stem}-{n}.exr') else None  # noqa: E731
        base = L('base')
        self.rgb, self.a = base[..., :3], np.clip(base[..., 3:4], 0, 1)
        led, scr, shade = L('led'), L('scr'), L('shade')
        self.led = led[..., :3] if led is not None else None
        self.scr = scr[..., :3] if scr is not None else None
        self.shade = shade[..., 3:4] if shade is not None else None
        self.lit = np.array([T(p) for p in i['lit']])
        self.ledpos = np.array([T(p) for p in i['leds']])
        self.keys = {n: T(p) for n, p in i['keys'].items()}
        # each light gets the part of the light layer that is nearest to it
        oy, ox = np.mgrid[0:self.shape[0], 0:self.shape[1]].astype(np.float32)
        d = np.stack([(ox + .5 + b[0] - p[0]) ** 2 + (oy + .5 + b[1] - p[1]) ** 2 for p in self.ledpos])
        w = 1 / (d + 4) ** 2
        self.ledw = (w / w.sum(0))[..., None]
        self.press = {}
        for n, r in i.get('press', {}).items():
            self.press[n] = [(r, read(f'{stem}-press-{n}-{j}.exr', 4)) for j in (1, 2, 3, 4) if os.path.exists(f'{stem}-press-{n}-{j}.exr')]
        self._ui, self._pressed = {}, {}
        self.gain = None
        self._near = (None,)

    def ui(self, path):
        """The picture on the display: linear light on the output grid, and the coverage of the lit area."""
        if path not in self._ui:
            gx, gy, _, _ = self._grid
            H = homography(self.lit, ((0, 0), (1, 0), (1, 1), (0, 1)))
            z = H[2, 0] * gx + H[2, 1] * gy + 1
            u, v = (H[0, 0] * gx + H[0, 1] * gy + H[0, 2]) / z, (H[1, 0] * gx + H[1, 1] * gy + H[1, 2]) / z
            m = ((u > 0) & (v > 0) & (u < 1) & (v < 1)).astype(np.float32)[..., None]
            a = read(path, 3)                                                       # scaled as display values: thin dark strokes on white keep their weight
            side = max(np.hypot(*(self.lit[1] - self.lit[0])), 8)
            t = min(a.shape[1], max(64, int(side * 1.6)))
            s = resize(a, t, round(t * a.shape[0] / a.shape[1]), 'box' if a.shape[1] / t > 2 else 'lanczos3')
            s = view.to_linear(np.clip(s, 0, 1))
            c = sample(np.pad(s, ((1, 1), (1, 1), (0, 0)), 'edge'), u * s.shape[1] + .5, v * s.shape[0] + .5)
            self._ui[path] = (self._mean(c * m), self._mean(m), view.to_linear(a).mean((0, 1)))
            if len(self._ui) > 400:
                self._ui.pop(next(iter(self._ui)))
        return self._ui[path]

    def _keys(self, press):
        """Base layer with keys at a depth 0..1 (four rendered depths, blended between them)."""
        rgb, a = self.rgb, self.a
        for n, t in press.items():
            if t <= .02 or n not in self.press or len(self.press[n]) < 4:
                continue
            j = int(np.clip(round(t * 4), 1, 4))
            if (n, j) not in self._pressed:
                r, e = self.press[n][j - 1]
                _, _, sx, sy = self._grid
                X0, Y0 = self.info['crop'][0], self.info['crop'][1]
                p = sample(e, sx + X0 - r[0], sy + Y0 - r[1])
                inside = ((sx + X0 >= r[0] + 1) & (sy + Y0 >= r[1] + 1) & (sx + X0 <= r[2] - 2) & (sy + Y0 <= r[3] - 2)).astype(np.float32)[..., None]
                self._pressed[(n, j)] = (self._mean(p * inside), self._mean(inside))
            p, m = self._pressed[(n, j)]
            rgb, a = rgb * (1 - m) + p[..., :3], a * (1 - m) + p[..., 3:4]
        return rgb, a

    def picture(self, ui=None, leds=0.0, bright=1.6, press=None, light=1.0, color=(1, 1, 1)):
        """Display values (0..1) and alpha of the card. leds: one value or six; color: linear colour of the lights."""
        rgb, a = self._keys(press or {})
        y = rgb * light
        if ui and self.scr is not None:
            for path, k in ([(ui, 1.0)] if isinstance(ui, str) else ui):       # a list of (picture, share) fades between pages
                if path and k > 0:
                    c, m, mean = self.ui(path)
                    y = y + self.scr * (c + (1 - m) * mean * .9) * bright * k
        v = np.broadcast_to(np.asarray(leds, np.float32), (6,))
        if self.led is not None and v.max() > 0:
            y = y + self.led * np.tensordot(v, self.ledw, 1) * np.asarray(color, np.float32)
        e = np.maximum(a, 1e-4)
        c = view.apply(np.where(a > 1e-4, y / e, 0), self.exposure)
        return np.clip(c, 0, 1), a

    # ---- fitting into a scene
    def match(self, scene, strength=1.0, sigma=.055, lo=.6, hi=1.6, hands=False):
        """Take the soft light of the scene: ratio of the large-scale brightness of the drawn and the exact card."""
        b = self.box
        s = view.to_linear(scene[b[1]:b[3], b[0]:b[2], :3])
        c, a = self.picture(None)
        c = view.to_linear(c)
        _, m, _ = self.ui(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'black.png')) if self.scr is not None else (0, np.zeros_like(a), 0)
        w = (a > .98).astype(np.float32) * (blur(m, 6) < .02)                        # the case, without the display
        d = np.log((s.mean(2) + .01) / (c.mean(2) + .01))[..., None]
        d = np.abs(d - np.median(d[w > .5])) if (w > .5).any() else d
        w = w * (d < (.30 if hands else .5))                                           # not the hands, not lettering that differs
        w = blur(w, 2.0) * (w > 0)
        g = sigma * max(self.w, self.h)
        k = w[..., 0] > .5
        whole = np.clip(np.median(s[k], 0) / np.maximum(np.median(c[k], 0), 1e-3), .2, 6) if k.sum() > 50 else np.ones(3)
        n = blur(w, g) + 1e-4
        r = (blur(s * w, g) / n + .004) / (blur(c * w, g) / n + .004) / whole          # what is left is uneven light
        cover = np.clip(blur(w, g) * 30, 0, 1)
        r = whole * (1 + (np.clip(r, lo, hi) - 1) * cover)
        r = 1 + (r - 1) * strength
        self.gain = r.astype(np.float32)
        return self.gain

    def hands(self, scene, margin=7.0, soft=4.0, press=None):
        """Matte of the hands in front of the card. The card is known exactly, so everything that differs in colour and
        hangs together with the outside is a hand. The matte is a little wider than the hand: there the plain case of the
        scene stays visible with the contact shadows of the fingers."""
        b = self.box
        s = scene[b[1]:b[3], b[0]:b[2], :3]
        c, a = self.picture(None, press=press)
        c = self.relight(c)
        rg = lambda v: np.log(np.maximum(v[..., 0] + .03, .02) / np.maximum(v[..., 1] + .03, .02))  # noqa: E731
        gb = lambda v: np.log(np.maximum(v[..., 1] + .03, .02) / np.maximum(v[..., 2] + .03, .02))  # noqa: E731
        key = ('near', id(self.gain), bool(press))
        if self._near[0] != key:                                                                        # edges may be off by two pixels: the range of values around each pixel
            t = spread((a[..., 0] > .5).astype(np.float32), 0)
            box = lambda v, f: f(np.stack([np.roll(v, (j, i), (0, 1)) for j in (-2, 0, 2) for i in (-2, 0, 2)]), 0)  # noqa: E731
            g, e = rg(c), gb(c)
            self._near = (key, box(g, np.min), box(g, np.max), box(c, np.min), box(c, np.max), t, box(e, np.min), box(e, np.max))
        _, g0, g1, c0, c1, solid, e0, e1 = self._near
        r, e = rg(s), gb(s)
        q = np.maximum((r - g1) / .085, (e0 - e) / .09 * (r > g0 - .02))                                 # above 1: clearly redder than the card, or a nail: as red, but less yellow
        q = np.maximum(q, (g0 - r) / .25 * (g0 > .55))                                                  # over the red keys: less red than the key
        d = np.maximum(np.maximum(c0 - s, s - c1), 0).max(2)
        skin = (s[..., 0] > s[..., 1] * 1.12) & (s[..., 1] > s[..., 2] * 1.02) & (s.mean(2) > .10)
        m = ((q > 1) & (d > .035) & skin & (a[..., 0] > .3)).astype(np.float32)
        m = spread(spread(m, -2), 2)                                                                    # thin lines go away
        rim = (spread(1 - solid, 9) > 0) & (solid > 0)                                                  # a hand comes from outside
        if cv2 is not None:
            out = (skin & (a[..., 0] < .3)).astype(np.float32)                                            # the hand goes on outside the card
            m = np.where(a[..., 0] > .3, spread(spread(np.maximum(m, out), 6), -6), 0) if m.any() else m
            n, lab = cv2.connectedComponents((m > .5).astype(np.uint8), connectivity=8)
            keep = np.zeros(n, bool)
            keep[np.unique(lab[rim & (m > .5)])] = True
            keep[0] = False
            size = np.bincount(lab.ravel(), minlength=n)
            keep &= size > .00004 * self.w * self.h
            m = keep[lab].astype(np.float32)
            m = np.where(a[..., 0] > .3, spread(spread(np.maximum(m, out * (spread(m, 24) > 0)), 11), -11), 0)   # nails and highlights inside the hand
            edge = (spread(1 - solid, 26) > 0) & (solid > 0)                                              # along the outline larger notches are closed as well
            both = cv2.resize(np.maximum(m, out), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
            both = cv2.resize(spread(spread(both, 13), -13), (m.shape[1], m.shape[0]), interpolation=cv2.INTER_LINEAR)
            m = np.where(edge & (spread(m, 16) > .5), np.maximum(m, both > .5), m)
            n, lab = cv2.connectedComponents(((m < .5) & (solid > 0)).astype(np.uint8), connectivity=4)
            size = np.bincount(lab.ravel(), minlength=n)
            size[0] = 1 << 30
            m = np.maximum(m, (size < .004 * self.w * self.h)[lab] & (spread(m, 14) > 0))               # small islands closed in by the hand
        else:
            k = 4
            H, W = m.shape
            h, w = H // k * k, W // k * k
            f = lambda v: v[:h, :w].reshape(h // k, k, w // k, k).max((1, 3))  # noqa: E731
            M, S = spread(f(m), 1), f(m * rim)
            for _ in range(600):
                n = np.minimum(spread(S, 2), M)
                if (n == S).all():
                    break
                S = n
            G = np.zeros_like(m)
            G[:h, :w] = np.repeat(np.repeat(S, k, 0), k, 1)
            m = spread(spread(m * G, 9), -9)
        m = spread(m.astype(np.float32), margin)[..., None]
        m = np.clip(blur(m, soft), 0, 1)
        return (m * np.clip(a * 20, 0, 1)).astype(np.float32), d[..., None]

    def relight(self, c):
        return c if self.gain is None else np.clip(view.to_srgb(view.to_linear(c) * self.gain), 0, 1)

    def over(self, scene, ui=None, leds=0.0, bright=1.6, press=None, shade=0.0, light=1.0, color=(1, 1, 1), matte=None, spill=0.0, rgba=None):
        """The scene (display values, h x w x 3) with the card laid over it; returns a new array."""
        out = scene.copy()
        b = self.box
        c, a = self.picture(ui, leds, bright, press, light, color) if rgba is None else rgba
        if self.gain is not None:
            off, _ = self.picture(None, 0, bright, press, light)
            # only reflected light follows the scene; display and lights keep their own brightness
            lin, base = view.to_linear(c), view.to_linear(off)
            glow = np.maximum(lin - base, 0)
            c = np.clip(view.to_srgb(base * self.gain + glow), 0, 1)
        if matte is not None:
            a = a * (1 - matte)
        s = out[b[1]:b[3], b[0]:b[2]]
        if shade and self.shade is not None:
            s = s * (1 - self.shade * shade * (1 - a))
        if spill and self.led is not None:                                           # light that leaves the card and falls on the scene
            v = np.broadcast_to(np.asarray(leds, np.float32), (6,))
            if v.max() > 0:
                s = s + spill * np.clip(blur(self.led * np.tensordot(v, self.ledw, 1), .012 * max(self.w, self.h)), 0, 1) * (1 - a)
        out[b[1]:b[3], b[0]:b[2]] = s * (1 - a) + c * a
        return out


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict(x[2:].split('=', 1) if '=' in x else (x[2:], '1') for x in sys.argv[1:] if x.startswith('--'))
    stem, scene, align, ui, out = a[:5]
    s = read(scene, 3)
    w = int(o.get('size', s.shape[1]))
    s = np.clip(resize(s, w, round(s.shape[0] * w / s.shape[1])), 0, 1)
    c = Card(stem, s.shape[1], s.shape[0], None if align == '-' else align)
    if 'raw' not in o:
        c.match(s, hands='hands' in o)
    m = None
    if 'hands' in o:
        m, d = c.hands(s)
        if 'debug' in o:
            write(o['debug'], np.concatenate([np.repeat(np.clip(d * 3, 0, 1), 3, 2), np.repeat(m, 3, 2), np.clip(c.gain / 2, 0, 1)], 1))
    leds = [float(x) for x in o.get('leds', '0').split(',')]
    r = c.over(s, None if ui == '-' else ui, leds if len(leds) > 1 else leds[0], float(o.get('bright', 1.6)), {k: 1.0 for k in o.get('press', '').split(',') if k}, float(o.get('shade', 0)), matte=m)
    write(out, r)
    print(out, r.shape)


if __name__ == '__main__':
    main()
