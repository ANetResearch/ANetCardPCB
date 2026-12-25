"""Makes "Small things count." from edit.json: masters, web versions, covers, captions, checks.

    source env.sh; python3 build.py                              every film that is missing or out of date, covers, captions, checks
    python3 build.py --cut=45 --ratio=9x16 --lang=fr             only these versions
    python3 build.py --still=1.5,12,44 [--cut= --ratio= --lang=]    single moments at full size, in <overseas>/edit/still
    python3 build.py --only=sheets                               only these steps: film, sound, covers, captions, check, places, sheets

A correction: change edit.json (words, times, shots, sound), type_page.py (look and places of the type) or a file in pictures/ or
sound/, and run the first command again. Every result keeps the key of what it was made from, so only what is touched is made again.

Folder of the film: OVERSEAS, or "overseas" beside LAUNCH_ROOT. Read there: pictures/ and sound/ (their README files say how
they were made). Written there: master/ and web/, and edit/ for the type, the mixes, single pictures and contact sheets.

Picture: straight cuts, a slow push of about two percent in the rooms ("push", around "push_at"), a soft shade in the corner
where the words stand ("shade": strength, width, height in pixels; it belongs to the picture and stays for the whole shot),
grain, then the type. Dissolves add up in linear light. "shift" moves a shot up (negative), so that the words of the portrait versions
stand higher; what is missing at the lower edge is mirrored or, with "stretch", drawn out of the table below this row.
Reading, grain and loudness are those of the other films (film/film.py, which is used and not changed).
The web versions are not made from the masters: same pictures without additional grain, type drawn for 720 lines, two passes.
"""
import hashlib
import inspect
import json
import os
import re
import subprocess
import sys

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
WEB_MB = 6.75                                                                  # megabytes of a web version at most (limit 7)
COLOUR = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
E = type_page.edit()


# ---- picture -------------------------------------------------------------------------------------------------------------
class Shot(film.Shot):
    """A shot of the edit list. Everything that moves the picture is done in one step, so it is drawn anew only once."""

    def __init__(self, s, ratio, end):
        super().__init__({k: v for k, v in s.items() if k not in ('push', 'push_at')}, ROOT, ratio, '', s['at'], end)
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


def pictures(cut, ratio, times=None, plain=False):
    """The pictures of a cut without type and grain, one after the other: (number of the film frame, 16 bit integers). plain: no shade."""
    import cv2
    C = E['cuts'][cut]
    v = [{k: x for k, x in s.items() if not (plain and k == 'shade')} for s in C['video']]
    shots = [Shot(s, ratio, v[i + 1]['at'] + v[i + 1].get('fade', 0) if i + 1 < len(v) else C['seconds']) for i, s in enumerate(v)]
    for n in range(round(C['seconds'] * FPS)) if times is None else [round(t * FPS) for t in times]:
        t = n / FPS
        i = max(j for j, s in enumerate(shots) if t >= s.start - 1e-3)
        img, f = shots[i].picture(t), v[i].get('fade', 0)
        if f and t < shots[i].start + f - 1e-3:
            k = (t - shots[i].start + .5 / FPS) / f
            k = k * k * (3 - 2 * k)
            q = [cv2.LUT(cv2.convertScaleAbs(p, alpha=1 / 64), film.LINEAR) for p in (shots[i - 1].picture(t), img)]
            img = (cv2.pow(cv2.addWeighted(q[0], 1 - k, q[1], k, 0), 1 / 2.2) * 16320).astype(np.int16)
        for j, s in enumerate(shots):
            if s.p and t > s.end + .1:
                s.close()
            if j <= i and getattr(s, 'short', False):
                raise SystemExit(f'{os.path.basename(s.path)} is too short for the cut {cut}')
        yield n, img
    for s in shots:
        s.close()


def small(img, n, w, h):
    """The picture for the web version: scaled by area, and rounded with a trace of noise against steps in soft tones."""
    import cv2
    q = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 64
    q += np.random.default_rng(5000 + n).random((h, w, 1), dtype=np.float32) - .5
    return np.clip(np.rint(q), 0, 255).astype(np.uint8)


def pipe(w, h, args, out):
    return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-', '-vf',
                             'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high'] + args + COLOUR + [out], stdin=subprocess.PIPE)


