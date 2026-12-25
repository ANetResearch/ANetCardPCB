"""Header picture of the mails, last step: size, floor, JPEG.

    python3 finish.py header.png ../header.jpg [--floor d7d2cf] [--kb 90]

The mail is one studio: the words stand on the floor on which the card stands. So the floor in front of the card runs into the
one even tone that is the ground of the mail (FLOOR in template.mjs): it is the floor's own tone in the middle of the lower edge,
and the light of the lamp, five levels more at the right and five less at the left, fades out toward it. Card and shadow are not
touched. The only other change is the glare of the lit windows: a camera sees a faint light around them.
"""
import argparse
import io

import numpy as np
from PIL import Image, ImageFilter

p = argparse.ArgumentParser()
p.add_argument('picture')
p.add_argument('out')
p.add_argument('--floor', default='d7d2cf')
p.add_argument('--size', default='1200x600')
p.add_argument('--glare', type=float, default=.7)
p.add_argument('--kb', type=float, default=90)
a = p.parse_args()

# Where the floor begins to run into the even tone: shares of the height over shares of the width, below the card and its shadow.
START = [(0, .84), (.28, .90), (.34, .90), (.80, .84), (.88, .77), (1, .70)]

w, h = map(int, a.size.split('x'))
img = Image.open(a.picture).convert('RGB').resize((w, h), Image.LANCZOS)
rgb = np.asarray(img).astype(np.float64) / 255
floor = np.array([int(a.floor[i:i + 2], 16) for i in (0, 2, 4)]) / 255
lin = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)                          # noqa: E731
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.clip(v, 0, None) ** (1 / 2.4) - .055)      # noqa: E731
light = lin(rgb)

lit = (rgb.min(2) > .975).astype(np.float64)                    # the lit windows are the only pure white of the picture
soft = lambda r: np.asarray(Image.fromarray((lit * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r * w / 1200))).astype(np.float64) / 255      # noqa: E731
light += a.glare * (.55 * soft(5) + .45 * soft(14))[..., None] * lin(np.array([1.0, .975, .93]))

start = np.interp((np.arange(w) + .5) / w, *zip(*START))[None, :]
k = np.clip(((np.arange(h)[:, None] + .5) / h - start) / (1 - 2 / h - start), 0, 1)
k = (k * k * k * (k * (6 * k - 15) + 10))[..., None]            # no visible beginning, and the last two rows are the tone itself
mixed = srgb(light * (1 - k) + lin(floor) * k)
noise = (np.random.default_rng(57).random((h, w, 1)) - .5) * (k < 1)      # half a step: no bands in the long gradients
pic = Image.fromarray(np.clip(np.round(mixed * 255 + noise), 0, 255).astype(np.uint8))
for q in range(94, 40, -1):
    f = io.BytesIO()
    pic.save(f, 'JPEG', quality=q, subsampling='4:4:4', optimize=True, progressive=True)
    if f.tell() <= a.kb * 1000:
        break
with open(a.out, 'wb') as o:
    o.write(f.getvalue())
last = np.asarray(Image.open(a.out).convert('RGB'))[-1].astype(int)
print(f'{a.out}: {w} x {h}, quality {q}, {f.tell()} bytes; last row off the floor by at most {np.abs(last - np.round(floor * 255).astype(int)).max()} of 255')
