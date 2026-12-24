"""MiniMax H3 through the ComfyUI service of AutoDL: reference pictures + voices -> video with sound, up to 15 s.

    python3 autodl.py run jobs.json <out folder> [only,these] [--per-token 4]     submit, wait, download; may be restarted
    python3 autodl.py status <out folder>                                         what is open, done, failed

The tokens are read from ~/.config/anet/autodl-*.token (never printed). Every submitted task is written to
<out>/tasks.json at once: a run takes up to an hour, and a restart continues with the open tasks instead of paying twice.
Results are links that live for 24 hours; they are downloaded immediately.

Job: {"name": "...", "model": "2k" | "768p" | "480p", "ratio": "9:16" | "16:9" | "1:1", "seconds": 15, "seed": 7,
      "images": ["front.jpg", ...], "audio": ["father.wav"], "prompt": "..."}
Files are sent as data URIs, pictures reduced to 1536 px on the long side.
"""
import base64
import concurrent.futures as cf
import glob
import io
import json
import mimetypes
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request

API = 'https://autodl.art/api/v1/comfyui/comfyui_workflow/'
FLOW = {'2k': 'minimax_h3_adl_int8_2k', '768p': 'minimax_h3_adl_int8', '480p': 'minimax_h3_adl_int8'}
SIDE = {'9:16': '竖', '16:9': '横', '1:1': '(1:1)'}
LOCK = threading.Lock()


def tokens():
    return [open(f).read().strip() for f in sorted(glob.glob(os.path.expanduser('~/.config/anet/autodl-*.token')))]


def call(url, token, body=None, timeout=300):
    r = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), headers={
        'Authorization': token, 'Content-Type': 'application/json', 'User-Agent': 'launch-studio/1'}, method='GET' if body is None else 'POST')
    try:
        with urllib.request.urlopen(r, timeout=timeout) as f:
            return json.load(f)
    except urllib.error.HTTPError as e:
        t = e.read().decode('utf-8', 'replace')
        try:
            return dict(json.loads(t), http=e.code)
        except ValueError:
            return dict(code='HTTP', msg=t[:300], http=e.code)


def uri(path, side=1536):
    if path.startswith(('http://', 'https://', 'data:')):
        return path
    if path.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
        from PIL import Image
        i = Image.open(path).convert('RGB')
        k = side / max(i.size)
        if k < 1:
            i = i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS)
        b = io.BytesIO()
        i.save(b, 'JPEG', quality=93, subsampling=0)
        return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
    with open(path, 'rb') as f:
        m = mimetypes.guess_type(path)[0] or 'audio/wav'
        return f'data:{"audio/wav" if m == "audio/x-wav" else m};base64,' + base64.b64encode(f.read()).decode()


class Book:
    """tasks.json: name -> {task_id, token index, state, ...}"""

    def __init__(self, out):
        self.f = os.path.join(out, 'tasks.json')
        self.d = json.load(open(self.f, encoding='utf-8')) if os.path.exists(self.f) else {}

    def put(self, name, **k):
        with LOCK:
            self.d.setdefault(name, {}).update(k)
            with open(self.f + '.part', 'w', encoding='utf-8') as f:
                json.dump(self.d, f, ensure_ascii=False, indent=1)
            os.replace(self.f + '.part', self.f)


def body(j, base):
    P = lambda f: f if f.startswith(('http', 'data:', '/')) else os.path.join(base, f)  # noqa: E731
    m = j.get('model', '2k')
    side = SIDE[j.get('ratio', '9:16')]
    b = dict(prompt=j['prompt'], duration=int(j.get('seconds', 15)), resolution=('1440p' if m == '2k' else m) + side)
    if 'seed' in j:
        b['seed'] = j['seed']
    for i, f in enumerate(j.get('images', [])):
        b[f'ref_image_{i}'] = uri(P(f))
    for i, f in enumerate(j.get('audio', [])):
        b[f'ref_audio_{i}'] = uri(P(f))
    return b


def download(url, out):
    for k in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'launch-studio/1'}), timeout=600) as r, open(out + '.part', 'wb') as f:
                while True:
                    b = r.read(1 << 20)
                    if not b:
                        break
                    f.write(b)
            os.replace(out + '.part', out)
            return True
        except Exception:  # noqa: BLE001 - try again, the link lives for a day
            time.sleep(5 * (k + 1))
    return False


