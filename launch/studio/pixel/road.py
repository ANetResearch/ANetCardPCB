"""Press A to Continue (film 7): a girl walks home along a road at dusk; robots at work ask her whether they may go on.

    python3 road.py prep <generated folder> <native folder>      reduce the generated layers (ai/prompts/continue.json) to true pixels
    python3 road.py cards <LAUNCH_ROOT> <native folder>         the exact card of the closing render, reduced to the same grid
    python3 road.py sprites <sheet.png>                         all character drawings on one sheet
    python3 road.py continue <native folder> <out folder> [--lang=zh,en] [--ratio=16x9,9x16] [--still=2.5,7.1]

    The clips go to $LAUNCH_ROOT/pixfilm/continue-<ratio>-<lang>.mp4 (17.5 s, 24 fps, yuv444p, BT.709); the edit list that
    adds music, label and closing is films/pixel.json (films/make_pixel.py).

All drawing happens on the native canvas (320 x 180 or 180 x 320) and is enlarged six times without smoothing. The
backgrounds were painted by the image model without people (ai/prompts/continue.json) and are reduced here to one cell
per pixel and to the shared palette (gen/px/palette.json plus the four colours of the case). The night sky is not a
picture of its own: on every beat from 8.5 s the dusk sky moves one step down one ramp of sky colours, the top first,
down to a night ramp drawn by code (ordered dither, no seams); its clouds stay as dark clouds. The girl, the robots, the
cat, the lamps, the road, the fence and the pictures in the question boxes are drawn by code, so that every frame of a
cycle is the same drawing. Model-made pictures in the film: sky, hills, fields, tree, houses, the table with mug, books
and window, the child's hand.

Times are seconds of the film and follow the music (audio/score.py, pixel20: 120 beats a minute, beat b = b / 2 s):
steps fall on eighth notes, the questions open on beats, the cursor moves on beat 6, the A key falls on beats 8, 16 and 32
(the painter's brush dabs the cat's tail on beat 10.75 and is held at its head from beat 11.5), the four rising notes
of beats 32 to 33.5 fill the lights of the card, and the closing picture takes over at beat 34.
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pixelate as px  # noqa: E402
from scene import DIM, FPS, GOLD, INK, PAPER, Canvas, typed  # noqa: E402

PALETTE = os.environ.get('LAUNCH_PIXEL_PALETTE', os.path.join(os.environ.get('LAUNCH_ROOT', ''), 'px', 'palette.json'))
CASE = ['#e9e2d3', '#cfc7b8', '#8e2643', '#17181b']                 # cream, shell grey, wine, ink of the case


def hexrgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def palette():
    return np.array([hexrgb(c) for c in json.load(open(PALETTE)) + CASE], np.uint8)


# ---- reduction of the generated layers -----------------------------------------------------------------------------------
LAYERS = {   # name: (cells across, key)   key: 'alpha' (the model returned transparency), 'magenta', None
    'cont-sky': (320, None), 'cont-sky-night': (320, None), 'cont-sky-up': (180, None), 'cont-sky-night-up': (180, None),
    'cont-hills': (384, 'alpha'), 'cont-fields': (448, 'alpha'), 'cont-tree': (256, 'magenta'), 'cont-houses': (256, 'alpha'),
    'cont-table2': (320, None), 'cont-table2-up': (180, None), 'cont-hand': (232, 'alpha'),
}


def mask_of(im, key):
    a = np.asarray(im.convert('RGBA')).astype(int)
    if key == 'alpha':
        return a[..., 3] > 200
    if key == 'magenta':
        return np.abs(a[..., :3] - [255, 0, 255]).sum(2) > 150
    return np.ones(a.shape[:2], bool)


def shrink_mask(m, w, h):
    H, W = m.shape
    ys, xs = np.linspace(0, H, h + 1), np.linspace(0, W, w + 1)
    out = np.zeros((h, w), bool)
    for j in range(h):
        y0, y1 = int(ys[j] + (ys[j + 1] - ys[j]) * .25), int(np.ceil(ys[j + 1] - (ys[j + 1] - ys[j]) * .25))
        for i in range(w):
            x0, x1 = int(xs[i] + (xs[i + 1] - xs[i]) * .25), int(np.ceil(xs[i + 1] - (xs[i + 1] - xs[i]) * .25))
            out[j, i] = m[y0:max(y1, y0 + 1), x0:max(x1, x0 + 1)].mean() > .5
    return out


EXTEND = ('cont-sky', 'cont-sky-night', 'cont-tree')                  # their ramps are missing in the shared palette
# (the night skies are no longer shown: they only give the navies of SKY_RAMP to the palette)


def prep(src, out):
    """Shrink every layer to one cell per pixel, add the ramps of sky and tree to the palette, snap, remove strays."""
    os.makedirs(out, exist_ok=True)
    base = palette()
    small, masks = {}, {}
    for name, (w, key) in LAYERS.items():
        f = os.path.join(src, name + '.png')
        if not os.path.exists(f):
            print('missing', f)
            continue
        im = Image.open(f)
        rgb = im.convert('RGB')
        if key:                                                     # the key colour must not bleed into the edge cells
            m = mask_of(im, key)
            a = np.asarray(rgb).copy()
            a[~m] = 0
            rgb = Image.fromarray(a)
        small[name] = px.shrink(rgb, w)
        masks[name] = shrink_mask(mask_of(im, key), small[name].shape[1], small[name].shape[0]) if key else None
    pts = np.concatenate([small[n][masks[n]] if masks[n] is not None else small[n].reshape(-1, 3) for n in EXTEND if n in small])
    ext = px.palette(pts, 18)
    L, B = px.oklab(ext), px.oklab(base)
    ext = ext[((L[:, None] - B[None]) ** 2).sum(2).min(1) > .03 ** 2]       # only colours that the palette really lacks
    pal = np.concatenate([base, ext])
    json.dump(['#%02x%02x%02x' % tuple(c) for c in pal], open(os.path.join(out, 'palette-road.json'), 'w'))
    print(len(base), '+', len(ext), 'colours')
    for name, s in small.items():
        q = px.tidy(px.snap(s, pal))
        if masks[name] is not None:
            q = np.dstack([q, np.where(masks[name], 255, 0).astype(np.uint8)])
        Image.fromarray(q).save(os.path.join(out, name + '.png'))
        print(name, q.shape[1], 'x', q.shape[0])



# ---- sprites drawn by code ----------------------------------------------------------------------------------------------
C = {k: hexrgb(v) for k, v in dict(
    o='#201d23', h='#28242c', H='#435273', s='#f5d3ab', S='#e7be9a', c='#d98174', e='#201d23',
    r='#a43e3c', R='#d98174', d='#734641', D='#4c3034', w='#e6d8d2', p='#353b4c', P='#4d5e8b', q='#28242c',
    b='#613a39', B='#854c44', y='#e7a165', Y='#c3724b', z='#955945', k='#734641',
    m='#cfc7b8', M='#e9e2d3', n='#9694ab', N='#65688c', O='#584d53', F='#17181b', E='#fbd46c', W='#8e2643', T='#e6d8d2').items()}


def art(rows, legend=None, extra=None):
    """ASCII drawing to RGBA; '.' is transparent."""
    lg = dict(C, **(legend or {}))
    if extra:
        lg.update({k: hexrgb(v) if isinstance(v, str) else v for k, v in extra.items()})
    h, w = len(rows), max(len(r) for r in rows)
    a = np.zeros((h, w, 4), np.uint8)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != '.' and ch != ' ':
                a[y, x, :3] = lg[ch]
                a[y, x, 3] = 255
    return a


def put(dst, src, x, y):
    """Lay an RGBA drawing on an RGBA or RGB array at whole pixels."""
    h, w = src.shape[:2]
    H, W = dst.shape[:2]
    x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, W), min(y + h, H)
    if x0 >= x1 or y0 >= y1:
        return dst
    s = src[y0 - y:y1 - y, x0 - x:x1 - x]
    m = s[..., 3] > 0
    d = dst[y0:y1, x0:x1]
    d[..., :3][m] = s[..., :3][m]
    if dst.shape[2] == 4:
        d[..., 3][m] = 255
    return dst


def put_mask(dst, m, x, y):
    """Set a boolean mask into a larger one at whole pixels."""
    h, w = m.shape
    H, W = dst.shape
    x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, W), min(y + h, H)
    if x0 < x1 and y0 < y1:
        dst[y0:y1, x0:x1] |= m[y0 - y:y1 - y, x0 - x:x1 - x]


def line(a, x0, y0, x1, y1, col, wide=1):
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1):
        x, y = round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)
        for k in range(wide):
            if 0 <= y < a.shape[0] and 0 <= x + k < a.shape[1]:
                a[y, x + k, :3] = col
                a[y, x + k, 3] = 255


HEAD = ['....oooooo.....',
        '..oohhhhhhoo...',
        '.ohhhhhhhhhhho.',
        'ohHhhhhhhhhhhho',
        'oHhhhhhhhhhhhho',
        'oHhhhhhhhhhhhho',
        'ohhhhhhshhhhsho',
        'ohhhhssssssssho',
        'ohhhssesssssesho'[:15],
        'ohhhssesssssesho'[:15],
        'ohhhscsssssck..',
        '.ohhkSsssssSk..',
        '..oo..kkkkk....']

TORSO = ['....owwo....',
         '...Dwwwwd...',
         '..DRrrrrrdD.',
         '..DRrrrrrdD.',
         '..DRrrrrrdD.',
         '..DRrrrrrrdD',
         '.DRrrrrrrrdD',
         '.DRrrrrrrrdD',
         '.DRRrrrrrrdD',
         '.DDDDDDDDDDD']
BAG = ['.zzz.',
       'zyyyz',
       'zyyYz',
       'zyyYz',
       'zyYYz',
       'zYYYz',
       '.zzz.']


def girl(step=None, look=0, blink=False, nod=0, shake=0, hold=False, press=False, glow=False):
    """The girl facing right on a 32 x 34 canvas, feet on row 31 around x 16.

    step 0..11 is the walk: one drawing a frame, two steps a cycle, so that the foot on the ground moves back exactly one
    pixel a frame, as fast as the lane moves under her. hold: she holds her card in front of her and looks down at it;
    press: her thumb is on A (the card blinks); glow: the screen of the card is lit (a question has arrived)."""
    a = np.zeros((34, 32, 4), np.uint8)
    bob = 0
    legs = [(0, 0), (-1, 0)]                                         # (foot dx, lift) of the near and the far leg
    arms = [0, 0]
    if step is not None:
        k = step % 6
        lift = (0, 1, 2, 2, 1, 0)[k]
        stance, swing = (3 - k, 0), (int(round(-3 + 6 * k / 5)), lift)
        legs = [stance, swing] if step < 6 else [swing, stance]
        bob = (0, 0, -1, -1, 0, 0)[k]
        sw = (-3, -2, -1, 1, 2, 3)[k] * (1 if step < 6 else -1)
        arms = [sw, -sw]
    hy = 22 + bob                                                    # hips
    for i, (dx, lift) in reversed(list(enumerate(legs))):            # far leg first
        col, shoe = (C['q'], C['D']) if i == 1 else (C['p'], C['b'])
        hx = 14
        fx, fy = hx + dx, 29 - lift
        line(a, hx, hy, fx, fy, col, 2)
        for yy, x0, x1 in ((fy, fx, fx + 2), (fy + 1, fx - (lift == 0), fx + 4)):
            a[yy, x0:x1 + 1, :3] = shoe
            a[yy, x0:x1 + 1, 3] = 255
    sx, sy = 16, 15 + bob
    if hold:                                                         # both hands in front of her, the card between them
        line(a, sx + 1, sy, sx + 5, sy + 2, C['D'], 2)
        put(a, TORSO_A, 9, 12 + bob)
        put(a, BAG_A, 7, 14 + bob)
        line(a, sx - 2, sy - 1, sx + 2, sy + 3, C['D'], 3)
        line(a, sx - 1, sy - 1, sx + 3, sy + 2, C['r'], 2)
        card = art(['MMMMMM', 'MFFFFM', 'MFFFFM', 'MMMMWM'], extra={'F': '#e6d8d2' if glow else '#17181b'})
        put(a, card, sx + 4, sy - 1)
        a[sy + 2:sy + 4, sx + 3:sx + 5, :3] = C['s']
        a[sy + 2:sy + 4, sx + 3:sx + 5, 3] = 255
        if press:
            a[sy + 2, sx + 8, :3] = C['s']
            for dx, dy in ((0, -3), (0, -5), (-2, -4), (2, -4)):
                a[sy + dy, sx + 8 + dx, :3] = (252, 246, 232)
                a[sy + dy, sx + 8 + dx, 3] = 255
    else:
        line(a, sx + 1, sy, sx + 1 + arms[1], sy + 4, C['D'], 2)    # the far arm, behind the body
        a[sy + 5, sx + 1 + arms[1]:sx + 3 + arms[1], :3] = C['S']
        a[sy + 5, sx + 1 + arms[1]:sx + 3 + arms[1], 3] = 255
        put(a, TORSO_A, 9, 12 + bob)
        put(a, BAG_A, 7, 14 + bob)
        ax = sx - 1 + arms[0]                                        # the near arm: an outlined sleeve
        line(a, sx - 2, sy - 1, ax - 1, sy + 4, C['D'], 4)
        line(a, sx - 1, sy - 1, ax, sy + 4, C['r'], 2)
        a[sy - 1, sx - 1, :3] = C['R']
        a[sy + 5, ax - 1:ax + 3, :3] = C['D']
        a[sy + 5, ax - 1:ax + 3, 3] = 255
        a[sy + 5:sy + 7, ax:ax + 2, :3] = C['s']
        a[sy + 5:sy + 7, ax:ax + 2, 3] = 255
        a[sy + 6, ax + 1, :3] = C['S']
    head = HEAD_A.copy()
    if hold and look >= 0:                                           # she looks down at the card
        head[8:10, [6, 11]] = HEAD_A[7, [6, 11]]
        head[9:11, [6, 11]] = HEAD_A[8:10, [6, 11]]
    if blink:
        head[8:11, [6, 11]] = head[7, [6, 11]]
        head[9, [6, 11], :3] = C['o']
    if look < 0:                                                     # she looks up, the head tilts back
        head[7:9, [6, 11]] = HEAD_A[8:10, [6, 11]]
        head[9, [6, 11]] = HEAD_A[7, [6, 11]]
    if shake:
        head = head[:, ::-1]
    put(a, head, 8 + (shake != 0) * 2, 0 + bob + nod - (look < 0) + (hold and look >= 0))
    return a


HEAD_A, TORSO_A, BAG_A = art(HEAD), art(TORSO), art(BAG)


# the cat: a charcoal tabby with a grey chest and gold eyes, its tail raised on the right; dark, so that one stroke of
# white paint shows on it from far away
CAT_SIT = ['.z.......z....',
           'zyz.....zyz...',
           'zyYz.z.zYyz...',
           'zyyyYyYyyyz...',
           'zyyyyyyyyyz...',
           'zyyeyyyeyyz...',
           'zyyeyyyeyyz.zz',
           '.zyyLcLyyz.zyz',
           '..zzyyyzz..zyz',
           '.zyyLLLyyz.zyz',
           'zyyyLLLyyyzyz.',
           'zyYyLLLyYyzyz.',
           'zyYyLLLyYyyz..',
           '.zzzzzzzzzz...']
CAT_PLEAD = list(CAT_SIT)                                            # big eyes with a light in them, turned to the girl
CAT_PLEAD[4], CAT_PLEAD[5], CAT_PLEAD[6] = 'zyeeyyyeeyz...', 'zyWoyyyWoyz...', 'zyooyyyooyz.zz'
CAT_ALARM = list(CAT_SIT)                                            # wide eyes, fur and tail on end
CAT_ALARM[4], CAT_ALARM[5], CAT_ALARM[6] = 'zyeeyyyeeyz.z.', 'zyeoyyyeoyzzyz', 'zyyyyyyyyyzzyz'
CAT_ALARM[7] = '.zyyLcLyyzzyyz'
_CB = ['...........z..z',
       '..z........zzzz',
       '.zy.......zyyyz',
       '.zy.zzzzzzyyeyz',
       '..zyyYyYyyyyLcz',
       '...zyyyyyyyyLz.',
       '...zyyyyyyyyz..']
CAT_WALK = [_CB + l for l in (['...z.z....z.z..', '..z...z..z...z.'], ['....zz.....zz..', '....zz.....zz..'],
                              ['...z.z....z.z..', '...z..z..z..z..'], ['....zz.....zz..', '....zz.....zz..'])]
HIP = [(9, 7), (9, 8), (10, 8), (10, 9), (11, 8), (11, 9), (12, 8), (12, 9)]
CAT_PAINT = {'CAT_SIT': [(7, 12), (8, 12), (9, 12), (10, 11), (11, 11), (12, 10)] + HIP,      # (row, column) painted white:
             'CAT_PLEAD': [(7, 12), (8, 12), (9, 12), (10, 11), (11, 11), (12, 10)] + HIP,    # one stroke from the tail onto the hip
             'CAT_ALARM': [(5, 12), (6, 12), (7, 11), (7, 12), (8, 12), (9, 12), (10, 11), (11, 11), (12, 10)] + HIP,
             'walk': [(1, 2), (2, 2), (3, 2), (4, 3), (4, 4), (5, 4), (5, 5), (6, 4), (6, 5)]}
CATS = {'CAT_SIT': CAT_SIT, 'CAT_PLEAD': CAT_PLEAD, 'CAT_ALARM': CAT_ALARM}


def cat_art(kind, painted=False):
    """The cat as RGBA: kind is a pose name or 0..3 for the walk; painted: the brush has touched the tip of its tail."""
    rows = list(CAT_WALK[kind]) if isinstance(kind, int) else list(CATS[kind])
    if painted:
        for y, x in CAT_PAINT['walk' if isinstance(kind, int) else kind]:
            rows[y] = rows[y][:x] + 'P' + rows[y][x + 1:]
    return art(rows, extra=CATC)


# the request of each robot, as the picture in its question box (12 x 12, light lines on the ink of the box)
REQ_SWEEP = ['..........bb',
             '.........bb.',
             '........bb..',
             '.......bb...',
             '.....YYbY...',
             '....yyyyyY..',
             '...yyyyyyY..',
             '..yyyyyyYY..',
             '.yyyyyyYY...',
             '.YYYYYY.....',
             '.o.......r..',
             'ooo..o..rrr.']
REQ_PAINT = ['..........bb',
             '.........bb.',
             '........bb..',
             '.......ff...',
             '.z...zfff...',
             'zgz.zPPf....',
             'zggzPPPP....',
             'zgggPPPPz...',
             'zeggPePPz...',
             'zgLcPPPPz...',
             '.zggPPPz....',
             '..zzzzz.....']
REQC = {'REQ_SWEEP': {'b': '#c6a189', 'y': '#f2b96a', 'Y': '#c3724b', 'r': '#f18853', 'o': '#d64b2f'},
        'REQ_PAINT': {'b': '#c6a189', 'z': '#9694ab', 'g': '#605b64', 'e': '#a39354', 'L': '#786d75', 'c': '#d98174', 'P': '#e6d8d2', 'f': '#7b7792'}}
BANG = ['.ooooooo.', 'oTTTFTTTo', 'oTTTFTTTo', 'oTTTFTTTo', 'oTTTFTTTo', 'oTTTTTTTo', 'oTTTFTTTo', '.ooooooo.', '...oo....', '...o.....']
ASKQ = ['.ooooooo.', 'oTTFFFTTo', 'oTFTTTFTo', 'oTTTTFFTo', 'oTTTFTTTo', 'oTTTTTTTo', 'oTTTFTTTo', '.ooooooo.', '...oo....', '...o.....']
HEART = ['.ooooooo.', 'oTTTTTTTo', 'oTccTccTo', 'oTcccccTo', 'oTTcccTTo', 'oTTTcTTTo', 'oTTTTTTTo', '.ooooooo.', '...oo....', '...o.....']
NOTE = ['.ooooooo.', 'oTTTFFTTo', 'oTTTFTFTo', 'oTTTFTTTo', 'oTTFFTTTo', 'oTFFFTTTo', 'oTTFTTTTo', '.ooooooo.', '...oo....', '...o.....']
DOTS = ['.ooooooo.', 'oTTTTTTTo', 'oTTTTTTTo', 'oTTTTTTTo', 'oTFTFTFTo', 'oTTTTTTTo', 'oTTTTTTTo', '.ooooooo.', '...oo....', '...o.....']
CATC = {'y': '#605b64', 'Y': '#464041', 'z': '#201d23', 'L': '#786d75', 'c': '#d98174', 'o': '#201d23', 'e': '#a39354',
        'W': '#e6d8d2', 'P': '#e6d8d2'}                              # a charcoal tabby; P is the white paint of the fence


# the robots: heads like the agent icon of the card (a rounded box, a face plate, two eyes, an antenna)
RHEAD = ['....k.....',
         '....O.....',
         '.OOOOOOOO.',
         'OMMMMMMMmO',
         'OMFFFFFFmO',
         'OMFFFFFFmO',
         'OMFFFFFFmO',
         'OmFFFFFFnO',
         '.OOOOOOOO.']
EYES = {'open': [(4, 3), (5, 3), (4, 6), (5, 6)], 'blink': [(5, 3), (5, 6)], 'happy': [(4, 3), (5, 2), (5, 4), (4, 6), (5, 5), (5, 7)],
        'closed': [(5, 2), (5, 3), (5, 6), (5, 7)], 'left': [(4, 2), (5, 2), (4, 5), (5, 5)], 'up': [(4, 3), (4, 6)]}


def rhead(eyes='open', lit=0, flip=False):
    h = art(RHEAD)
    for y, x in EYES[eyes]:
        h[y, x, :3] = C['E']
    if lit:
        h[0, 4, :3] = C['E'] if lit > 0 else C['W']
    else:
        h[0, 4, :3] = C['W']
    return h[:, ::-1] if flip else h


SWEEP_BODY = ['..OOOOOO..',
              '.OMMmmmmO.',
              'OMmmmmmmnO',
              'OMWWWWWWnO',
              'OMmmmmmmnO',
              'OMmmmmmmnO',
              'OMmmmmmmnO',
              '.OmmmmmnO.',
              '..OOOOOO..',
              '...ONNO...',
              '..ONFFNO..',
              '.ONFnnFNO.',
              '.ONFnnFNO.',
              '..ONFFNO..',
              '...OOOO...']


def sweeper(phase=0, eyes='open', lit=0, bounce=0, flip=False):
    """The sweeper on one wheel, broom in front (facing left). phase 0..3 swings the broom."""
    a = np.zeros((32, 30, 4), np.uint8)
    y0 = 7 - bounce
    put(a, art(SWEEP_BODY), 11, y0 + 9)
    put(a, rhead(eyes, lit), 11, y0)
    tip = [(1, 29), (3, 29), (5, 29), (3, 29)][phase % 4] if phase is not None else (4, 28)
    hx, hy = 12, y0 + 13                                            # hand
    line(a, hx + 4, hy, tip[0] + 3, tip[1] - 2, C['B'])             # broom stick
    line(a, hx + 4, hy, tip[0] + 3, tip[1] - 2, C['B'])
    bx, by = tip
    for dy, w in ((0, 5), (1, 6), (2, 7)):
        a[by - 2 + dy, bx + 1 - dy // 2:bx + 1 - dy // 2 + w, :3] = C['y'] if dy < 2 else C['Y']
        a[by - 2 + dy, bx + 1 - dy // 2:bx + 1 - dy // 2 + w, 3] = 255
    line(a, 13, y0 + 12, hx + 3, hy, C['O'], 2)                     # arm
    a[hy - 1:hy + 1, hx + 3:hx + 5, :3] = C['n']
    a[hy - 1:hy + 1, hx + 3:hx + 5, 3] = 255
    return a[:, ::-1] if flip else a


PAINT_BODY = ['.OOOOOOOOOO.',
              'OMMMMMMMMmmO',
              'OMmmmTmmmmnO',
              'OMmmmmmmmmnO',
              'OMOOOOOOOOnO',
              'OMWWWWWWWWnO',
              'OMmmmTmmmmnO',
              'OMmmmmmmmTnO',
              '.OOOOOOOOOO.',
              '..ON..ON....',
              '..ON..ON....',
              '.OOO.OOO....']


BRUSH = {   # hand and brush of the painter's poses towards the cat: the dab on its tail, the brush drawn back, the brush
           # held one pixel from its head (the cat sits at canvas x -5..8, rows 0..13, when the painter stands at the cat)
    'tail': ((13, 28), (9, 9)), 'wind': ((14, 28), (12, 6)), 'back': ((12, 27), (7, 4)), 'reach': ((12, 27), (8, 2))}


def painter(mode=0, eyes='open', lit=0, nod=0, drip=None):
    """The painter facing left, with a long-handled brush. mode 0..2: strokes on the pickets; 'tail', 'wind', 'back':
    the brush towards the cat (BRUSH). The canvas is 34 x 41 with the feet on row 40; drip 0..1 lets a drop of paint fall."""
    a = np.zeros((41, 34, 4), np.uint8)
    put(a, art(PAINT_BODY), 14, 29)
    put(a, rhead(eyes, lit), 15, 20 + nod)
    put(a, art(['.OOOO.', 'OTTTTO', 'OmmmmO', 'OnnnnO', '.OOOO.']), 27, 36)
    if mode in BRUSH:
        hand, (bx, by) = BRUSH[mode]
    else:
        hand, (bx, by) = (12, 31 + mode), (4, 16 + 4 * mode)
    line(a, 15, 32, hand[0], hand[1], C['O'], 2)                     # arm
    line(a, hand[0], hand[1], bx + 2, by + 1, C['B'])                # the long handle
    put(a, art(['.OTO.', 'OTTTO', 'OTTTO', 'OnnnO', '.OBO.']), bx, by - 3)     # a flat brush: white bristles, grey ferrule
    if drip is not None:
        dy = int(drip * 14)
        if by + 2 + dy < 41:
            a[by + 2 + dy:by + 4 + dy, bx + 2, :3] = C['T']
            a[by + 2 + dy:by + 4 + dy, bx + 2, 3] = 255
    a[hand[1] - 1:hand[1] + 1, hand[0] - 1:hand[0] + 1, :3] = C['n']
    a[hand[1] - 1:hand[1] + 1, hand[0] - 1:hand[0] + 1, 3] = 255
    return a


WATER_BODY = ['..OOOOOO..',
              '.OMmmmmnO.',
              'OMmmmmmmnO',
              'OzzzzzzzzO',
              'OMmmmmmmnO',
              'OMmmmmmmnO',
              'OzzzzzzzzO',
              '.OmmmmmnO.',
              '..OOOOOO..']


def water(step=0, eyes='open', lit=0):
    """The water carrier walking left with two buckets on a yoke; step 0..3."""
    a = np.zeros((30, 34, 4), np.uint8)
    up = step % 2
    for i, dx in enumerate(((0, 2), (1, -1), (0, -2), (-1, 1))[step % 4]):
        x = 15 + 3 * i + dx
        line(a, x, 25, x, 27, C['N'] if i else C['O'], 2)
        a[28, x - 1:x + 2, :3] = C['O']
        a[28, x - 1:x + 2, 3] = 255
    put(a, art(WATER_BODY), 12, 16 - up)
    put(a, rhead(eyes, lit), 12, 8 - up)
    line(a, 3, 16 - up, 30, 16 - up, C['B'])                          # the yoke
    bucket = art(['OOOOO', 'OPPPO', 'OzzzO', 'OzzzO', '.OOO.'], extra={'P': '#536ea9'})
    for bx in (2, 27):
        sw = (1 if (step // 2) % 2 else 0) * (1 if bx < 10 else -1)
        line(a, bx + 2, 17 - up, bx + 2 + sw, 19 - up, C['O'])
        put(a, bucket, bx + sw, 20 - up)
    return a


MAIL_BODY = ['.OOOOOOOO.',
             'OWWWWWWWDO',
             'OWFFFFFFDO',
             'OWWWWWWWDO',
             'OWWWWWWWDO',
             'OWTTTTTTDO',
             'OWWWWWWWDO',
             'OWWWWWWWDO',
             '.OOOOOOOO.',
             '..ON..ON..',
             '.OOO.OOO..']


def mailbot(phase=0, eyes='open', lit=0):
    """The postman facing right, posting letters into a box on a post: phase 0 low, 1 raised, 2 in the slot."""
    a = np.zeros((32, 30, 4), np.uint8)
    put(a, art(MAIL_BODY), 6, 19)
    put(a, rhead(eyes, lit, flip=True), 6, 10 + (phase == 2))
    box = art(['OOOOOOO', 'OBBBBBO', 'OFFFFBO', 'OBBBBBO', 'OBBBBBO', 'OOOOOOO', '...O...', '...O...', '...O...', '...O...', '...O...', '...O...', '..OOO..'])
    put(a, box, 22, 17)
    hand = [(17, 25), (20, 19), (22, 19)][phase]
    line(a, 15, 22, hand[0], hand[1], C['O'], 2)
    if phase < 2:
        a[hand[1] - 2:hand[1] + 1, hand[0]:hand[0] + 4, :3] = C['T']
        a[hand[1] - 2:hand[1] + 1, hand[0]:hand[0] + 4, 3] = 255
    return a


def fence(x0, x1, paint):
    """Picket fence from world x0 to x1, 18 pixels high; pickets at x >= paint are fresh white."""
    a = np.zeros((18, x1 - x0, 4), np.uint8)
    old = (hexrgb('#8c6e64'), hexrgb('#795f5a'), hexrgb('#584d53'))
    new = (hexrgb('#e6d8d2'), hexrgb('#bbb7c5'), hexrgb('#9694ab'))
    for y in (5, 6, 12, 13):                                        # rails
        for x in range(x1 - x0):
            c = new if x0 + x >= paint else old
            a[y, x, :3] = c[1] if y in (6, 13) else c[0]
            a[y, x, 3] = 255
    for px_ in range(x0 - x0 % 5, x1, 5):
        c = new if px_ >= paint else old
        for dx in range(3):
            x = px_ + dx - x0
            if 0 <= x < x1 - x0:
                top = 1 if dx == 1 else 2
                a[top:18, x, :3] = c[1] if dx == 2 else c[0]
                a[top, x, :3] = c[2]
                a[17, x, :3] = c[2]
                a[top:18, x, 3] = 255
    return a


def lamp(on):
    a = art(['.OOOO.',
             'OOOOOO',
             '.LLLL.',
             '..O...',
             '..O...'] + ['..O...'] * 36 + ['.OOO..'], extra={'L': '#fbd46c' if on else '#786d75'})
    if on:
        a[2, 2:4, :3] = hexrgb('#f5d3ab')
    return a


def sheet(frames, k=8, bg=(120, 118, 140), gap=2):
    h = max(f.shape[0] for f in frames)
    w = sum(f.shape[1] + gap for f in frames)
    out = np.zeros((h, w, 3), np.uint8) + np.uint8(bg)
    x = 0
    for f in frames:
        put(out, f, x, h - f.shape[0])
        x += f.shape[1] + gap
    return Image.fromarray(out).resize((w * k, h * k), 0)




# ---- the film -----------------------------------------------------------------------------------------------------------
WALK = [(0.0, 1.5), (4.5, 5.75), (9.0, 12.0)]                       # she walks one pixel a frame, four steps a second
CUT, LENGTH = 13.0, 17.5                                            # the close-up; the closing picture dissolves in at 17.0
S1 = 200                                                            # where she stops for the first robot (world pixels)
S2, S3 = S1 + 30, S1 + 102                                          # the second robot, her door
CATX = S2 + 24
HOUSES = S3 - 30                                                    # the door of her house is 30 pixels into the row
LAMPS = [(S1 - 64, 9.5), (HOUSES + 151, 10.5)]
WATER0 = HOUSES + 250                                               # the water carrier walks left from here, half a pixel a frame
ASKS = [dict(open=1.75, opts=2.25, moves=[(3.0, 1)], press=4.0, close=4.5, icon='REQ_SWEEP'),
        dict(open=6.0, opts=6.75, moves=[], press=8.0, close=8.5, icon='REQ_PAINT')]
LEDS = (16.0, 16.25, 16.5, 16.75, 16.875)                           # the four rising notes, the fifth light a half beat later
SAVE = dict(open=14.0, opts=15.0, press=16.0, done=16.25)
PAINTED = 5.375                                                     # the brush touches the tip of the cat's tail
TEXT = {'zh': dict(ask='可以继续吗？', o=('拒绝', '允许'), save='今天，要存档吗？', s=('是', '否'), done='已存档。'),
        'en': dict(ask='May I continue?', o=('Deny', 'Allow'), save='Save today?', s=('Yes', 'No'), done='Saved.')}
LAYOUT = {
    '16x9': dict(W=320, H=180, sky=-34, hills=-24, fields=-40, verge=136, feet=150, robot=146, gx=126, box=(40, 151, 240, 26), fg=172,
                 table=-12, sun=(52, 86, 116), mug=(20, 68), mug_box=(0, 58, 78, 170), table_top=100, books_x=265),
    '9x16': dict(W=180, H=320, sky=-86, hills=46, fields=26, verge=188, feet=202, robot=198, gx=52, box=(6, 206, 168, 43), fg=262,
                 table=-14, sun=(40, 126, 150), mug=(8, 145), mug_box=(0, 46, 158, 236), table_top=174, books_x=180),
}
WINDOWS = {   # lit parts of the house row (native pixels of cont-houses): (switch-on time, kind, rectangles)
    'home': (12.0, [('glass', (64, 101, 14, 13)), ('glow', (13, 97, 8, 18)), ('glow', (42, 97, 13, 22)), ('glow', (49, 97, 11, 14)), ('glow', (20, 129, 22, 2))]),
    'two-low': (10.0, [('glass', (130, 101, 12, 12))]),
    'two-up': (10.5, [('glass', (109, 64, 9, 10)), ('glass', (134, 64, 9, 10))]),
    'spill': (99, [('glow', (98, 64, 8, 13)), ('glow', (101, 77, 5, 3))]),         # light the model spilt on a wall: plaster
    'three': (11.0, [('glass', (169, 101, 28, 14))]),
    'three-door': (11.5, [('glass', (207, 102, 31, 20))]),
}
LIT = [hexrgb(c) for c in ('#fbd46c', '#f2b96a', '#f4a854', '#f5d3ab', '#e7a165', '#f18853')]
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]])
# the one ramp of the sky, from night to the sun: night falls by moving every sky pixel one step down this ramp on each beat
SKY_RAMP = np.array([hexrgb(c) for c in ('#0d1744', '#243265', '#3b4178', '#6b4680', '#9b5375', '#bd616b', '#dc735b', '#f18853',
                                         '#f4a854', '#fbd46c')], np.uint8)
# rows of the sky picture where the night sky climbs from the first to the second and from the second to the third step
NIGHT_FLOOR = {'16x9': ((88, 118), (144, 174)), '9x16': ((164, 194), (236, 268))}
SKY_STEPS = (8.5, 12.0)                                             # the beats of the sky: first and last step
SKY_DELAY = 1.5                                                     # steps by which the horizon follows the top of the sky
DUSK_SPREAD = {'16x9': 10, '9x16': 14}                              # half the height of the dither between two bands of the dusk


def frame_of(t):
    return int(round(t * FPS))


def walked(n):
    return sum(min(max(n - round(a * FPS), 0), round((b - a) * FPS)) for a, b in WALK)


def step_of(n):
    """Drawing of the walk cycle at frame n, None when she stands."""
    for a, b in WALK:
        i = n - round(a * FPS)
        if 0 <= i < round((b - a) * FPS):
            return i % 12
    return None


NIGHT = 10


def night_of(t):
    """0 at dusk, NIGHT at night: the palette darkens a little on every beat from 6.5 to 11 s."""
    return sum(t >= 6.5 + i * .5 for i in range(NIGHT))


def ease_pos(t, a, b, x0, x1):
    k = min(max((t - a) / (b - a), 0), 1)
    return x0 + (x1 - x0) * k


class Road:
    """The street scene: layers, lights and characters for one ratio."""

    def __init__(self, src, ratio):
        self.r, self.L = ratio, LAYOUT[ratio]
        ld = lambda n: np.asarray(Image.open(os.path.join(src, n + '.png')).convert('RGBA'))  # noqa: E731
        up = ratio == '9x16'
        self.sky = ld('cont-sky-up' if up else 'cont-sky')[..., :3]
        self.prepare_sky()
        self.hills, self.fields = ld('cont-hills'), ld('cont-fields')
        self.tree = self.crop(ld('cont-tree'))
        hs = ld('cont-houses')
        ys, xs = np.nonzero(hs[..., 3])
        self.hoff = (int(xs.min()), int(ys.min()))                    # WINDOWS are given in the uncropped picture
        self.houses = self.crop(hs)
        self.pal = np.array([hexrgb(c) for c in json.load(open(os.path.join(src, 'palette-road.json')))], np.uint8)
        self.luts = [self.lut(k / NIGHT) for k in range(NIGHT + 5)]   # beyond NIGHT: the deeper night of the tree
        self.ground = self.paint_ground()
        g = np.random.default_rng(11)
        W, H = self.L['W'], self.L['H']
        self.stars = [(int(g.integers(0, W)), int(g.integers(0, int(self.L['verge'] * .55))), float(g.random())) for _ in range(26 if not up else 30)]
        self.leaves = [(S1 - 46 + int(g.integers(0, 70)), int(g.integers(4, 12)), LIT[4] if g.random() < .5 else hexrgb('#c3724b')) for _ in range(16)]
        self.falling = [(S1 - 24 + int(g.integers(0, 56)), float(g.random() * 6), hexrgb('#d68957')) for _ in range(5)]
        self.table, self.card, self.card_lit, self.hand = None, None, None, None

    def prepare_sky(self):
        """Everything the night needs, computed once from the dusk picture.

        Every pixel gets its step on SKY_RAMP. The night floor is the night sky drawn by code: three steps of the ramp, each
        change spread over 30 rows of ordered dither, so that no row is a seam. Clouds (areas of at least 8 pixels, 3 wide
        and 2 high, that differ from the step of their rows) stay one step above the floor, their bright rims two, so that
        they remain as dark clouds at night."""
        d = self.sky
        Hs, Ws = d.shape[:2]
        Lr = px.oklab(SKY_RAMP)
        Ld = px.oklab(d.reshape(-1, 3)).reshape(Hs, Ws, 3)
        self.i0 = ((Ld[:, :, None, :] - Lr[None, None]) ** 2).sum(3).argmin(2)
        mode = np.zeros(Hs, int)
        for y in range(Hs):
            mode[y] = np.bincount(self.i0[max(y - 2, 0):y + 3].ravel(), minlength=len(SKY_RAMP)).argmax()
        diff = self.i0 != mode[:, None]
        n, lab, st, _ = cv2.connectedComponentsWithStats(diff.astype(np.uint8), connectivity=4)
        big = (st[:, cv2.CC_STAT_AREA] >= 8) & (st[:, cv2.CC_STAT_WIDTH] >= 3) & (st[:, cv2.CC_STAT_HEIGHT] >= 2)
        big[0] = False
        run = big[lab]                                               # specks, dashes and single rows are dither of the bands
        yy, xx = np.mgrid[0:Hs, 0:Ws]
        self.bay = (BAYER[yy % 4, xx % 4] + .5) / 16
        # the dusk itself: the model painted flat bands joined by one row of checker; the bands are spread into
        # ordered dither over most of their height, between neighbouring colours of the ramp; clouds keep every pixel
        lev = np.array([self.i0[y][~run[y]].mean() if (~run[y]).any() else mode[y] for y in range(Hs)])
        k = DUSK_SPREAD[self.r]
        pad = np.concatenate([np.repeat(lev[:1], k), lev, np.repeat(lev[-1:], k)])
        lev = np.convolve(pad, np.ones(2 * k + 1) / (2 * k + 1), 'valid')
        idx = np.clip(np.floor(lev[:, None] + self.bay).astype(int), 0, len(SKY_RAMP) - 1)
        d = np.where(run[..., None], d, SKY_RAMP[idx])
        self.sky = d
        self.i0 = np.where(run, self.i0, idx)
        self.cloud = np.where(run, 1 + (self.i0 - mode[:, None] >= 2), 0)
        self.bay2 = (BAYER[xx % 4, (yy + 2) % 4] + .5) / 16
        (a0, a1), (b0, b1) = NIGHT_FLOOR[self.r]
        lev = np.clip((yy - a0) / (a1 - a0), 0, 1) + np.clip((yy - b0) / (b1 - b0), 0, 1)
        self.floor = np.floor(lev + self.bay).astype(int)
        top, hor = -self.L['sky'], self.L['verge'] - self.L['sky']
        self.delay = SKY_DELAY * np.clip((yy - top) / (hor - top), 0, 1)

    def sky_steps(self, t):
        """How many beats of night have passed: one more on every beat from 8.5 to 12.0 s."""
        a, b = SKY_STEPS
        return 0 if t < a else int((min(t, b) - a) / .5 + 1e-6) + 1

    def sky_at(self, t):
        """The sky picture at time t, and the mask of pixels that are bare night sky (where stars may shine)."""
        k = self.sky_steps(t)
        if k == 0:
            return self.sky, np.zeros(self.sky.shape[:2], bool)
        s = np.maximum(np.floor(k - self.delay + self.bay2).astype(int), 0)
        idx = np.maximum(self.i0 - s, self.floor + self.cloud)
        out = np.where((s > 0)[..., None], SKY_RAMP[np.clip(idx, 0, len(SKY_RAMP) - 1)], self.sky)
        bare = (s > 0) & (idx == self.floor) & (self.cloud == 0) & (self.floor == 0)
        return out, bare

    @staticmethod
    def crop(a):
        ys, xs = np.nonzero(a[..., 3])
        return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()

    def lut(self, f):
        """Colour of every palette entry at night strength f: darker, less saturated, bluer, snapped to the palette."""
        L = px.oklab(self.pal)
        n = L.copy()
        n[:, 0] = L[:, 0] * (1 - .36 * f)
        n[:, 1] = L[:, 1] * (1 - .55 * f)
        n[:, 2] = L[:, 2] * (1 - .55 * f) - .045 * f
        i = ((n[:, None] - L[None]) ** 2).sum(2).argmin(1)
        out = {}
        for k, c in enumerate(self.pal):
            out[(int(c[0]) << 16) | (int(c[1]) << 8) | int(c[2])] = self.pal[i[k]]
        return out

    def darken(self, a, k, keep):
        if k == 0:
            return a
        code = (a[..., 0].astype(np.int32) << 16) | (a[..., 1].astype(np.int32) << 8) | a[..., 2]
        out = a.copy()
        lut = self.luts[k]
        for c in np.unique(code[~keep]):
            if int(c) in lut:
                out[(code == c) & ~keep] = lut[int(c)]
        return out

    def paint_ground(self):
        """The lane and its verges as one strip in world pixels, drawn once: row 0 is three rows above the verge line."""
        L = self.L
        W, H = 760, L['H'] - L['verge'] + 3
        g = np.random.default_rng(5)
        base, light, dark = hexrgb('#795f5a'), hexrgb('#8c6e64'), hexrgb('#734641')
        a = np.zeros((H, W, 3), np.uint8)
        a[:] = base
        blob = np.zeros((H // 2 + 2, W // 5 + 2))                     # soft patches of lighter earth, then sparse pebbles
        blob[:] = g.random(blob.shape)
        big = np.kron(blob, np.ones((2, 5)))[:H, :W]
        a[big > .86] = light
        n = g.random((H, W))
        a[n < .025] = dark
        peb = n > .992
        a[peb] = light
        a[np.roll(peb, 1, 1) & ~peb] = dark
        for x in range(W):                                           # far verge: grass along the foot of the fence and the houses
            h = 3 + int(g.integers(0, 3))
            a[0:h, x] = hexrgb('#5f5e45') if g.random() < .7 else hexrgb('#6e6a4a')
            a[h, x] = hexrgb('#4f4f40')
        for x in range(0, W, 7):
            if g.random() < .5:
                a[max(0, 2 - int(g.integers(0, 2))):4, x] = hexrgb('#87814c')
        fg = L['fg'] - L['verge'] + 3                                # near verge: a curb of field stones, then grass
        a[fg:] = hexrgb('#5f5e45')
        x = 0
        while x < W - 10:
            w = 5 + int(g.integers(0, 5))
            hh = 3 + int(g.integers(0, 2))
            y0 = fg - hh + 1
            a[y0:fg + 1, x:x + w] = hexrgb('#786d75')
            a[y0, x + 1:x + w - 1] = hexrgb('#9694ab')
            a[y0:fg + 1, x + w - 1] = hexrgb('#584d53')
            a[fg + 1, x:x + w] = hexrgb('#4f4f40')
            x += w + int(g.integers(0, 2))
        return a

    def foreground(self, out, cam):
        """Grass blades and a few wild flowers on the near verge, moving twice as fast as the lane (whole pixels)."""
        L = self.L
        W, H = L['W'], L['H']
        up = self.r == '9x16'
        g = np.random.default_rng(21)
        rows = [L['fg'] + 4 + int(g.integers(0, max(2, H - L['fg'] - 6))) for _ in range(400)]
        for i in range(260 if up else 140):
            x = int(g.integers(0, 1400))
            base = rows[i] if up else L['fg'] + 6 + int(g.integers(0, 3))
            h = int(g.integers(5, 15)) if up else int(g.integers(3, 8))
            lean = 1 if g.random() < .5 else -1
            flower = g.random() < (.10 if up else .05)
            sx = ((x - 2 * cam) % 1400) - 200
            if not -6 < sx < W + 6:
                continue
            for k in range(h):
                yy = base - k
                X = sx + (lean * (k * k) // (h * 3))
                if 0 <= X < W and 0 <= yy < H:
                    out[yy, X] = hexrgb('#4f4f40') if k < h // 2 else hexrgb('#6e6a4a') if k < h - 2 else hexrgb('#87814c')
            if flower:
                X, yy = sx + lean * (h // 3), base - h
                for dx, dy in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1)):
                    if 0 <= X + dx < W and 0 <= yy + dy < H:
                        out[yy + dy, X + dx] = hexrgb('#e6d8d2') if (dx, dy) != (0, 0) else hexrgb('#f2b96a')

    def house_row(self, t):
        a = self.houses.copy()
        for name, (on, rects) in WINDOWS.items():
            if t >= on:
                continue
            for kind, (x, y, w, h) in rects:
                x, y = x - self.hoff[0], y - self.hoff[1]
                q = a[y:y + h, x:x + w]
                m = np.zeros(q.shape[:2], bool)
                for c in LIT:
                    m |= (q[..., :3] == c).all(2)
                if kind == 'glass':
                    q[..., :3][m] = hexrgb('#3c465f')
                    q[..., :3][m & ((np.arange(q.shape[0])[:, None] % 3) == 0)] = hexrgb('#4d5e8b')
                else:
                    q[..., :3][m] = hexrgb('#e7be9a')
        return a

    def street(self, t, lang):
        L, n = self.L, frame_of(t)
        W, H = L['W'], L['H']
        gx = S1 - 48 + walked(n)
        cam = gx - L['gx']
        k = night_of(t)
        out = np.zeros((H, W, 3), np.uint8)
        # sky: the dusk picture; from 8.5 s every beat moves it one step down the ramp of the sky, the top first
        so = L['sky']
        rows = np.clip(np.arange(H) - so, 0, self.sky.shape[0] - 1)
        sk, bare = self.sky_at(t)
        sky, bare = sk[rows][:, :W].copy(), bare[rows][:, :W]
        sx, sy0, sy1 = L['sun']                                       # the sun sinks behind the hills
        sy = int(round(ease_pos(t, 0, 8.5, sy0, sy1)))
        if t < 9:
            for y in range(sy - 6, sy + 7):
                for x in range(sx - 6, sx + 7):
                    d = (x - sx) ** 2 + (y - sy) ** 2
                    if 0 <= y < H and 0 <= x < W and d <= 38:
                        sky[y, x] = hexrgb('#fbd46c') if d <= 22 else hexrgb('#f5d3ab') if (x + y) % 2 else hexrgb('#f2b96a')
        if t > 10.0:                                                  # stars, where the sky has become bare night
            for i, (x, y, ph) in enumerate(self.stars):
                if t > 10.0 + ph * 1.6 and int((t + ph * 3) / .5) % 5 != 0 and bare[y, x]:
                    sky[y, x] = hexrgb('#e6d8d2') if i % 4 else hexrgb('#fbd46c')
        out[:] = sky
        for layer, f, y in ((self.hills, 4, L['hills']), (self.fields, 2, L['fields'])):     # parallax: a quarter and a half, whole pixels
            put(out, layer, -(cam // f) + (S1 - 158) // f - 10, y)
        v = L['verge']
        # near layer: tree, fence, houses, lamps
        tx_, ty_ = S1 + 2 - self.tree.shape[1] // 2 - cam, v + 2 - self.tree.shape[0]
        put(out, self.tree, tx_, ty_)
        treem = np.zeros((H, W), bool)                               # the autumn tree takes the night more deeply than the houses
        put_mask(treem, self.tree[..., 3] > 0, tx_, ty_)
        paint = self.paint_x(t)
        fen = fence(S2 - 16, HOUSES + 3, paint)
        put(out, fen, S2 - 16 - cam, v - 18)
        glow = np.zeros((H, W), bool)
        hr = self.house_row(t)
        hx, hy = HOUSES - cam, v + 1 - self.houses.shape[0]
        put(out, hr, hx, hy)
        for name, (on, rects) in WINDOWS.items():
            if t >= on:
                for kind, (x, y, w, h) in rects:
                    x, y = x - self.hoff[0] + hx, y - self.hoff[1] + hy
                    x0, x1, y0, y1 = max(x, 0), min(x + w, W), max(y, 0), min(y + h, H)
                    if x0 < x1 and y0 < y1:
                        q = out[y0:y1, x0:x1]
                        mm = np.zeros(q.shape[:2], bool)
                        for c in LIT:
                            mm |= (q == c).all(2)
                        glow[y0:y1, x0:x1] |= mm
        for lx, on in LAMPS:
            put(out, lamp(t >= on), lx - cam, v - 40)
            if t >= on and 0 <= lx - cam + 1 < W - 4:
                glow[v - 38, lx - cam + 1:lx - cam + 5] = True
        # the lane
        seg = self.ground[:, cam:cam + W]
        out[v - 3:v - 3 + seg.shape[0]][:, :seg.shape[1]] = seg[:H - v + 3]
        mid = np.zeros((H, W), bool)
        for lx, on in LAMPS:                                         # pools of lamp light on the lane
            if t >= on:
                for y in range(v, min(v + 16, L['fg'])):
                    w = 6 + (y - v) // 2
                    for x in range(lx - cam - w + 2, lx - cam + w + 2):
                        if 0 <= x < W and (x + y) % 2 == 0:
                            mid[y, x] = True
        self.leafs(out, t, cam, v)
        # her door opens: the doorway is lit behind her, the light falls on the lane (before the characters, who stand in it)
        warm = mid.copy()
        if t >= 12.0:
            dx = HOUSES - cam + 21 - self.hoff[0]
            dy = v + 1 - self.houses.shape[0] + 97 - self.hoff[1]
            open_ = min((t - 12.0) / .2, 1)
            leaf = int(round(20 * (1 - open_)))
            for y in range(dy, dy + 32):
                for x in range(dx + leaf, dx + 20):
                    if 0 <= x < W and 0 <= y < H:
                        out[y, x] = hexrgb('#e7a165') if y - dy < 2 else hexrgb('#fbd46c') if y - dy >= 28 else hexrgb('#f2b96a')
                        glow[y, x] = True
                if 0 <= dx + leaf - 1 < W and leaf < 20:
                    out[y, max(dx + leaf - 2, 0):dx + leaf] = hexrgb('#613a39')
            reach = int(round(18 * open_))
            for y in range(v - 2, min(v + reach, H)):
                w = 9 + (y - v)
                for x in range(dx + 10 - w, dx + 10 + w):
                    edge = min(x - (dx + 10 - w), dx + 10 + w - 1 - x)
                    if 0 <= x < W and (edge > 2 or (x + y) % 2 == 0):
                        warm[y, x] = True
        # characters, far to near
        sp = self.characters(t, n, gx, cam, k)
        shade = hexrgb('#584d53')
        for y, im, x, top, sw in sp:                                 # contact shadows on the lane
            if sw and y < 999:
                cxs = x + im.shape[1] // 2
                for dy, w in ((0, sw), (1, sw - 2)):
                    yy = y + dy
                    if 0 <= yy < H:
                        out[yy, max(cxs - w, 0):max(min(cxs + w, W), 0)] = shade
        for y, im, x, top, sw in sorted(sp, key=lambda q: q[0]):
            put(out, im, x, top)
            ys, xs = np.nonzero(im[..., 3])                           # a nearer sprite covers the lights of the farther ones
            ok = (ys + top >= 0) & (ys + top < H) & (xs + x >= 0) & (xs + x < W)
            glow[ys[ok] + top, xs[ok] + x] = False
            if y == 999:                                              # balloons and glints are signs, not things: no night on them
                ys, xs = np.nonzero(im[..., 3])
                for yy, xx in zip(ys + top, xs + x):
                    if 0 <= yy < H and 0 <= xx < W:
                        glow[yy, xx] = True
            if k >= 5 and y < 999:                                                # eyes and antenna bulbs of the robots
                e = (im[..., :3] == C['E']).all(2) & (im[..., 3] > 0)
                ys, xs = np.nonzero(e)
                for yy, xx in zip(ys + top, xs + x):
                    if 0 <= yy < H and 0 <= xx < W:
                        glow[yy, xx] = True
        self.foreground(out, cam)
        # light: the world darkens in palette steps; lights keep their colour; near lamps and her open door it stays lighter
        keep = (out == sky).all(2) | glow                            # the sky has its own night picture
        dark = self.darken(out, k, keep)
        if k and treem.any():
            deep = self.darken(out, min(k + k * 4 // NIGHT, NIGHT + 4), keep)
            dark[treem] = deep[treem]
        if warm.any():
            lit_ = self.darken(out, max(k - 6, 0), keep)
            dark[warm] = lit_[warm]
        return dark

    def paint_x(self, t):
        """Left edge of the fresh paint: it creeps left to the cat, waits, and goes on when the cat has left."""
        x = (S2 + 46) - int(t * 4)
        x = max(x, CATX + 6) if t < 9.0 else max(CATX + 6 - int((t - 9.0) * 6), S2 - 16)
        return x

    def leafs(self, out, t, cam, v):
        """Leaves on the lane (swept away by the sweeper) and a few falling from the tree."""
        sw = self.sweeper_x(t)
        for x, y, c in self.leaves:
            gone = x >= sw - 4 and t > 4.5
            if gone:
                k = (t - 4.5) - (S1 + 26 - x) / 24
                if 0 <= k < .35:                                      # a short flight to the verge
                    X, Y = x - cam - int(k * 20), v + y - int(np.sin(k / .35 * np.pi) * 6)
                    if 0 <= X < out.shape[1]:
                        out[Y, X] = c
                continue
            X = x - cam
            if 0 <= X < out.shape[1]:
                out[v + y, X] = c
        for x, ph, c in self.falling:
            k = ((t + ph) % 4.0) / 4.0
            X, Y = x - cam + int(5 * np.sin(k * 9 + ph)), v - 60 + int(k * 62)
            if 0 <= X < out.shape[1] and Y < v + 4:
                out[Y, X:X + 2] = c

    def sweeper_x(self, t):
        return S1 + 23 - max(0, frame_of(t) - frame_of(4.5))

    def characters(self, t, n, gx, cam, k):
        """Sprites as (feet row, picture, x, top, shadow width); balloons have no shadow."""
        L = self.L
        sp = []
        lit = 1 if k >= 5 else 0
        v = L['verge']
        # the girl: lifts her card when a question arrives, looks at the cat, answers with A
        st = step_of(n)
        hold = (1.8 <= t < 4.25) or (6.05 <= t < 8.25)
        look = -1 if (6.9 <= t < 7.7) or (8.5 <= t < 8.9) else 0
        press = (3.0 <= t < 3.08) or (4.0 <= t < 4.12) or (8.0 <= t < 8.12)
        nod = 1 if (4.3 <= t < 4.42) else 0
        blink = (int(t * FPS) % 70) in (0, 1) and st is None and not hold
        breathe = st is None and int(t / .5) % 2 == 1
        g = girl(st, look=look, blink=blink, nod=nod, hold=hold, press=press, glow=hold)
        if breathe:
            g = np.concatenate([np.zeros((1, g.shape[1], 4), np.uint8), g[:-1]])
            g[-3:] = girl(None, hold=hold)[-3:]
        sp.append((L['feet'], g, gx - 16 - cam, L['feet'] - 31, 9))
        for a0 in (1.8, 6.05):                                       # the question arrives on her card: a short glint
            if a0 <= t < a0 + .25:
                r = 2 + int((t - a0) / .083)
                star = np.zeros((2 * r + 1, 2 * r + 1, 4), np.uint8)
                for d in range(r - 1, r + 1):
                    for yy, xx in ((r - d, r), (r + d, r), (r, r - d), (r, r + d)):
                        star[yy, xx] = (252, 246, 232, 255)
                sp.append((999, star, gx - 16 - cam + 23 - r, L['feet'] - 31 + 14 - r, 0))
        # the sweeper: sweeps, notices her (!), asks (?), is glad, sweeps on along the way she came
        x = self.sweeper_x(t) - 4 - cam
        top = L['robot'] - 29
        b = 0
        if t < 1.25:
            ph, eyes = int(t / .125) % 4, 'open'
        elif t < 1.75:
            ph, eyes = None, 'up'
            b = 1 if t < 1.33 else 0
        elif t < 4.0:
            ph, eyes = None, 'blink' if 3.0 <= t < 3.08 else 'open'
        elif t < 4.5:
            ph, eyes = None, 'happy'
            b = 2 if 4.06 <= t < 4.2 else 0
        else:
            ph, eyes = int(t / .125) % 4, 'happy' if t < 5 else 'open'
        sp.append((L['robot'], sweeper(ph, eyes, lit, bounce=b), x, top, 7))
        for a0, a1, glyph in ((1.25, 1.75, BANG), (1.75, 4.0, ASKQ), (4.12, 4.75, NOTE)):
            if a0 <= t < a1:
                sp.append((999, art(glyph), x + 13, top - 4 - b, 0))
        # the painter: paints towards the cat, draws the brush back, dabs the tip of its tail white, draws back again and
        # holds the brush one pixel from its head; asks her; after her No it thinks (...), nods and paints on when the cat has gone
        px_ = self.paint_x(t)
        x = px_ - 6 - cam
        drip = None
        nod = 0
        if t < 5.0 or t >= 9.0:
            arm, eyes = [0, 1, 2, 1][int(t / .125) % 4], 'open'
        elif t < 8.0:
            arm = 'wind' if t < 5.25 or 5.5 <= t < 5.75 else 'tail' if t < 5.5 else 'back'
            eyes = 'up' if t < 5.25 else 'open' if t < 6.0 else 'blink' if 7.6 <= t < 7.68 else 'left'
            if t >= 5.9:
                drip = ((t - 5.9) % .75) / .75
        else:
            arm = 'back' if t < 8.4 else 0
            eyes = 'left' if t < 8.4 else 'closed'
            nod = 1 if (8.45 <= t < 8.6 or 8.75 <= t < 8.9) else 0
        sp.append((L['robot'], painter(arm, eyes, lit, nod, drip), x, L['robot'] - 40, 8))
        for a0, a1, glyph in ((6.0, 8.0, ASKQ), (8.05, 8.45, DOTS)):
            if a0 <= t < a1:
                sp.append((999, art(glyph), x + 17, L['robot'] - 32, 0))
        # the cat: sits on the pickets, gets a white tail tip, bristles, looks at the girl, jumps down and walks home with her
        cx0, cy0 = CATX - 5 - cam, v - 30
        painted = t >= PAINTED
        if t < 8.5:
            pose = 'CAT_ALARM' if PAINTED <= t < 6.5 else 'CAT_PLEAD' if 7.2 <= t else 'CAT_SIT'
            im = cat_art(pose, painted)
            if pose != 'CAT_ALARM' and int(t * FPS) % 41 in (0, 1):    # it blinks
                im[5:7][(im[5:7, :, :3] == hexrgb(CATC['e'])).all(2)] = (*hexrgb(CATC['Y']), 255)
            dy = 1 if t >= 8.38 else -1 if PAINTED <= t < PAINTED + .2 else 0     # it starts up at the dab, crouches before the jump
            sp.append((v - 1, im, cx0, cy0 + dy, 0))
            if PAINTED <= t < 6.25:
                sp.append((999, art(BANG), cx0 + 1, cy0 - 11, 0))
        else:
            j = min((t - 8.5) / .42, 1)                               # an arc down to the lane beside her
            gy = L['feet'] - 13
            cx = cx0 - int(round(j * 11))                            # down to her side
            cy = int(round(cy0 + 1 + j * (gy - cy0 - 1) - np.sin(j * np.pi) * 9))
            im = cat_art(0 if j < .5 else 2, painted)[:, ::-1] if j < 1 else cat_art('CAT_SIT', painted)
            if j < 1:
                cy += 5
            if j >= 1 and t >= 9.0:
                cx += walked(n) - walked(frame_of(9.0))
                if step_of(n) is not None:
                    im, cy = cat_art((n // 2) % 4, painted), L['feet'] - 8
                else:
                    cy = gy
            sp.append((L['feet'] + 1, im, cx, cy, 6 if j >= 1 else 0))
            if 8.95 <= t < 9.6:
                sp.append((999, art(HEART, extra={'c': '#d98174'}), cx + 1, cy - 11, 0))
        # the postman at the second house, the water carrier on the far side
        mp = [0, 0, 1, 1, 2, 2, 2, 1, 0, 0, 0, 0][int(t / .125) % 12]
        sp.append((v + 6, mailbot(mp, 'open', lit), HOUSES + 96 - cam, v + 6 - 30, 6))
        wx = WATER0 - n // 2
        sp.append((v + 4, water((n // 6) % 4, 'open', lit), wx - cam, v + 4 - 28, 7))
        return sp

    def dialogue(self, a, t, lang):
        """The question box of the robots: the picture of the request, the question, the cursor first on Deny, as on the card."""
        T = TEXT[lang]
        for q in ASKS:
            if q['open'] <= t < q['close']:
                return self.box(a, t, q, T['ask'], T['o'], 0, icon=q['icon'])
        return a

    def box(self, a, t, q, ask, opts, start, icon=None):
        L = self.L
        x, y, w, h = L['box']
        c = Canvas(a)
        if t < q['open'] + .08:
            c.box(x + w // 4, y + h // 4, w // 2, h // 2, 3)
            return c.array()
        c.box(x, y, w, h)
        two = self.r == '9x16'
        tx, ty = x + 10, y + 6
        if icon:
            arr = c.array().copy()
            put(arr, art(globals()[icon], extra=REQC[icon]), tx, ty + (2 if two else 0))
            c = Canvas(arr)
            tx += 16
        if t >= q.get('press', 99) + .02 and 'done' in q and t >= q['done']:
            c.text(tx, ty + (8 if two else 0), q['done_text'])
            return c.array()
        c.text(tx, ty, typed(ask, t - q['open'] - .1, max(14, len(ask) / .4)))     # letter by letter, whole within 0.4 s
        if t >= q['opts']:
            sel, last = start, q['opts']
            for when, i in q.get('moves', []):
                if t >= when:
                    sel, last = i, when
            ry = ty if not two else ty + 17
            ws = [c.width(o) for o in opts]
            xr = x + w - 12
            pos = [xr - ws[1] - 16 - ws[0], xr - ws[1]]
            pressed = t >= q['press']
            for i, o in enumerate(opts):                              # after the press the answer stands in a gold block
                if pressed and i == sel:
                    c.rect(pos[i] - 2, ry + 1, ws[i] + 4, 13, GOLD)
                col = INK if pressed and i == sel else PAPER if i == sel else DIM
                c.text(pos[i], ry, o, col)
            # the cursor blinks, but stands still for half a second after it has moved and before the key goes down
            solid = pressed or t - last < .5 or q['press'] - t < .5
            if solid or int((t - last) / .25) % 2 == 0:
                c.cursor(pos[sel] - 7, ry + 3, GOLD if pressed else PAPER)
        return c.array()


    # ---- the close-up: the card on the table ----------------------------------------------------------------------------
    def closeup_assets(self, src):
        L = self.L
        up = self.r == '9x16'
        t = np.asarray(Image.open(os.path.join(src, 'cont-table2-up.png' if up else 'cont-table2.png')).convert('RGB')).copy()
        red = (t == hexrgb('#a43e3c')).all(2)                        # red specks of the model: chipped enamel is dark steel, wood is wood
        mx, my = L['mug_box'][0:2], L['mug_box'][2:4]
        mug = np.zeros(red.shape, bool)
        mug[my[0]:my[1], mx[0]:mx[1]] = True
        t[red & mug] = hexrgb('#363639')
        wood = np.zeros(red.shape, bool)
        wood[L['table_top']:, :L['books_x']] = True
        t[red & wood & ~mug] = hexrgb('#955945')
        sh = -L['table']                                             # the table moves up under the card; below it, its front edge
        edge = np.zeros((sh, t.shape[1], 3), np.uint8)
        edge[0] = hexrgb('#c3724b')
        edge[1:4] = hexrgb('#734641')
        edge[4] = hexrgb('#613a39')
        edge[5:7] = hexrgb('#4c3034')                                # the apron under the board, then its shadow, dithered
        yy, xx = np.mgrid[0:max(sh - 7, 0), 0:t.shape[1]]
        f = (yy + 1) / max(sh - 6, 1)
        edge[7:] = np.where(((BAYER[yy % 4, xx % 4] + .5) / 16 < f)[..., None], hexrgb('#201d23'), hexrgb('#28242c'))
        g = np.random.default_rng(3)
        for x in range(t.shape[1]):                                  # a little grain on the front of the board
            if g.random() < .18:
                edge[1 + int(g.integers(0, 3)), x] = hexrgb('#854c44') if g.random() < .6 else hexrgb('#613a39')
        self.table = np.concatenate([t[sh:], edge]) if sh > 0 else t
        self.card = np.asarray(Image.open(os.path.join(src, f'card-{self.r}.png')))
        x0, y0, x1, y1 = json.load(open(os.path.join(src, f'card-{self.r}.json')))['box']
        self.cardbox = (x0, y0, x1, y1)
        P = px.oklab(self.pal)
        for y, d in ((y1, 3), (y1 + 1, 2)):                          # the card's shadow on the table, the lamp is at the upper left
            q = self.table[y, x0 + d:x1 + d].astype(float) * .62
            self.table[y, x0 + d:x1 + d] = self.pal[((px.oklab(q)[:, None] - P[None]) ** 2).sum(2).argmin(1)]
        meta = json.load(open(os.path.join(src, f'card-{self.r}.json')))
        self.leds, self.akey = meta['leds'], meta['a']
        self.hand = self.crop(np.asarray(Image.open(os.path.join(src, 'cont-hand.png')).convert('RGBA')))
        hm = self.hand[..., 3] > 0
        cols = np.nonzero(hm.any(0))[0]
        x0 = cols[0]
        ys = np.nonzero(hm[:, x0:x0 + 3].any(1))[0]
        self.tip = (int(x0), int(ys.mean()))                         # the tip of the finger

    def closeup(self, t, lang):
        L = self.L
        a = self.table.copy()
        W, H = L['W'], L['H']
        cup = L['mug']
        for i in range(3):                                           # steam from the cup
            k = ((t * .55 + i / 3) % 1.0)
            x, y = cup[0] + int(2 * np.sin(k * 7 + i * 2)), cup[1] - int(k * 22)
            if k < .85 and 0 <= y < H and (int(t * 8) + i) % 3:
                a[y, x] = hexrgb('#e6d8d2') if k < .5 else hexrgb('#c6a189')
        put(a, self.card, 0, 0)
        n_on = sum(t >= x for x in LEDS)
        for i, (x0, y0) in enumerate(self.leds):
            a[y0:y0 + 2, x0:x0 + 2] = LED_ON if (i < n_on or (i == 5 and n_on >= 5)) else LED_OFF
        ax, ay = self.akey
        press = SAVE['press']
        if press <= t < press + .3:                                  # the key goes down by one pixel
            q = a[ay - 4:ay + 5, ax - 4:ax + 5].copy()
            m = np.abs(q.astype(int) - hexrgb('#8e2643')).sum(2) < 90
            a[ay - 4:ay + 5, ax - 4:ax + 5][m] = hexrgb('#4c3034')
        # the finger: comes in from the right, presses, goes away
        tx = ax + 1
        if t < press - .5:
            off = W
        elif t < press:
            off = int(round((1 - ((t - (press - .5)) / .5) ** .5) * 70))
        else:
            off = int(round(((t - press - .3) / .4) ** 2 * 140)) if t >= press + .3 else 0     # gone by 16.7 s
        if off < W:
            put(a, self.hand, tx - self.tip[0] + off, ay - self.tip[1] + 1)
        return self.savebox(a, t, lang)

    def savebox(self, a, t, lang):
        T = TEXT[lang]
        if t < SAVE['open']:
            return a
        q = dict(SAVE, done_text=T['done'])
        return self.box(a, t, q, T['save'], T['s'], 0)

    def picture(self, t, lang):
        """The street, then an iris closes on her door (12.6 to 13.0 s) and opens again on the card (13.0 to 13.3 s)."""
        L = self.L
        if t < CUT:
            a = self.dialogue(self.street(t, lang), t, lang)
            if t >= CUT - .4:
                cx, cy = L['gx'] - 1, L['feet'] - 16
                a = self.iris(a, cx, cy, (CUT - t) / .4)
            return a
        a = self.closeup(t, lang)
        if t < CUT + .3:
            x0, y0, x1, y1 = self.cardbox
            a = self.iris(a, (x0 + x1) // 2, (y0 + y1) // 2, (t - CUT) / .3)
        return a

    def iris(self, a, cx, cy, k):
        L = self.L
        r = int(round(k * k * np.hypot(L['W'], L['H'])))
        yy, xx = np.mgrid[0:L['H'], 0:L['W']]
        out = a.copy()
        out[(xx - cx) ** 2 + (yy - cy) ** 2 > r * r] = INK
        return out


CARD_PAL = np.array([hexrgb(c) for c in ('#e9e2d3', '#cfc7b8', '#bbb7c5', '#9694ab', '#786d75', '#605b64', '#363639', '#28242c', '#17181b',
                                         '#8e2643', '#a43e3c', '#bf7273', '#4c3034')], np.uint8)
LED_OFF, LED_ON = hexrgb('#bbb7c5'), (252, 246, 232)


def cards(gen, out):
    """The exact card of the closing picture, reduced to the native grid at the same place. The silhouette, the lights
    and the keys come from the camera file of the closing render (gen/end/end-<ratio>.json), the surfaces from its
    first picture; the lights are drawn as pixels, so that they can be switched one by one."""
    pal = palette()
    for r, (W, H) in (('16x9', (1920, 1080)), ('9x16', (1080, 1920))):
        geo = json.load(open(os.path.join(gen, 'end', f'end-{r}.json')))
        b = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '0', '-i', os.path.join(gen, 'cards', f'end-{r}-zh.mp4'), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                           capture_output=True, check=True).stdout
        fr = np.frombuffer(b, np.uint8).reshape(H, W, 3)
        sm = px.tidy(px.snap(px.shrink(Image.fromarray(fr), W // 6), CARD_PAL))
        o = np.array(geo['outline'])
        x0, x1 = int(round(o[:, 0].min() / 6)), int(round(o[:, 0].max() / 6))
        y0, y1 = int(round(o[:, 1].min() / 6)), int(round(o[:, 1].max() / 6))
        cut = int(round((x1 - x0) * .105))                          # the 45 degree corner of the case
        m = np.zeros((H // 6, W // 6), bool)
        m[y0:y1, x0:x1] = True
        for k in range(cut):
            m[y0 + k, x0:x0 + cut - k] = False
        for (cx, cy) in ((x1 - 1, y0), (x0, y1 - 1), (x1 - 1, y1 - 1)):
            m[cy, cx] = False
        card = np.dstack([sm, np.where(m, 255, 0).astype(np.uint8)])
        leds = [(int(round(x / 6 - 1)), int(round(y / 6 - 1))) for x, y in geo['leds']]
        a = geo['keys']['A']
        Image.fromarray(card).save(os.path.join(out, f'card-{r}.png'))
        json.dump(dict(leds=leds, a=[int(round(a[0] / 6)), int(round(a[1] / 6))], box=[x0, y0, x1, y1]), open(os.path.join(out, f'card-{r}.json'), 'w'))
        print(r, 'box', x0, y0, x1, y1, 'leds', leds, 'A', a)


def film(src, out, ratios, langs, stills=None, sheet_=False):
    os.makedirs(out, exist_ok=True)
    for ratio in ratios:
        R = Road(src, ratio)
        R.closeup_assets(src)
        for lang in langs:
            if stills:
                for t in stills:
                    im = Image.fromarray(R.picture(t, lang))
                    im.resize((im.width * 3, im.height * 3), 0).save(os.path.join(out, f'continue-{ratio}-{lang}-{t:05.2f}.png'))
                continue
            w, h = (1920, 1080) if ratio == '16x9' else (1080, 1920)
            f = os.path.join(out, f'continue-{ratio}-{lang}.mp4')
            p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-',
                                  '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '8',
                                  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                                  '-movflags', '+use_metadata_tags', '-metadata', f'title=continue-{ratio}-{lang} (intermediate clip of film pixel-21)',
                                  '-metadata', 'comment=Pixel film Press A to Continue. Pixel characters and places are fictional; parts of the picture were generated with AI. '
                                  'Intermediate clip without the visible label: publish only the cut of films/pixel.json.',
                                  '-metadata', 'AIGC=' + json.dumps(dict(Label='1', ContentProducer='ANetResearch', ProduceID=f'continue-{ratio}-{lang}', ReservedCode1='',
                                                                         ContentPropagator='', PropagateID='', ReservedCode2=''), separators=(',', ':')), f], stdin=subprocess.PIPE)
            for i in range(round(LENGTH * FPS)):
                p.stdin.write(np.repeat(np.repeat(R.picture(i / FPS, lang), 6, 0), 6, 1).tobytes())
            p.stdin.close()
            p.wait()
            print(f, flush=True)

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if a[0] == 'prep':
        prep(a[1], a[2])
    elif a[0] == 'cards':
        cards(a[1], a[2])
    elif a[0] == 'continue':
        o = dict((x[2:].split('=', 1) + [''])[:2] for x in sys.argv[1:] if x.startswith('--'))
        film(a[1], a[2], o.get('ratio', '16x9,9x16').split(','), o.get('lang', 'zh,en').split(','),
             [float(x) for x in o['still'].split(',')] if o.get('still') else None)
    elif a[0] == 'sprites':
        fr = [girl(i) for i in range(12)] + [girl(), girl(blink=True), girl(look=-1), girl(hold=True), girl(hold=True, glow=True, press=True), girl(hold=True, look=-1)]
        fr += [cat_art(k, p) for k in ('CAT_SIT', 'CAT_ALARM', 'CAT_PLEAD') for p in (False, True)] + [cat_art(i, True) for i in range(4)]
        fr += [sweeper(i) for i in range(4)] + [sweeper(None, 'happy', bounce=2)]
        fr += [painter(i) for i in range(3)] + [painter(m) for m in BRUSH] + [painter(2, 'closed', nod=1)]
        fr += [art(globals()[k], extra=REQC[k]) for k in REQC]
        sheet(fr, 6).save(a[1])
