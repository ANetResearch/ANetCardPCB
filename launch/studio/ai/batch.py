"""Run a set of picture, video or voice jobs from a JSON file, several at a time; finished files are kept.

    python3 batch.py prompts/save-plates.json <out folder> [only,these,names] [--jobs 5]

Job: {"name": "room-16x9", "kind": "image", "size": "2048x1152", "refs": ["room-16x9.png"], "prompt": "..."}
Names in "refs", "first" and "last" are files of the out folder, absolute paths, or, with "gen/" in front, files below $LAUNCH_ROOT. A text under "common" in the
file's head can be used in prompts as {{key}}. A job waits until the files that it refers to exist.
"""
import concurrent.futures as cf
import json
import os
import re
import sys
import time

import gravitex as g


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    n = int(next((x.split('=')[1] for x in sys.argv if x.startswith('--jobs=')), 5))
    d = json.load(open(a[0], encoding='utf-8'))
    out = os.path.abspath(a[1])
    only = set(a[2].split(',')) if len(a) > 2 else None
    os.makedirs(out, exist_ok=True)
    common = d.get('common', {})
    jobs = [j for j in d['jobs'] if not only or j['name'] in only]
    names = {j['name'] + '.' + j.get('ext', {'image': 'png', 'nano': 'jpg', 'video': 'mp4', 'voice': 'wav', 'speak': 'wav'}[j['kind']]) for j in jobs}
    P = lambda f: f if os.path.isabs(f) else os.path.join(os.environ.get('LAUNCH_ROOT', 'gen'), f[4:]) if f.startswith('gen/') else os.path.join(out, f)  # noqa: E731

    def one(j):
        k = j['kind']
        f = os.path.join(out, j['name'] + '.' + j.get('ext', {'image': 'png', 'nano': 'jpg', 'video': 'mp4', 'voice': 'wav', 'speak': 'wav'}[k]))
        if os.path.exists(f):
            return j['name'], 'kept'
        t = time.time()
        need = [P(x) for x in list(j.get('refs', [])) + [j.get('first'), j.get('last'), j.get('drive')] if x]
        while any(not os.path.exists(x) for x in need):
            if any(os.path.basename(x) not in names for x in need if not os.path.exists(x)) or time.time() - t > 1500:
                return j['name'], 'missing ' + ', '.join(os.path.basename(x) for x in need if not os.path.exists(x))
            time.sleep(3)
        p = re.sub(r'\{\{(\w+)\}\}', lambda m: common[m[1]], j.get('prompt', '{{style}}'))
        try:
            if k == 'image':
                g.image(f, p, j.get('size', '2048x1152'), j.get('quality', 'high'), [P(x) for x in j.get('refs', [])], background=j.get('background'), **({'model': j['model']} if 'model' in j else {}))
            elif k == 'nano':
                g.nano(f, p, j.get('ratio', '16:9'), j.get('res', '2K'), [P(x) for x in j.get('refs', [])], transparent=j.get('transparent', False))
            elif k == 'speak':
                g.speak(f, j['words'], p, j.get('voice', 'Aoede'))
            elif k == 'voice':
                g.voice(f, p, j.get('rate', 0), j.get('pitch', 0))
            else:
                m = j.get('model', 'happywan')
                h = g.ali if m.startswith(('happy', 'wan')) else g.video
                h(f, p, j.get('first') and P(j['first']), j.get('last') and P(j['last']), [P(x) for x in j.get('refs', [])], j.get('seconds', 5), j.get('res', '1080p'), j.get('ratio'), model=m, audio=j.get('audio', False), **({'drive': P(j['drive'])} if j.get('drive') else {}))
            return j['name'], f'ok {time.time() - t:.0f}s'
        except SystemExit as e:
            return j['name'], 'ERROR ' + str(e)[:300]
        except Exception as e:  # noqa: BLE001 - one bad job must not end the others
            return j['name'], f'ERROR {type(e).__name__} {e}'[:300]
    with cf.ThreadPoolExecutor(n) as ex:
        for r in cf.as_completed([ex.submit(one, j) for j in jobs]):
            print(*r.result(), flush=True)


if __name__ == '__main__':
    main()
