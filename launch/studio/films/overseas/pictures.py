"""The five rooms of "Small things count." with the exact card: first frames for image-to-video, then the card over every frame.

    P=<blender>/5.2/python/bin/python3.13                 (numpy, OpenImageIO, OpenColorIO; OpenCV through PYTHONPATH)
    $P pictures.py glass train-16x9                       still with another world outside the window ("glass" in pictures.json) -> its plate
    $P pictures.py start bread-16x9 ...                   still with the exact card, display dark -> start/<shot>.png
    $P pictures.py still bread-16x9 --t=4.2               one frame of the finished shot -> look/<clip>-04.21.png
    $P pictures.py shot  bread-16x9 ...                   the whole shot -> <OVERSEAS_OUT>/<clip>-<ratio>.mp4, all clips that are made from it
    $P pictures.py end   16x9 9x16                        frames of the last scene (endf/) -> end-<lang>-<ratio>.mp4, end15-<lang>-<ratio>.mp4
    $P pictures.py sheet bread-16x9 end-en-9x16 ...       contact sheets of finished clips -> <OVERSEAS_OUT>/<clip>.jpg

One shot gives several clips that differ only in what the card shows: the train one for each language (rings and lights follow the voice),
bread and friends one for each cut. Pages and lights of a clip: ui/<clip>.json (pages.py).
The working folder (OVERSEAS_WORK, default <LAUNCH_ROOT>/../overseas/work) holds plates/, lay/, ui/, video/ and endf/ (the files that
blender/overseas_end.py packs, and its boxes).
Rooms, frames and times: pictures.json. The card comes from blender/overseas_layers.py, film/comp.py puts it into the light of the room.
"""
import concurrent.futures
import copy
import json
import os
import subprocess
import sys
import threading

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../film'))
import cardshot  # noqa: E402
import comp  # noqa: E402
import cv2  # noqa: E402

WORK = os.path.abspath(os.environ.get('OVERSEAS_WORK') or os.path.join(os.environ.get('LAUNCH_ROOT', '.'), '../overseas/work'))
OUT = os.path.abspath(os.environ.get('OVERSEAS_OUT') or os.path.join(WORK, '../pictures'))
SIZE = {'16x9': (1920, 1080), '9x16': (1080, 1920)}
cv2.setNumThreads(1)                           # a shared machine: more threads only wait for each other
THREADS = 3                                    # pictures of a clip that are drawn at the same time
LIST = json.load(open(os.path.join(HERE, 'pictures.json'), encoding='utf-8'))


def P(*a):
    return os.path.join(WORK, *a)


def load(name):
    room, ratio = name.rsplit('-', 1)
    return dict(LIST['rooms'][room], **LIST['shots'][name], room=room, ratio=ratio, size=SIZE[ratio])


def affine(s):
    """Layer pixels scaled to the frame width -> frame pixels: layers (1620) -> still (2016) -> window of the frame."""
    w, _ = s['size']
    x0, y0, x1, _ = s.get('crop', s['window'])
    k = w / (x1 - x0)
    A = np.array(s.get('still', [[1, 0, 0], [0, 1, 0]]), float)
    M = np.empty((2, 3))
    M[:, :2] = A[:, :2] * 2016 / w * k
    M[:, 2] = (A[:, 2] * 2016 / 1620 + np.array(s.get('shift', [0, 0])) - [x0, y0]) * k
    return {'affine': M.tolist(), 'width': w}


def plate(s):
    """The still in the size of the frame, display values 0..1."""
    a = cv2.imread(P(s['plate']))[..., ::-1].astype(np.float32) / 255
    w, h = s['size']
    if s.get('crop'):
        (x0, y0, x1, _), (a0, b0, a1, b1) = s['window'], s['crop']
        k = a.shape[1] / (x1 - x0)
        M = np.array([[(a1 - a0) * k / w, 0, (a0 - x0) * k - .5 + (a1 - a0) * k / w / 2], [0, (b1 - b0) * k / h, (b0 - y0) * k - .5 + (b1 - b0) * k / h / 2]])
        r = M[0, 0]
        if r > 1.05:
            a = cv2.GaussianBlur(a, (0, 0), .42 * np.sqrt(r * r - 1))
        return np.clip(cv2.warpAffine(a, M, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE), 0, 1)
    return cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if a.shape[1] > w else cv2.INTER_CUBIC)


def card_in(s, scene):
    """The exact card in the light of the room, and the matte of the fingers in front of it."""
    c = comp.Card(P(s['layers']), *s['size'], affine(s))
    if not s.get('clean'):
        c.match(scene, hands=bool(s.get('hands')))
    m = c.hands(scene)[0] if s.get('hands') else None
    return c, m


