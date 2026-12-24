"""Small offline music engine for the campaign: sampled piano and strings, 8-bit voices, room, mix.

Samples: VSCO 2 Community Edition (CC0). The 8-bit voices are computed here. Nothing depends on a clock or on an
unseeded random number, so a score always gives the same file.

Pitches are MIDI numbers (60 = middle C); time is in beats, converted with the tempo of the piece.
"""
import os
import re
import subprocess
import zlib

import numpy as np

SR = 48000
LIB = os.environ.get('VSCO_DIR', '')
CACHE = os.environ.get('SCORE_CACHE', '')
NAMES = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
# the measured pitch of the library's files: strings and glockenspiel are named one octave low
SETS = {
    'piano-soft': (r'Keys__Upright_Nr1__UR1_([A-G]#?)(\d)_pp', 0),
    'piano': (r'Keys__Upright_Nr1__UR1_([A-G]#?)(\d)_mf', 0),
    'cello': (r'susvib__susvib_([A-G]#?)(\d)_v1_1\.', 12),
    'viola': (r'ViolaEns_susvib_([A-G]#?)(\d)_v1_1\.', 12),
    'violin': (r'VlnEns_susVib_([A-G]#?)(\d)_v1\.', 12),
    'glock': (r'glock_medium_([A-G]#?)(\d)\.', 12),
}
_mem = {}


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def rng(*key):
    return np.random.default_rng(zlib.crc32(repr(key).encode()))


def read(path, channels=2, sr=SR):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(channels), '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, channels).astype(np.float64)


def write(path, x, bits=24):
    x = np.clip(np.asarray(x, np.float64), -1, 1)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f64le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-c:a', f'pcm_s{bits}le', path], input=x.tobytes(), check=True)


def instrument(name):
    """{midi: samples}, trimmed to the attack and levelled."""
    if name in _mem:
        return _mem[name]
    rx, up = SETS[name]
    out = {}
    for f in sorted(os.listdir(LIB)):
        m = re.search(rx, f)
        if not m or not f.endswith('.wav'):
            continue
        c = os.path.join(CACHE, f[:-4] + '.npy') if CACHE else ''
        if c and os.path.exists(c):
            x = np.load(c)
        else:
            x = read(os.path.join(LIB, f))
            a = np.abs(x).max(1)
            k = int(np.argmax(a > a.max() * (0.05 if name in ('piano', 'piano-soft', 'glock') else 0.02)))
            x = x[max(0, k - int(0.004 * SR)):]
            n = min(len(x), int(1.2 * SR))
            lev = np.sqrt((x[:n] ** 2).mean()) if name not in ('piano', 'piano-soft', 'glock') else np.abs(x[:int(.6 * SR)]).max()
            x = (x / lev * (0.10 if name not in ('piano', 'piano-soft', 'glock') else 0.42)).astype(np.float32)
            if c:
                os.makedirs(CACHE, exist_ok=True)
                np.save(c, x)
        out[NAMES[m[1]] + 12 * (int(m[2]) + 1) + up] = x
    _mem[name] = out
    return out


def lowpass(x, cut, order=2):
    """Gentle zero-phase filter in the frequency domain; cut in Hz."""
    n = len(x)
    if n < 8:
        return x
    F = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = 1 / np.sqrt(1 + (f / cut) ** (2 * order))
    return np.fft.irfft(F * (g[:, None] if x.ndim > 1 else g), n, axis=0)


def highpass(x, cut, order=2):
    n = len(x)
    F = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = 1 / np.sqrt(1 + (cut / np.maximum(f, 1e-3)) ** (2 * order))
    return np.fft.irfft(F * (g[:, None] if x.ndim > 1 else g), n, axis=0)


def sampled(name, midi, dur, vel, release=0.5, attack=0.0, bright=None):
    """One note of a sampled instrument, seconds."""
    lib = instrument(name)
    k = min(lib, key=lambda q: abs(q - midi) + (0.1 if q > midi else 0))
    r = 2 ** ((midi - k) / 12)
    x = lib[k]
    n = min(int((dur + release) * SR), int(len(x) / r) - 2)
    p = np.arange(n) * r
    i = p.astype(np.int64)
    w = (p - i)[:, None]
    y = x[i] * (1 - w) + x[i + 1] * w
    e = np.ones(n)
    a = int(attack * SR)
    if a:
        e[:min(a, n)] *= np.sin(np.linspace(0, np.pi / 2, a))[:min(a, n)] ** 2
    d = int(dur * SR)
    if d < n:
        e[d:] *= np.exp(-np.arange(n - d) / (release * SR / 4.5))
    m = min(64, n)
    e[-m:] *= np.linspace(1, 0, m)
    y = y * e[:, None] * vel
    return lowpass(y, bright) if bright else y


def piano(midi, dur, vel, felt=1.0):
    """Upright piano; quiet notes come from the soft layer, felt lowers the hammer's edge."""
    k = np.clip((vel - 0.35) / 0.5, 0, 1)
    a = sampled('piano-soft', midi, dur, vel * (1 - k), release=0.9)
    b = sampled('piano', midi, dur, vel * k, release=0.9)
    n = max(len(a), len(b))
    y = np.zeros((n, 2))
    y[:len(a)] += a
    y[:len(b)] += b
    cut = (900 + 5200 * vel ** 1.4 + hz(midi) * 2.2) * (1.0 if felt else 2.4)
    return lowpass(y, cut)