def join(video, wav, out, name, lang, rate, extra=()):
    """Picture and sound together, with title, language and the record on generated content."""
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', video, '-i', wav, '-map', '0:v', '-map', '1:a', *extra, '-c:a', 'aac', '-b:a', rate, '-ar', '48000', '-ac', '2', '-movflags', '+faststart+use_metadata_tags', *COLOUR,
                    '-metadata', f'title={E["title"][lang]} · ANet Card', '-metadata:s:a:0', f'language={LANG3[lang]}', '-metadata', 'AIGC=' + film.record(name), out + '.part.mp4'], check=True)
    os.replace(out + '.part.mp4', out)


def files(cut, ratio, lang):
    """The results of one version: (name, path)."""
    r = [('master', os.path.join(ROOT, 'master', f'{E["name"]}-{cut}-{lang}-{ratio}.mp4'))]
    return r + ([('web', os.path.join(ROOT, 'web', f'{E["name"]}-{lang}-{ratio}.mp4'))] if cut == '45' else [])


def key(cut, ratio, lang):
    """What a version is made from: its page of type, its part of the edit list, size and date of the files, the programs that draw it."""
    C, own = E['cuts'][cut], []
    used = [os.path.join(ROOT, s['src'].replace('{r}', ratio)) for s in C['video']] + [os.path.join(ROOT, s['file'].replace('{lang}', lang)) for s in C['sound'] if s.get('lang', lang) == lang and 'file' in s]
    for f in sorted(set(used)):
        s = os.stat(f)
        own.append([os.path.relpath(f, ROOT), s.st_size, int(s.st_mtime)])
    code = [inspect.getsource(x) for x in (Shot, shade, pictures, small, pipe, join, make, two_passes)]
    C = {k: v for k, v in C.items() if k not in ('lines', 'heard')}
    C['video'] = [{k: v.get(ratio) if isinstance(v, dict) else v for k, v in s.items() if k != 'free'} for s in C['video']]
    text = type_page.page(E, cut, lang, ratio)
    return hashlib.sha1(json.dumps([text, type_page.tokens(text), E['title'][lang], C, own, code], sort_keys=True).encode()).hexdigest()


def keyfile(cut, ratio, lang):
    return os.path.join(WORK, 'keys', f'{cut}-{lang}-{ratio}.txt')


def fresh(cut, ratio, lang):
    f = keyfile(cut, ratio, lang)
    return os.path.exists(f) and open(f).read() == key(cut, ratio, lang) and all(os.path.exists(p) for _, p in files(cut, ratio, lang))


def make(cut, ratio, langs):
    """All languages of a cut in one format: they share decoding, movement and grain."""
    import cv2
    cv2.setNumThreads(6)
    os.makedirs(os.path.join(WORK, 'tmp'), exist_ok=True)
    os.makedirs(os.path.join(WORK, 'keys'), exist_ok=True)
    W, H = film.SIZE[ratio]
    w, h = round(W * WEB), round(H * WEB)
    grain = film.Grain(W, H, E['cuts'][cut].get('grain', .0062))
    keys = {lang: key(cut, ratio, lang) for lang in langs}
    jobs = []
    for lang in langs:
        wav = sound(cut, lang)
        for kind, out in files(cut, ratio, lang):
            k = 1 if kind == 'master' else WEB
            png = type_page.render(E, cut, lang, ratio, os.path.join(WORK, 'type', f'{cut}-{lang}-{ratio}-{kind}'), k)
            tmp = os.path.join(WORK, 'tmp', f'{cut}-{lang}-{ratio}-{kind}.mp4')
            size = (W, H) if kind == 'master' else (w, h)
            args = ['-preset', 'veryfast', '-tune', 'film', '-crf', '16.5', '-g', '48', '-bf', '3', '-threads', '4'] if kind == 'master' else ['-preset', 'veryfast', '-crf', '7', '-g', '48', '-threads', '2']
            jobs.append(dict(lang=lang, kind=kind, out=out, wav=wav, tmp=tmp, type=film.Type(png, *size), enc=pipe(*size, args, tmp)))
    for n, img in pictures(cut, ratio):
        base = {'master': grain.add(img, n)}
        if any(j['kind'] == 'web' for j in jobs):
            base['web'] = small(img, n, w, h)
        for j in jobs:
            j['enc'].stdin.write(memoryview(np.ascontiguousarray(j['type'].over(base[j['kind']], n, True))).cast('B'))
        if n % 120 == 119:
            print(f'  {cut} {ratio}: {(n + 1) // FPS} of {E["cuts"][cut]["seconds"]:.0f} s', flush=True)
    for j in jobs:
        j['enc'].stdin.close()
    if any([j['enc'].wait() for j in jobs]):
        raise SystemExit('encoding failed')
    for j in jobs:
        name = os.path.basename(j['out'])[:-4]
        if j['kind'] == 'master':
            join(j['tmp'], j['wav'], j['out'], name, j['lang'], '256k', ['-c:v', 'copy'])
        else:
            two_passes(j, name, E['cuts'][cut])
        os.remove(j['tmp'])
        print(f'{os.path.relpath(j["out"], ROOT)}  {os.path.getsize(j["out"]) / 1e6:.2f} MB', flush=True)
    for lang in langs:
        with open(keyfile(cut, ratio, lang), 'w') as f:
            f.write(keys[lang])


