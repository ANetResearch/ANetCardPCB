"""Render many exports of many films, two pairs of languages at a time, and check every file.

    python3 export.py ../films/exports.json <out folder> --root=<generated material> [--jobs=2] [--only=save,first] [--langs=zh] [--ratios=16x9] [--order=../../plan/calendar.json] [--dry]

exports.json: {"save": {"cuts": ["60", "30"], "langs": ["zh", "en"], "ratios": ["16x9", "9x16"]}, "ad-x": [{...}, {...}], ...}
With --order the files that the calendar posts first are made first.
An export is made again only if its edit list, one of its sources or the tools changed. The result of every export is one
line in <out folder>/export.jsonl; the last lines printed are the exports that failed or did not pass the check.
"""
import concurrent.futures as cf
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from film import MASTER, SIZE  # noqa: E402


def cut_of(film, name, ratio):
    c = film['cuts'][name]
    if 'by' in c:
        c = c['by'][ratio if ratio in c['by'] else '9x16' if '9x16' in c['by'] else '16x9']
    return c


def key(film, name, lang, ratio, root):
    """Everything the export depends on: the entries that are used, time and size of the sources, the tools."""
    c = cut_of(film, name, ratio)
    h = hashlib.sha1(json.dumps([c, film.get('title'), film.get('ai', True), lang, ratio], sort_keys=True).encode())
    for s in c['video'] + c['sound']:
        f = s.get('src') or s.get('file')
        if f:
            r = s.get('from', {}).get(ratio, MASTER[ratio]) if isinstance(s.get('from', {}), dict) else s['from']
            f = os.path.join(root, f.replace('{r}', r).replace('{ratio}', ratio).replace('{lang}', lang))
            q = os.stat(f)
            h.update(f'{os.path.basename(f)} {q.st_size} {int(q.st_mtime)}'.encode())
    for t in ('film.py', 'type.py'):
        h.update(re.sub(r'""".*?"""', '', open(os.path.join(HERE, t), encoding='utf-8').read(), count=1, flags=re.S).encode())
    return h.hexdigest()


