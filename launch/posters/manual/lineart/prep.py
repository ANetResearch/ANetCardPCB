"""Prepare the pictures of the booklet from the Blender passes and the firmware pages.

    python3 prep.py ui   <ui root> <art dir>            firmware pages in two inks (ink, wine) on paper
    python3 prep.py uim  <raw dir> <art dir>            the same for the pages that ui.mjs draws for the booklet
    python3 prep.py lines <render dir> <art dir> name...   Freestyle lines -> ink lines on transparent ground
    python3 prep.py masks <render dir> <art dir> name...   flat colour pass -> one alpha mask per part group
    python3 prep.py copy  <render dir> <art dir> name...   screen passes and json files
    python3 prep.py tints - <art dir>                       masks as flat tints of the two inks, for the PDF
    python3 prep.py symbols <geometry.json> <art dir>       rear cross light, window of the case

Two inks only: ink #17181B and wine #8E2643; paper is the cream of the poster family, #E9E2D3.
"""
import json
import os
import shutil
import sys

import numpy as np
from PIL import Image

INK, WINE, PAPER = np.array([23, 24, 27.]), np.array([142, 38, 67.]), np.array([233, 226, 211.])


def duotone(src, dst):
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float64)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    out = INK + (PAPER - INK) * lum[..., None]
    red = np.clip((r - np.maximum(g, b) - 60) / 90, 0, 1)            # the red dot of the recorder and similar marks
    out = out * (1 - red[..., None]) + WINE * red[..., None]
    Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8)).save(dst, optimize=True)


UI = {   # name: page of firmware 0.6.2 (drawn again in studio/ui), from the film material
    'rec-run': 'rec3/0000.png', 'saved': 'saved.png',
}
UIM = {  # name: page drawn by ui.mjs for the booklet (focus on Mark after the start, countdown without a jump)
    'rec-start': 'm-rec-start.png', 'ask': 'm-ask.png', 'ask-allow': 'm-ask-allow.png', 'ask-sent': 'm-ask-sent.png',
}


def lines(src, dst, min_area=40):
    import cv2
    a = np.asarray(Image.open(src).convert('L')).astype(np.float64)
    alpha = np.clip((255 - a) * 1.12, 0, 255)
    # specks: tiny closed details of the meshes that read as dirt at print size
    n, lab, st, _ = cv2.connectedComponentsWithStats((alpha > 60).astype(np.uint8), 8)
    small = np.zeros(n, bool)
    small[1:] = (st[1:, cv2.CC_STAT_AREA] < min_area) & (np.maximum(st[1:, cv2.CC_STAT_WIDTH], st[1:, cv2.CC_STAT_HEIGHT]) < 14)
    alpha[small[lab]] = 0
    rgba = np.zeros(a.shape + (4,), np.uint8)
    rgba[..., :3] = INK.astype(np.uint8)
    rgba[..., 3] = alpha.astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(dst, optimize=True)


GROUPS = {'ab': [(255, 0, 0), (200, 0, 0)], 'a': [(255, 0, 0)], 'b': [(200, 0, 0)], 'dpad': [(0, 255, 0)], 'ss': [(255, 255, 0)],
          'lens': [(0, 0, 255), (0, 0, 160)], 'bezel': [(0, 128, 255)], 'pipes': [(0, 255, 255), (0, 160, 160)],
          'slider': [(255, 0, 255)], 'tf': [(255, 128, 128)], 'screws': [(128, 64, 0)], 'card': None}


def masks(src, dst_base):
    a = np.asarray(Image.open(src).convert('RGBA')).astype(np.int32)
    rgb, al = a[..., :3], a[..., 3]
    for g, cols in GROUPS.items():
        if cols is None:
            m = al > 127
        else:
            m = np.zeros(al.shape, bool)
            for c in cols:
                m |= (np.abs(rgb - np.array(c)).max(-1) < 24) & (al > 127)
        if not m.any():
            continue
        out = np.zeros(al.shape + (4,), np.uint8)
        out[..., :3] = 255
        out[..., 3] = m * 255
        Image.fromarray(out, 'RGBA').save(f'{dst_base}-m-{g}.png', optimize=True)


TINT = {'w100': (WINE, 1.0), 'w50': (WINE, .5), 'k20': (INK, .2)}   # flat tints for print (the PDF): spot colour and share


def tints(art):
    """Every mask as flat tints of the spot colours; the A6 PDF uses these instead of masked dot screens."""
    import glob
    for f in sorted(glob.glob(os.path.join(art, '*-m-*.png'))):
        if f.rsplit('-', 1)[-1][:-4] in TINT:
            continue
        al = np.asarray(Image.open(f))[..., 3].astype(np.float64) / 255
        for k, (c, share) in TINT.items():
            out = np.zeros(al.shape + (4,), np.uint8)
            out[..., :3] = c.astype(np.uint8)
            out[..., 3] = np.round(al * share * 255).astype(np.uint8)
            Image.fromarray(out, 'RGBA').save(f[:-4] + '-' + k + '.png', optimize=True)


def symbols(geometry, art):
    """Rear cross light and the window of the case, from enclosure/<case>/geometry.json."""
    g = json.load(open(geometry))
    json.dump({'cross': g['symbols']['cross']['visible'], 'filament_w': g['params']['filament']['w'], 'opening': g['openings']['cut'],
               'lit_size': [32.35, 17.39]}, open(os.path.join(art, 'symbols.json'), 'w'))


if __name__ == '__main__':
    cmd, src, dst, *names = sys.argv[1:]
    os.makedirs(dst, exist_ok=True)
    if cmd == 'tints':
        tints(dst)
    if cmd == 'symbols':
        symbols(src, dst)
    if cmd in ('ui', 'uim'):
        for lang in ('zh', 'en'):
            for k, f in (UI if cmd == 'ui' else UIM).items():
                duotone(os.path.join(src, *(['ui'] if cmd == 'uim' else []), lang, f), os.path.join(dst, f'ui-{k}-{lang}.png'))
    for n in names:
        if cmd == 'lines':
            lines(os.path.join(src, n + '-lines.png'), os.path.join(dst, n + '-lines.png'))
        elif cmd == 'masks':
            masks(os.path.join(src, n + '-mask.png'), os.path.join(dst, n))
        elif cmd == 'copy':
            f = os.path.join(src, n + '-screen.png')
            if os.path.exists(f):
                shutil.copy(f, os.path.join(dst, n + '-screen.png'))
            f = os.path.join(src, n + '.json')
            if os.path.exists(f):
                info = json.load(open(f))
                ln = os.path.join(dst, n + '-lines.png')
                if os.path.exists(ln):                   # extent of the drawing, for crops
                    al = np.asarray(Image.open(ln))[..., 3] > 20
                    ys, xs = np.nonzero(al)
                    info['bbox'] = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
                json.dump(info, open(os.path.join(dst, n + '.json'), 'w'), indent=1)
    print(cmd, 'done', names)