def two_passes(j, name, C):
    """The last scene stands almost still and would get a few bits only, and its soft ground would show blocks: it gets 2.6 times as much."""
    rate = int((WEB_MB * 8e3 / C['seconds']) - 128 - 9)                        # kbit/s left for the picture
    log, last = j['tmp'] + '-log', f'zones={round(C["video"][-1]["at"] * FPS)},{round(C["seconds"] * FPS) - 1},b=2.6'
    args = ['-c:v', 'libx264', '-profile:v', 'high', '-level', '3.1', '-preset', 'veryslow', '-tune', 'film', '-b:v', f'{rate}k', '-maxrate', '3500k', '-bufsize', '7000k', '-g', '120', '-aq-mode', '3', '-x264-params', last,
            '-pix_fmt', 'yuv420p', '-threads', '4', '-passlogfile', log]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', j['tmp'], *args, '-pass', '1', '-an', '-f', 'null', '-'], check=True)
    join(j['tmp'], j['wav'], j['out'], name, j['lang'], '128k', [*args, '-pass', '2'])
    for f in os.listdir(os.path.dirname(log)):
        if f.startswith(os.path.basename(log)):
            os.remove(os.path.join(os.path.dirname(log), f))


def stills(cut, ratio, langs, times):
    out = os.path.join(WORK, 'still')
    os.makedirs(out, exist_ok=True)
    import cv2
    W, H = film.SIZE[ratio]
    grain = film.Grain(W, H, E['cuts'][cut].get('grain', .0062))
    text = {l: film.Type(type_page.render(E, cut, l, ratio, os.path.join(WORK, 'type', f'{cut}-{l}-{ratio}-master')), W, H) for l in langs}
    for n, img in pictures(cut, ratio, sorted(times)):
        a = grain.add(img, n)
        for l in langs:
            f = os.path.join(out, f'{cut}-{l}-{ratio}-{n / FPS:06.2f}.jpg')
            cv2.imwrite(f, cv2.cvtColor(text[l].over(a, n, True), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 93])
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
    """One moment without type, shade and grain, as JPEG with the record on generated content (the page puts its own label on it)."""
    import cv2
    sys.path.insert(0, os.path.join(HERE, '..', '..', '..', 'media'))
    import index
    c, f = E['cover'], os.path.join(ROOT, 'web', f'cover-{ratio}.jpg')
    os.makedirs(os.path.dirname(f), exist_ok=True)
    for _, img in pictures(c['cut'], ratio, [c['at'][ratio]], plain=True):
        cv2.imwrite(f, cv2.cvtColor(cv2.convertScaleAbs(img, alpha=1 / 64), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92, cv2.IMWRITE_JPEG_PROGRESSIVE, 1, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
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
    """The words stand at the foot of the picture already, so the cues are set along its upper edge, below the small label."""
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
    out = os.path.join(WORK, 'sheets', os.path.basename(f)[:-4] + ('-web' if kind == 'web' else '') + '.jpg')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    cv2.imwrite(out, np.vstack([np.hstack(p[i:i + n]) for i in range(0, len(p), n)]), [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(out, flush=True)


# ---- checks --------------------------------------------------------------------------------------------------------------
BOXES = {}


def boxes(cut, ratio, lang):
    """Where every row of type stands, at the beginning and at the end of each sentence: {time: [{kind, text, box}]}."""
    if (cut, ratio, lang) not in BOXES:
        C, out = E['cuts'][cut], os.path.join(WORK, 'type', f'{cut}-{lang}-{ratio}-boxes')
        type_page.project(E, cut, lang, ratio, out)
        times = sorted({round(x, 3) for a, z, *_ in C['lines'][lang] for x in (a + .3, z - .2)} | {round(a + .6, 3) for _, a, _ in C['entries']} | {.1, round(C['seconds'] - .1, 3)})
        r = subprocess.run(['node', os.path.join(HERE, 'boxes.cjs'), out, ','.join(f'{t:.3f}' for t in times)], capture_output=True, text=True)
        if r.returncode:
            raise SystemExit(r.stderr)
        BOXES[cut, ratio, lang] = {float(t): v for t, v in json.loads(r.stdout).items()}
    return BOXES[cut, ratio, lang]


def places(cut, ratio, lang):
    """The type against the picture: inside the margins, two rows at most, beside the card and every head ("free" in the edit list)."""
    C, L, (W, H) = E['cuts'][cut], type_page.layout(cut, ratio), film.SIZE[ratio]
    bad, wide = [], 0
    for t, rows in boxes(cut, ratio, lang).items():
        v = C['video']
        i = max(j for j, s in enumerate(v) if t >= s['at'] - 1e-3)
        end = v[i + 1]['at'] + v[i + 1].get('fade', 0) if i + 1 < len(v) else C['seconds']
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


def heights(cut, ratio, lang, kind):
    """Height of the characters in the captured type, in percent of the short side: first label (d to g), capitals of the small print."""
    import cv2
    k, short = 1 if kind == 'master' else WEB, min(film.SIZE[ratio])
    got, png = boxes(cut, ratio, lang), type_page.render(E, cut, lang, ratio, os.path.join(WORK, 'type', f'{cut}-{lang}-{ratio}-{kind}'), k)
    def ink(t, row, light, part=None):
        a = cv2.imread(png[round(t * FPS)], cv2.IMREAD_UNCHANGED)
        x0, y0, x1, y1 = [round(v * k) for v in row['box']]
        a = a[y0:y1, x0:x0 + round(part * k) if part else x1]
        on = np.where(((a[:, :, 3] > 127) & ((a[:, :, :3].mean(2) > 127) if light else True)).any(1))[0]
        return (on[-1] - on[0] + 1) / k / short * 100
    t0, t1 = min(got), max(got)
    label = ink(1.0, next(r for r in got[t0] if r['kind'] == 'label'), True)
    small = ink(t1, next(r for r in got[t1] if r['text'].startswith('This device')), False, .5 * type_page.layout(cut, ratio)['small'])
    return label, small


def probe(f, cut, ratio, lang, kind):
    """A finished file against its order: (faults, one line of measurements)."""
    C, bad = E['cuts'][cut], []
    want = lambda name, is_, should: None if is_ == should else bad.append(f'{name}: {is_}, should be {should}')      # noqa: E731
    d = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', f], capture_output=True, text=True, check=True).stdout)
    v, a = [next(s for s in d['streams'] if s['codec_type'] == k) for k in ('video', 'audio')]
    W, H = film.SIZE[ratio]
    W, H = (W, H) if kind == 'master' else (round(W * WEB), round(H * WEB))
    for name, is_, should in (('streams', len(d['streams']), 2), ('codec', (v['codec_name'], v['profile'], v['pix_fmt']), ('h264', 'High', 'yuv420p')), ('size', (v['width'], v['height']), (W, H)), ('rate', (v['r_frame_rate'], v['avg_frame_rate']), ('24/1', '24/1')),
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
    if kind == 'web' and size > 7:
        bad.append(f'{size:.2f} MB')
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-map', '0:a', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    r = r[r.rindex('Summary:'):]
    lufs, peak = [float(re.search(x, r)[1]) for x in (r'I:\s+(-?[\d.]+) LUFS', r'Peak:\s+(-?[\d.]+) dBFS')]
    if abs(lufs + 14) > .5 or peak > -1:
        bad.append(f'sound {lufs} LUFS, {peak} dBTP')
    # a new picture only where the edit list has a straight cut
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-map', '0:v', '-vf', "scale=320:-2,select='gt(scene,0.16)',showinfo", '-f', 'null', '-'], capture_output=True, text=True).stderr
    cuts = [round(float(x), 2) for x in re.findall(r'pts_time:([\d.]+)', r)]
    want('cuts', cuts, [round(s['at'], 2) for s in C['video'][1:] if not s.get('fade')])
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
                    a, b = heights(c, r, l, kind)
                    if a < 5 or b < 1.9:
                        bad.append('type too small')
                    say(os.path.relpath(f, ROOT), bad + ([] if fresh(c, r, l) else ['older than its sources']), f'{text}, label {a:.2f} %, small print {b:.2f} %')
    if '45' in cuts:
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
    steps = o.get('only', 'film,covers,captions,check').split(',')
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
    if 'film' in steps:
        for c in cuts:
            for r in ratios:
                todo = [l for l in langs if not fresh(c, r, l)]
                if todo:
                    make(c, r, todo)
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
