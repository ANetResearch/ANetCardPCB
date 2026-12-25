"""From a spoken take to a voice stem of the overseas film: five people, one small recorder, five rooms.

    python3 diary.py <takes.json> <folder with the takes> <out folder> [name name ...]

takes.json (films/overseas): {"en-bread": {"take": "en-bread.wav", "voice": "...", "fit": 6.6, "pieces": [[from, to, pause after, "words"], ...]}, ...}
Times are seconds in the take. A cut looks for the quietest place within 45 ms (or "reach") and leaves no silence at the ends of a piece.
What stands between the pieces (a staged sigh, a long silence) is left out; the pause after a piece is the one written here. Pieces with
empty words belong to the sentence before.
  fit     the longest time from the first sound to the last; a slower take is made up to 12 % faster, never slower
  lead    seconds of silence added at the beginning, so that a file whose first piece became shorter keeps its times
  hold    [[from, to, seconds], ...]: the vowel between two times of the take lasts so much longer; for two words that had run into one
  second  1 marks a second choice; it goes to the folder "second" and has no influence on the common colour

Order of work: repair of clipped samples, hiss (only where a take has some), pieces, tempo, evening out of the pieces (less than half of
the difference: a voice that falls at the end of a thought has to fall), colour (the long-term spectrum of every voice is led a little towards the middle of all, at most 4 dB: one recorder for five
people), sibilants, a little compression, a trace of the room, -20 LUFS (measured as a mono file). Speech begins 0.20 s (and "lead") after
the beginning of every file.
"""
import json
import os
import subprocess
import sys

import numpy as np

import engine as e

SR = e.SR
PRE, POST, LOUD, TOP = .20, .60, -20.0, -5.6
# room: seconds, colour of the tail (Hz), beginning (s), share of the room
ROOM = dict(bread=(.42, 3000, .007, .085), train=(.20, 2300, .004, .070), bicycle=(.50, 3400, .009, .090), rain=(.26, 3600, .012, .050), friends=(.55, 2600, .010, .070))


def read(path, chain=''):
    c = ['ffmpeg', '-v', 'error', '-i', path] + (['-af', chain] if chain else []) + ['-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(c, capture_output=True, check=True).stdout, np.float32).astype(np.float64)


def through(x, chain):
    """A mono signal through a chain of ffmpeg."""
    c = ['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', chain, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']
    return np.frombuffer(subprocess.run(c, input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout, np.float32).astype(np.float64)


def kweight(x):
    n = 1 << int(np.ceil(np.log2(len(x) + 1)))
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n, 1 / SR) / SR)
    a = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z ** 2) / (1 - 1.69065929318241 * z + .73248077421585 * z ** 2)
    b = (1 - 2 * z + z ** 2) / (1 - 1.99004745483398 * z + .99007225036621 * z ** 2)
    return np.fft.irfft(np.fft.rfft(x, n) * np.abs(a * b), n)[:len(x)]


def loud(x):
    """Gated loudness of a mono signal of any length."""
    y = kweight(x) ** 2
    b, h = min(len(y), int(.4 * SR)), int(.1 * SR)
    c = np.concatenate([[0], np.cumsum(y)])
    i = np.arange(0, len(y) - b + 1, h)
    p = (c[i + b] - c[i]) / b
    p = p[p > 10 ** (-6.931)]
    return -70.0 if not len(p) else -.691 + 10 * np.log10(p[p > p.mean() / 10].mean())


