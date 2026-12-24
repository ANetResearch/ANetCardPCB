"""Small movements for the pixel scenes of the life cards: steam, rain, candlelight, drifting willow fluff, a father who waves.

    frame(name, t) -> uint8 array (128, 204, 3)       name: a scene of page/maker/scenes, t in seconds
    python3 memories.py <out folder> [scene ...]      a contact sheet of eight moments for each scene

Everything moves in whole pixels and in colours of the picture, eight pictures a second. Nothing is moved that would leave a
hole: overlays are drawn on top, lights change brightness in two or three steps inside a round, dithered reach.
"""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SCENES = os.path.join(HERE, '..', '..', 'page', 'maker', 'scenes')
FPS = 8
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
_cache = {}


def base(name):
    if name not in _cache:
        f = os.path.join(os.environ.get('SCENES_DIR', SCENES), name + '.png')
        try:
            from PIL import Image
            _cache[name] = np.array(Image.open(f).convert('RGB'))
        except ImportError:                                    # Blender's own Python
            import OpenImageIO as oiio
            _cache[name] = np.array(oiio.ImageBuf(f).get_pixels(oiio.UINT8))[..., :3]
    return _cache[name].copy()


def dither(x, y):
    return BAYER[y % 4, x % 4]


def put(a, x, y, c, k=1.0, only=None):
    """One pixel; k below 1 thins it out by dithering; only: allowed ground (function of the colour below)."""
    if 0 <= x < a.shape[1] and 0 <= y < a.shape[0] and k > dither(x, y) and (only is None or only(a[y, x])):
        a[y, x] = c


def rng(*k):
    return np.random.default_rng([sum(ord(c) * 31 ** i for i, c in enumerate(str(q))) % (2 ** 31) for q in k])


def steam(a, n, x, y, h=22, color=(244, 236, 220), strands=2, wide=3.0, speed=.55, seed=0):
    """Wisps that rise from (x, y); denser below, thinner above."""
    for s in range(strands):
        g = rng('steam', seed, s)
        p, w = g.uniform(0, 6.3), g.uniform(.7, 1.3)
        for i in range(h):
            q = i / h
            up = i + (n * speed * 2) % 2
            sway = np.sin((up * .33 - n * speed * .7) * w + p) * wide * (.25 + q)
            gap = np.sin(up * .55 - n * speed * 1.15 + p * 2) > -.35
            if gap:
                put(a, int(round(x + (s - (strands - 1) / 2) * 4 + sway)), y - i, color, (1 - q) ** 1.1 * .95)


