"""Large stills with the exact card, twice the size of the films: 3840 x 2160 and 2160 x 3840.

    <blender>/5.2/python/bin/python3.13 stills.py stills.json <name> <lang> <out folder> --root=<generated material>

A still takes a shot of cards.json (layers, fit, display pages, lights, keys) and puts the full-size painted scene in the
place of the film frame. The card is sharp at this size, because its layers are rendered at double size.
  {"lean-9x16": {"shot": "lean-9x16", "scene": "plates/t-lean-9x16.png", "t": 3.0}}
Optional: "align", "ui", "leds", "bright", "press", "hands" replace the value of the shot; "k" is the factor of size (2).
"""
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict(x[2:].split('=', 1) for x in sys.argv[1:] if x.startswith('--') and '=' in x)
    spec, name, lang, out = a[:4]
    root = os.path.abspath(o['root'])
    s = json.load(open(spec, encoding='utf-8'))[name]
    shot = dict(json.load(open(os.path.join(HERE, 'cards.json'), encoding='utf-8'))['shots'][s['shot']])
    k = s.get('k', 2)
    w, h = shot['size']
    shot.update({n: s[n] for n in ('align', 'ui', 'leds', 'bright', 'press', 'hands', 'scene', 'shade', 'spill', 'clean') if n in s})
    if shot.get('align'):
        d = json.load(open(os.path.join(root, shot['align'])))
        shot['align'] = os.path.join(out, f'.{name}-align.json')
        os.makedirs(out, exist_ok=True)
        json.dump(dict(d, width=d.get('width', w)), open(shot['align'], 'w'))
    shot.update(size=[w * k, h * k], seconds=max(shot['seconds'], s.get('t', 0) + .1), follow=False)
    shot.pop('from', None)
    if s.get('from'):
        shot['from'] = s['from']
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
        json.dump(dict(shots={name: shot}), f)
    try:
        r = subprocess.run([sys.executable, os.path.join(HERE, 'cardshot.py'), f.name, name, out, f'--lang={lang}', f'--root={root}', f'--still={s.get("t", 0)}'], capture_output=True, text=True)
        if r.returncode:
            raise SystemExit(r.stderr[-1200:])
        src = r.stdout.strip().splitlines()[-1]
        os.replace(src, os.path.join(out, f'{name}-{lang}.png'))
        print(os.path.join(out, f'{name}-{lang}.png'))
    finally:
        os.unlink(f.name)
        if shot.get('align') and os.path.exists(str(shot['align'])):
            os.unlink(shot['align'])


if __name__ == '__main__':
    main()
