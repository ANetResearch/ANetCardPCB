"""Makes "Small things count." from edit.json: masters, web versions, covers, captions, checks.

    source env.sh; python3 build.py                              every film that is missing or out of date, covers, captions, checks
    python3 build.py --cut=45 --ratio=9x16 --lang=fr             only these versions
    python3 build.py --still=1.5,12,44 [--cut= --ratio= --lang=]    single moments at full size, in <overseas>/edit/still
    python3 build.py --only=closing,check                        nothing but the last words has changed: the finished films keep their pictures up
                                                                 to the last key frame before them, only the rest is drawn and joined to it
    python3 build.py --only=sheets                               only these steps: film, closing, sound, covers, captions, check, places, sheets
    python3 build.py --labels [--cut= --ratio= --lang=]          masters with the two notices on generated content in the picture, for platforms
                                                                 that ask for them; they are written beside the others, with "-labels" in their names

A correction: change edit.json (words, times, shots, sound), type_page.py (look and places of the type) or a file in pictures/ or
sound/, and run the first command again. Every result keeps the key of what it was made from, so only what is touched is made again.

Folder of the film: OVERSEAS, or "overseas" beside LAUNCH_ROOT. Read there: pictures/ and sound/ (README.md beside this program says how
they are made). Written there: master/ and web/, and edit/ for the type, the mixes, single pictures and contact sheets.

Picture: straight cuts, a slow push of about two percent in the rooms ("push", around "push_at"), a soft shade in the corner
where the words stand ("shade": strength, width, height in pixels; it belongs to the picture and stays for the whole shot),
grain, then the type. "{lang}" in the name of a shot: there is one for each language. "shift" moves a shot up (negative), so that the words of the portrait versions
stand higher; what is missing at the lower edge is mirrored or, with "stretch", drawn out of the table below this row.
Reading, grain and loudness are those of the other films (film/film.py, which is used and not changed).
The web versions are not made from the masters: same pictures without additional grain, type drawn for 720 lines. There are two of each:
H.264 for every browser, two passes, and AV1 (.av1.mp4, 10 bit, about half the weight) for those that can play it.
"""
import hashlib
import inspect
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', '..', 'film'))
import film  # noqa: E402
import type_page  # noqa: E402

FPS = film.FPS
ROOT = os.path.abspath(os.environ.get('OVERSEAS') or os.path.join(os.environ.get('LAUNCH_ROOT', '.'), '..', 'overseas'))
WORK = os.path.join(ROOT, 'edit')
LANG3 = {'en': 'eng', 'fr': 'fra', 'es': 'spa'}
WEB = 2 / 3                                                                    # 1280 x 720 and 720 x 1280
WEB_MB = 6.0                                                                   # megabytes of a web version in H.264 (limit 7); the line of the page is thin
LABELS = '--labels' in sys.argv
COLOUR = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
MASTER = ['-preset', 'veryfast', '-tune', 'film', '-crf', '16.5', '-g', '48', '-bf', '3', '-threads', '4']
BETWEEN = ['-preset', 'veryfast', '-crf', '7', '-g', '48', '-threads', '2']       # the pictures that both web versions are encoded from
SOUND = {'master': '256k', 'web': '128k', 'av1': '96k'}
E = type_page.edit()
os.environ.setdefault('SVT_LOG', '1')                                          # the AV1 encoder only reports errors


