"""Give finished films another ending: only the last seconds are made again and joined to the untouched picture before them.

    python3 ending.py ../films/exports.json <out folder> --root=<generated material> --was=<git revision> --from=<folder or address of the finished films>
                      [--jobs=2] [--only=ad-letgo,save] [--cuts=30] [--langs=zh] [--ratios=16x9] [--order=../../plan/calendar.json] [--work=<folder>] [--dry]

For a new closing line, address or notice. --was names the revision whose edit lists the finished films were made with. A film is taken when its
list differs from that one in nothing but lines of type. The new part begins at the last key frame before the first line that differs, at a
moment without type; everything before it is copied without encoding. The pictures between that key frame and the new line are the same in both
versions: they are compared (PSNR), so that a join that is one picture off is found. The finished file, its key (export.py) and its row in
export.jsonl stand where a full export would put them; media/publish.py takes them from there. Films that differ in more need export.py.
"""
import concurrent.futures as cf
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import export  # noqa: E402
import film as fm  # noqa: E402
import type as ty  # noqa: E402

FPS = fm.FPS


def run(*a, **k):
    q = subprocess.run([str(x) for x in a], capture_output=True, text=True, **k)
    if q.returncode:
        raise RuntimeError(f'{a[0]}: {q.stderr.strip()[-400:]}')
    return q


def first_change(old, new, lang, ratio):
    """Film time of the first line of type that differs; None when nothing does, -1 when more than the type differs."""
    rest = lambda c: json.dumps({k: v for k, v in c.items() if k != 'type'}, sort_keys=True)  # noqa: E731
    if rest(old) != rest(new):
        return -1
    seen = lambda c: {json.dumps({k: v for k, v in i.items() if k not in ('zh', 'en') or k == lang}, sort_keys=True): i['at'] for i in ty.items_of(c, lang, ratio)}  # noqa: E731
    a, b = seen(old), seen(new)
    t = [a[k] for k in a.keys() - b.keys()] + [b[k] for k in b.keys() - a.keys()]
    return min(t) if t else None


