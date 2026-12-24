"""Pictures of the campaign page, cut from the finished posters and stills.

    source ../../studio/env.sh; python3 make.py [name ...]

hero-<lang>     the photograph of the key visual (poster key-song, 16:9: the left 63.5 % of the sheet, with its label and cut corner)
slot-1 ... 4    the four years of the main film, one camera; slot-3b is the empty table; slot-4-<lang> holds the exact card
make-1 ... 3    how a picture is made: layout in true scale, generated scene with the place of the card left free, exact card
Every file carries the record on generated content (../../media/index.py), except make-1, which is a rendering.
The outline of the card comes from its render layer; reading that needs OpenImageIO, which Blender's own Python has: name it in
LAUNCH_BPY (<blender>/5.2/python/bin/python3.13, with OpenCV on the path of LAUNCH_BPY_PATH).
"""
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'media'))
import index  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

G, OUT = os.environ['LAUNCH_ROOT'], os.environ['LAUNCH_OUT']
CREAM = (233, 226, 211)
OUTLINE = """
import json, sys
import cv2, numpy as np
sys.path.insert(0, sys.argv[1])
import comp
g, out, w, h = sys.argv[2], sys.argv[3], 2048, 1152
c = comp.Card(g + '/lay2/lean-16x9', w, h, align=dict(json.load(open(g + '/r2/lean-16x9-align.json')), width=1920))
a = np.zeros((h, w), np.float32)
a[c.box[1]:c.box[3], c.box[0]:c.box[2]] = c.a[..., 0]
cv2.imwrite(out, np.uint8(a * 255))
"""


def save(a, name, w, q=80, ai=True, kinds=('webp',)):
    a = a.convert('RGB')
    if a.width > w:
        a = a.resize((w, round(a.height * w / a.width)), Image.LANCZOS)
    more = dict(xmp=index.xmp('page-' + name)) if ai else {}
    for k in kinds:
        f = os.path.join(HERE, f'{name}.{k}')
        a.save(f, **(dict(quality=q, method=6) if k == 'webp' else dict(quality=q - 18, speed=4) if k == 'avif' else dict(quality=q + 2, optimize=True, progressive=True)), **more)
        print(os.path.basename(f), a.size, os.path.getsize(f) // 1000, 'KB', flush=True)


def hero():
    for lang in ('zh', 'en'):
        a = Image.open(f'{OUT}/posters/key/key-song-{lang}-16x9.png')
        save(a.crop((0, 0, round(a.width * .635), a.height)), 'hero-' + lang, 1720, 80, kinds=('avif', 'jpg'))


def slots():
    for n, f in (('1', 'plates/y1988-16x9.png'), ('2', 'plates/y1995-16x9.png'), ('3', 'plates/y2003b-16x9.png'), ('3b', 'plates/empty-16x9.png')):
        save(Image.open(f'{G}/{f}'), 'slot-' + n, 1600, 78)
    for lang in ('zh', 'en'):
        save(Image.open(f'{G}/stills/sing-16x9-{lang}.png'), 'slot-4-' + lang, 1600, 78)


def make():
    a = Image.open(f'{G}/r2/lean-16x9-ref.jpg')
    save(a, 'make-1', 1400, 80, ai=False)
    b = Image.open(f'{G}/plates/t-lean-16x9.png').convert('RGB')
    with tempfile.TemporaryDirectory() as t:
        subprocess.run([os.environ['LAUNCH_BPY'], '-c', OUTLINE, os.path.join(HERE, '..', '..', 'studio', 'film'), G, t + '/a.png'], check=True,
                       env=dict(os.environ, PYTHONPATH=os.environ.get('LAUNCH_BPY_PATH', '')))
        alpha = np.asarray(Image.open(t + '/a.png'), np.float32)[..., None] / 255
    x = np.asarray(b, np.float32)
    save(Image.fromarray(np.uint8(np.clip(x * (1 - alpha) + np.float32(CREAM) * alpha, 0, 255))), 'make-2', 1400, 78)
    for lang in ('zh', 'en'):
        save(Image.open(f'{G}/stills/lean-16x9-{lang}.png'), 'make-3-' + lang, 1400, 78)


if __name__ == '__main__':
    for n in sys.argv[1:] or ('hero', 'slots', 'make'):
        globals()[n]()
