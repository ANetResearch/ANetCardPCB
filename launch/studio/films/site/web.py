"""Export the films of the landing page and encode them for the web.

    python3 web.py <work folder> <launch/site/src/assets/film> --root=<generated material> [--do=film,encode,button,looks]
                   [--langs=en,fr,es,zh] [--ratios=16x9,9x16] [--still=2.2,20.5] [--jobs=2]

film     "A Real Button" (keys.json, written by make.py) with film.py: master files in <work folder>
encode   from the masters real-button-<lang>-<16x9|9x16>.mp4 and .av1.mp4, 1600 x 900 and 810 x 1440, with sound
button   real-button-loop-<ratio>: A and B, silent, for ever; and its first picture as .jpg
looks    nine-looks-<ratio>: one card that turns through nine looks, silent, slower than the film; nine-looks.json says when each look is there, and
         the film has a key frame at each of these moments, so that the page can go to a look at once. Its first picture as .jpg
Both loops come from the clean pictures (gen/cg), which carry no words.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'film'))
import cv2  # noqa: E402
import numpy as np  # noqa: E402

import film  # noqa: E402
import type as ty  # noqa: E402

ty.AI.update(fr='Généré par IA', es='Generado con IA')          # type.py wants the word of every language, also of a film that needs none
SMALL = {'16x9': (1600, 900), '9x16': (810, 1440)}
FPS = 24


def run(*a):
    q = subprocess.run([str(x) for x in a], capture_output=True, text=True)
    if q.returncode:
        raise SystemExit(f'{a[0]}: {q.stderr.strip()[-600:]}')
    return q.stdout


def encode(src, out, ratio, sound=True, crf=(36, 25), keys=None):
    """One picture as AV1 and as H.264. src: a film, or a function that writes the pictures (BGR, of the size of ratio) into a pipe.
    keys: numbers of the pictures that become key frames, so that the page can enter the film there without waiting."""
    w, h = SMALL[ratio]
    put = ['-i', src] if isinstance(src, str) else ['-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', FPS, '-i', '-']
    vf = ['-vf', f'scale={w}:{h}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p']
    tags = ['-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-map_metadata', '-1']
    au = ['-c:a', 'aac', '-b:a', '128k'] if sound else ['-an']
    force = ['-force_key_frames', ','.join(f'{k / FPS:.5f}' for k in keys)] if keys else []
    for end, codec in (('.av1.mp4', ['-c:v', 'libsvtav1', '-preset', '4', '-crf', crf[0], '-g', '360', '-svtav1-params', 'tune=0:enable-overlays=0:film-grain=0']),
                       ('.mp4', ['-c:v', 'libx264', '-preset', 'slower', '-crf', crf[1], '-profile:v', 'high', '-g', '360'])):
        cmd = [str(x) for x in ['nice', '-n', '5', 'ffmpeg', '-v', 'error', '-y', *put, *vf, *codec, *force, *tags, *au, out + end]]
        if isinstance(src, str):
            run(*cmd)
        else:
            p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
            src(p.stdin)
            p.stdin.close()
            if p.wait():
                raise SystemExit(out + end)
    print(os.path.basename(out), *(f'{os.path.getsize(out + e) // 1024} KB' for e in ('.av1.mp4', '.mp4')), flush=True)


def pictures(path, ratio, first=0, last=None):
    """The pictures of a clean clip in the size of the web file."""
    w, h = SMALL[ratio]
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={w}:{h}:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
    n = 0
    while True:
        b = p.stdout.read(w * h * 3)
        if len(b) < w * h * 3:
            break
        if n >= first and (last is None or n < last):
            yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
        n += 1
    p.wait()


# ---- the keys, for ever: the shot with A and B goes there and back again, slowing down before it turns, so that no seam is seen -------------------
SHOT = (112, 221)                                   # pictures of cg/keys: from behind one cut to before the next
TURN = 12                                           # pictures over which it slows down


def there_and_back(n, turn):
    """Places 0 .. n-1 .. 0 of a loop: full speed in the middle, at rest where it turns."""
    way, x = [], 0.0
    while x < n - 1:
        way.append(x)
        x += min(1.0, max(.1, (min(x, n - 1 - x) + .4) / turn * 1.5))
    return way + [n - 1.0] + way[:0:-1]


def button_loop(root, out, ratio):
    pics = list(pictures(f'{root}/cg/keys-{ratio}.mp4', ratio, *SHOT))
    way = there_and_back(len(pics), TURN)

    def write(pipe):
        for x in way:
            i, k = int(x), x - int(x)
            a = pics[i]
            pipe.write((a if k < .02 else cv2.addWeighted(a, 1 - k, pics[min(i + 1, len(pics) - 1)], k, 0)).tobytes())
    encode(write, out, ratio, sound=False, crf=(40, 28))
    x = SMALL[ratio]
    cv2.imwrite(out + '.jpg', pics[0], [cv2.IMWRITE_JPEG_QUALITY, 93])
    print(' ', len(way), 'pictures', x, flush=True)


# ---- the looks: the turns of the film with rests that leave time to look, and a table of the moments for the page ---------------------------------
# blender/cgfilms.py, COLORS: half turns of 8 pictures that end on the beats LANDS of 18 pictures each; the face that is seen after each of them
LANDS = [0, 1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]
SEEN = [('cream', 'F'), ('obsidian', 'F'), ('obsidian', 'B'), ('gauge', 'F'), ('indigo', 'F'), ('indigo', 'B'), ('panel', 'F'), ('sage', 'F'), ('sage', 'B'), ('sand', 'F'), ('lilac-grey', 'F'), ('lemon', 'F'), ('cream', 'F')]
BEAT, HALF, REST = 18, 8, dict(F=34, B=26)          # pictures: a beat, a half turn, how long a face is seen
GAIN = (1.075, 1.04, 1.02)                          # blue, green, red: from the warm lamp of the film to the neutral studio of the page (tokens.css, --sweep-floor)


def neutral():
    """A table for cv2.LUT: the gain, and nothing of it left in the lights."""
    x = np.arange(256) / 255
    return np.stack([np.minimum(255, 255 * x * (1 + (g - 1) * (1 - x ** 6))) for g in GAIN], 1).round().astype(np.uint8).reshape(1, 256, 3)


def looks_plan():
    """The list of pictures of the clip, and for every look [turn begins, edge on, it stands, it turns away] in pictures of the new film."""
    order, table = [], {}
    for i, (name, face) in enumerate(SEEN):
        land = LANDS[i] * BEAT
        if i:
            start = len(order)
            order += list(range(land - HALF, land + 1))
            edge, stands = start + HALF // 2, start + HALF
        else:
            edge = stands = 0
        if i == len(SEEN) - 1:                       # the first look has come back: what stands now is the beginning of the loop
            table['cream'] = [start, edge, stands, table['cream'][3]]
            order += [LANDS[0] + 1] * 4
            break
        still = land + 2 if i else 1
        order += [still] * REST[face]
        if face == 'F':
            table[name] = [0 if not i else start, edge, stands, len(order)]
    return order, table


def looks(root, out, ratio):
    order, table = looks_plan()
    want, keep, lut = set(order), {}, neutral()
    for n, p in enumerate(pictures(f'{root}/cg/colors-{ratio}.mp4', ratio)):
        if n in want:
            keep[n] = cv2.LUT(p, lut)

    def write(pipe):
        for n in order:
            pipe.write(keep[n].tobytes())
    keys = sorted({k for t in table.values() for k in t[:2] + t[3:]})
    encode(write, out, ratio, sound=False, crf=(38, 27), keys=keys)
    cv2.imwrite(out + '.jpg', keep[1], [cv2.IMWRITE_JPEG_QUALITY, 95])
    with open(os.path.join(os.path.dirname(out), 'nine-looks.json'), 'w', encoding='utf-8') as f:
        json.dump(dict(note='seconds of nine-looks-<ratio>.mp4 for every look: the turn begins, the card is edge on, it stands, it turns away again; written by launch/studio/films/site/web.py',
                       seconds=round(len(order) / FPS, 4), looks={k: [round(x / FPS, 4) for x in v] for k, v in table.items()}), f, indent=1)
    print(' ', len(order), 'pictures', flush=True)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    work, assets, root = os.path.abspath(a[0]), os.path.abspath(a[1]), os.path.abspath(o['root'])
    langs, ratios, do = o.get('langs', 'en,fr,es,zh').split(','), o.get('ratios', '16x9,9x16').split(','), o.get('do', 'film,encode,button,looks').split(',')
    os.makedirs(work, exist_ok=True)
    os.makedirs(assets, exist_ok=True)
    if 'film' in do:
        for r in ratios:
            for i in range(0, len(langs), 2):
                sys.argv = ['film.py', os.path.join(HERE, 'keys.json'), 'web', ','.join(langs[i:i + 2]), r, work, f'--root={root}'] + ([f'--still={o["still"]}'] if 'still' in o else [])
                film.main()
    jobs = []
    if 'encode' in do and 'still' not in o:
        jobs += [lambda l=l, r=r: encode(os.path.join(work, f'keys-web-{l}-{r}.mp4'), os.path.join(assets, f'real-button-{l}-{r}'), r) for r in ratios for l in langs]
    if 'button' in do:
        jobs += [lambda r=r: button_loop(root, os.path.join(assets, f'real-button-loop-{r}'), r) for r in ratios]
    if 'looks' in do:
        jobs += [lambda r=r: looks(root, os.path.join(assets, f'nine-looks-{r}'), r) for r in ratios]
    with ThreadPoolExecutor(int(o.get('jobs', 2))) as ex:
        list(ex.map(lambda j: j(), jobs))


if __name__ == '__main__':
    main()
