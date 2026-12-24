"""Dialogue pass for clips that came with their own sound: evens out the voices, cleans the noise a little, keeps the room.

    python3 dialogue.py ../films/dialogue.json <clips folder> <out folder> [clip ...]

dialogue.json: {"<clip>": {"end": 15.0, "lines": [[0.41, 1.32, -20], ...], "track": "sound/x.wav", "add": [{"file": "sound/y.wav", "at": 11.95, "to": -23}]}}
A line is [begin, end, wanted loudness in LUFS]. Between two lines the gain moves through the whole pause, so that the room
does not breathe. After "end" the room tone of the clip goes on for two seconds and fades: a scene must not stop like a tap.
The room tone is computed from the quietest moments of the clip (same spectrum, new phases), so nothing is repeated.
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'film'))
import engine as e  # noqa: E402
from film import level, load  # noqa: E402

TAIL = 2.2


def room_tone(x, seconds, seed):
    """Stationary noise with the spectrum of the quietest tenth of x."""
    n, h = 2048, 1024
    w = np.hanning(n)[:, None]
    f = [x[i:i + n] * w for i in range(int(.3 * e.SR), len(x) - n, h)]
    p = np.array([(a ** 2).sum() for a in f])
    q = [np.abs(np.fft.rfft(f[i], axis=0)) ** 2 for i in np.argsort(p)[max(1, len(p) // 100):max(12, len(p) // 9)]]
    mag = np.sqrt(np.median(q, 0) / .69)
    g = np.random.default_rng(seed)
    m = int(seconds * e.SR)
    out = np.zeros((m + n, 2))
    s = np.sin(np.pi * (np.arange(n) + .5) / n)[:, None]
    for i in range(0, m, h):
        common = g.uniform(0, 2 * np.pi, (n // 2 + 1, 1))
        own = g.uniform(-.9, .9, (n // 2 + 1, 2))                               # left and right belong together, as in a real room
        y = np.fft.irfft(mag * np.exp(1j * (common + own)), n, axis=0) * np.sqrt(2)
        out[i:i + n] += y * s
    return out[:m]


def run(name, c, clips, out):
    f = os.path.join(clips, c.get('track', name + '.mp4'))
    x = load(f, f'highpass=f=70,afftdn=nr={c.get("denoise", 7)}:nf=-42:tn=1').copy()
    for a in c.get('add', []):
        y = load(os.path.join(clips, a['file'])).copy()
        y = e.fade(y * 10 ** ((a['to'] - level(y)) / 20), .01, .05)
        y = np.concatenate([y, np.zeros((int(.8 * e.SR), 2))])
        y = y + e.room(y, .7, 4200, .008, 3, 180) * .12
        k = int(a['at'] * e.SR)
        y = y[:max(0, len(x) - k)]
        x[k:k + len(y)] += y
    need = [want - level(x[int(a * e.SR):int(b * e.SR)]) for a, b, want in c['lines']]
    base = float(np.median(need))                                               # first the clip as a whole, then each line against the others
    x *= 10 ** (base / 20)
    t, d, said = [0.0], [], [f'{base:+.1f} |']
    for (a, b, want), n in zip(c['lines'], need):
        g = float(np.clip(n - base, -8, c.get('most', 8)))
        t += [max(a - .05, t[-1] + .01), b + .08]
        d += [g, g]
        said.append(f'{g:+.1f}')
    d = [d[0]] + d
    end = c.get('end', len(x) / e.SR)
    t.append(max(end + TAIL, t[-1] + .1))
    d.append(min(d[-1], 0))
    x *= (10 ** (np.interp(np.arange(len(x)) / e.SR, t, d) / 20))[:, None]
    m = int((end + TAIL) * e.SR)
    k = min(int(end * e.SR), len(x))
    r = room_tone(load(f).copy() if not c.get('quiet') else x, TAIL + .5, 5)
    over = int(.16 * e.SR)                                                      # the clip gives way to the room tone within 0.16 s
    y = np.zeros((m, 2))
    keep = min(k + int(.06 * e.SR), len(x))
    y[:keep] = e.fade(x[:keep].copy(), 0, .05)
    a = keep - over
    r = r[:m - a] * 10 ** ((base + min(d[-2], 0)) / 20)
    r = e.fade(r, .16, TAIL - .1)
    y[a:a + len(r)] += r
    y = e.limiter(y, .8)
    e.write(os.path.join(out, name + '.wav'), y)
    print(f'{name}: end {end}, lines {" ".join(said)}', flush=True)


def main():
    c = json.load(open(sys.argv[1], encoding='utf-8'))
    os.makedirs(sys.argv[3], exist_ok=True)
    for n in sys.argv[4:] or c:
        run(n, c[n], sys.argv[2], sys.argv[3])


if __name__ == '__main__':
    main()