def field(c, reach, D, margin):
    """Displacements that stretch the surroundings up to the edge of the exact card. reach(nx, ny, y) gives the width of what
    has to disappear for a direction of the edge (frame pixels), D the zone that is stretched."""
    b, m = c.box, margin
    x0, y0, x1, y1 = max(0, b[0] - m), max(0, b[1] - m), min(c.w, b[2] + m), min(c.h, b[3] + m)
    solid = np.zeros((y1 - y0, x1 - x0), np.uint8)
    solid[b[1] - y0:b[3] - y0, b[0] - x0:b[2] - x0] = c.a[..., 0] > .5
    d = cv2.distanceTransform(1 - solid, cv2.DIST_L2, 5) - cv2.distanceTransform(solid, cv2.DIST_L2, 5)
    q = cv2.GaussianBlur(d, (0, 0), 3)
    nx, ny = cv2.Sobel(q, cv2.CV_32F, 1, 0), cv2.Sobel(q, cv2.CV_32F, 0, 1)
    n = np.maximum(np.hypot(nx, ny), 1e-3)
    nx, ny = nx / n, ny / n
    rows = np.flatnonzero(solid.any(1))
    y = (np.arange(y1 - y0)[:, None] - rows[0]) / (rows[-1] - rows[0]) * np.ones_like(d)      # 0 top, 1 bottom of the card
    d0 = reach(nx, ny, y)
    go = np.where(d < 0, np.where(d0 > 0, d0 - d, 0), np.clip(d0 * (1 - d / D), 0, None))     # how far outwards the picture is taken from
    go = np.where((d > -5) & (d < D), go, 0).astype(np.float32)
    return (x0, y0, x1, y1), (nx * go).astype(np.float32), (ny * go).astype(np.float32)


def pull(img, at, dx, dy, M=None):
    """Take away what is left of the drawn device around the exact card (in place); with M the field moves with the card."""
    x0, y0, x1, y1 = at
    if M is not None:
        O = np.array([[1, 0, x0], [0, 1, y0], [0, 0, 1.0]])
        L = (np.linalg.inv(O) @ np.vstack([M, [0, 0, 1]]) @ O)[:2]
        dx, dy = (cv2.warpAffine(v, L, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR) for v in (dx, dy))
    y, x = np.mgrid[0:y1 - y0, 0:x1 - x0].astype(np.float32)
    img[y0:y1, x0:x1] = cv2.remap(np.ascontiguousarray(img[y0:y1, x0:x1]), x + dx, y + dy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return img


def rest(c, room):
    """Remains of the drawn device in the still: "rest" is their width in pixels of the still, all sides, and more to the right."""
    r = room.get('rest')
    if not r:
        return None
    k = c.k * c.M[0, 0] * c.info['width'] / 2016                      # frame pixels per pixel of the still
    return field(c, lambda nx, ny, y: (r[0] + (r[1] - r[0]) * np.clip(nx, 0, 1) ** 3 * (np.abs(ny) < .92)) * k, 26 * k, 40)


def rim(c, room, mm):
    """A drawn card that is tilted a little in the hand shows its upper side above the exact card: "rim" is the height in mm."""
    r = room.get('rim')
    if not r:
        return None
    return field(c, lambda nx, ny, y: r * mm * (.25 + .75 * np.clip(-ny, 0, 1)) * np.clip((.40 - y) / .15, 0, 1), 12 * mm, int(26 * mm))


def soften(rgba, r):
    """Lens and sensor: the drawn world is a little softer than a rendering."""
    rgb, a = rgba
    if r <= 0:
        return rgba
    q = comp.blur(np.concatenate([rgb * a, a], 2), r)
    return np.where(q[..., 3:] > 1e-3, q[..., :3] / np.maximum(q[..., 3:], 1e-3), rgb), q[..., 3:]


def pages(card):
    """Card.ui of comp.py for a page that is new in every frame: the same steps, with everything that stays the same worked out once."""
    h, w = card.shape
    H = comp.homography(card.lit, ((0, 0), (1, 0), (1, 1), (0, 1)))
    gx, gy = card._grid[:2]
    z = H[2, 0] * gx + H[2, 1] * gy + 1
    u, v = ((H[i, 0] * gx + H[i, 1] * gy + H[i, 2]) / z for i in (0, 1))
    on = ((u > 0) & (v > 0) & (u < 1) & (v < 1)).astype(np.float32)
    y, x = (np.where(on.any(k))[0] for k in (1, 0))
    y0, y1, x0, x1 = y[0] // 2, y[-1] // 2 + 1, x[0] // 2, x[-1] // 2 + 1  # the display, in pixels of the picture
    part = np.s_[2 * y0:2 * y1, 2 * x0:2 * x1]
    u, v, m, side = u[part], v[part], on[part][..., None], max(np.hypot(*(card.lit[1] - card.lit[0])), 8)
    half = lambda a, w, h: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA).reshape(h, w, -1)  # noqa: E731
    cover, light = half(on, w, h), comp.view.to_linear(np.arange(256, dtype=np.float32) / 255)

    def ui(path):
        a = np.ascontiguousarray(cv2.imread(path)[..., ::-1])
        t = min(a.shape[1], max(64, int(side * 1.6)))
        s = comp.resize(real(a), t, round(t * a.shape[0] / a.shape[1]), 'box' if a.shape[1] / t > 2 else 'lanczos3')
        s = comp.view.to_linear(np.clip(s, 0, 1)).astype(np.float32)
        c = np.zeros((h, w, 3), np.float32)
        c[y0:y1, x0:x1] = half(comp.sample(np.pad(s, ((1, 1), (1, 1), (0, 0)), 'edge'), u * s.shape[1] + .5, v * s.shape[0] + .5) * m, x1 - x0, y1 - y0)
        return c, cover, np.array([np.bincount(a[..., k].ravel(), minlength=256) @ light for k in range(3)], np.float32) / a[..., 0].size
    return ui