# ---- picture -------------------------------------------------------------------------------------------------------------
class Shot(film.Shot):
    """A shot of the edit list. Everything that moves the picture is done in one step, so it is drawn anew only once."""

    def __init__(self, s, ratio, lang, end):
        super().__init__({k: v for k, v in s.items() if k not in ('push', 'push_at')}, ROOT, ratio, lang, s['at'], end)
        self.v, self.map = s, shade(self.W, self.H, *s.get('shade', {}).get(ratio, (0, 0, 1)))
        self.at, self.dy, self.y0 = s.get('push_at', {}).get(ratio, [.5, .5]), s.get('shift', {}).get(ratio, 0), s.get('stretch', {}).get(ratio)

    def make(self, t):
        import cv2
        out, W, H = self.raw(max(int(round((t - self.start) * FPS)), 0)).astype(np.float32), self.W, self.H
        p, dy = self.v.get('push'), self.dy
        if self.y0:
            out, dy = self.drawn_out(out), 0
        if p or dy:
            z = p[0] + (p[1] - p[0]) * np.clip((t - self.start) / (self.end - self.start), 0, 1) if p else 1.0
            cx, cy = self.at[0] * W, self.at[1] * H
            out = cv2.warpAffine(out, np.float32([[z, 0, cx - z * cx], [0, z, cy - z * cy + dy]]), (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT_101)
        out = cv2.multiply(out, self.map, scale=64, dtype=cv2.CV_16S)
        return cv2.min(cv2.max(out, (0,) * 4), (16320,) * 4)

    def drawn_out(self, a):
        """The picture moved up; from the row y0 on, the rest is stretched to the lower edge, more and more, as a table that comes nearer."""
        y0, up, H = self.y0, -self.dy, self.H
        y = np.arange(y0, H)
        y = y + up * (1 - ((y - y0) / (H - y0)) ** 1.4)
        i = np.floor(y).astype(int)
        d = (y - i)[:, None] - np.arange(-2, 4)
        w = np.sinc(d) * np.sinc(d / 3)
        w = (w / w.sum(1, keepdims=True)).astype(np.float32)
        low = sum(a[np.clip(i + k - 2, 0, H - 1)] * w[:, k, None, None] for k in range(6))
        return np.concatenate([a[up:up + y0], low])


def shade(W, H, a, w, h):
    """Factor of the picture: 1 - a in the lower left corner, 1 beyond w and h; w = 0: along the whole lower edge."""
    ease = lambda q: (lambda k: k * k * (3 - 2 * k))(np.clip(q, 0, 1))         # noqa: E731
    x = ease(1 - np.arange(W) / w) ** .8 if w else np.ones(W)
    y = ease((np.arange(H) - (H - h)) / (h * .82))
    return np.repeat((1 - a * y[:, None] * x[None]).astype(np.float32)[:, :, None], 3, 2)


def pictures(cut, ratio, langs, times=None, plain=False):
    """The pictures of a cut without type and grain, one after the other: (number of the film frame, {language: 16 bit integers}). What is the
    same in every language is drawn once and is one object. plain: no shade."""
    C = E['cuts'][cut]
    v = [{k: x for k, x in s.items() if not (plain and k == 'shade')} for s in C['video']]
    shots = []
    for i, s in enumerate(v):
        one, end = {}, v[i + 1]['at'] if i + 1 < len(v) else C['seconds']
        for l in langs:
            one.setdefault(s['src'].replace('{lang}', l), None)
        one = {f: Shot(dict(s, src=f), ratio, '', end) for f in one}
        shots.append({l: one[s['src'].replace('{lang}', l)] for l in langs})
    for n in range(round(C['seconds'] * FPS)) if times is None else [round(t * FPS) for t in times]:
        t = n / FPS
        i = max(j for j, s in enumerate(v) if t >= s['at'] - 1e-3)
        now = {q: q.picture(t) for q in set(shots[i].values())}
        for j, s in enumerate(shots):
            for q in set(s.values()):
                if q.p and t > q.end + .1:
                    q.close()
                if j <= i and getattr(q, 'short', False):
                    raise SystemExit(f'{os.path.basename(q.path)} is too short for the cut {cut}')
        yield n, {l: now[shots[i][l]] for l in langs}
    for q in {q for s in shots for q in s.values()}:
        q.close()


def small(img, n, w, h):
    """The picture for the web version: scaled by area, and rounded with a trace of noise against steps in soft tones."""
    import cv2
    q = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 64
    q += np.random.default_rng(5000 + n).random((h, w, 1), dtype=np.float32) - .5
    return np.clip(np.rint(q), 0, 255).astype(np.uint8)


def pipe(w, h, args, out):
    return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-', '-vf',
                             'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high'] + args + COLOUR + [out], stdin=subprocess.PIPE)


def join(video, wav, out, name, lang, rate):
    """Picture and sound together, with title, language and the record on generated content."""
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', video, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', rate, '-ar', '48000', '-ac', '2', '-movflags', '+faststart+use_metadata_tags', *COLOUR,
                    '-metadata', f'title={E["title"][lang]} · ANet Card', '-metadata:s:a:0', f'language={LANG3[lang]}', '-metadata', 'AIGC=' + film.record(name), out + '.part.mp4'], check=True)
    os.replace(out + '.part.mp4', out)


def files(cut, ratio, lang):
    """The results of one version: (name, path)."""
    r = [('master', os.path.join(ROOT, 'master', f'{E["name"]}-{cut}-{lang}-{ratio}{"-labels" if LABELS else ""}.mp4'))]
    web = os.path.join(ROOT, 'web', f'{E["name"]}-{lang}-{ratio}')
    return r + ([('web', web + '.mp4'), ('av1', web + '.av1.mp4')] if cut == '45' and not LABELS else [])