def rain(a, n, box, ground, color, count=26, slant=0, speed=5, long=3, seed=0):
    """Short falling strokes behind a window: drawn only where the ground colour passes."""
    x0, y0, x1, y1 = box
    g = rng('rain', seed)
    for _ in range(count):
        x, y, v = int(g.integers(x0, x1)), int(g.integers(0, y1 - y0)), speed + int(g.integers(0, 3))
        for i in range(long):
            yy = y0 + (y + n * v + i) % (y1 - y0)
            put(a, x + (slant * i) // 2, yy, color, 1, ground)


def glow(a, n, x, y, r, k=.10, seed=0, warm=(1.0, .86, .62)):
    """Candle or lamp: the light around it breathes in three steps."""
    g = rng('glow', seed, n)
    v = k * [0, .5, 1, .6, .9, .2, .7, 1][(n + int(g.integers(0, 3))) % 8]
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    d = np.sqrt((xx - x) ** 2 + ((yy - y) * 1.15) ** 2) / r
    lit = (1 - d) > np.tile(BAYER, (a.shape[0] // 4 + 1, a.shape[1] // 4 + 1))[:a.shape[0], :a.shape[1]] * .55
    m = np.where(lit & (d < 1), v, 0)[..., None] * np.array(warm)
    a[:] = np.clip(a * (1 + m), 0, 255).astype(np.uint8)


def flame(a, n, x, y, h=5, seed=0):
    """A flame of a few pixels above the wick at (x, y)."""
    g = rng('flame', seed, n)
    lean, tall = int(g.integers(-1, 2)), h + int(g.integers(-1, 2))
    for i in range(tall):
        c = (255, 246, 214) if i < tall * .45 else (247, 206, 112) if i < tall * .8 else (232, 150, 74)
        put(a, x + (lean if i > tall * .55 else 0), y - i, c)
        if i < tall * .5:
            put(a, x + 1, y - i, (247, 206, 112))


def drift(a, n, count, box, color, seed=0, v=(.9, .28), ground=None, size=1):
    """Willow fluff or dust in the light: slow, never in step."""
    x0, y0, x1, y1 = box
    g = rng('drift', seed)
    for _ in range(count):
        x, y, p, s = g.uniform(0, x1 - x0), g.uniform(0, y1 - y0), g.uniform(0, 6.3), g.uniform(.6, 1.4)
        xx = x0 + (x + n * v[0] * s) % (x1 - x0)
        yy = y0 + (y + n * v[1] * s + np.sin(n * .22 * s + p) * 2.5) % (y1 - y0)
        for i in range(size):
            put(a, int(xx) + i, int(yy), color, 1, ground)


def shimmer(a, n, box, ground, color, density=.10, seed=0, hold=3):
    """Reflections: single pixels of the ground light up for a moment."""
    x0, y0, x1, y1 = box
    g = rng('shimmer', seed, n // hold)
    for _ in range(int((x1 - x0) * (y1 - y0) * density)):
        put(a, int(g.integers(x0, x1)), int(g.integers(y0, y1)), color, 1, ground)


def nudge(a, box, dx, dy, mask):
    """Moves the pixels of an object by one step and closes the gap with the neighbour behind it."""
    x0, y0, x1, y1 = box
    p = a[y0:y1, x0:x1].copy()
    m = mask(p)
    q = p.copy()
    fill = np.roll(p, (-dy if dy else 0, -dx if dx else 0), (0, 1))
    hole = m & ~np.roll(m, (dy, dx), (0, 1))
    q[hole] = np.where(mask(fill)[..., None], p, np.roll(p, (dy * -1, dx * -1), (0, 1)))[hole]
    r, s = np.roll(p, (dy, dx), (0, 1)), np.roll(m, (dy, dx), (0, 1))
    q[s] = r[s]
    a[y0:y1, x0:x1] = q


lum = lambda c: float(c[0]) * .3 + float(c[1]) * .59 + float(c[2]) * .11                              # noqa: E731
blue = lambda c: int(c[2]) > int(c[0]) + 8                                                            # noqa: E731
dark = lambda c: lum(c) < 120                                                                         # noqa: E731


def wave(a, n):
    """The father at the end of the lane: he lifts the arm on the right and waves, one pixel to and fro."""
    shirt, skin, wall = (246, 240, 228), (242, 185, 106), (159, 133, 118)
    for y in range(66, 70):                                    # the hanging arm gives way to the wall behind it
        a[y, 22] = (178, 148, 130) if y % 2 else wall
    for x, y in ((22, 63), (22, 62), (23, 61)):
        a[y, x] = shirt
    k = (n // 3) % 2                                           # the hand goes to and fro about 1.3 times a second
    for x, y in ((23 + k, 60), (23 + 2 * k, 59), (23 + 2 * k, 58)):
        a[y, x] = skin


def frame(name, t):
    n = int(t * FPS + 1e-6)
    a = base(name)
    if name == 'bike':
        drift(a, n, 22, (0, 0, 204, 112), (252, 248, 238), seed=1, v=(-.8, .22))
        drift(a, n, 9, (30, 20, 190, 120), (252, 248, 238), seed=2, v=(-1.2, .30), size=2)
        if t > 3.0:                                                                                   # she looks back, he waves
            wave(a, n)
    elif name == 'summer-night':
        glow(a, n, 92, 100, 62, .16, 1)
        flame(a, n, 92, 105, 5, 1)
        for i, (x, y) in enumerate([(110, 12), (133, 22), (151, 8), (172, 17), (124, 31)]):          # stars
            if (n // 5 + i * 3) % 7 not in (0, 1):
                put(a, x, y, (224, 226, 240) if (n // 5 + i) % 3 else (150, 164, 206), 1, blue)
        if (n // 4) % 2:                                                                              # the fan
            nudge(a, (82, 57, 110, 80), 0, 1, lambda p: (p[..., 0] > 200) & (p[..., 1] > 120) & (p[..., 2] < 150))
    elif name == 'noodles':
        steam(a, n, 178, 52, 34, (226, 214, 196), 2, 3.4, seed=1)
        steam(a, n, 104, 86, 20, (250, 240, 222), 2, 2.4, .5, seed=2)
    elif name == 'cardigan':
        glow(a, n // 3, 193, 10, 26, .10, 2)
        shimmer(a, n, (176, 34, 204, 52), lambda c: lum(c) < 110 and blue(c), (246, 214, 140), .012, 3, hold=9)
        drift(a, n, 5, (84, 20, 176, 100), (196, 128, 70), seed=5, v=(-.5, .75))
        glow(a, n // 6, 24, 60, 60, .04, 6)
    elif name == 'addressbook':
        steam(a, n, 35, 57, 30, (252, 244, 228), 2, 3.0, .45, seed=3)
        drift(a, n, 14, (40, 6, 120, 74), (252, 236, 196), seed=4, v=(.35, -.14), ground=lambda c: lum(c) < 165)
    elif name == 'dishes':
        rain(a, n, (91, 5, 178, 39), lambda c: blue(c), (164, 178, 206), 34, 0, 5, 3, 7)
        steam(a, n, 110, 74, 16, (244, 238, 226), 2, 2.4, .5, seed=5)
    elif name == 'dog':
        drift(a, n, 10, (0, 96, 204, 126), (250, 244, 226), seed=8, v=(-3.4, .0))
        if (n // 2) % 3 == 0:                                                                         # the wind in his coat
            nudge(a, (32, 50, 56, 68), -1, 0, lambda p: (p[..., 0] > 205) & (p[..., 1] > 190) & (p[..., 2] > 160))
        drift(a, n, 6, (0, 4, 204, 60), (238, 236, 228), seed=9, v=(-2.2, .1), size=2)
    elif name == 'candles':
        glow(a, n, 112, 84, 70, .22, 11)
        flame(a, n, 107, 83, 4, 12)
        flame(a, n, 115, 75, 4, 13)
        rain(a, n, (84, 6, 160, 48), lambda c: blue(c) and lum(c) > 26, (120, 140, 190), 12, 1, 4, 2, 14)
    elif name == 'race':
        for i in range(0, 204, 9):                                                                    # the bunting moves in the wind
            if (n // 2 + i) % 4 == 0:
                nudge(a, (i, 44, min(i + 7, 204), 53), 0, 1, lambda p: (p.max(-1).astype(int) - p.min(-1) > 70) & (p[..., 0] > 150))
        drift(a, n, 12, (0, 50, 204, 124), (206, 208, 120), seed=15, v=(1.6, .35), ground=lambda c: int(c[1]) > int(c[2]) + 40)
    elif name == 'paypacket':
        glow(a, n // 2, 56, 10, 34, .10, 16)
        shimmer(a, n, (0, 96, 84, 128), lambda c: lum(c) < 130, (248, 206, 120), .012, 17, 3)
        steam(a, n, 12, 14, 14, (176, 170, 178), 2, 4.5, .35, seed=18)
        rain(a, n, (0, 20, 84, 126), lambda c: lum(c) < 96, (140, 150, 184), 16, 0, 6, 2, 19)
    elif name == 'leaving':
        drift(a, n, 9, (60, 8, 204, 96), (222, 196, 92), seed=20, v=(-.7, .6))
        if (n // 3) % 2:                                                                              # she waves
            nudge(a, (52, 60, 63, 73), 1, 0, lambda p: (p[..., 0] > 190) & (p[..., 1] > 120) & (p[..., 2] < 160))
    elif name == 'tuesday':
        steam(a, n, 21, 58, 18, (246, 240, 230), 2, 2.6, .6, seed=21)
        steam(a, n, 98, 82, 12, (250, 244, 232), 1, 1.8, .5, seed=22)
        rain(a, n, (92, 4, 190, 66), lambda c: blue(c), (214, 220, 236), 34, 0, 5, 3, 23)
    return a


if __name__ == '__main__':
    from PIL import Image
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or ['bike', 'summer-night', 'noodles', 'cardigan', 'addressbook', 'dishes', 'paypacket', 'candles', 'dog', 'leaving', 'race', 'tuesday']:
        k = [Image.fromarray(frame(name, i * .25)).resize((612, 384), Image.NEAREST) for i in range(4)]
        w = Image.new('RGB', (612 * 2 + 6, 384 * 2 + 6))
        for i, p in enumerate(k):
            w.paste(p, ((i % 2) * 618, (i // 2) * 390))
        w.save(os.path.join(out, name + '.png'))
        print(name)
