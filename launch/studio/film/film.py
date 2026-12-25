"""Cut a film from one JSON file: picture, dissolves, grading, type, grain, sound, levels.

    python3 film.py films/save.json 60 zh 16x9 <out folder> --root=<generated material> [--draft] [--no-type] [--sound-only]
    python3 film.py films/save.json 60 zh,en 16x9 <out folder> --root=...                      both languages in one pass
    python3 film.py films/save.json 60 zh 16x9 <out folder> --root=... --still=12.5,38.4       pictures of single moments

File (all times in seconds of the film):
  {"name": "save", "cuts": {"60": {"seconds": 60,
     "video": [{"src": "plates/v1988-{r}.mp4", "at": 0, "in": 0.2, "fade": 0.8, "focus": {"3x4": [.5, .45]}, "push": [1, 1.03],
                "grade": {"gain": [1, 1, 1], "contrast": 1.05, "pivot": .4, "gamma": 1, "sat": 1}, "from": {"1x1": "9x16"}}],
     "sound": [{"file": "music/save60.wav", "bus": "music", "at": 0, "gain": 0},
               {"file": "audio/father.wav", "bus": "voice", "in": 1.34, "out": 10.28, "at": 41.3, "level": -19, "room": .05},
               {"fx": "key", "at": 38.33, "level": -30}],
     "type": [... see type.py ...]}}}

A cut may hold "by": {"16x9": {...}, "9x16": {...}} instead, if the pictures of the ratios have different times.
"ai": false at the top marks a film without any generated picture or voice; all others carry the AIGC record in the file.
{r} is the drawn ratio (16x9 or 9x16), {ratio} the ratio of the export, {lang} the language. A sound entry may have "env", gain in dB over the seconds
of the file. An entry with "lang" or
"only" (list of ratios) is used only there. A shot lasts until the next one begins; "fade" is a dissolve at its beginning.
Square and 3:4, 4:5 exports are cut from the nearer master ("from"), around "focus" (0..1 of the picture). The square one has
a band for the subtitles below its picture; a shot with "full": true covers it.
Needs OpenCV, ffmpeg and, for the type, HyperFrames (type.py).
"""
import hashlib
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'audio'))
import engine as e  # noqa: E402

FPS = 24
SIZE = {'16x9': (1920, 1080), '9x16': (1080, 1920), '1x1': (1080, 1080), '3x4': (1080, 1440), '4x5': (1080, 1350)}
LINEAR = np.repeat((np.linspace(0, 1, 256) ** 2.2).astype(np.float32)[:, None, None], 3, 2)
MASTER = {'16x9': '16x9', '9x16': '9x16', '1x1': '16x9', '3x4': '9x16', '4x5': '9x16'}
STAGE, BAND = {'1x1': 864}, (.082, .070, .062)          # a square film shows its picture as 5:4; below it stands a dark band for the subtitles