def key(cut, ratio, lang):
    """What a version is made from: its page of type, its part of the edit list, size and date of the files, the programs that draw it."""
    C, own = E['cuts'][cut], []
    used = [os.path.join(ROOT, s['src'].replace('{r}', ratio).replace('{lang}', lang)) for s in C['video']] + [os.path.join(ROOT, s['file'].replace('{lang}', lang)) for s in C['sound'] if s.get('lang', lang) == lang and 'file' in s]
    for f in sorted(set(used)):
        s = os.stat(f)
        own.append([os.path.relpath(f, ROOT), s.st_size, int(s.st_mtime)])
    code = [inspect.getsource(x) for x in (Shot, shade, pictures, small, pipe, join, make, after, two_passes, light)]
    C = {k: v for k, v in C.items() if k not in ('lines', 'heard')}
    C['video'] = [{k: v.get(ratio) if isinstance(v, dict) else v for k, v in s.items() if k != 'free'} for s in C['video']]
    text = type_page.page(E, cut, lang, ratio, labels=LABELS)
    return hashlib.sha1(json.dumps([text, type_page.tokens(text), E['title'][lang], C, own, code, MASTER, BETWEEN, SOUND], sort_keys=True).encode()).hexdigest()


def keyfile(cut, ratio, lang):
    return os.path.join(WORK, 'keys', f'{cut}-{lang}-{ratio}{"-labels" if LABELS else ""}.txt')


def fresh(cut, ratio, lang):
    f = keyfile(cut, ratio, lang)
    return os.path.exists(f) and open(f).read() == key(cut, ratio, lang) and all(os.path.exists(p) for _, p in files(cut, ratio, lang))


def make(cut, ratio, langs, closing=False):
    """All languages of a cut in one format: they share decoding, movement and grain. closing: only the last words are new; a finished file
    keeps its pictures up to the last key frame before them, the rest is drawn, encoded and joined to it."""
    import cv2
    cv2.setNumThreads(6)
    for x in ('tmp', 'keys'):
        os.makedirs(os.path.join(WORK, x), exist_ok=True)
    own_tmp = tempfile.mkdtemp(prefix=f'{cut}-{ratio}-', dir=os.path.join(WORK, 'tmp'))      # two runs never share a file
    W, H = film.SIZE[ratio]
    w, h = round(W * WEB), round(H * WEB)
    C = E['cuts'][cut]
    grain, words, last, end = film.Grain(W, H, C.get('grain', .0062)), *[round(t * FPS) for t in (C['close']['head'], C['video'][-1]['at'], C['seconds'])]
    keys = {lang: key(cut, ratio, lang) for lang in langs}
    jobs = []
    for lang in langs:
        wav, out = sound(cut, lang), dict(files(cut, ratio, lang))
        at = {k: max(n for n in key_frames(f) if n <= words) if closing else 0 for k, f in out.items()}
        for kind, own in (('master', ['master']), ('web', ['web', 'av1'])):    # both web versions are made from the same pictures
            if kind not in out:
                continue
            k, size = (1, (W, H)) if kind == 'master' else (WEB, (w, h))
            png = type_page.render(E, cut, lang, ratio, typedir(cut, lang, ratio, kind), k, LABELS)
            tmp = os.path.join(own_tmp, f'{lang}-{kind}.mp4')
            jobs.append(dict(lang=lang, kind=kind, out=[(q, out[q], at[q]) for q in own], begin=min(at[q] for q in own), wav=wav, tmp=tmp, type=film.Type(png, *size), enc=pipe(*size, MASTER if kind == 'master' else BETWEEN, tmp)))
    for n, img in pictures(cut, ratio, langs, [n / FPS for n in range(min(j['begin'] for j in jobs), end)]):
        base = {}
        for j in jobs:
            if n < j['begin']:
                continue
            q, kind = img[j['lang']], j['kind']
            if (kind, id(q)) not in base:
                base[kind, id(q)] = grain.add(q, n) if kind == 'master' else small(q, n, w, h)
            j['enc'].stdin.write(memoryview(np.ascontiguousarray(j['type'].over(base[kind, id(q)], n, True))).cast('B'))
        if n % 120 == 119:
            print(f'  {cut} {ratio}: {(n + 1) // FPS} of {C["seconds"]:.0f} s', flush=True)
    for j in jobs:
        j['enc'].stdin.close()
    if any([j['enc'].wait() for j in jobs]):
        raise SystemExit('encoding failed')
    for j in jobs:
        for kind, out, at in j['out']:
            pic, note, skip = j['tmp'], '', at - j['begin']
            if kind != 'master':
                pic = f'{j["tmp"][:-4]}-{kind}.mp4'
                # the last scene stands almost still and would get a few bits only, and its soft ground would show blocks: it gets 1.8 times as much
                rate, more = (weight(out, at), []) if at else (WEB_MB * 8e3 / C['seconds'] - 128 - 9, ['-x264-params', f'zones={last},{end - 1},b=1.8'])
                two_passes(j['tmp'], pic, skip, rate, more) if kind == 'web' else light(j['tmp'], pic, skip)
            if at:
                pic, note = joined(out, pic, at, words - at)
            join(pic, j['wav'], out, os.path.basename(out)[:-4], j['lang'], SOUND[kind])
            print(f'{os.path.relpath(out, ROOT)}  {os.path.getsize(out) / 1e6:.2f} MB{note}', flush=True)
    shutil.rmtree(own_tmp)
    for lang in langs:
        with open(keyfile(cut, ratio, lang), 'w') as f:
            f.write(keys[lang])


