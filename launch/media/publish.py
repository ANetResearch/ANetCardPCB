"""Move finished films to the GitHub release, one by one: web version and cover first, then the upload, then the local master goes.

    python3 publish.py <finished> <page folder> --root=<generated material> --tag=launch-2026-12 [--every=60] [--keep]

A film is taken only if its key is current (studio/film/export.py), so an outdated or half-written file never leaves. The local
file is deleted after GitHub has reported the same SHA-256. <finished>/masters.json keeps one line for every film: its row for
the manifest and the key it was made with. With --every the script looks again after that many seconds, until a file named
stop lies in <finished>. The token is read from the file named in GITHUB_TOKEN_FILE and is never printed.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'studio', 'film')]
import export  # noqa: E402
import index  # noqa: E402

REPO = 'ANetResearch/ANetCardPCB'
API = f'https://api.github.com/repos/{REPO}'


def call(method, url, data=None, kind='application/json'):
    b = json.dumps(data).encode() if isinstance(data, dict) else data
    h = {'Authorization': 'Bearer ' + open(os.path.expanduser(os.environ['GITHUB_TOKEN_FILE'])).read().strip(), 'Accept': 'application/vnd.github+json', 'User-Agent': 'launch-media'}
    if b is not None:
        h.update({'Content-Type': kind, 'Content-Length': str(os.fstat(b.fileno()).st_size if hasattr(b, 'read') else len(b))})
    with urllib.request.urlopen(urllib.request.Request(url, data=b, headers=h, method=method), timeout=900) as q:
        t = q.read()
        return json.loads(t) if t else None


def release(tag):
    for r in call('GET', API + '/releases?per_page=100'):
        if r['tag_name'] == tag:
            return r['id']
    raise SystemExit('no release with the tag ' + tag)


def assets(rid):
    out, n = {}, 1
    while True:
        a = call('GET', f'{API}/releases/{rid}/assets?per_page=100&page={n}')
        out.update({x['name']: x for x in a})
        if len(a) < 100:
            return out
        n += 1


def upload(rid, path, there, kind='video/mp4', digest=None):
    """Upload one file and compare the check sum that GitHub reports. A file of the same name is replaced."""
    n, digest = os.path.basename(path), digest or index.sha(path)
    if n in there:
        if there[n].get('digest') == 'sha256:' + digest and there[n]['state'] == 'uploaded':
            return there[n]
        call('DELETE', f'{API}/releases/assets/{there[n]["id"]}')
    with open(path, 'rb') as f:
        a = call('POST', f'https://uploads.github.com/repos/{REPO}/releases/{rid}/assets?name={n}', f, kind)
    if a['state'] != 'uploaded' or a.get('digest') != 'sha256:' + digest:
        raise ValueError(f'{n}: the release reports another check sum')
    there[n] = a
    return a


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    src, page, root = os.path.abspath(a[0]), os.path.abspath(a[1]), os.path.abspath(o['root'])
    p, rid = os.path.join(src, 'masters.json'), release(o['tag'])
    there = assets(rid)
    while True:
        known, done = index.lists(), json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
        for n in sorted(os.listdir(src)):
            i, m = n[:-4], index.NAME.fullmatch(n[:-4])
            f, kf = os.path.join(src, n), os.path.join(src, 'keys', i)
            if not n.endswith('.mp4') or not m or m[1] not in known or not os.path.exists(kf) or os.path.getmtime(kf) < os.path.getmtime(f):
                continue
            k = open(kf).read()
            try:
                if export.key(json.load(open(os.path.join(index.LISTS, m[1] + '.json'), encoding='utf-8')), m[2], m[3], m[4], root) != k:
                    continue
                row = index.film(f, page, known)
                upload(rid, f, there, digest=row['sha256'])
            except (KeyError, OSError, ValueError, urllib.error.URLError) as x:
                print(i, 'waits:', type(x).__name__, str(x)[:200], flush=True)
                continue
            done[i] = dict(key=k, row=row)
            with open(p + '.part', 'w', encoding='utf-8') as h:
                json.dump(done, h, ensure_ascii=False, indent=0)
            os.replace(p + '.part', p)
            if 'keep' not in o:
                os.remove(f)
            print(i, f'{row["mb"]} MB in the release, web version {row["web_mb"]} MB', flush=True)
        if 'every' not in o or os.path.exists(os.path.join(src, 'stop')):
            return
        time.sleep(float(o['every']))


if __name__ == '__main__':
    main()