# ---- picture -------------------------------------------------------------------------------------------------------------
class Shot:
    """One entry of the picture track: reads its file from the in-point and returns pictures of the export size as 0..1 float."""

    def __init__(self, s, root, ratio, lang, start, end, draft=False):
        self.s, self.start, self.end = s, start, end
        r = s.get('from', {}).get(ratio, MASTER[ratio]) if isinstance(s.get('from', {}), dict) else s['from']
        f = s['src'].replace('{ratio}', ratio).replace('{r}', r).replace('{lang}', lang)
        self.path = f if os.path.isabs(f) else os.path.join(root, f)
        if not os.path.exists(self.path):
            raise SystemExit(f'missing: {self.path}')
        self.W, self.H = SIZE[ratio]
        stage = self.H if s.get('full') else STAGE.get(ratio, self.H)
        if draft:
            self.W, self.H, stage = self.W // 3 * 2 // 2, self.H // 3 * 2 // 2, stage // 3 * 2 // 2
        self.band = np.broadcast_to(np.round(np.float32(BAND) * 16320).astype(np.int16), (self.H - stage, self.W, 3)).copy() if stage < self.H else None
        self.H = stage
        self.film = self.path.lower().endswith(('.mp4', '.mov', '.mkv', '.webm'))
        q = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,nb_frames', '-of', 'json', self.path], capture_output=True, text=True, check=True).stdout
        q = json.loads(q)['streams'][0]
        self.w, self.h = int(q['width']), int(q['height'])
        self.frames = int(q.get('nb_frames') or 0)
        focus = s.get('focus', [.5, .5])
        focus = focus.get(ratio, focus.get('*', [.5, .5])) if isinstance(focus, dict) else focus
        zoom = s.get('zoom', 1.0)
        zoom = zoom.get(ratio, zoom.get('*', 1.0)) if isinstance(zoom, dict) else zoom
        k = max(self.W / self.w, self.H / self.h) * zoom
        self.sw, self.sh = int(round(self.w * k / 2) * 2), int(round(self.h * k / 2) * 2)
        self.x = int(round(min(max(focus[0] * self.sw - self.W / 2, 0), self.sw - self.W)))
        self.y = int(round(min(max(focus[1] * self.sh - self.H / 2, 0), self.sh - self.H)))
        self.p, self.i, self.now = None, -1, None
        self.into = s['in'].get(r, 0) if isinstance(s.get('in'), dict) else s.get('in', 0)
        self.push = s.get('push')
        self.lut, self.mix = self.grade(s.get('grade'))
        self.table16, self.still, self.last = None, None, None

    @staticmethod
    def grade(g):
        x = np.linspace(0, 1, 256)
        if not g:
            return np.repeat(x[:, None], 3, 1).astype(np.float32), None
        out = []
        for c in range(3):
            y = x * np.broadcast_to(g.get('gain', 1), 3)[c]
            y = np.clip(y, 0, 1) ** (1 / np.broadcast_to(g.get('gamma', 1), 3)[c])
            k, p = g.get('contrast', 1), g.get('pivot', .42)
            if k != 1:                                                         # filmic S: exact at 0, pivot and 1
                a = np.where(y < p, p * (y / p) ** k, 1 - (1 - p) * ((1 - y) / (1 - p)) ** k)
                y = a
            y = y * (1 - g.get('lift', 0)) + g.get('lift', 0)
            out.append(y)
        s = g.get('sat', 1)
        m = None
        if s != 1:
            l = np.array([.2126, .7152, .0722])
            m = (np.eye(3) * s + (1 - s) * l[None]).astype(np.float32)
        return np.stack(out, 1).astype(np.float32), m

    def table(self):
        return np.round(self.lut * 255 * 64).astype(np.int16)[:, None, :]

    def open(self, first):
        t = self.into + first / FPS
        vf = f'fps={FPS},scale={self.sw}:{self.sh}:flags=lanczos+accurate_rnd:in_color_matrix=bt709:in_range=tv:out_range=pc,crop={self.W}:{self.H}:{self.x}:{self.y},format=rgb24'
        self.p = subprocess.Popen(['ffmpeg', '-v', 'fatal', '-threads', '2', '-ss', f'{t:.4f}', '-i', self.path, '-vf', vf, '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=self.W * self.H * 3)
        self.i = first - 1

    def raw(self, n):
        import cv2
        if not self.film:
            if self.now is None:
                a = cv2.cvtColor(cv2.imread(self.path, cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
                a = cv2.resize(a, (self.sw, self.sh), interpolation=cv2.INTER_AREA if self.sw < a.shape[1] else cv2.INTER_CUBIC)
                self.now = a[self.y:self.y + self.H, self.x:self.x + self.W].copy()
            return self.now
        if self.p is None:
            self.open(n)
        while self.i < n:
            b = self.p.stdout.read(self.W * self.H * 3)
            if len(b) < self.W * self.H * 3:                                    # the clip is over: its last picture stands
                if self.now is None:
                    raise SystemExit(f'no picture in {self.path} from {self.into} s')
                self.i = n
                self.short = True
                break
            self.now = np.frombuffer(b, np.uint8).reshape(self.H, self.W, 3)
            self.i += 1
        return self.now

    def picture(self, t):
        """Picture at film time t as 16 bit integers, 64 steps per 8 bit value. Asked twice for one moment, it gives the same picture."""
        if self.last is None or self.last[0] != t:
            self.last = (t, self.make(t))
        return self.last[1]

    def make(self, t):
        import cv2
        n = int(round((t - self.start) * FPS))
        a = self.raw(max(n, 0))
        if not self.film and not self.push and self.still is not None:
            return self.still if self.band is None else np.concatenate([self.still, self.band])
        if self.table16 is None:
            self.table16 = self.table()
        out = cv2.LUT(a, self.table16)
        if self.mix is not None:
            out = np.clip(cv2.transform(out.astype(np.float32), self.mix), 0, 16320).astype(np.int16)
        if not self.film and not self.push:
            self.still = out
        if self.push:
            k = np.clip((t - self.start) / max(self.end - self.start, 1e-6), 0, 1)
            z = self.push[0] + (self.push[1] - self.push[0]) * k
            cx, cy = self.s.get('push_at', [.5, .5])
            cx, cy = cx * self.W, cy * self.H
            out = cv2.warpAffine(out.astype(np.float32), np.float32([[z, 0, cx - z * cx], [0, z, cy - z * cy]]), (self.W, self.H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            out = np.rint(out, out=out).astype(np.int16)                         # twice as fast as with integers
        return out if self.band is None else np.concatenate([out, self.band])

    def close(self):
        if self.p:
            self.p.stdout.close()
            self.p.terminate()
            self.p.wait()
            self.p = None


class Grain:
    """Light film grain: soft, mostly in the middle tones, the same for every export of a film. It also hides the 8 bit steps."""

    def __init__(self, w, h, strength=.0062, seed=7):
        import cv2
        g = np.random.default_rng(seed)
        self.w, self.h = w, h
        t = [cv2.GaussianBlur(g.standard_normal((h + 256, w + 256)).astype(np.float32), (0, 0), .62) for _ in range(3)]
        self.tiles = [np.round(np.clip(x / x.std(), -4, 4) * strength * 255 * 64).astype(np.int16) for x in t]
        l = np.arange(256) / 255
        self.weight = np.round(np.clip(1.25 - 1.6 * (l - .42) ** 2 / .3, .2, 1.25) * 128).astype(np.int16)[:, None]

    def add(self, img, n):
        """Adds the grain and rounds to 8 bit."""
        import cv2
        r = np.random.default_rng(1000 + n)
        y, x = r.integers(0, 256, 2)
        t = self.tiles[n % 3][y:y + self.h, x:x + self.w]
        base = cv2.convertScaleAbs(img, alpha=1 / 64)
        g = cv2.multiply(t, cv2.LUT(cv2.cvtColor(base, cv2.COLOR_RGB2GRAY), self.weight), scale=1 / 128)
        return cv2.convertScaleAbs(cv2.max(cv2.add(img, cv2.merge([g, g, g])), 0), alpha=1 / 64)


class Type:
    """The PNG files of the type layer; most neighbours are identical and are decoded only once."""

    def __init__(self, files, w, h):
        self.f, self.w, self.h, self.key, self.now = files, w, h, None, None

    def over(self, img, n, shared=False):
        """shared: another language uses the same picture, so it is copied before something is laid over it."""
        import cv2
        if n >= len(self.f):
            return img
        b = open(self.f[n], 'rb').read()
        k = hash(b)
        if k != self.key:
            self.key, self.now = k, None
            q = cv2.imdecode(np.frombuffer(b, np.uint8), cv2.IMREAD_UNCHANGED)
            if q is not None and q.ndim == 3 and q.shape[2] == 4 and q[..., 3].any():
                if (q.shape[1], q.shape[0]) != (self.w, self.h):
                    q = cv2.resize(q, (self.w, self.h), interpolation=cv2.INTER_AREA)
                m = q[..., 3] > 0
                ys, xs = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0))
                y0, y1, x0, x1 = ys[0], ys[-1] + 1, xs[0], xs[-1] + 1
                q = q[y0:y1, x0:x1].astype(np.float32)
                a = q[..., 3:] / 255
                self.now = (y0, y1, x0, x1, 1 - np.repeat(a, 3, 2), cv2.cvtColor(q[..., :3], cv2.COLOR_BGR2RGB) * a)
        if self.now is None:
            return img
        y0, y1, x0, x1, keep, rgb = self.now
        if shared:
            img = img.copy()
        p = img[y0:y1, x0:x1]
        img[y0:y1, x0:x1] = cv2.convertScaleAbs(cv2.add(cv2.multiply(p.astype(np.float32), keep), rgb))
        return img


def chosen(items, lang, ratio):
    return [i for i in items if i.get('lang', lang) == lang and ratio in i.get('only', [ratio])]


def picture(cut, langs, ratio, root, outs, type_png=None, draft=False, stills=None, crf=17, begin=None):
    """langs, outs and type_png are lists of the same length. Languages that show the same shot share its decoding, grading and
    grain: two languages of a film take two thirds of the time of two separate exports, and the files are the same.
    begin: the first picture of every file, if only the end of a film is made (ending.py); the type layer begins with the lowest."""
    if isinstance(langs, str):                                                 # one language
        langs, outs, type_png = [langs], [outs], [type_png]
    import cv2
    cv2.setNumThreads(3)
    W, H = SIZE[ratio]
    if draft:
        W, H = W // 3 * 2 // 2, H // 3 * 2 // 2
    end, known, stacks = cut['seconds'], {}, []
    for lang in langs:
        v, row = sorted(chosen(cut['video'], lang, ratio), key=lambda s: s['at']), []
        for i, s in enumerate(v):
            to = v[i + 1]['at'] + v[i + 1].get('fade', 0) if i + 1 < len(v) else end
            k = json.dumps([dict(s, lang='', src=s['src'].replace('{lang}', lang)), to], sort_keys=True)
            if k not in known:
                known[k] = Shot(s, root, ratio, lang, s['at'], to, draft)
            row.append(known[k])
        stacks.append(row)
    grain = Grain(W, H, cut.get('grain', .0062))
    begin = begin or [0] * len(langs)
    frames = range(min(begin), round(end * FPS)) if stills is None else [round(t * FPS) for t in stills]
    encs = []
    if stills is None:
        for out in outs:
            c = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf',
                 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryfast', '-tune', 'film',
                 '-crf', str(24 if draft else crf), '-g', '48', '-bf', '2', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-threads', '6', out]
            encs.append(subprocess.Popen(c, stdin=subprocess.PIPE))
    texts = [Type(x, W, H) if x else None for x in (type_png or [None] * len(langs))]
    warned = set()

    def running(shots, t):
        """The shots that are seen at the time t, from the lowest up."""
        row = []
        for i, s in enumerate(shots):
            nxt = shots[i + 1] if i + 1 < len(shots) else None
            if t >= s.start - 1e-6 and not (nxt and t >= nxt.start + nxt.s.get('fade', 0) - 1e-6):
                row.append((i, s))
        return row

    def compose(row, t):
        img = None
        for i, s in row:
            a = s.picture(t)
            f = s.s.get('fade', 0)
            if img is None or f <= 0:
                if img is None and f > 0 and i == 0 and t < s.start + f:        # the film begins out of the paper colour
                    k = (t - s.start + 1 / FPS) / f
                    a = (np.float32(cut.get('paper', [.09, .085, .08])) * 16320 * (1 - k) + a * k).astype(np.int16)
                img = a
            elif t < s.start + f:
                k = (t - s.start + .5 / FPS) / f
                k = k * k * (3 - 2 * k)
                img = cv2.addWeighted(cv2.LUT(cv2.convertScaleAbs(img, alpha=1 / 64), LINEAR), 1 - k, cv2.LUT(cv2.convertScaleAbs(a, alpha=1 / 64), LINEAR), k, 0)
                img = cv2.pow(img, 1 / 2.2, None).__mul__(16320).astype(np.int16)                                      # light adds up in linear values
            else:
                img = a
            if getattr(s, 'short', False) and s.path not in warned:
                warned.add(s.path)
                print(f'note: {os.path.basename(s.path)} ends at {t:.2f} s, its last picture stands', flush=True)
        return img
    for n in frames:
        t = n / FPS
        rows = [running(shots, t) for shots in stacks]
        for s in known.values():                                               # a clip that is over in every language is closed
            if s.p and t > s.end and not any(s is x for r in rows for _, x in r):
                s.close()
        done = []
        for j, row in enumerate(rows):
            if n < begin[j]:
                continue
            o = next((x for r, x in done if len(r) == len(row) and all(a is b for (_, a), (_, b) in zip(r, row))), None)
            if o is None:
                o = grain.add(compose(row, t), n)
                done.append((row, o))
            if texts[j]:
                o = texts[j].over(o, n - min(begin), len(langs) > 1)
            if encs:
                encs[j].stdin.write(memoryview(np.ascontiguousarray(o)).cast('B'))
            else:
                cv2.imwrite(f'{outs[j]}-{t:06.2f}.png', cv2.cvtColor(o, cv2.COLOR_RGB2BGR))
    for s in known.values():
        s.close()
    for e_ in encs:
        e_.stdin.close()
    if any([e_.wait() for e_ in encs]):
        raise SystemExit('encoding failed')


# ---- sound ---------------------------------------------------------------------------------------------------------------
def kweight(x):
    """Energy curve with the K weighting of ITU-R BS.1770 (magnitude only)."""
    n = 1 << int(np.ceil(np.log2(len(x) + 1)))
    f = np.fft.rfftfreq(n, 1 / e.SR)
    z = np.exp(-2j * np.pi * f / e.SR)
    h1 = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z ** 2) / (1 - 1.69065929318241 * z + .73248077421585 * z ** 2)
    h2 = (1 - 2 * z + z ** 2) / (1 - 1.99004745483398 * z + .99007225036621 * z ** 2)
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * np.abs(h1 * h2)[:, None], n, axis=0)[:len(x)]


def level(x):
    """Gated loudness (LUFS) of stereo sound of any length."""
    y = (kweight(x) ** 2).sum(1)
    b, h = int(.4 * e.SR), int(.1 * e.SR)
    if len(y) < b:
        return -.691 + 10 * np.log10(y.mean() + 1e-12)
    c = np.concatenate([[0], np.cumsum(y)])
    i = np.arange(0, len(y) - b + 1, h)
    p = (c[i + b] - c[i]) / b
    p = p[p > 10 ** ((-70 + .691) / 10)]
    if not len(p):
        return -70.0
    p = p[p > p.mean() / 10]
    return -.691 + 10 * np.log10(p.mean())


_files = {}


def load(path, chain=''):
    k = (path, chain)
    if k not in _files:
        c = ['ffmpeg', '-v', 'error', '-i', path] + (['-af', chain] if chain else []) + ['-ac', '2', '-ar', str(e.SR), '-f', 'f32le', '-']
        _files[k] = np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(np.float64)
    return _files[k]


VOICE = 'highpass=f=78,equalizer=f=240:t=q:w=1.1:g=-1.5,equalizer=f=3200:t=q:w=1.2:g=1.2,acompressor=threshold=-24dB:ratio=2.2:attack=8:release=170:knee=5,deesser=i=0.25'


def fx(kind, seed=0):
    """Sounds of the keys, computed: a soft rubber key, a hard piano key of the old recorder, the paper-dry tick of the roller."""
    g = e.rng('fx', kind, seed)
    n = int(.35 * e.SR)
    t = np.arange(n) / e.SR
    hit = lambda at, d, lo, hi, a: e.lowpass(e.highpass(g.standard_normal(n) * np.exp(-np.maximum(t - at, 0) / d) * (t >= at), lo), hi) * a  # noqa: E731
    tone = lambda at, f, d, a: np.sin(2 * np.pi * f * np.maximum(t - at, 0)) * np.exp(-np.maximum(t - at, 0) / d) * (t >= at) * a  # noqa: E731
    if kind == 'key':            # rubber dome of a real cross key or button: a dull drop, no snap
        x = hit(.004, .006, 500, 3800, .55) + tone(.004, 178, .016, .85) + tone(.005, 324, .010, .4) + hit(.004, .0016, 2500, 9000, .16)
    elif kind == 'up':
        x = hit(.004, .004, 900, 5200, .26) + tone(.004, 262, .009, .3)
    elif kind == 'snap':         # A and B of the SP type: a small metal dome under the key
        x = hit(.004, .0022, 1800, 9000, .75) + tone(.004, 640, .006, .4) + tone(.004, 210, .012, .5)
    elif kind == 'tick':
        x = hit(.004, .0014, 3000, 11000, .6) + tone(.004, 1150, .004, .25)
    elif kind == 'recorder':     # the Record key of 1988
        x = hit(.004, .010, 300, 5200, .8) + tone(.004, 122, .030, .9) + hit(.052, .005, 1200, 7000, .5) + tone(.052, 340, .012, .3)
    else:
        raise SystemExit(f'unknown sound {kind}')
    return np.stack([x, x], 1) * .5


def smooth(env, up=.03, down=.38):
    b = 256
    m = len(env) // b
    v = env[:m * b].reshape(m, b).max(1)
    a, r = np.exp(-b / (up * e.SR)), np.exp(-b / (down * e.SR))
    for i in range(1, m):
        k = a if v[i] > v[i - 1] else r
        v[i] = v[i - 1] * k + v[i] * (1 - k)
    return np.interp(np.arange(len(env)), np.arange(m) * b + b / 2, v)


def sound(cut, lang, root, out, target=-14.0, peak=-1.0):
    """Mix: voices to the front, music and room below them, one loudness for every film."""
    key = json.dumps([chosen(cut['sound'], lang, r) for r in ('16x9',)] + [cut['seconds'], cut.get('duck', 7), target, 4], sort_keys=True)
    key = hashlib.sha1(key.encode()).hexdigest()
    if os.path.exists(out) and os.path.exists(out + '.key') and open(out + '.key').read() == key:
        return out
    sec = cut['seconds']
    bus = {k: np.zeros((int(sec * e.SR) + e.SR * 4, 2)) for k in ('music', 'voice', 'scene', 'amb', 'fx')}
    for s in chosen(cut['sound'], lang, '16x9'):
        if 'fx' in s:
            x, b = fx(s['fx'], s.get('seed', 0)), 'fx'
        else:
            f = s['file'].replace('{lang}', lang)
            f = f if os.path.isabs(f) else os.path.join(root, f)
            b = s.get('bus', 'fx')
            x = load(f, s.get('chain', VOICE if b == 'voice' else ''))
            i, o = int(s.get('in', 0) * e.SR), int(s.get('out', len(x) / e.SR) * e.SR)
            x = x[max(i, 0):o]
        a, z = s.get('fade', [.012, .06] if b == 'voice' else [0, 0] if b in ('music', 'fx') else [.6, .9])
        x = e.fade(x.copy(), a, z)
        if s.get('env'):                                                       # [[second of the file, dB], ...]: single quiet words are raised
            t, d = np.array(s['env'], float).T
            x *= (10 ** (np.interp(np.arange(len(x)) / e.SR + s.get('in', 0), t, d) / 20))[:, None]
        if 'level' in s:
            x *= 10 ** ((s['level'] - level(x)) / 20)
        x *= 10 ** (s.get('gain', 0) / 20)
        if s.get('room'):
            tail = np.concatenate([x, np.zeros((int(1.2 * e.SR), 2))])
            x = tail + e.room(tail, s.get('size', .9), 4200, .008, 3, 180) * s['room']
        if s.get('pan'):
            x = x * np.array([np.cos((s['pan'] + 1) * np.pi / 4), np.sin((s['pan'] + 1) * np.pi / 4)]) * np.sqrt(2)
        k = int(round(s['at'] * e.SR))
        if k < 0:
            x, k = x[-k:], 0
        m = min(len(x), len(bus[b]) - k)
        bus[b][k:k + m] += x[:m]
    v = np.abs(bus['voice'] + bus['scene']).max(1)                              # scene: sound of a clip with its own dialogue
    if v.max() > 0:
        early = int(.14 * e.SR)                                                # the music goes back a little before a voice begins, and not at once
        v = np.concatenate([v[early:], np.zeros(early)])
        on = np.clip(smooth(v, .11, .55) / (np.percentile(v[v > v.max() * .05], 60) + 1e-9), 0, 1)
        bus['music'] *= (10 ** (-cut.get('duck', 7) * on / 20))[:, None]
        bus['amb'] *= (10 ** (-3 * on / 20))[:, None]
    x = sum(bus.values())[:int(sec * e.SR)]
    x = e.fade(x, 0, cut.get('sound_out', .35))
    wav = out
    for _ in range(3):                                                         # loudness and true peak together
        e.write(wav, x)
        q = e.loudness(wav)
        g = target - q['I']
        if abs(g) < .15 and q['TP'] <= peak + .05:
            break
        x = e.limiter(x * 10 ** (g / 20), 10 ** ((peak - .35) / 20))
    e.write(wav, x)
    q = e.loudness(wav)
    print(f'sound: {q["I"]:.1f} LUFS, {q["TP"]:.1f} dBTP, range {q["LRA"]:.1f} LU', flush=True)
    with open(out + '.key', 'w') as f:
        f.write(key)
    return out


def record(name, producer='ANetResearch'):
    """The one record on artificial content that GB 45438-2025 asks for inside a file (key AIGC; label 1: generated)."""
    return json.dumps(dict(Label='1', ContentProducer=producer, ProduceID=name, ReservedCode1='', ContentPropagator='', PropagateID='', ReservedCode2=''), separators=(',', ':'))


# ---- together ------------------------------------------------------------------------------------------------------------
def finish(film, lang, name, picture_file, wav, out):
    """Picture and sound in one file, with the title and the record on generated content."""
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', picture_file, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart+use_metadata_tags',
                    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-metadata', f'title={film.get("title", {}).get(lang, name)}']
                   + (['-metadata', 'AIGC=' + record(name)] if film.get('ai', True) else []) + [out], check=True)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    film = json.load(open(a[0], encoding='utf-8'))
    name, langs, ratio, out = a[1], a[2].split(','), a[3], os.path.abspath(a[4])
    cut, own = dict(film['cuts'][name]), ''
    if 'by' in cut:                                                            # a cut whose pictures have their own times in every drawn ratio
        k = ratio if ratio in cut['by'] else '9x16' if '9x16' in cut['by'] else '16x9'
        cut, own = dict(cut['by'][k]), '-' + k
    root = os.path.abspath(o.get('root', '.'))
    os.makedirs(out, exist_ok=True)
    draft = 'draft' in o
    base = [f'{film["name"]}-{name}-{l}-{ratio}' for l in langs]
    png = None
    if 'no-type' not in o and 'sound-only' not in o and cut.get('type'):
        import type as ty                                                      # type.py beside this file
        with ThreadPoolExecutor(2) as ex:
            png = list(ex.map(lambda q: ty.render(ty.items_of(cut, q[0], ratio), cut['seconds'], q[0], ratio, os.path.join(out, 'type', q[1]), int(o.get('workers', 3))), zip(langs, base)))
    if 'still' in o:
        picture(cut, langs, ratio, root, [os.path.join(out, b) for b in base], png, draft, [float(x) for x in o['still'].split(',')])
        return
    wavs = [sound(cut, l, root, os.path.join(out, f'{film["name"]}-{name}-{l}{own}.wav')) for l in langs]
    if 'sound-only' in o:
        return
    raw = [os.path.join(out, b + '.video.mp4') for b in base]
    picture(cut, langs, ratio, root, raw, png, draft)
    for l, b, v, wav in zip(langs, base, raw, wavs):
        f = os.path.join(out, b + ('-draft' if draft else '') + '.mp4')
        finish(film, l, b, v, wav, f)
        os.remove(v)
        print(f, os.path.getsize(f) // 1024, 'KB', flush=True)


if __name__ == '__main__':
    main()