def typedir(cut, lang, ratio, kind):
    return os.path.join(WORK, 'type', f'{cut}-{lang}-{ratio}-{kind}{"-labels" if LABELS else ""}')


def after(n):
    """The pictures from number n on."""
    return ['-vf', f'trim=start_frame={n},setpts=PTS-STARTPTS'] if n else []


def two_passes(src, out, skip, rate, more=()):
    """The web version in H.264, rate in kbit/s."""
    args = ['-c:v', 'libx264', '-profile:v', 'high', '-level', '3.1', '-preset', 'slow', '-tune', 'film', '-b:v', f'{int(rate)}k', '-maxrate', '3500k', '-bufsize', '7000k', '-g', '120', '-aq-mode', '3', *more,
            '-pix_fmt', 'yuv420p', '-threads', '4', '-passlogfile', out + '-log']
    for q in (['-pass', '1', '-f', 'null', '-'], ['-pass', '2', *COLOUR, out]):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, *after(skip), *args, '-an', *q], check=True)


def light(src, out, skip):
    """The web version in AV1: 10 bit, so that the soft ground of the last scene needs few bits and still shows no steps. The quality is
    that of the H.264 file (measured as SSIM in the scene with the most detail), its weight about half."""
    args = ['-c:v', 'libsvtav1', '-preset', '8', '-crf', '43', '-g', '240', '-pix_fmt', 'yuv420p10le', '-svtav1-params', 'tune=0:scd=1:lp=4']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, *after(skip), *args, '-an', *COLOUR, out], check=True)


# ---- a new closing for finished films ------------------------------------------------------------------------------------
def packets(f, show):
    return subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', *show, '-of', 'csv=p=0', f], capture_output=True, text=True, check=True).stdout.split()


def key_frames(f):
    return [round(float(x.strip(',')) * FPS) for x in packets(f, ['-skip_frame', 'nokey', '-show_entries', 'frame=pts_time'])]


def weight(f, at):
    """kbit/s of the pictures of a file from number `at` on."""
    q = [int(b) for t, b in (x.split(',')[:2] for x in packets(f, ['-show_entries', 'packet=pts_time,size'])) if float(t) * FPS > at - .5]
    return sum(q) * 8 / 1e3 / (len(q) / FPS)


def joined(old, new, at, n):
    """The pictures of a finished file before its key frame `at` and the new ones after them, nothing encoded again. The first n of the new part
    stand in both files and are compared, so that a join that is one picture off is found."""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-ss', f'{at / FPS:.5f}', '-i', old, '-i', new, '-lavfi', ''.join(f'[{i}:v]trim=end_frame={n},setpts=N/{FPS}/TB,format=yuv420p[{i}];' for i in (0, 1)) + '[0][1]psnr', '-an', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    mean, low = re.search(r'average:([\d.]+|inf) min:([\d.]+|inf)', r).groups()
    if float(low) < 32:
        raise SystemExit(f'{old}: more than the closing has changed, or the join is not at the right picture (PSNR {low})')
    head, text, out = [new[:-4] + x for x in ('-head.mp4', '-list.txt', '-all.mp4')]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', old, '-map', '0:v', '-c', 'copy', '-frames:v', str(at), '-map_metadata', '-1', '-video_track_timescale', '12288', head], check=True)
    with open(text, 'w') as f:
        f.write(f"file '{head}'\nfile '{new}'\n")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', text, '-c', 'copy', '-video_track_timescale', '12288', out], check=True)
    return out, f', new from {at / FPS:.2f} s, the same pictures before the words (PSNR {mean})'