def key_frames(path):
    q = run('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-skip_frame', 'nokey', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', path)
    return [round(float(x.strip(',')) * FPS) for x in q.stdout.split()]


def start(cut, langs, ratio, keys, change):
    """The first new picture of every language: a key frame before the change, with no line of type running over the earliest of them."""
    at = [max(k for k in ks if k <= t * FPS) for ks, t in zip(keys, change)]
    while True:
        b = min(at)
        if not any(i['at'] * FPS < b - .5 < i['to'] * FPS - .5 for l in langs for i in ty.items_of(cut, l, ratio)):
            return at
        at = [max(k for k in ks if k < b) if a == b else a for ks, a in zip(keys, at)]


def psnr(old, new, first, n):
    """Lowest and mean PSNR of n pictures of the old film from picture `first` on against the beginning of the new part."""
    if n < 1:
        return None
    q = run('ffmpeg', '-v', 'info', '-nostats', '-ss', f'{first / FPS:.5f}', '-i', old, '-i', new, '-frames:v', n, '-lavfi', f'[0:v]trim=end_frame={n},setpts=N[a];[1:v]trim=end_frame={n},setpts=N[b];[a][b]psnr', '-an', '-f', 'null', '-')
    m = re.search(r'average:([\d.]+|inf) min:([\d.]+|inf)', q.stderr)
    return float(m[2]), float(m[1])


def fetch(src, name, to):
    if '://' in src:
        with urllib.request.urlopen(urllib.request.Request(src.rstrip('/') + '/' + name, headers={'User-Agent': 'launch-media'}), timeout=300) as q, open(to, 'wb') as f:
            shutil.copyfileobj(q, f, 1 << 20)
        return to
    return os.path.join(src, name)


class Shot(fm.Shot):
    """A clip may be over before the tail begins: then its last picture stands there, as it does in a full export."""

    def raw(self, n):
        try:
            return super().raw(n)
        except SystemExit:
            size = self.W * self.H * 3
            vf = f'fps={FPS},scale={self.sw}:{self.sh}:flags=lanczos+accurate_rnd:in_color_matrix=bt709:in_range=tv:out_range=pc,crop={self.W}:{self.H}:{self.x}:{self.y},format=rgb24'
            b = subprocess.run(['ffmpeg', '-v', 'fatal', '-threads', '2', '-sseof', '-0.6', '-i', self.path, '-vf', vf, '-f', 'rawvideo', '-'], capture_output=True).stdout
            if len(b) < size:
                raise
            self.now, self.i, self.short = np.frombuffer(b[len(b) // size * size - size:len(b) // size * size], np.uint8).reshape(self.H, self.W, 3), n, True
            return self.now


fm.Shot = Shot


def make(job, out, root, src, work):
    """One film in one ratio, all its languages; returns a row for every language."""
    t0, (film, old, name, c, r, langs, change) = time.time(), job
    cut, was = export.cut_of(film, c, r), export.cut_of(old, c, r)
    ids = [f'{name}-{c}-{l}-{r}' for l in langs]
    d = tempfile.mkdtemp(prefix=f'{name}-{c}-{r}-', dir=work)
    try:
        olds = [fetch(src, i + '.mp4', os.path.join(d, i + '.old.mp4')) for i in ids]
        begin = start(cut, langs, r, [key_frames(f) for f in olds], change)
        b, end = min(begin), round(cut['seconds'] * FPS)
        png = []
        for l, i in zip(langs, ids):
            items = [dict(x, at=x['at'] - b / FPS, to=x['to'] - b / FPS) for x in ty.items_of(cut, l, r) if x['to'] * FPS > b + .5]
            png.append(ty.render(items, (end - b) / FPS, l, r, os.path.join(d, 'type', i), 1))
        tails = [os.path.join(d, i + '.tail.mp4') for i in ids]
        fm.picture(cut, langs, r, root, tails, png, begin=begin)
        rows = []
        for l, i, o, tail, k, t in zip(langs, ids, olds, tails, begin, change):
            head, both, done = os.path.join(d, i + '.head.mp4'), os.path.join(d, i + '.both.mp4'), os.path.join(d, i + '.mp4')
            if k:
                run('ffmpeg', '-v', 'error', '-y', '-i', o, '-map', '0:v', '-c', 'copy', '-frames:v', k, '-map_metadata', '-1', '-video_track_timescale', 12288, head)
                with open(both + '.txt', 'w') as f:
                    f.write(f"file '{head}'\nfile '{tail}'\n")
                run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', both + '.txt', '-c', 'copy', '-video_track_timescale', 12288, both)
            else:
                both = tail
            own = ('-' + (r if r in film['cuts'][c]['by'] else '9x16' if '9x16' in film['cuts'][c]['by'] else '16x9')) if 'by' in film['cuts'][c] else ''
            wav = fm.sound(cut, l, root, os.path.join(out, f'{name}-{c}-{l}{own}.wav'))
            fm.finish(film, l, i, both, wav, done)
            bad = export.check(done, r, cut['seconds'])
            q = psnr(o, tail, k, min(round(t * FPS), end) - k)
            if q and q[0] < 33:
                bad.append(f'the pictures before the new line differ: PSNR {q[0]:.1f}')
            e = subprocess.run(['ffmpeg', '-v', 'error', '-i', done, '-f', 'null', '-'], capture_output=True, text=True).stderr.strip()      # decodes from the first to the last picture
            p = [round(float(x.strip(',')) * FPS, 2) for x in run('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', done).stdout.split()]
            if e:
                bad.append('decoding: ' + e[-200:])
            if [round(x) for x in sorted(p)] != list(range(end)):
                bad.append('times of the pictures')
            f = os.path.join(out, i + '.mp4')
            shutil.move(done, f)
            row = dict(id=i, seconds=cut['seconds'], took=round((time.time() - t0) / len(ids)), mb=round(os.path.getsize(f) / 1e6, 1), ok=not bad, bad=bad, notes=[f'new from {k / FPS:.2f} s' + (f', PSNR before the line {q[0]:.1f} to {q[1]:.1f}' if q else '')])
            if not bad:
                with open(os.path.join(out, 'keys', i), 'w') as h:
                    h.write(export.key(film, c, l, r, root))
            with open(os.path.join(out, 'export.jsonl'), 'a', encoding='utf-8') as h:
                h.write(json.dumps(row, ensure_ascii=False) + '\n')
            print(i, 'ok' if not bad else bad, f'{row["took"]} s, {row["mb"]} MB,', *row['notes'], flush=True)
            rows.append(row)
        return rows
    except (Exception, SystemExit) as x:                                                    # one film must not stop the others
        print(*ids, 'failed:', type(x).__name__, str(x)[-500:], flush=True)
        return [dict(id=i, ok=False) for i in ids]
    finally:
        shutil.rmtree(d, ignore_errors=True)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    lists, out, root = os.path.dirname(os.path.abspath(a[0])), os.path.abspath(a[1]), os.path.abspath(o['root'])
    pick = lambda k, x: k not in o or x in o[k].split(',')  # noqa: E731
    os.makedirs(os.path.join(out, 'keys'), exist_ok=True)
    p = os.path.join(out, 'masters.json')
    gone = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    jobs, other = {}, []
    for name, sets in json.load(open(a[0], encoding='utf-8')).items():
        if not pick('only', name):
            continue
        film = json.load(open(os.path.join(lists, name + '.json'), encoding='utf-8'))
        old = json.loads(run('git', 'show', f'{o["was"]}:./{name}.json', cwd=lists).stdout)
        for s in sets if isinstance(sets, list) else [sets]:
            for c in s.get('cuts') or list(film['cuts']):
                for r in s['ratios']:
                    for l in s['langs']:
                        i = f'{name}-{c}-{l}-{r}'
                        if not (pick('langs', l) and pick('ratios', r) and pick('cuts', c)):
                            continue
                        kf, k = os.path.join(out, 'keys', i), export.key(film, c, l, r, root)
                        if (os.path.exists(os.path.join(out, i + '.mp4')) or i in gone) and os.path.exists(kf) and open(kf).read() == k:
                            continue
                        t = first_change(export.cut_of(old, c, r), export.cut_of(film, c, r), l, r)
                        if t is None or t < 0:
                            other.append(i)
                            continue
                        j = jobs.setdefault((name, c, r), (film, old, name, c, r, [], []))
                        j[5].append(l)
                        j[6].append(t)
    row = list(jobs.values())
    if 'order' in o:
        day = {}
        for x in json.load(open(o['order'], encoding='utf-8')):
            for y in x['assets']:
                day[y] = min(day.get(y, x['date']), x['date'])
        row.sort(key=lambda j: (min(day.get(f'{j[2]}-{j[3]}-{l}-{j[4]}', '9') for l in j[5]), j[4] not in ('16x9', '9x16')))
    print(sum(len(j[5]) for j in row), 'films get a new ending', f'; {len(other)} need a full export or have not changed: {" ".join(other[:8])}' if other else '', flush=True)
    if 'dry' in o:
        for j in row:
            print(' ', j[2], j[3], j[4], *j[5], *[f'{t:.2f}' for t in j[6]], 'of', export.cut_of(j[0], j[3], j[4])['seconds'])
        return
    work = o.get('work') or tempfile.gettempdir()
    os.makedirs(work, exist_ok=True)
    with cf.ThreadPoolExecutor(int(o.get('jobs', 2))) as ex:
        rows = [x for g in ex.map(lambda j: make(j, out, root, o['from'], work), row) for x in g]
    print(sum(x['ok'] for x in rows), 'of', len(rows), 'passed', *[x['id'] for x in rows if not x['ok']], flush=True)


if __name__ == '__main__':
    main()