def pulse(midi, dur, vel, duty=0.25, attack=0.004, decay=0.0, sustain=1.0, release=0.03, vibrato=0.0, slide=None, bright=9000):
    """Band-limited pulse wave, the lead voice of an 8-bit sound chip."""
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    f = np.full(n, hz(midi))
    if slide is not None:
        s, k = slide
        f = hz(midi + (s - midi) * np.exp(-t / k))
    if vibrato:
        f = f * 2 ** (vibrato / 1200 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.18) / 0.25, 0, 1))
    ph = np.cumsum(f) / SR
    H = int(min(bright, SR / 2.4) / f.max())
    y = np.zeros(n)
    for h in range(1, H + 1):
        a = 2 / (h * np.pi) * np.sin(np.pi * h * duty)
        if abs(a) > 1e-3:
            y += a * np.cos(2 * np.pi * h * ph) * np.exp(-0.5 * (h * f[0] / bright) ** 2)
    e = np.minimum(1, t / attack) if attack else np.ones(n)
    if decay:
        e = e * (sustain + (1 - sustain) * np.exp(-t / decay))
    d = int(dur * SR)
    e[d:] *= np.linspace(1, 0, n - d)
    return np.repeat((y * e * vel * 0.5)[:, None], 2, 1)


def triangle(midi, dur, vel, release=0.05, steps=True):
    """Triangle voice of a sound chip (sixteen steps a half wave), used for the bass."""
    n = int((dur + release) * SR)
    ph = np.cumsum(np.full(n, hz(midi))) / SR
    y = 2 * np.abs(2 * (ph % 1) - 1) - 1
    if steps:
        y = np.round(y * 7.5) / 7.5
    e = np.minimum(1, np.arange(n) / (0.003 * SR))
    d = int(dur * SR)
    e[d:] *= np.linspace(1, 0, n - d)
    return lowpass(np.repeat((y * e * vel * 0.6)[:, None], 2, 1), 5200)


def noise(dur, vel, color=6000, decay=0.03, seed=0, metal=False):
    """Noise voice: a shift register read at a fixed rate."""
    n = int(dur * SR)
    if metal:
        x = np.repeat(rng('metal', seed).choice([-1.0, 1.0], 93), 2)
        y = np.tile(x, n // len(x) + 1)[:n]
    else:
        y = rng('noise', seed).choice([-1.0, 1.0], n)
    t = np.arange(n) / SR
    return lowpass(np.repeat((y * np.exp(-t / decay) * vel * 0.35)[:, None], 2, 1), color)


class Track:
    def __init__(self, seconds):
        self.n = int(seconds * SR)
        self.x = np.zeros((self.n + SR * 6, 2))

    def add(self, y, at, gain=1.0, pan=0.0):
        i = int(round(at * SR))
        if i < 0:
            y, i = y[-i:], 0
        m = min(len(y), len(self.x) - i)
        if m <= 0:
            return self
        g = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * np.sqrt(2)
        self.x[i:i + m] += y[:m] * gain * g
        return self


def room(x, seconds=2.4, damp=3800, pre=0.018, seed=1, low=160):
    """Convolution with a computed impulse response of a wooden room."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    g = rng('room', seed)
    ir = g.standard_normal((n, 2)) * np.exp(-6.2 * t / seconds)[:, None]
    # high frequencies die first
    k = 6
    out = np.zeros_like(ir)
    for j in range(k):
        a, b = int(n * j / k), int(n * (j + 1) / k)
        seg = np.zeros_like(ir)
        seg[a:b] = ir[a:b]
        out += lowpass(seg, damp * (1 - 0.72 * j / k), 1)
    out = highpass(out, low, 1)
    out *= 1 / np.sqrt((out ** 2).sum(0))
    p = int(pre * SR)
    ir = np.concatenate([np.zeros((p, 2)), out])
    for ms, a in ((11, .35), (17, .28), (23, .22), (31, .16)):
        ir[int(ms / 1000 * SR)] += a * np.array([1, .8] if ms % 2 else [.8, 1])
    m = 1 << int(np.ceil(np.log2(len(x) + len(ir))))
    return np.fft.irfft(np.fft.rfft(x, m, axis=0) * np.fft.rfft(ir, m, axis=0), m, axis=0)[:len(x)]


def limiter(x, ceiling=0.89, look=0.004, release=0.12):
    """Peak limiter with look-ahead, so that nothing is clipped."""
    a = np.abs(x).max(1)
    w = int(look * SR)
    b = 256
    m = len(a) // b + 1
    p = np.array([a[i * b:(i + 1) * b + w].max(initial=0) for i in range(m)])
    g = np.minimum(1, ceiling / np.maximum(p, 1e-9))
    r = np.exp(-b / (release * SR))
    for i in range(1, m):
        g[i] = min(g[i], 1 - (1 - g[i - 1]) * r)
    for i in range(m - 2, -1, -1):
        g[i] = min(g[i], g[i + 1] + 0.25)
    return x * np.interp(np.arange(len(a)), np.arange(m) * b, g)[:, None]


def fade(x, a=0.0, b=0.0):
    n = len(x)
    e = np.ones(n)
    if a:
        k = min(int(a * SR), n)
        e[:k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2
    if b:
        k = min(int(b * SR), n)
        e[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return x * e[:, None]


def loudness(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    g = lambda k: float(re.findall(k + r':\s+(-?[\d.]+|-inf)', r)[-1])  # noqa: E731
    return dict(I=g('I'), LRA=g('LRA'), TP=g('Peak'))