def envelope(x, win=.012):
    w = int(win * SR)
    c = np.concatenate([[0], np.cumsum(x ** 2)])
    i = np.arange(len(x))
    return np.sqrt((c[np.minimum(i + w // 2, len(x))] - c[np.maximum(i - w // 2, 0)]) / w + 1e-14)


def quiet(env, t, reach=.045):
    a, b = max(0, int((t - reach) * SR)), min(len(env), int((t + reach) * SR))
    return a + int(np.argmin(env[a:b])) if b > a else min(max(int(t * SR), 0), len(env))


def spectrum(x):
    """Long-term spectrum of the parts that are spoken, in thirds of an octave, without its overall level."""
    n = 4096
    f = np.stack([x[i:i + n] for i in range(0, len(x) - n, n // 2)]) * np.hanning(n)
    p = np.abs(np.fft.rfft(f, axis=1)) ** 2
    p = p[p.sum(1) > p.sum(1).max() * 10 ** -2.6].mean(0)
    hz = np.fft.rfftfreq(n, 1 / SR)
    c = 1000 * 2 ** (np.arange(-10, 12) / 3)
    v = np.array([10 * np.log10(p[(hz >= k / 2 ** (1 / 6)) & (hz < k * 2 ** (1 / 6))].mean() + 1e-20) for k in c])
    return c, v - v[(c > 250) & (c < 4500)].mean()


def colour(x, c, db):
    """Smooth change of colour, minimum phase: nothing rings ahead of a consonant."""
    n = 1 << 15
    f = np.fft.rfftfreq(n, 1 / SR)
    m = np.interp(np.log2(np.maximum(f, 20)), np.log2(c), db) * np.log(10) / 20
    q = np.fft.irfft(m, n)
    q[1:n // 2] *= 2
    q[n // 2 + 1:] = 0
    ir = np.fft.irfft(np.exp(np.fft.rfft(q)), n)[:4096] * np.concatenate([np.ones(3072), np.hanning(2048)[1024:]])
    k = 1 << int(np.ceil(np.log2(len(x) + 4096)))
    return np.fft.irfft(np.fft.rfft(x, k) * np.fft.rfft(ir, k), k)[:len(x)]


def follow(env, up, down):
    a, b = np.exp(-32 / (up * SR)), np.exp(-32 / (down * SR))
    v, y = 0.0, np.empty(len(env[::32]))
    for i, z in enumerate(env[::32]):
        v = z + (v - z) * (a if z > v else b)
        y[i] = v
    return np.interp(np.arange(len(env)), np.arange(len(y)) * 32, y)


def sibilants(x, over=-28.5, ratio=2.2, most=5.0):
    """The band above 5.2 kHz goes back while it is loud."""
    n = 1 << int(np.ceil(np.log2(len(x) + 1)))
    f = np.fft.rfftfreq(n, 1 / SR)
    w = 1 / (1 + (5200 / np.maximum(f, 1)) ** 6)
    hi = np.fft.irfft(np.fft.rfft(x, n) * w, n)[:len(x)]
    lev = 20 * np.log10(follow(envelope(hi, .006), .002, .035) + 1e-9)
    g = -np.clip((lev - over) * (1 - 1 / ratio), 0, most)
    return x - hi + hi * 10 ** (g / 20), float(-g.min())


def hiss(x, below=-62.0, most=14.0):
    """Steady noise of a take, learned from its own pauses. Without this the hiss would come and go with every piece."""
    env = envelope(x, .02)[::480]
    floor = 20 * np.log10(np.percentile(env[env > 1e-6], 4) + 1e-9)
    if floor < below:
        return x, 0.0
    n, h = 2048, 512
    w = np.sqrt(np.hanning(n + 1)[:n])
    y = np.pad(x, (n, 2 * n))
    k = np.arange(0, len(y) - n, h)
    S = np.fft.rfft(np.stack([y[i:i + n] for i in k]) * w, axis=1)
    P = np.abs(S) ** 2
    lev = P.sum(1)
    real = lev > 1e-7                                                          # not the zeros at the ends
    quiet_ = np.where(real & (lev < np.percentile(lev[real], 9)))[0]
    D = P[quiet_].mean(0)
    D = np.convolve(np.pad(D, 3, 'edge'), np.hanning(9)[1:8] / np.hanning(9)[1:8].sum(), 'valid') * 1.25
    low = 10 ** (-most / 20)
    G, prev = np.empty_like(P), np.zeros(P.shape[1])
    for i in range(len(P)):
        post = P[i] / (D + 1e-14)
        prior = .95 * prev + .05 * np.maximum(post - 1, 0)
        g = np.maximum(prior / (1 + prior), low)
        g = np.convolve(np.pad(g, 1, 'edge'), [.25, .5, .25], 'valid')
        G[i], prev = g, g ** 2 * post
    z = np.fft.irfft(S * G, n, axis=1) * w
    out = np.zeros(len(y))
    for i, a in enumerate(k):
        out[a:a + n] += z[i]
    return out[n:n + len(x)] / 2, floor


def hold(x, t0, t1, more, softer=2.0, lower=.02):
    """A vowel becomes `more` seconds longer: its pitch periods are followed more slowly, neighbours blended into each other; in the middle it is
    a little softer and lower, as between two words."""
    n, m = int(.015 * SR), [int(t0 * SR) + int(np.argmax(x[int(t0 * SR):int((t0 + .009) * SR)]))]
    while m[-1] < int(t1 * SR):                                                # marks, one for each period between 110 and 300 Hz
        a = x[m[-1] - n:m[-1] + n]
        like = [float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum() + 1e-12)) for b in (x[m[-1] + k - n:m[-1] + k + n] for k in range(SR // 300, SR // 110))]
        m.append(m[-1] + SR // 300 + int(np.argmax(like)))
    long, step = m[-1] - m[0] + more * SR, np.append(np.diff(m), m[-1] - m[-2])
    y, w, t, q, o = np.zeros(int(long) + 6000), np.zeros(int(long) + 6000), 0.0, 0.0, 2000
    while q < 1:
        q = min(1.0, t / long)
        i = min(int(q * (len(m) - 1)), len(m) - 2)
        f, mid = q * (len(m) - 1) - i, np.exp(-((q - .55) / .18) ** 2)
        k = int(round(step[i] * (1 - f) + step[i + 1] * f))
        h, o = np.hanning(2 * k + 1), 2000 + int(round(t))
        y[o - k:o + k + 1] += (x[m[i] - k:m[i] + k + 1] * (1 - f) + x[m[i + 1] - k:m[i + 1] + k + 1] * f) * h * 10 ** (-softer / 20 * mid)
        w[o - k:o + k + 1] += h
        t += k * (1 + lower * mid)
    c = int(.002 * SR)
    y, f = (y / np.maximum(w, .5))[2000 - c:o + c], np.linspace(0, 1, 2 * c)
    y[:2 * c] = y[:2 * c] * f + x[m[0] - c:m[0] + c] * (1 - f)
    y[-2 * c:] = y[-2 * c:] * (1 - f) + x[m[-1] - c:m[-1] + c] * f
    return np.concatenate([x[:m[0] - c], y, x[m[-1] + c:]])


def cut(x, spec):
    """The pieces, each faded at its ends, and the pauses."""
    env, bits = envelope(x), []
    for a, b, gap, words in spec['pieces']:
        i, j = quiet(env, a, spec.get('reach', .045)), quiet(env, b, spec.get('reach', .045))
        on = np.where(env[i:j] > env[i:j].max() * 10 ** (-37 / 20))[0]
        i, j = max(i, i + on[0] - int(.018 * SR)), min(j, i + on[-1] + int(.050 * SR))
        y = x[i:j].copy()
        for t0, t1, more in spec.get('hold', []):
            if i / SR < t0 and t1 < j / SR:
                y = hold(y, t0 - i / SR, t1 - i / SR, more)
        bits.append([y, gap, words])
    talk, rest = sum(len(y) for y, _, _ in bits) / SR, sum(g for _, g, _ in bits)
    tempo = round(float(np.clip(talk / (spec['fit'] - rest), 1, 1.12)), 3) if 'fit' in spec else 1
    out, marks, t = [], [], 0
    for y, gap, words in bits:
        if tempo > 1.004:
            y = through(y, f'atempo={tempo}')
        n, m = int(.010 * SR), min(len(y) // 3, int(.040 * SR))
        y[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
        y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
        out += [y, np.zeros(int(gap * SR))]
        marks.append([t, t + len(y), words])
        t += len(y) + len(out[-1])
    return np.concatenate(out), marks, tempo


def even(x, marks, share=.45, most=5):
    v = [loud(x[a:b]) for a, b, _ in marks]
    long = np.array([b - a for a, b, _ in marks], float)
    mid = float((np.array(v) * long).sum() / long.sum())
    for (a, b, _), q in zip(marks, v):
        x[a:b] *= 10 ** (np.clip((mid - q) * share, -most, most) / 20)
    return x, [round(float(q - mid), 1) for q in v]


def treat(name, spec, folder, middle=None):
    x = read(os.path.join(folder, spec['take']))
    clipped = int((np.abs(x) > .985).sum())
    if clipped > 2:
        x = through(x * .5, 'adeclip=window=55:overlap=75:arorder=8:threshold=10')
    x = e.highpass(x, 72, 2)
    x *= 10 ** ((LOUD - loud(x)) / 20)
    x, floor = hiss(x)
    x, marks, tempo = cut(x, spec)
    x, was = even(x, marks)
    c, v = spectrum(x)
    if middle is None:
        return c, v
    d = np.convolve(np.pad(middle - v, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid')
    d = np.clip(d * .6, -4, 4) * np.clip((np.log2(c) - np.log2(180)) / .8, 0, 1)      # the pitch of a voice stays as it is
    x = colour(x, c, d)
    x *= 10 ** ((LOUD - loud(x)) / 20)
    x, less = sibilants(x)
    x = through(x, 'acompressor=threshold=-26dB:ratio=1.9:attack=6:release=160:knee=6:makeup=1')
    pre, post = int((PRE + spec.get('lead', 0)) * SR), int(POST * SR)
    x = np.concatenate([np.zeros(pre), x, np.zeros(post)])
    s, damp, begin, share = ROOM[name.split('-')[1]]
    x = x + e.room(np.repeat(x[:, None], 2, 1), s, damp, begin, 9, 170)[:, 0] * share
    x[-int(.25 * SR):] *= np.cos(np.linspace(0, np.pi / 2, int(.25 * SR))) ** 2
    x *= 10 ** ((LOUD - loud(x)) / 20)
    y = e.limiter(np.repeat(x[:, None], 2, 1), 10 ** (TOP / 20))[:, 0]
    return y, dict(clipped=clipped, phrases_were=was, sibilants_less=round(less, 1), limited=round(float(20 * np.log10(np.abs(x).max() / np.abs(y).max())), 1),
                   colour=[round(float(q), 1) for q in d[::3]], tempo=tempo, hiss=round(floor, 1), marks=[[(a + pre) / SR, (b + pre) / SR, w] for a, b, w in marks])


def write(path, x):
    c = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s24le', '-fflags', '+bitexact', '-flags:a', '+bitexact', path]
    subprocess.run(c, input=x.astype(np.float32).tobytes(), check=True)


def main():
    spec, folder, out = json.load(open(sys.argv[1], encoding='utf-8')), sys.argv[2], sys.argv[3]
    os.makedirs(out, exist_ok=True)
    all_ = [treat(k, s, folder)[1] for k, s in spec.items() if not s.get('second')]
    middle, log = np.median(np.array(all_), 0), {}
    for k in sys.argv[4:] or spec:
        x, r = treat(k, spec[k], folder, middle)
        f = os.path.join(out, 'second' if spec[k].get('second') else '', f'voice-{k}.wav')
        os.makedirs(os.path.dirname(f), exist_ok=True)
        write(f, x)
        for _ in range(2):                                                     # the last tenth of a dB with the same meter the editor uses
            q = e.loudness(f)
            if abs(q['I'] - LOUD) > .05:
                x = x * 10 ** ((LOUD - q['I']) / 20)
                write(f, x)
        q = e.loudness(f)
        log[k] = dict(r, lufs=q['I'], peak=q['TP'], seconds=round(len(x) / SR, 3))
        print(f'{k:<12} {len(x) / SR:5.2f} s  {q["I"]:6.1f} LUFS  {q["TP"]:5.1f} dBTP  tempo {r["tempo"]:.3f}  hiss {r["hiss"]:5.1f}  clipped {r["clipped"]:3d}  sibilants -{r["sibilants_less"]:.1f} dB  limiter {r["limited"]:.1f} dB  pieces were {r["phrases_were"]}  colour {r["colour"]}', flush=True)
    f = os.path.join(out, 'treat.json')
    old = json.load(open(f)) if os.path.exists(f) else {}
    json.dump({**old, **log}, open(f, 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
