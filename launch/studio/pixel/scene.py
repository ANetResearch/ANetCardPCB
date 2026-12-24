"""Pixel scenes for the films: drawn on a canvas of 320 x 180 or 180 x 320 real pixels, enlarged six times without smoothing.

    python3 scene.py house <folder with px-*.png> <out folder> [--lang=zh,en] [--ratio=16x9,9x16] [--still=1.2]

One function per scene returns the picture for a time in seconds. Text uses Fusion Pixel 12 px (LAUNCH_PIXEL_FONT).
"""
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

FPS = 24
INK, PAPER, DIM, RED, GOLD = (27, 25, 32), (240, 228, 203), (150, 138, 128), (176, 58, 66), (250, 206, 110)
FONT = None


def font():
    global FONT
    FONT = FONT or ImageFont.truetype(os.environ['LAUNCH_PIXEL_FONT'], 12)
    return FONT


class Canvas:
    def __init__(self, a):
        self.im = Image.fromarray(a.copy())
        self.d = ImageDraw.Draw(self.im)
        self.d.fontmode = '1'

    def text(self, x, y, s, c=PAPER, shadow=None):
        if shadow:
            self.d.text((x + 1, y + 1), s, c if shadow is True else shadow, font=font())
        self.d.text((x, y), s, c, font=font())

    def width(self, s):
        return int(self.d.textlength(s, font=font()))

    def rect(self, x, y, w, h, c):
        self.d.rectangle((x, y, x + w - 1, y + h - 1), c)

    def box(self, x, y, w, h, cut=6):
        """Dialogue box with the cut upper left corner of the card."""
        p = lambda k: [(x + cut + k // 2, y + k), (x + w - 2 - k, y + k), (x + w - 1 - k, y + 1 + k), (x + w - 1 - k, y + h - 2 - k), (x + w - 2 - k, y + h - 1 - k), (x + 1 + k, y + h - 1 - k), (x + k, y + h - 2 - k), (x + k, y + cut + k // 2)]  # noqa: E731
        self.d.polygon(p(0), INK)
        self.d.polygon(p(1), PAPER)
        self.d.polygon(p(2), INK)

    def cursor(self, x, y, c=PAPER):
        for i in range(4):
            self.d.line((x + i, y + i, x + i, y + 6 - i), c)

    def array(self):
        return np.asarray(self.im)


def bob(a, x0, y0, x1, waist, down):
    """Breathing of a standing figure: everything above the waist sinks by one pixel."""
    if down:
        a[y0 + 1:waist + 1, x0:x1] = a[y0:waist, x0:x1].copy()


def typed(s, t, rate=16):
    return s[:max(0, int(t * rate))]


def fix(a, edits):
    for x, y, w, h, c in edits:
        a[y:y + h, x:x + w] = c


# ---- scenes --------------------------------------------------------------------------------------------------------------
SKIN = (240, 168, 110)
HOUSE = {
    '16x9': dict(file='px-house.png', girl=(147, 109, 167, 137), boy=(168, 116, 185, 140), lamp=(203, 125, 9, 7), stars=((271, 8), (286, 26)), box=(56, 151, 208, 24), leaf=(196, 60, 150),
                 fix=[(156, 117, 8, 3, SKIN), (159, 117, 1, 2, INK), (163, 117, 1, 2, INK)]),
    '9x16': dict(file='px-house-up.png', girl=(94, 232, 112, 258), boy=(113, 238, 128, 260), lamp=(136, 246, 9, 7), stars=((104, 46), (128, 67)), box=(14, 92, 152, 42), leaf=(134, 176, 264)),
}
TEXT = {'zh': dict(ask='要保存吗？', yes='是', no='否', done='已存档。'), 'en': dict(ask='Save this?', yes='Yes', no='No', done='Saved.')}


def house(t, src, ratio, lang, length=3.3334):
    """1995: "Save this?" - the cursor stands on Yes, the key is pressed at 2.44 s, five lights fill up with the save sound."""
    H, T = HOUSE[ratio], TEXT[lang]
    a = np.asarray(Image.open(os.path.join(src, H['file'])).convert('RGB')).copy()
    fix(a, H.get('fix', []))
    press = 2.44
    g, b = H['girl'], H['boy']
    if t < press or t > press + .55:
        bob(a, *g, int(t / .42) % 2 == 1)
        bob(a, *b, int((t + .2) / .42) % 2 == 1)
    else:                                                   # a small jump of joy
        k = 2 if t < press + .28 else 1
        for (x0, y0, x1, w) in (g, b):
            foot = w + (16 if ratio == '16x9' else 12)
            a[y0 - k:foot - k, x0:x1] = a[y0:foot, x0:x1].copy()
    if int(t / .3) % 3 == 0:                                # the lantern flickers, the stars twinkle
        x, y, w, h = H['lamp']
        q = a[y:y + h, x:x + w].astype(int)
        m = q.sum(2) > 560
        q[m] = np.minimum(q[m] + [4, 18, 40], 255)
        a[y:y + h, x:x + w] = q
    for i, (x, y) in enumerate(H['stars']):
        if int(t / .5 + i) % 2:
            q = a[y - 2:y + 4, x - 3:x + 4]
            sky = q[0, 0].copy()
            m = q.astype(int).sum(2) > 560
            q[m] = (sky.astype(int) + 60).clip(0, 255)
    lx, y0, y1 = H['leaf']                                  # one leaf of the persimmon tree
    ly = y0 + (y1 - y0) * (t / length)
    if ly < y1 - 2:
        x = int(lx + 5 * np.sin(t * 2.6))
        a[int(ly):int(ly) + 2, x:x + 2] = (214, 116, 66) if int(t * 6) % 2 else (176, 84, 58)
    c = Canvas(a)
    x, y, w, h = H['box']
    if t > .25:
        if t < .33:                                         # the box opens
            c.box(x + w // 4, y + h // 4, w // 2, h // 2, 3)
        else:
            c.box(x, y, w, h)
            two = ratio != '16x9'
            tx, ty = x + 11, y + (4 if not two else 5)
            if t < press + .10:
                c.text(tx, ty, typed(T['ask'], t - .38, 14))
                if t > 1.15:
                    ry = ty if not two else ty + 16
                    n = x + w - 12 - c.width(T['no'])
                    s = n - 22 - c.width(T['yes'])
                    on = t > press - .02
                    if on or int((t - 1.15) / .28) % 2 == 0 or t < 1.5:
                        c.cursor(s - 8, ry + 4, GOLD if on else PAPER)
                    c.text(s, ry, T['yes'], GOLD if on else PAPER)
                    c.text(n, ry, T['no'], DIM)
            else:
                c.text(tx, ty + (0 if not two else 8), T['done'])
                k = int((t - press - .06) / .0525) + 1       # the five lights of the card
                for i in range(5):
                    X = x + w - 12 - 5 * 9 + i * 9
                    c.rect(X, ty + 5 + (0 if not two else 8), 5, 5, PAPER if i < k else (74, 68, 72))
    return c.array()


SCENES = {'house': (house, 3.5)}


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict(x[2:].split('=', 1) for x in sys.argv[1:] if x.startswith('--'))
    name, src, out = a
    f, seconds = SCENES[name]
    os.makedirs(out, exist_ok=True)
    for ratio in o.get('ratio', '16x9,9x16').split(','):
        for lang in o.get('lang', 'zh,en').split(','):
            if 'still' in o:
                for t in o['still'].split(','):
                    im = Image.fromarray(f(float(t), src, ratio, lang))
                    im.resize((im.width * 6, im.height * 6), 0).save(os.path.join(out, f'{name}-{ratio}-{lang}-{t}.png'))
                continue
            w, h = (1920, 1080) if ratio == '16x9' else (1080, 1920)
            p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p',
                                  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '6', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', os.path.join(out, f'{name}-{ratio}-{lang}.mp4')], stdin=subprocess.PIPE)
            for i in range(round(seconds * FPS)):
                p.stdin.write(np.repeat(np.repeat(f(i / FPS, src, ratio, lang), 6, 0), 6, 1).tobytes())
            p.stdin.close()
            p.wait()
            print(name, ratio, lang)


if __name__ == '__main__':
    main()