def one(j, out, base, book, tok, slot):
    name, f = j['name'], os.path.join(out, j['name'] + '.mp4')
    if os.path.exists(f):
        return name, 'kept'
    e = book.d.get(name, {})
    with slot[e.get('token', 0)] if e.get('task_id') and e.get('state') == 'open' else SlotAny(slot) as k:
        k = e['token'] if e.get('state') == 'open' else k
        if e.get('state') != 'open':
            r = {}
            for n in range(8):
                r = call(API + FLOW[j.get('model', '2k')], tok[k], body(j, base))
                if r.get('code') == 'Success':
                    break
                if r.get('http') in (429, 500, 502, 503, 504):
                    time.sleep(20 * (n + 1))
                    continue
                break
            if r.get('code') != 'Success':
                book.put(name, state='refused', error=str(r)[:400])
                return name, 'REFUSED ' + str({x: r.get(x) for x in ('http', 'code', 'msg')})[:300]
            book.put(name, state='open', task_id=r['data']['task_id'], token=k, model=j.get('model', '2k'), submitted=time.strftime('%H:%M:%S'))
            print(time.strftime('%H:%M:%S'), 'submitted', name, r['data']['task_id'], flush=True)
        t, bad = book.d[name]['task_id'], 0
        while True:
            time.sleep(15)
            try:
                r = call(API + 'result/' + t, tok[k], timeout=60)
            except Exception:  # noqa: BLE001 - network
                bad += 1
                if bad > 40:
                    return name, 'LOST CONNECTION, task stays open'
                continue
            d = r.get('data') or {}
            s = str(d.get('status', '')).upper()
            if s in ('SUCCESS', 'COMPLETED'):
                v = [x['url'] for x in d.get('results', []) if x.get('type') == 'video' or str(x.get('file_type')).lower() == 'mp4']
                if v and download(v[0], f):
                    book.put(name, state='done', seconds=d.get('duration'))
                    json.dump(dict(j, task=t, took=d.get('duration')), open(f + '.json', 'w'), ensure_ascii=False, indent=1)
                    return name, f"ok {d.get('duration')}s"
                book.put(name, state='open', url=v[:1])
                return name, 'DOWNLOAD FAILED, task stays open'
            if s in ('FAILED', 'CANCELLED', 'CANCELED', 'ERROR'):
                book.put(name, state='failed', error=json.dumps(d, ensure_ascii=False)[:600])
                return name, 'FAILED ' + json.dumps(d, ensure_ascii=False)[:300]


class SlotAny:
    """Take a free place of whichever token has one."""

    def __init__(self, slot):
        self.slot = slot

    def __enter__(self):
        while True:
            for i, s in enumerate(self.slot):
                if s.acquire(blocking=False):
                    self.i = i
                    return i
            time.sleep(1)

    def __exit__(self, *a):
        self.slot[self.i].release()


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if a[0] == 'status':
        for n, e in json.load(open(os.path.join(a[1], 'tasks.json'), encoding='utf-8')).items():
            print(n, e.get('state'), e.get('submitted', ''), e.get('seconds', ''), e.get('error', '')[:160])
        return
    per = int(next((x.split('=')[1] for x in sys.argv if x.startswith('--per-token=')), 4))
    d = json.load(open(a[1], encoding='utf-8'))
    out = os.path.abspath(a[2])
    only = set(a[3].split(',')) if len(a) > 3 else None
    os.makedirs(out, exist_ok=True)
    common = d.get('common', {})
    jobs = [dict(j, prompt=re.sub(r'\{\{(\w+)\}\}', lambda m: common[m[1]], j['prompt'])) for j in d['jobs'] if not only or j['name'] in only]
    tok = tokens()
    book, slot = Book(out), [threading.BoundedSemaphore(per) for _ in tok]
    with cf.ThreadPoolExecutor(per * len(tok)) as ex:
        for r in cf.as_completed([ex.submit(one, j, out, os.path.dirname(os.path.abspath(a[1])) if not d.get('base') else d['base'], book, tok, slot) for j in jobs]):
            print(time.strftime('%H:%M:%S'), *r.result(), flush=True)


if __name__ == '__main__':
    main()