def stills(cut, ratio, langs, times):
    out = os.path.join(WORK, 'still')
    os.makedirs(out, exist_ok=True)
    import cv2
    W, H = film.SIZE[ratio]
    grain = film.Grain(W, H, E['cuts'][cut].get('grain', .0062))
    text = {l: film.Type(type_page.render(E, cut, l, ratio, typedir(cut, l, ratio, 'master'), labels=LABELS), W, H) for l in langs}
    for n, img in pictures(cut, ratio, langs, sorted(times)):
        for l in langs:
            f = os.path.join(out, f'{cut}-{l}-{ratio}-{n / FPS:06.2f}.jpg')
            cv2.imwrite(f, cv2.cvtColor(text[l].over(grain.add(img[l], n), n), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 93])
            print(f)


# ---- sound ---------------------------------------------------------------------------------------------------------------
def sound(cut, lang):
    """Mix by film.py: the list of the cut, -14 LUFS, true peak below -1 dBTP also after the AAC encoder."""
    out = os.path.join(WORK, 'mix')
    os.makedirs(out, exist_ok=True)
    f, C = os.path.join(out, f'{cut}-{lang}.wav'), E['cuts'][cut]
    used = sorted({s['file'].replace('{lang}', lang) for s in C['sound'] if s.get('lang', lang) == lang and 'file' in s})
    k = json.dumps([C['sound'], C['seconds'], C['sound_out'], [[x, os.path.getsize(os.path.join(ROOT, x)), int(os.path.getmtime(os.path.join(ROOT, x)))] for x in used]])
    if not (os.path.exists(f + '.files') and open(f + '.files').read() == k) and os.path.exists(f + '.key'):
        os.remove(f + '.key')                                                  # film.py looks at the list only, not at changed files
    film.sound(C, lang, ROOT, f, peak=E.get('peak', -1.6))
    with open(f + '.files', 'w') as q:
        q.write(k)
    return f