def glass(name):
    """The still of a shot with the pane of an edited picture: the edit is laid exactly over the still by everything beside the window, and
    only what lies inside the frame of the pane is taken over. So the person, the hands and the card stay those of the still."""
    g = LIST['shots'][name]['glass']
    o, a = (cv2.imread(P(g[k])).astype(np.float32) for k in ('still', 'edit'))
    grey = lambda v: cv2.GaussianBlur(cv2.cvtColor(v / 255, cv2.COLOR_BGR2GRAY), (0, 0), 1.2)  # noqa: E731
    h, w = o.shape[:2]
    pane = np.array(g['pane'], np.float32)
    beside = np.zeros((h, w), np.uint8)
    beside[:, int(pane[:, 0].max()) + 30:] = 255
    fit, M = cv2.findTransformECC(grey(o), grey(a), np.eye(2, 3, dtype=np.float32), cv2.MOTION_AFFINE, (3, 200, 1e-7), beside, 5)
    a = cv2.warpAffine(a, M, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    m = np.zeros((h * 4, w * 4), np.uint8)
    cv2.fillPoly(m, [np.int32(pane * 4)], 255)
    m = cv2.GaussianBlur(cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, (0, 0), 2.2)[..., None]
    cv2.imwrite(P(LIST['shots'][name]['plate']), np.clip(o * (1 - m) + a * m + .5, 0, 255).astype(np.uint8))
    print(name, f'window: fit {fit:.4f}', flush=True)


def start(name):
    s = load(name)
    f = plate(s)
    c, m = card_in(s, f)
    r = rest(c, s)
    f = np.clip(pull(f, *r), 0, 1) if r else f
    o = c.over(f, None, 0, 0, shade=s.get('shade', 0), matte=m)
    os.makedirs(P('start'), exist_ok=True)
    comp.write(P('start', name + '.png'), o)
    k = c.keys['A'][0] - c.keys['LEFT'][0]
    print(name, 'card box', [int(v) for v in c.box], f'{k / (77.27 - 9.7):.2f} px/mm', 'gain', np.round(np.median(c.gain.reshape(-1, 3), 0), 2).tolist() if c.gain is not None else '-', flush=True)


# ---- the film frames ---------------------------------------------------------------------------------------------------
FPS = 24


def frames(path, w, h, count):
    """Frames of a take, 8 bit RGB."""
    r = cardshot.reader(path, w, h, 0, count)
    for _ in range(count):
        raw = r.stdout.read(w * h * 3)
        if len(raw) < w * h * 3:
            break
        yield np.frombuffer(raw, np.uint8).reshape(h, w, 3)
    r.stdout.close()
    r.wait()


def real(a):
    return a.astype(np.float32) / 255


def colour_back(first, target, box):
    """The video model shifts the colours of its first frame a little: 3 x 4 matrix that brings them back to the still."""
    f, t = (cv2.resize(cv2.GaussianBlur(v, (0, 0), 5), None, fx=.1, fy=.1, interpolation=cv2.INTER_AREA) for v in (first, target))
    keep = np.ones(f.shape[:2], bool)
    keep[max(0, box[1] // 10 - 1):box[3] // 10 + 2, max(0, box[0] // 10 - 1):box[2] // 10 + 2] = False
    A, B = np.c_[f[keep], np.ones(keep.sum())], t[keep]
    w = np.ones(len(A))
    for _ in range(6):                                                # places that differ in content count less
        M = np.linalg.lstsq(A * w[:, None], B * w[:, None], rcond=None)[0]
        e = np.abs(A @ M - B).max(1)
        w = 1 / (1 + (e / .02) ** 2)
    return M.T.astype(np.float32), float(np.abs(f[keep] - B).mean() * 255), float(np.average(np.abs(A @ M - B).mean(1), weights=w) * 255)


def follow(path, s, card, count):
    """Movement of the drawn card under the exact one: one transform per frame, relative to the first, and the light on the drawn
    card relative to the first frame, calmed for the exact card and as it was drawn (see calmed)."""
    w, h = s['size']
    keep = P('look', os.path.basename(path)[:-4] + '-way.npz')         # measured once
    if os.path.exists(keep) and os.path.getmtime(keep) > os.path.getmtime(path) and 'raw' in np.load(keep):
        d = np.load(keep)
        return calmed(s, d['raw'], d['light'], d['c'], d['fit'])
    p = np.array([card.keys[n] for n in card.keys] + list(card.lit))
    k = card.k * card.M[0, 0]
    o = (np.array(card.info['outline']) * card.k) @ card.M[:, :2].T + card.M[:, 2]
    x0, y0, x1, y1 = o[:, 0].min(), o[:, 1].min(), o[:, 0].max(), o[:, 1].max()
    if s.get('hands'):                                                # the print and the keys between the fingers
        q = [card.keys['LEFT'][0] - .02 * (x1 - x0), y0 + 1, card.keys['B'][0] + .05 * (x1 - x0), y1 - .10 * (y1 - y0)]
    elif s.get('held'):
        q = [p[:, 0].min() - .03 * (x1 - x0), y0 + 1, p[:, 0].max() + .06 * (x1 - x0), y1 - 1]
    else:
        q = [x0 - 5, y0 - 5, x1 + 5, y1 + 5]
    q = [int(max(0, q[0])), int(max(0, q[1])), int(min(w, q[2])), int(min(h, q[3]))]
    z = min(3.0, max(.5, 400 / (q[2] - q[0])))
    mask = np.full((q[3] - q[1], q[2] - q[0]), 255, np.uint8)
    cv2.fillConvexPoly(mask, np.int32(card.lit - [q[0], q[1]]), 0)            # not the display
    mask = cv2.resize(mask, None, fx=z, fy=z, interpolation=cv2.INTER_NEAREST)
    prep = lambda f: cv2.GaussianBlur(cv2.resize(cv2.cvtColor(real(f[q[1]:q[3], q[0]:q[2]]), cv2.COLOR_RGB2GRAY), None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC), (0, 0), 1.2)  # noqa: E731
    face = card.a[..., 0] > .98                                       # for the brightness: the case above the display
    b = card.box
    gy, gx = np.mgrid[b[1]:b[3], b[0]:b[2]]
    face &= (gy < card.lit[:, 1].min() - .03 * (y1 - y0)) & (gx > x0 + .25 * (x1 - x0)) & (gx < x1 - .22 * (x1 - x0))
    T, last, out, light, good = None, np.eye(2, 3, dtype=np.float32), [], [], []
    for f in frames(path, w, h, count):
        g = prep(f)
        T = g if T is None else T
        try:
            c, last = cv2.findTransformECC(T, g, last.copy(), cv2.MOTION_EUCLIDEAN, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 3e-6), mask, 3)
        except cv2.error:
            c = 0
        good.append(c)
        S, O = np.diag([z, z, 1.0]), np.array([[1, 0, q[0]], [0, 1, q[1]], [0, 0, 1.0]])
        out.append((O @ np.linalg.inv(S) @ np.vstack([last, [0, 0, 1]]) @ S @ np.linalg.inv(O))[:2])
        B = np.array([[1, 0, b[0]], [0, 1, b[1]], [0, 0, 1.0]])
        v = cv2.warpAffine(f[b[1]:b[3], b[0]:b[2]], (np.linalg.inv(B) @ np.vstack([out[-1], [0, 0, 1]]) @ B)[:2], (b[2] - b[0], b[3] - b[1]), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        light.append(np.median(comp.view.to_linear(real(v[face])), 0))
    os.makedirs(P('look'), exist_ok=True)
    c = np.array([(x0 + x1) / 2, (y0 + y1) / 2, 1])
    np.savez(keep, raw=np.array(out), light=np.array(light), c=c, fit=np.array(good))
    return calmed(s, np.array(out), np.array(light), c, np.array(good))


JOINTS, OVER = LIST['joints']['frames'], LIST['joints']['over']


def ease(k):
    """What is left of a step k frames after a joint."""
    return .5 * (1 + np.cos(np.pi * k / OVER)) if 0 <= k < OVER else 0.0


class Joints:
    """The video model makes a take in pieces; at a joint the whole picture jumps by about one level of 255, in places by more.
    The soft part of the jump (without the movement that is under way) is taken back and let in over some seconds."""

    def __init__(self, w, h):
        self.size, self.last, self.steps = (w, h), [], []

    def __call__(self, i, f):
        w, h = self.size
        if any(j - 2 <= i <= j for j in JOINTS):
            q = cv2.GaussianBlur(cv2.resize(f, (w // 8, h // 8), interpolation=cv2.INTER_AREA), (0, 0), 3)
            if i in JOINTS and len(self.last) == 2:
                self.steps.append((i, np.clip((q - self.last[1]) - (self.last[1] - self.last[0]), -8, 8)))
            self.last = [*self.last, q][-2:]
        d = [ease(i - j) * v for j, v in self.steps if i - j < OVER]
        if d:
            cv2.subtract(f, cv2.resize(sum(d), (w, h), interpolation=cv2.INTER_LINEAR), dst=f)
        return f


def calmed(s, M, light, c, fit):
    """The way of the middle and the angle, calmed in time: hardly at all in a hand (the card must not lag behind it), much on
    a table, where only slow changes are real."""
    held = bool(s.get('held'))
    d, r = M @ c, np.arctan2(M[:, 1, 0], M[:, 0, 0])

    def calm(v, sig):
        n = 4 * int(np.ceil(sig))
        k = np.exp(-.5 * (np.arange(-n, n + 1) / sig) ** 2)
        return np.convolve(np.pad(v, n, 'reflect', reflect_type='odd'), k / k.sum(), 'valid')
    sig = s.get('calm', .7 if held else 10)
    X, Y, R = calm(d[:, 0], sig), calm(d[:, 1], sig), calm(r, sig * (2 if held else 1))
    jit = np.hypot(d[:, 0] - X, d[:, 1] - Y)
    light = light.copy()
    for j in JOINTS:
        if j + 1 < len(light):
            light[j:] -= ((light[j] - light[j - 1]) - (light[j - 1] - light[j - 2])) * np.array([ease(k) for k in range(len(light) - j)])[:, None]
    out = [np.array([[np.cos(a), -np.sin(a), x - np.cos(a) * c[0] + np.sin(a) * c[1]], [np.sin(a), np.cos(a), y - np.sin(a) * c[0] - np.cos(a) * c[1]]]) for x, y, a in zip(X, Y, R)]
    light = np.stack([calm(light[:, j] / light[0, j], 1.6 if held else 10) for j in range(3)], 1)
    raw, lum = light, light @ np.array([.21, .72, .07])                # brightness as drawn; of its change of colour only a part,
    light = lum[:, None] * (light / lum[:, None]) ** .4                # because the drawn case drifts more than the hands that hold it
    print(f"  {'held' if held else 'stands'}: way x {(X - c[0]).min():.2f}..{(X - c[0]).max():.2f} y {(Y - c[1]).min():.2f}..{(Y - c[1]).max():.2f} px, turn {np.degrees(np.abs(R)).max():.2f} deg, fit {fit.min():.3f}, "
          f"left out by the calming {jit.mean():.3f} (max {jit.max():.3f}) px, light {light.min():.3f}..{light.max():.3f}", flush=True)
    return out, light, raw


LANGS = ('en', 'fr', 'es')


def clips(s, o):
    """The clips that are made from a shot: names of their tables in ui/."""
    r = s['room']
    own = [f'{r}-{l}' for l in LANGS] if 'press' in s else [r] + ([r + LIST['short']['name']] if r + LIST['short']['name'] in LIST['short']['clips'] else [])
    return [c for c in own if c in o['clip'].split(',')] if 'clip' in o else own


BANK = []


def noise(shape, seed, size=1.15):
    """Film grain, standard deviation 1: parts of two large sheets, taken from another place for every frame."""
    if not BANK:
        r, n = np.random.default_rng(7), 2500
        for _ in range(2):
            g = cv2.resize(r.standard_normal((int(n / size), int(n / size))).astype(np.float32), (n, n), interpolation=cv2.INTER_CUBIC)
            BANK.append(np.ascontiguousarray(g / g.std()))
    r = np.random.default_rng(seed)
    g = BANK[(seed + seed // 2) % 2]
    y, x = r.integers(0, g.shape[0] - shape[0]), r.integers(0, g.shape[1] - shape[1])
    return np.ascontiguousarray(g[y:y + shape[0], x:x + shape[1]])


def level(s):
    """Factor and offset that bring the darkest tones of a scene to the level of the family; the light of the room stays."""
    lo, k = s.get('black', 0.0), LIST['family']['black']
    g = (1 - k) / (1 - lo) if lo else 1.0
    return g, (k - lo * g if lo else 0.0)


def toe(y):
    """Blacks run out softly: the display is never blacker than film."""
    t = LIST['family']['toe']
    return np.maximum(y, t + np.maximum(y, 0) / 2)


def finish(y, s, i, buf={}, part=None):
    """Grain of the family, a little less in the darks and in the lights, and 8 bit. part: (x, y, height, width) when y is only a piece of a
    picture of this height and width; x and y are multiples of four."""
    h, w = y.shape[:2]
    lum = cv2.cvtColor(cv2.resize(y, (w // 4, h // 4), interpolation=cv2.INTER_NEAREST), cv2.COLOR_RGB2GRAY)
    lum = np.clip(cv2.GaussianBlur(lum, (0, 0), 1.0), 0, 1)
    k = cv2.resize((.55 + 1.8 * lum * (1 - lum)) * s.get('grain', LIST['family']['grain']), (w, h), interpolation=cv2.INTER_LINEAR)
    n = noise(part[2:] if part else (h, w), 1000 * (sum(map(ord, s['room'])) % 97) + i)
    n = cv2.multiply(np.ascontiguousarray(n[part[1]:part[1] + h, part[0]:part[0] + w]) if part else n, k, dst=k)
    buf['n'] = cv2.merge([n, n, n], dst=buf.get('n') if buf.get('n') is not None and buf['n'].shape == y.shape else None)
    cv2.add(y, buf['n'], dst=y)
    return cv2.convertScaleAbs(y, alpha=255)


def shot(name, o, only=None):
    s = load(name)
    w, h = s['size']
    take = P('video', f"{name}-{o.get('take', s['take'])}.mp4")
    ui = {k: json.load(open(P('ui', k + '.json'))) for k in clips(s, o)}
    still = plate(s)
    c, _ = card_in(s, still)
    ref = cv2.imread(P('start', name + '.png'))[..., ::-1].astype(np.float32) / 255
    first = real(next(frames(take, w, h, 1)))
    C, e0, e1 = colour_back(first, ref, c.box)
    print(name, 'take', o.get('take', s['take']), f"-> {', '.join(ui)}; colour of the first frame against the still {e0:.2f} -> {e1:.2f} levels", flush=True)
    count = int(cv2.VideoCapture(take).get(cv2.CAP_PROP_FRAME_COUNT))
    moves, light, drawn = follow(take, s, c, count)
    b = c.box
    O = np.array([[1, 0, b[0]], [0, 1, b[1]], [0, 0, 1.0]])
    local = lambda M: (np.linalg.inv(O) @ np.vstack([M, [0, 0, 1]]) @ O)[:2]  # noqa: E731
    warp = lambda v, M, back=False: cv2.warpAffine(v, local(M), (v.shape[1], v.shape[0]), flags=cv2.INTER_CUBIC | (cv2.WARP_INVERSE_MAP if back else 0), borderMode=cv2.BORDER_REPLICATE).reshape(v.shape)  # noqa: E731
    soft, mm = s.get('soft', .6), np.hypot(*(c.keys['A'] - c.keys['LEFT'])) / (77.27 - 9.7)
    off = comp.view.to_linear(c.picture(None, 0)[0])
    gain = (c.gain if c.gain is not None else np.ones_like(off)) * np.array(s.get('tone', [1, 1, 1]), np.float32)

    def exact(card, page, leds, lum):
        """The card with this page and these lights in the light of the room at this moment."""
        rgb, al = card.picture([(P('ui', f), k) for f, k in page if k > 0] or None, leds * s.get('lights', 2.4), s.get('bright', 1.6))
        glow = np.maximum(comp.view.to_linear(rgb) - off, 0)
        glow = glow + LIST['family']['bloom'] * (.6 * comp.blur(glow, .55 * mm) + .4 * comp.blur(glow, 2.2 * mm))   # lens
        return soften((np.clip(comp.view.to_srgb(off * gain * lum + glow), 0, 1), al), s.get('soft_card', .45))
    hand = fingers(take, s, c, C, moves, drawn, warp, count) if s.get('hands') else None
    over = rim(c, s, mm)
    out, ends = {}, {k: min(count, len(u['leds']), round((LIST['short'] if k in LIST['short']['clips'] else s)['until'] * FPS)) for k, u in ui.items()}
    if only is None:
        os.makedirs(OUT, exist_ok=True)
        for k in ui:
            out[k] = cardshot.writer(os.path.join(OUT, f"{k}-{s['ratio']}.mp4.part.mp4"), w, h, crf=int(o.get('crf', 12)))
    g, u = level(s)
    A = C * g                                                         # 8 bit of the take -> graded values in one step
    A[:, :3] /= 255
    A[:, 3] += u
    whole, shown = Joints(w, h), []
    e = [max(0, (b[0] - 32) // 4 * 4), max(0, (b[1] - 32) // 4 * 4), min(w, (b[2] + 35) // 4 * 4), min(h, (b[3] + 35) // 4 * 4)]

    def one(i, f, card, buf):
        """One picture of the take as it stands in every clip of the shot: {clip: 8 bit}."""
        z, done = cv2.transform(f, A), {}
        if soft:
            z = cv2.GaussianBlur(z, (0, 0), soft, dst=z)
        lum = light[i]
        if hand:                                                      # shadows of the fingers on the exact case
            lum = lum * cv2.resize(hand[1][i], (b[2] - b[0], b[3] - b[1]), interpolation=cv2.INTER_LINEAR).astype(np.float32) / 200
        if over:
            pull(z, *over, M=moves[i])
        full = None
        for k in [k for k in ui if i < ends[k]]:
            rgb, al = exact(card, [ui[k]['pages'][i]], np.array(ui[k]['leds'][i]), lum)
            rgb = toe(rgb * g + u)
            if hand:
                al = al * (1 - real(hand[0][i])[..., None])
            rgb, al = np.clip(warp(rgb, moves[i]), 0, 1), np.clip(warp(al, moves[i]), 0, 1)
            y = z.copy() if full is None else z[e[1]:e[3], e[0]:e[2]].copy()       # the clips of a shot differ only where the card is
            v = y[b[1]:b[3], b[0]:b[2]] if full is None else y[b[1] - e[1]:b[3] - e[1], b[0] - e[0]:b[2] - e[0]]
            v[...] = v * (1 - al) + rgb * al
            if full is None:
                q = full = finish(y, s, i, buf)
            else:
                q, y = full.copy(), finish(y, s, i, {}, part=(e[0], e[1], h, w))
                q[b[1]:b[3], b[0]:b[2]] = y[b[1] - e[1]:b[3] - e[1], b[0] - e[0]:b[2] - e[0]]
            done[k] = q
        return done

    def keep(i, done):
        for k, q in done.items():
            if out:
                out[k].stdin.write(memoryview(np.ascontiguousarray(q)).cast('B'))
            else:
                shown.append((k, i, q))
        if out and i % 60 == 59:
            print('  ', i + 1, 'of', count, flush=True)
    noise((h, w), 0)
    own, line, fast = threading.local(), [], copy.copy(c)
    fast.ui = pages(c)

    def work(i, f):
        if not hasattr(own, 'buf'):
            own.buf = {}
        return one(i, f, fast, own.buf)
    with concurrent.futures.ThreadPoolExecutor(THREADS) as pool:
        for i, raw in enumerate(frames(take, w, h, max(ends.values()))):
            if only is not None and i not in only and not any(j - 2 <= i <= j for j in JOINTS):
                continue
            f = raw.astype(np.float32)
            whole(i, f)
            if only is not None and i not in only:
                continue
            line.append((i, pool.submit(work, i, f)))
            if len(line) > THREADS:
                n, q = line.pop(0)
                keep(n, q.result())
        for n, q in line:
            keep(n, q.result())
    for k, p in out.items():
        p.stdin.close()
        if p.wait():
            raise SystemExit('encoder failed')
        dest = os.path.join(OUT, f"{k}-{s['ratio']}.mp4")
        os.replace(dest + '.part.mp4', dest)
        print('  ->', os.path.basename(dest), ends[k], 'frames', f'{os.path.getsize(dest) / 1e6:.0f} MB', flush=True)
    return shown


def packed(path, w, h):
    """Frames of a file written by overseas_end.py --pack, values 0..1."""
    r = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', path, '-vf', 'scale=in_color_matrix=bt709:in_range=tv:flags=accurate_rnd+full_chroma_int+bicubic', '-pix_fmt', 'rgb48le', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
    while len(b := r.stdout.read(w * h * 6)) == w * h * 6:
        yield np.frombuffer(b, '<u2').reshape(h, w, 3).astype(np.float32) / 65535
    r.wait()


def end(ratio, o):
    """The last scene of both cuts (blender/overseas_end.py): the frames with the grain of the family, for each language with its own page."""
    w, h = SIZE[ratio]
    for cut in o.get('clip', 'end,end15').split(','):
        base, out, more = P('endf', f'{cut}-{ratio}'), {}, {}
        for l in LANGS:
            out[l] = cardshot.writer(os.path.join(OUT, f'{cut}-{l}-{ratio}.mp4.part.mp4'), w, h, crf=int(o.get('crf', 12)))
            if l != LANGS[0]:                                         # only the window of the display, from the first page that differs
                box = {int(k): v for k, v in json.load(open(f'{base}-{l}.json')).items()}
                more[l] = (box, min(box), packed(f'{base}-{l}.mkv', w, h))
        for i, z in enumerate(packed(base + '.mkv', w, h)):
            alike = None                                              # until the first page that differs, one picture for all
            for l in LANGS:
                y = z
                if l in more and i + 1 >= more[l][1]:
                    (x0, y0, x1, y1), piece = more[l][0][i + 1], next(more[l][2])
                    m = np.zeros((h, w), np.float32)
                    m[y0 + 3:y1 - 3, x0 + 3:x1 - 3] = 1
                    m = cv2.blur(m[y0:y1, x0:x1], (5, 5))[..., None]
                    y = z.copy()
                    y[y0:y1, x0:x1] = y[y0:y1, x0:x1] * (1 - m) + piece[y0:y1, x0:x1] * m
                done = alike if y is z and alike is not None else finish(np.ascontiguousarray(toe(y)), {'room': 'end'}, i).tobytes()
                alike = done if y is z else alike
                out[l].stdin.write(done)
        for l, p in out.items():
            p.stdin.close()
            if p.wait():
                raise SystemExit('encoder failed')
            f = os.path.join(OUT, f'{cut}-{l}-{ratio}.mp4')
            os.replace(f + '.part.mp4', f)
            print(os.path.basename(f), i + 1, 'frames', f'{os.path.getsize(f) / 1e6:.0f} MB', flush=True)


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fingers(take, s, c, C, moves, light, warp, count):
    """Fingers in front of the card, for every frame on the grid of the resting card: a matte, and the shadow that they throw
    on the case. Skin and nails are told from the case by colour (red against green, green against blue), across the outline
    of the card, so that nothing is lost where a finger comes in. The shadow is the ratio of the drawn and the exact case
    beside the fingers; with it the exact print stays readable right up to the finger."""
    b, w, h = c.box, *s['size']
    keep = P('look', os.path.basename(take)[:-4] + '-hands.npz')
    if os.path.exists(keep) and os.path.getmtime(keep) > os.path.getmtime(take):
        d = np.load(keep)
        return d['matte'], d['shade']
    lin, srgb = comp.view.to_linear, comp.view.to_srgb
    mm = np.hypot(*(c.keys['A'] - c.keys['LEFT'])) / (77.27 - 9.7)
    al = c.a[..., 0]
    off = (lin(c.picture(None, 0)[0]) * c.gain).astype(np.float32)
    ex = srgb(off).astype(np.float32)
    med = np.median(ex[al > .99], 0)
    disk = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))  # noqa: E731
    G = lambda v, r: cv2.GaussianBlur(v, (0, 0), r)  # noqa: E731
    plain = (np.abs(ex - G(ex, 3)).max(2) < .075) & (np.abs(np.log(ex.mean(2) + .02) - np.log(med.mean() + .02)) < .8) & (al > .97)
    plain = cv2.erode(plain.astype(np.uint8), disk(1))                # the case with its rounded edges, without keys, print and display
    yy, xx = np.mgrid[0:al.shape[0], 0:al.shape[1]].astype(np.float32)
    B = c.keys['B'] - [b[0], b[1]]
    free = np.hypot(xx - B[0], yy - B[1]) > 6.2 * mm                   # the red key beside the thumb
    M, R = [], []
    for i, z in enumerate(frames(take, w, h, count)):
        g = np.clip(warp(cv2.transform(real(z[b[1]:b[3], b[0]:b[2]]), C), moves[i], back=True), 0, 1)
        v = G(g, .8) + .03
        k = np.log(v[..., 0] / v[..., 1]) - .5 * np.log(v[..., 1] / v[..., 2])
        m = ramp(k, .105, .155) * (1 - ramp(k, .42, .55)) * (v.mean(2) > .13) * free
        m = cv2.morphologyEx((m > .5).astype(np.uint8), cv2.MORPH_OPEN, disk(2))
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, disk(5))
        m = (G(np.pad(m, 8, 'edge').astype(np.float32), 1.8)[8:-8, 8:-8] > .5).astype(np.uint8)
        n, lab, st, _ = cv2.connectedComponentsWithStats(m)
        ok = np.array([j > 0 and st[j, 4] > 6 * mm * mm and (al[lab == j] < .5).sum() > 12 * mm for j in range(n)], np.uint8)
        m = ok[lab]                                                    # a hand comes from outside
        n, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
        for j in range(1, n):                                          # nails and highlights inside a finger
            if st[j, 4] < 52 * mm * mm and m[cv2.dilate((lab == j).astype(np.uint8), disk(1)) > 0].mean() > .3:
                m[lab == j] = 1
        M.append(G(cv2.dilate(m.astype(np.float32), disk(1)), 1.0))
        o, q = (plain * (1 - cv2.dilate(m, disk(3)))).astype(np.float32)[..., None], off * light[i].astype(np.float32)
        gl = lin(g).astype(np.float32)
        near, far = ((G(gl * o, r) / np.maximum(G(q * o, r), 1e-5), np.clip(G(o, r) * 12, 0, 1)[..., None]) for r in (1.1 * mm, 3 * mm))
        r = near[0] * near[1] + (far[0] * far[1] + 1 - far[1]) * (1 - near[1])
        band = G(cv2.dilate(m.astype(np.float32), disk(int(5 * mm))), 2.2 * mm)[..., None]
        R.append(cv2.resize(1 + (np.clip(r, .25, 1.2) - 1) * band, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))

    def calm(v, sig):
        n = 3 * int(np.ceil(sig))
        k = np.exp(-.5 * (np.arange(-n, n + 1) / sig) ** 2)
        p = np.pad(v, ((n, n),) + ((0, 0),) * (v.ndim - 1), 'edge')
        return sum(x * p[j:j + len(v)] for j, x in enumerate((k / k.sum()).astype(np.float32)))
    M = np.array(M, np.float32)
    m = calm(M, 1.5)
    print(f'  fingers: {(m > .5).mean((1, 2)).min() * 100:.1f} to {(m > .5).mean((1, 2)).max() * 100:.1f} percent of the box, change from frame to frame '
          f'{np.abs(np.diff(M, axis=0)).mean() * 1000:.2f} -> {np.abs(np.diff(m, axis=0)).mean() * 1000:.2f} per mille', flush=True)
    d = (m * 255 + .5).astype(np.uint8), (calm(np.array(R, np.float32), 3) * 200 + .5).astype(np.uint8)
    np.savez_compressed(keep, matte=d[0], shade=d[1])
    return d


def sheet(name):
    """Contact sheet of a finished clip: twelve frames with their times, below them the card up close."""
    room, ratio = name.split('-')[0].removesuffix(LIST['short']['name']), name.rsplit('-', 1)[1]
    w, h = SIZE[ratio]
    if room == 'end':
        near = {'16x9': (830, 220, 1840, 850), '9x16': (60, 830, 1040, 1445)}[ratio]
    else:
        s = load(room + '-' + ratio)
        b = comp.Card(P(s['layers']), w, h, affine(s)).box
        cx, cy, r = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, .62 * (b[2] - b[0])
        near = [int(v) for v in (max(0, cx - r), max(0, cy - r * .72), min(w, cx + r), min(h, cy + r * .72))]
    cap = cv2.VideoCapture(os.path.join(OUT, name + '.mp4'))
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cols, tw = (4, 640) if ratio == '16x9' else (6, 420)
    big, small, W = [], [], cols * tw
    at = sorted({int(round(v)) for v in np.linspace(6, n - 7, 12)})
    close = [int(round(t * FPS)) for t in ((1.0, 1.25, 1.6, 4.0, 5.9) if room == 'end' else (1.0, 1.25, 1.42, 4.0, 5.5 if n < 9 * FPS else 9.0))]

    def tile(a, size, t):
        a = cv2.resize(a, size, interpolation=cv2.INTER_AREA if a.shape[1] > size[0] else cv2.INTER_CUBIC)
        col = (40, 40, 40) if a[8:34, 10:100].mean() > 130 else (255, 255, 255)
        cv2.putText(a, f'{t:.2f} s', (12, 28), cv2.FONT_HERSHEY_SIMPLEX, .65, col, 1, cv2.LINE_AA)
        return a
    cw = W // len(close)
    ch = int(cw * (near[3] - near[1]) / (near[2] - near[0]))
    for i in range(n):
        if not cap.grab():
            break
        if i in at or i in close:
            a = cap.retrieve()[1]
            if i in at:
                big.append(tile(a, (tw, tw * h // w), i / FPS))
            if i in close:
                small.append(tile(a[near[1]:near[3], near[0]:near[2]], (cw, ch), i / FPS))
    rows = [np.hstack(big[j:j + cols]) for j in range(0, 12, cols)]
    row = np.hstack(small)
    rows.append(np.pad(row, ((0, 0), (0, W - row.shape[1]), (0, 0))))
    cv2.imwrite(os.path.join(OUT, name + '.jpg'), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(name + '.jpg', n, 'frames', f'{n / FPS:.2f} s', flush=True)


def main():
    what, names = sys.argv[1], [x for x in sys.argv[2:] if not x.startswith('--')]
    o = dict(x[2:].split('=', 1) for x in sys.argv[2:] if x.startswith('--') and '=' in x)
    for n in names:
        if what == 'glass':
            glass(n)
        elif what == 'start':
            start(n)
        elif what == 'shot':
            shot(n, o)
        elif what == 'end':
            end(n, o)
        elif what == 'sheet':
            sheet(n)
        elif what == 'still':
            os.makedirs(P('look'), exist_ok=True)
            for k, i, q in shot(n, o, {int(round(float(t) * FPS)) for t in o.get('t', '4').split(',')}):
                cv2.imwrite(P('look', f"{k}-{n.rsplit('-', 1)[1]}-{i / FPS:05.2f}.png"), q[..., ::-1])


if __name__ == '__main__':
    main()