def check(path, ratio, seconds):
    q = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height,pix_fmt,color_range,color_space,color_transfer,color_primaries,nb_frames,sample_rate,channels:format=duration:format_tags', '-of', 'json', path],
                                  capture_output=True, text=True, check=True).stdout)
    v = next(s for s in q['streams'] if s['codec_type'] == 'video')
    a = next(s for s in q['streams'] if s['codec_type'] == 'audio')
    bad = []
    if (v['width'], v['height']) != SIZE[ratio]:
        bad.append(f'size {v["width"]}x{v["height"]}')
    if abs(int(v['nb_frames']) - round(seconds * 24)) > 0:
        bad.append(f'{v["nb_frames"]} frames for {seconds} s')
    if (v['pix_fmt'], v.get('color_range'), v.get('color_space'), v.get('color_transfer'), v.get('color_primaries')) != ('yuv420p', 'tv', 'bt709', 'bt709', 'bt709'):
        bad.append('colour tags')
    if (a['sample_rate'], a['channels']) != ('48000', 2):
        bad.append('sound format')
    return bad


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    lists, out, root = os.path.dirname(os.path.abspath(a[0])), os.path.abspath(a[1]), os.path.abspath(o.get('root', '.'))
    want = json.load(open(a[0], encoding='utf-8'))
    pick = lambda k, x: k not in o or x in o[k].split(',')  # noqa: E731
    os.makedirs(os.path.join(out, 'keys'), exist_ok=True)
    p = os.path.join(out, 'masters.json')                                                     # finished files that were moved to the release (media/publish.py)
    gone = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    jobs, mixes, missing = [], {}, []
    for name, sets in want.items():
        p = os.path.join(lists, name + '.json')
        if not pick('only', name):
            continue
        if not os.path.exists(p):
            missing.append(name)
            continue
        film = json.load(open(p, encoding='utf-8'))
        for s in sets if isinstance(sets, list) else [sets]:
            for c in s.get('cuts') or list(film['cuts']):
                for r in s['ratios']:
                    for l in s['langs']:
                        if not (pick('langs', l) and pick('ratios', r) and pick('cuts', c)):
                            continue
                        i = f'{name}-{c}-{l}-{r}'
                        try:
                            k = key(film, c, l, r, root)
                        except (KeyError, FileNotFoundError) as x:
                            missing.append(f'{i}: {x}')
                            continue
                        f, kf = os.path.join(out, i + '.mp4'), os.path.join(out, 'keys', i)
                        if (os.path.exists(f) or i in gone) and os.path.exists(kf) and open(kf).read() == k:
                            continue
                        w = (p, c, l, '9x16' if 'by' in film['cuts'][c] and r not in film['cuts'][c]['by'] and '9x16' in film['cuts'][c]['by'] else r if 'by' in film['cuts'][c] else '16x9')
                        jobs.append((p, c, l, r, i, k, cut_of(film, c, r)['seconds'], mixes.setdefault(w, (threading.Lock(), w))))
    if 'order' in o:
        day = {}
        for row in json.load(open(o['order'], encoding='utf-8')):
            for x in row['assets']:
                day[x] = min(day.get(x, row['date']), row['date'])
        jobs.sort(key=lambda j: (day.get(j[4], '9'), j[3] not in ('16x9', '9x16')))           # what the calendar does not name comes later, the formats that the page plays first
    print(len(jobs), 'exports,', round(sum(j[6] for j in jobs) / 60, 1), 'minutes of film;', 'missing:' if missing else '', *missing, flush=True)
    if 'dry' in o:
        for j in jobs:
            print(' ', j[4])
        return
    tool = [sys.executable, os.path.join(HERE, 'film.py')]

    def mix(w):
        """One sound for all ratios of a language: made by the first export that needs it, found ready by the others."""
        lock, (p, c, l, r) = w
        with lock:
            q = subprocess.run(tool + [p, c, l, r, out, '--root=' + root, '--sound-only'], capture_output=True, text=True)
        if q.returncode:
            print('sound failed:', p, c, l, r, q.stderr[-400:], flush=True)
        elif q.stdout.strip():
            print(os.path.basename(p)[:-5], c, l, r, q.stdout.strip(), flush=True)

    pairs = {}                                                                                # both languages of a film in one pass: they share most pictures
    for j in jobs:
        pairs.setdefault((j[0], j[1], j[3]), []).append(j)

    def one(group):
        t = time.time()
        p, c, _, r = group[0][:4]
        for j in group:
            mix(j[7])
        q = subprocess.run(['nice', '-n', '1'] + tool + [p, c, ','.join(j[2] for j in group), r, out, '--root=' + root, '--workers=1'], capture_output=True, text=True)
        took, rows = (time.time() - t) / len(group), []
        for _, _, _, _, i, k, sec, _ in group:
            f = os.path.join(out, i + '.mp4')
            new = os.path.exists(f) and os.path.getmtime(f) >= t                              # not a file of an earlier version
            bad = check(f, r, sec) if new else [q.stderr.strip()[-500:] or 'failed']
            shutil.rmtree(os.path.join(out, 'type', i, 'png'), ignore_errors=True)            # the pictures of the type layer are large and quickly made again
            row = dict(id=i, seconds=sec, took=round(took), mb=round(os.path.getsize(f) / 1e6, 1) if new else 0, ok=not bad, bad=bad, notes=[x for x in q.stdout.splitlines() if x.startswith('note')])
            if not bad:
                with open(os.path.join(out, 'keys', i), 'w') as h:
                    h.write(k)
            with open(os.path.join(out, 'export.jsonl'), 'a', encoding='utf-8') as h:
                h.write(json.dumps(row, ensure_ascii=False) + '\n')
            print(i, 'ok' if not bad else bad, f'{row["took"]} s, {row["mb"]} MB', *row['notes'], flush=True)
            rows.append(row)
        return rows
    with cf.ThreadPoolExecutor(int(o.get('jobs', 2))) as ex:
        rows = [r for g in ex.map(one, pairs.values()) for r in g]
    print(sum(r['ok'] for r in rows), 'of', len(rows), 'passed', *[r['id'] for r in rows if not r['ok']], flush=True)


if __name__ == '__main__':
    main()