# ---- covers, captions, contact sheets ------------------------------------------------------------------------------------
def cover(ratio):
    """One moment without type, shade and grain, as JPEG with the record on generated content."""
    import cv2
    sys.path.insert(0, os.path.join(HERE, '..', '..', '..', 'media'))
    import index
    c, f = E['cover'], os.path.join(ROOT, 'web', f'cover-{ratio}.jpg')
    os.makedirs(os.path.dirname(f), exist_ok=True)
    for _, img in pictures(c['cut'], ratio, ['en'], [c['at'][ratio]], plain=True):
        cv2.imwrite(f, cv2.cvtColor(cv2.convertScaleAbs(img['en'], alpha=1 / 64), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92, cv2.IMWRITE_JPEG_PROGRESSIVE, 1, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
    index.record(f, f'{E["name"]}-cover-{ratio}')
    print(f'{os.path.relpath(f, ROOT)}  {os.path.getsize(f) / 1e3:.0f} kB', flush=True)


def plain(s):
    return re.sub('[|¦]', ' ', s)


def cues(lang, cut='45'):
    """What is heard: the words, and between them the sounds that matter ("heard" in the edit list). A sound without an end joins the
    next sentence as its first row; a sound with an end ends the sentence before it."""
    C, out = E['cuts'][cut], []
    say = [[a, z, plain(x)] for a, z, x, *_ in C['lines'][lang]]
    for a, z, x in C['heard']:
        if z is None:
            near = next(q for q in say if q[0] >= a)
            near[0], near[2] = a, x[lang] + '\n' + near[2]
        else:
            for q in say:
                if q[0] < a < q[1]:
                    q[1] = a
            out.append([a, z, x[lang]])
    return sorted(say + out)


def captions(lang):
    """The words stand at the foot of the picture already, so the cues are set along its upper edge."""
    clock = lambda t: f'{int(t // 3600):02d}:{int(t // 60) % 60:02d}:{t % 60:06.3f}'     # noqa: E731
    f = os.path.join(ROOT, 'web', f'{E["name"]}-{lang}.vtt')
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f, 'w', encoding='utf-8') as q:
        q.write(f'WEBVTT\n\nNOTE\n{E["title"][lang]} ANet Card. {E["label"][lang]}.\n')
        for i, (a, z, x) in enumerate(cues(lang)):
            q.write(f'\n{i + 1}\n{clock(a)} --> {clock(z)} line:9% position:2.5% align:start\n{x}\n')
    print(f'{os.path.relpath(f, ROOT)}  {os.path.getsize(f)} bytes', flush=True)


def sheet(cut, ratio, lang, kind, f):
    """One picture per second of a finished file, with its time."""
    import cv2
    W, H = film.SIZE[ratio]
    w, n = (480, 6) if W > H else (270, 10)
    h = round(w * H / W)
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vf', f"select='eq(mod(n,{FPS}),{FPS // 2})',scale={w}:{h}:flags=area", '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], capture_output=True, check=True).stdout
    p = [x.copy() for x in np.frombuffer(b, np.uint8).reshape(-1, h, w, 3)]
    for i, x in enumerate(p):
        cv2.putText(x, f'{i + .5:.1f}', (w - 62, h - 10), cv2.FONT_HERSHEY_SIMPLEX, .55, (0, 0, 0), 4, cv2.LINE_AA)
        cv2.putText(x, f'{i + .5:.1f}', (w - 62, h - 10), cv2.FONT_HERSHEY_SIMPLEX, .55, (255, 255, 255), 1, cv2.LINE_AA)
    p += [np.zeros((h, w, 3), np.uint8)] * (-len(p) % n)
    out = os.path.join(WORK, 'sheets', os.path.basename(f)[:-4] + ('' if kind == 'master' else '-web') + '.jpg')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    cv2.imwrite(out, np.vstack([np.hstack(p[i:i + n]) for i in range(0, len(p), n)]), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(out, flush=True)


# ---- checks --------------------------------------------------------------------------------------------------------------
BOXES = {}


def boxes(cut, ratio, lang):
    """Where every row of type stands, at the beginning and at the end of each sentence: {time: [{kind, text, box}]}."""
    if (cut, ratio, lang) not in BOXES:
        C, out = E['cuts'][cut], typedir(cut, lang, ratio, 'boxes')
        type_page.project(E, cut, lang, ratio, out, labels=LABELS)
        times = sorted({round(x, 3) for a, z, *_ in C['lines'][lang] for x in (a + .3, z - .2)} | {round(a + .6, 3) for _, a, _ in C['entries']} | {.1, round(C['seconds'] - .1, 3)})
        r = subprocess.run(['node', os.path.join(HERE, 'boxes.cjs'), out, ','.join(f'{t:.3f}' for t in times)], capture_output=True, text=True)
        if r.returncode:
            raise SystemExit(r.stderr)
        BOXES[cut, ratio, lang] = {float(t): v for t, v in json.loads(r.stdout).items()}
    return BOXES[cut, ratio, lang]


def places(cut, ratio, lang):
    """The type against the picture: inside the margins, two rows at most, beside the card and every head ("free" in the edit list)."""
    C, L, (W, H) = E['cuts'][cut], type_page.LAYOUT[ratio], film.SIZE[ratio]
    bad, wide = [], 0
    for t, rows in boxes(cut, ratio, lang).items():
        v = C['video']
        i = max(j for j, s in enumerate(v) if t >= s['at'] - 1e-3)
        end = v[i + 1]['at'] if i + 1 < len(v) else C['seconds']
        z = v[i]['push'][0] + (v[i]['push'][1] - v[i]['push'][0]) * (t - v[i]['at']) / (end - v[i]['at']) if 'push' in v[i] else 1
        cx, cy = v[i].get('push_at', {}).get(ratio, [.5, .5])
        dy = v[i].get('shift', {}).get(ratio, 0)
        free = [[cx * W + (q[0] - cx * W) * z, cy * H + (q[1] - cy * H) * z + dy, cx * W + (q[2] - cx * W) * z, cy * H + (q[3] - cy * H) * z + dy] for q in v[i].get('free', {}).get(ratio, [])]
        if sum(r['kind'].startswith('say') for r in rows) > 2:
            bad.append(f'{t:.2f} s: more than two rows')
        for r in rows:
            a, b, c, d = r['box']
            wide = max(wide, c) if r['kind'] == 'say' else wide
            if r['kind'] != 'aside' and (a < L['x'] - 6 or c > W - L['x'] + 1 or d > H - 30):
                bad.append(f'{t:.2f} s: over the margin: {r["text"][:40]} {r["box"]}')
            for j, q in enumerate(free):
                if min(c, q[2]) - max(a, q[0]) > 0 and min(d, q[3]) - max(b, q[1]) > 0:
                    bad.append(f'{t:.2f} s: {"card" if j == 0 else "head"} touched by "{r["text"][:40]}" {r["box"]}, there {[round(x) for x in q]}')
    return bad, f'words up to x = {wide:.0f}'


def notice(cut, ratio, lang):
    """Height of the characters of the first notice (--labels), top of the d to foot of the g, in percent of the short side."""
    import cv2
    x0, y0, x1, y1 = next(r for r in boxes(cut, ratio, lang)[.1] if r['kind'] == 'label')['box']
    a = cv2.imread(type_page.render(E, cut, lang, ratio, typedir(cut, lang, ratio, 'master'), labels=True)[FPS], cv2.IMREAD_UNCHANGED)[round(y0):round(y1), round(x0):round(x1)]
    on = np.where(((a[:, :, 3] > 127) & (a[:, :, :3].mean(2) > 127)).any(1))[0]
    return (on[-1] - on[0] + 1) / min(film.SIZE[ratio]) * 100


def probe(f, cut, ratio, lang, kind):
    """A finished file against its order: (faults, one line of measurements)."""
    C, bad = E['cuts'][cut], []
    want = lambda name, is_, should: None if is_ == should else bad.append(f'{name}: {is_}, should be {should}')      # noqa: E731
    d = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', f], capture_output=True, text=True, check=True).stdout)
    v, a = [next(s for s in d['streams'] if s['codec_type'] == k) for k in ('video', 'audio')]
    W, H = film.SIZE[ratio]
    W, H = (W, H) if kind == 'master' else (round(W * WEB), round(H * WEB))
    for name, is_, should in (('streams', len(d['streams']), 2), ('codec', (v['codec_name'], v['profile'], v['pix_fmt']), ('av1', 'Main', 'yuv420p10le') if kind == 'av1' else ('h264', 'High', 'yuv420p')), ('size', (v['width'], v['height']), (W, H)), ('rate', (v['r_frame_rate'], v['avg_frame_rate']), ('24/1', '24/1')),
                              ('frames', int(v['nb_read_packets']), round(C['seconds'] * FPS)), ('colour', tuple(v.get(k) for k in ('color_space', 'color_primaries', 'color_transfer', 'color_range')), ('bt709', 'bt709', 'bt709', 'tv')),
                              ('sound', (a['codec_name'], a['sample_rate'], a['channels']), ('aac', '48000', 2)), ('language', a['tags'].get('language'), LANG3[lang]), ('title', d['format']['tags'].get('title'), f'{E["title"][lang]} · ANet Card')):
        want(name, is_, should)
    if abs(float(d['format']['duration']) - C['seconds']) > .03:
        bad.append(f'length {d["format"]["duration"]}')
    rec = json.loads(d['format']['tags'].get('AIGC', '{}'))
    want('record', (rec.get('Label'), rec.get('ProduceID')), ('1', os.path.basename(f)[:-4]))
    with open(f, 'rb') as q:                                                   # the index stands before the pictures
        at, order = 0, []
        while (h := q.read(16)) and len(h) >= 8:
            n = int.from_bytes(h[:4], 'big')
            order.append(h[4:8].decode('latin1'))
            at += n if n > 1 else int.from_bytes(h[8:16], 'big')
            q.seek(at)
    if order.index('moov') > order.index('mdat'):
        bad.append('index at the end of the file')
    size = os.path.getsize(f) / 1e6
    if size > {'master': 1e3, 'web': 7, 'av1': 3.5}[kind]:
        bad.append(f'{size:.2f} MB')
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-map', '0:a', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    r = r[r.rindex('Summary:'):]
    lufs, peak = [float(re.search(x, r)[1]) for x in (r'I:\s+(-?[\d.]+) LUFS', r'Peak:\s+(-?[\d.]+) dBFS')]
    if abs(lufs + 14) > .5 or peak > -1:
        bad.append(f'sound {lufs} LUFS, {peak} dBTP')
    # a new picture only where the edit list has a straight cut
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-map', '0:v', '-vf', "scale=320:-2,select='gt(scene,0.16)',showinfo", '-f', 'null', '-'], capture_output=True, text=True).stderr
    cuts = [round(float(x), 2) for x in re.findall(r'pts_time:([\d.]+)', r)]
    want('cuts', cuts, [round(s['at'], 2) for s in C['video'][1:]])
    if q := re.findall(r'.*(?:error|corrupt|conceal|invalid).*', r, re.I):
        bad.append(f'decoding: {q[0][:150]}')
    if sorted(round(float(x.strip(',')) * FPS, 1) for x in packets(f, ['-show_entries', 'packet=pts_time'])) != list(range(round(C['seconds'] * FPS))):
        bad.append('times of the pictures')
    return bad, f'{size:6.2f} MB {W}x{H} {int(v["nb_read_packets"])} pictures, {int(v["bit_rate"]) / 1e6:.2f} Mbit/s, sound {int(a["bit_rate"]) // 1000} kbit/s {lufs} LUFS {peak} dBTP'


def vtt(lang):
    """Order, times and words of a caption file."""
    bad, f = [], os.path.join(ROOT, 'web', f'{E["name"]}-{lang}.vtt')
    b = open(f, encoding='utf-8').read()
    sec = lambda x: sum(float(q) * k for q, k in zip(x.split(':'), (3600, 60, 1)))                    # noqa: E731
    got = [(sec(a), sec(z), x) for a, z, x in re.findall(r'^(\d\d:\d\d:\d\d\.\d{3}) --> (\d\d:\d\d:\d\d\.\d{3})[^\n]*\n((?:.+\n?)+)', b, re.M)]
    if not b.startswith('WEBVTT\n\n') or len(got) != len(cues(lang)):
        bad.append('form')
    for (a, z, x), n in zip(got, got[1:] + [(E['cuts']['45']['seconds'],) * 2 + ('',)]):
        if not a < z <= n[0] + 1e-6 or z - a < .8:
            bad.append(f'times at {a:.2f} s')
    words = ' '.join(r for *_, x in got for r in x.strip().split('\n') if not r.startswith('['))
    if words != ' '.join(plain(x[2]) for x in E['cuts']['45']['lines'][lang]):
        bad.append('words')
    return bad, f'{len(got)} cues'


def check(cuts, ratios, langs):
    n = 0
    def say(name, bad, text):
        nonlocal n
        n += len(bad)
        print(f'{"FAULT" if bad else "ok":<5} {name:<34} {text}' + ''.join('\n        ' + b for b in bad), flush=True)
    for c in cuts:
        for r in ratios:
            for l in langs:
                say(f'type {c} {l} {r}', *places(c, r, l))
                for kind, f in files(c, r, l):
                    if not os.path.exists(f):
                        say(os.path.relpath(f, ROOT), ['not there'], '')
                        continue
                    bad, text = probe(f, c, r, l, kind)
                    if LABELS:
                        text += f', notice {notice(c, r, l):.2f} %'
                        bad += [] if notice(c, r, l) >= 5 else ['notice too small']
                    say(os.path.relpath(f, ROOT), bad + ([] if fresh(c, r, l) else ['older than its sources']), text)
    if '45' in cuts and not LABELS:
        for l in langs:
            say(f'web/{E["name"]}-{l}.vtt', *vtt(l))
    print('all right' if not n else f'{n} faults', flush=True)
    return not n


# ---- together ------------------------------------------------------------------------------------------------------------
def main():
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    cuts, ratios, langs = (o.get(k, d).split(',') for k, d in (('cut', '45,15'), ('ratio', '16x9,9x16'), ('lang', 'en,fr,es')))
    if 'still' in o:
        for c in cuts[:1] if 'cut' not in o else cuts:
            for r in ratios:
                stills(c, r, langs, [float(t) for t in o['still'].split(',')])
        return
    steps = o.get('only', 'film,check' if LABELS else 'film,covers,captions,check').split(',')
    if 'places' in steps:
        for c in cuts:
            for r in ratios:
                for l in langs:
                    bad, text = places(c, r, l)
                    print(f'type {c} {l} {r}: {text}' + ''.join('\n   ' + b for b in bad), flush=True)
    if 'sound' in steps:
        for c in cuts:
            for l in langs:
                sound(c, l)
    if 'film' in steps or 'closing' in steps:
        for c in cuts:
            for r in ratios:
                todo = [l for l in langs if not fresh(c, r, l)]
                if todo:
                    make(c, r, todo, 'closing' in steps)
    if 'covers' in steps:
        for r in ratios:
            cover(r)
    if 'captions' in steps:
        for l in langs:
            captions(l)
    if 'sheets' in steps:
        for c in cuts:
            for r in ratios:
                for l in langs:
                    for kind, f in files(c, r, l):
                        sheet(c, r, l, kind, f)
    if 'check' in steps and not check(cuts, ratios, langs):
        sys.exit(1)


if __name__ == '__main__':
    main()
